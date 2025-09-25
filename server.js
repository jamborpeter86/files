const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const AWS = require('aws-sdk');
const multer = require('multer');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Configure multer for file uploads (optional, for file-based uploads)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// AWS Configuration
// You can set these via environment variables or AWS IAM roles
const configureAWS = (region) => {
  AWS.config.update({
    region: region || process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  });
};

// Initialize AWS services
let rekognition = null;

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'Bottle Inspector API' });
});

// Main detection endpoint
app.post('/api/detect', async (req, res) => {
  try {
    const { 
      image, 
      projectArn, 
      modelVersion, 
      minConfidence = 0.8,
      awsRegion = 'us-east-1'
    } = req.body;

    // Validate required parameters
    if (!image) {
      return res.status(400).json({ error: 'Image data is required' });
    }

    if (!projectArn || !modelVersion) {
      return res.status(400).json({ 
        error: 'AWS Rekognition project ARN and model version are required',
        message: 'Please configure your Custom Labels project details'
      });
    }

    // Configure AWS for this request
    configureAWS(awsRegion);
    rekognition = new AWS.Rekognition();

    // Convert base64 image to buffer
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');

    // Prepare parameters for AWS Rekognition Custom Labels
    const params = {
      ProjectVersionArn: `${projectArn}/version/${modelVersion}`,
      Image: {
        Bytes: imageBuffer
      },
      MinConfidence: minConfidence * 100 // AWS expects 0-100 scale
    };

    // Call AWS Rekognition Custom Labels
    const response = await rekognition.detectCustomLabels(params).promise();

    // Process and format the response
    const detections = response.CustomLabels.map(label => ({
      name: label.Name,
      confidence: label.Confidence / 100, // Convert back to 0-1 scale
      geometry: label.Geometry ? {
        boundingBox: {
          left: label.Geometry.BoundingBox.Left,
          top: label.Geometry.BoundingBox.Top,
          width: label.Geometry.BoundingBox.Width,
          height: label.Geometry.BoundingBox.Height
        }
      } : null
    }));

    // Filter detections for bottle caps and labels
    const relevantDetections = detections.filter(d => {
      const name = d.name.toLowerCase();
      return name.includes('cap') || 
             name.includes('label') || 
             name.includes('bottle') ||
             name.includes('sealed') ||
             name.includes('unsealed');
    });

    res.json({
      success: true,
      detections: relevantDetections,
      totalDetections: detections.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Detection error:', error);
    
    // Handle specific AWS errors
    if (error.code === 'ResourceNotFoundException') {
      return res.status(404).json({
        error: 'Model not found',
        message: 'The specified Custom Labels model was not found. Please check your ARN and model version.',
        details: error.message
      });
    } else if (error.code === 'InvalidParameterException') {
      return res.status(400).json({
        error: 'Invalid parameters',
        message: 'Invalid parameters provided to AWS Rekognition',
        details: error.message
      });
    } else if (error.code === 'AccessDeniedException') {
      return res.status(403).json({
        error: 'Access denied',
        message: 'AWS credentials do not have permission to access Rekognition Custom Labels',
        details: error.message
      });
    } else if (error.code === 'ResourceInUseException') {
      return res.status(503).json({
        error: 'Model not running',
        message: 'The Custom Labels model is not currently running. Please start the model in AWS Console.',
        details: error.message
      });
    }

    // Generic error response
    res.status(500).json({
      error: 'Detection failed',
      message: error.message || 'An error occurred during detection'
    });
  }
});

// Start model endpoint (optional - requires additional permissions)
app.post('/api/model/start', async (req, res) => {
  try {
    const { projectVersionArn, minInferenceUnits = 1, awsRegion = 'us-east-1' } = req.body;

    if (!projectVersionArn) {
      return res.status(400).json({ error: 'Project version ARN is required' });
    }

    configureAWS(awsRegion);
    rekognition = new AWS.Rekognition();

    const params = {
      ProjectVersionArn: projectVersionArn,
      MinInferenceUnits: minInferenceUnits
    };

    const response = await rekognition.startProjectVersion(params).promise();
    
    res.json({
      success: true,
      status: response.Status,
      message: 'Model starting. This may take several minutes.'
    });

  } catch (error) {
    console.error('Error starting model:', error);
    res.status(500).json({
      error: 'Failed to start model',
      message: error.message
    });
  }
});

// Stop model endpoint (optional - requires additional permissions)
app.post('/api/model/stop', async (req, res) => {
  try {
    const { projectVersionArn, awsRegion = 'us-east-1' } = req.body;

    if (!projectVersionArn) {
      return res.status(400).json({ error: 'Project version ARN is required' });
    }

    configureAWS(awsRegion);
    rekognition = new AWS.Rekognition();

    const params = {
      ProjectVersionArn: projectVersionArn
    };

    const response = await rekognition.stopProjectVersion(params).promise();
    
    res.json({
      success: true,
      status: response.Status,
      message: 'Model stopping.'
    });

  } catch (error) {
    console.error('Error stopping model:', error);
    res.status(500).json({
      error: 'Failed to stop model',
      message: error.message
    });
  }
});

// Get model status endpoint
app.post('/api/model/status', async (req, res) => {
  try {
    const { projectArn, versionName, awsRegion = 'us-east-1' } = req.body;

    if (!projectArn) {
      return res.status(400).json({ error: 'Project ARN is required' });
    }

    configureAWS(awsRegion);
    rekognition = new AWS.Rekognition();

    const params = {
      ProjectArn: projectArn,
      VersionNames: versionName ? [versionName] : undefined
    };

    const response = await rekognition.describeProjectVersions(params).promise();
    
    const versions = response.ProjectVersionDescriptions.map(v => ({
      versionName: v.VersionName,
      status: v.Status,
      statusMessage: v.StatusMessage,
      createdAt: v.CreationTimestamp,
      minInferenceUnits: v.MinInferenceUnits,
      outputConfig: v.OutputConfig
    }));

    res.json({
      success: true,
      versions: versions
    });

  } catch (error) {
    console.error('Error getting model status:', error);
    res.status(500).json({
      error: 'Failed to get model status',
      message: error.message
    });
  }
});

// Batch processing endpoint for multiple images
app.post('/api/detect/batch', async (req, res) => {
  try {
    const { 
      images, 
      projectArn, 
      modelVersion, 
      minConfidence = 0.8,
      awsRegion = 'us-east-1'
    } = req.body;

    if (!images || !Array.isArray(images)) {
      return res.status(400).json({ error: 'Images array is required' });
    }

    if (!projectArn || !modelVersion) {
      return res.status(400).json({ 
        error: 'AWS Rekognition project ARN and model version are required'
      });
    }

    configureAWS(awsRegion);
    rekognition = new AWS.Rekognition();

    const results = await Promise.all(images.map(async (image, index) => {
      try {
        const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
        const imageBuffer = Buffer.from(base64Data, 'base64');

        const params = {
          ProjectVersionArn: `${projectArn}/version/${modelVersion}`,
          Image: { Bytes: imageBuffer },
          MinConfidence: minConfidence * 100
        };

        const response = await rekognition.detectCustomLabels(params).promise();
        
        const detections = response.CustomLabels.map(label => ({
          name: label.Name,
          confidence: label.Confidence / 100,
          geometry: label.Geometry ? {
            boundingBox: {
              left: label.Geometry.BoundingBox.Left,
              top: label.Geometry.BoundingBox.Top,
              width: label.Geometry.BoundingBox.Width,
              height: label.Geometry.BoundingBox.Height
            }
          } : null
        }));

        return {
          index,
          success: true,
          detections: detections.filter(d => {
            const name = d.name.toLowerCase();
            return name.includes('cap') || name.includes('label') || name.includes('bottle');
          })
        };
      } catch (error) {
        return {
          index,
          success: false,
          error: error.message
        };
      }
    }));

    res.json({
      success: true,
      results,
      processed: results.length,
      successful: results.filter(r => r.success).length
    });

  } catch (error) {
    console.error('Batch detection error:', error);
    res.status(500).json({
      error: 'Batch detection failed',
      message: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err.stack);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Bottle Inspector API server running on port ${PORT}`);
  console.log(`Health check available at http://localhost:${PORT}/health`);
  console.log('\nMake sure to set the following environment variables:');
  console.log('- AWS_ACCESS_KEY_ID');
  console.log('- AWS_SECRET_ACCESS_KEY');
  console.log('- AWS_REGION (optional, defaults to us-east-1)');
  console.log('\nOr use AWS IAM roles if running on AWS infrastructure.');
});

module.exports = app;