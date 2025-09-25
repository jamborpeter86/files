# Bottle Inspector - AWS Rekognition Custom Labels Web Application

A real-time web application for detecting bottle caps and labels using AWS Rekognition Custom Labels. This system provides quality control inspection for bottled products through computer vision.

## 🎯 Features

- **Real-time Camera Feed**: Live video streaming from device camera
- **Custom Label Detection**: Detects bottle caps and labels using AWS Rekognition Custom Labels
- **Visual Feedback**: Bounding boxes around detected objects
- **Quality Metrics**: Track detection statistics and quality control pass/fail
- **Configurable Thresholds**: Adjustable confidence levels for detection
- **Batch Processing**: Process multiple images at once
- **Model Management**: Start/stop Custom Labels models to manage costs

## 🏗️ Architecture

```
┌─────────────┐       ┌─────────────┐       ┌──────────────┐
│   Browser   │──────▶│   Backend   │──────▶│     AWS      │
│  React App  │◀──────│   Node.js   │◀──────│ Rekognition  │
└─────────────┘       └─────────────┘       └──────────────┘
     Camera               Express            Custom Labels
   Video Feed            API Server              Model
```

## 📋 Prerequisites

1. **AWS Account** with Rekognition Custom Labels access
2. **Node.js** (v14 or higher) and npm
3. **Trained Custom Labels Model** for bottle cap and label detection
4. **AWS IAM Credentials** with Rekognition permissions

## 🚀 Setup Guide

### Step 1: AWS Rekognition Custom Labels Setup

#### 1.1 Create and Train Your Model

1. **Access AWS Console**:
   - Navigate to Amazon Rekognition → Custom Labels
   - Create a new project (e.g., "bottle-inspector")

2. **Prepare Training Data**:
   - Collect 100+ images of bottles with caps and labels
   - Create annotations for:
     - `bottle_cap` or `cap`
     - `bottle_label` or `label`
     - Optional: `bottle_sealed`, `bottle_unsealed`

3. **Upload and Label Data**:
   ```
   Dataset structure:
   ├── images/
   │   ├── bottle_001.jpg
   │   ├── bottle_002.jpg
   │   └── ...
   └── annotations/
       └── manifest.json (or use AWS console labeling)
   ```

4. **Train the Model**:
   - Split data: 80% training, 20% testing
   - Start training (takes 30-60 minutes)
   - Note your Project ARN and Model Version

5. **Start the Model**:
   ```bash
   aws rekognition start-project-version \
     --project-version-arn "arn:aws:rekognition:region:account:project/bottle-inspector/version/1" \
     --min-inference-units 1
   ```

#### 1.2 Create IAM User and Permissions

1. **Create IAM Policy**:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "rekognition:DetectCustomLabels",
           "rekognition:DescribeProjectVersions",
           "rekognition:StartProjectVersion",
           "rekognition:StopProjectVersion"
         ],
         "Resource": "*"
       }
     ]
   }
   ```

2. **Create IAM User**:
   - Attach the policy
   - Generate Access Key ID and Secret Access Key

### Step 2: Backend Setup

1. **Clone and Navigate**:
   ```bash
   mkdir bottle-inspector
   cd bottle-inspector
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment**:
   ```bash
   cp .env.template .env
   # Edit .env with your AWS credentials
   ```

4. **Start the Server**:
   ```bash
   npm start
   # Or for development with auto-reload:
   npm run dev
   ```

   Server will run on `http://localhost:3001`

### Step 3: Frontend Setup

1. **Create React App**:
   ```bash
   npx create-react-app bottle-inspector-frontend
   cd bottle-inspector-frontend
   ```

2. **Install Additional Dependencies**:
   ```bash
   npm install lucide-react
   ```

3. **Replace App.js**:
   - Copy the provided `bottle-inspector-app.jsx` content
   - Save as `src/App.js`

4. **Update Tailwind CSS** (if not already configured):
   ```bash
   npm install -D tailwindcss postcss autoprefixer
   npx tailwindcss init -p
   ```

   Update `tailwind.config.js`:
   ```javascript
   module.exports = {
     content: ["./src/**/*.{js,jsx,ts,tsx}"],
     theme: { extend: {} },
     plugins: [],
   }
   ```

   Add to `src/index.css`:
   ```css
   @tailwind base;
   @tailwind components;
   @tailwind utilities;
   ```

5. **Start the Frontend**:
   ```bash
   npm start
   ```

   App will run on `http://localhost:3000`

## 🔧 Configuration

### Frontend Configuration

In the Settings panel of the web app, configure:

- **AWS Project ARN**: `arn:aws:rekognition:region:account:project/name`
- **Model Version**: `version_name.2024-01-01T00:00:00.000000`
- **API Endpoint**: Backend server URL (default: `http://localhost:3001/api/detect`)
- **Confidence Threshold**: Minimum confidence for detections (0-100%)
- **Processing Interval**: Time between frame processing (500-3000ms)

### Backend Environment Variables

```bash
# Required
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1

# Optional
PORT=3001
PROJECT_ARN=arn:aws:rekognition:us-east-1:123456789:project/bottle-inspector
MODEL_VERSION=version_1.2024-01-01T00:00:00.000000
```

## 📊 API Endpoints

### Detection Endpoints

- **POST** `/api/detect` - Detect labels in a single image
  ```json
  {
    "image": "base64_encoded_image",
    "projectArn": "arn:...",
    "modelVersion": "version_name",
    "minConfidence": 0.8,
    "awsRegion": "us-east-1"
  }
  ```

- **POST** `/api/detect/batch` - Process multiple images
  ```json
  {
    "images": ["base64_image1", "base64_image2"],
    "projectArn": "arn:...",
    "modelVersion": "version_name"
  }
  ```

### Model Management Endpoints

- **POST** `/api/model/start` - Start a Custom Labels model
- **POST** `/api/model/stop` - Stop a Custom Labels model
- **POST** `/api/model/status` - Get model status

## 🎯 Training Best Practices

### Data Collection Tips

1. **Diverse Images**: Capture bottles from different angles, lighting conditions
2. **Balanced Classes**: Equal numbers of caps/no-caps, labels/no-labels
3. **Edge Cases**: Include partially visible, damaged, or unusual bottles
4. **Minimum Samples**: At least 50 images per label class

### Annotation Guidelines

1. **Consistent Labeling**:
   - `bottle_cap_present` / `bottle_cap_missing`
   - `label_intact` / `label_damaged` / `label_missing`

2. **Bounding Boxes**: Draw tight boxes around objects
3. **Multiple Objects**: Label all visible bottles in frame

## 💰 Cost Optimization

1. **Model Management**:
   - Stop models when not in use
   - Use minimum inference units (1 unit = $4/hour)

2. **Batch Processing**:
   - Process multiple frames in batches
   - Adjust processing interval based on needs

3. **Confidence Thresholds**:
   - Higher thresholds reduce false positives
   - Balance accuracy vs. detection rate

## 🐛 Troubleshooting

### Common Issues

1. **"Model not found" Error**:
   - Verify Project ARN and Model Version
   - Ensure model is in the correct region

2. **"Model not running" Error**:
   - Start the model using AWS Console or CLI
   - Wait 5-10 minutes for model to initialize

3. **No Detections**:
   - Check confidence threshold (try lowering to 0.5)
   - Verify training data quality
   - Ensure good lighting and camera focus

4. **CORS Errors**:
   - Update backend CORS configuration
   - Check API endpoint URL in frontend

## 📈 Performance Metrics

Monitor these metrics for quality control:

- **Detection Rate**: % of frames with successful detections
- **Confidence Scores**: Average confidence per label type
- **Processing Time**: ms per frame analysis
- **False Positive Rate**: Incorrect detections / total detections

## 🚢 Production Deployment

### Frontend Deployment

```bash
# Build for production
npm run build

# Deploy to AWS S3 + CloudFront
aws s3 sync build/ s3://your-bucket-name
aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"
```

### Backend Deployment

1. **AWS EC2/ECS**:
   ```dockerfile
   FROM node:18-alpine
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci --only=production
   COPY . .
   EXPOSE 3001
   CMD ["node", "server.js"]
   ```

2. **AWS Lambda** (with API Gateway):
   - Use AWS SAM or Serverless Framework
   - Configure API Gateway for WebSocket support

## 📄 License

MIT License - See LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📞 Support

For issues and questions:
- Check AWS Rekognition Custom Labels documentation
- Review IAM permissions
- Verify model training and deployment status
- Check server logs for detailed error messages

---

**Note**: Remember to stop your Custom Labels model when not in use to avoid unnecessary charges!