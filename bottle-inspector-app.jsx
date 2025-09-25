import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, AlertCircle, CheckCircle, XCircle, Loader2, Settings, Play, Pause } from 'lucide-react';

const BottleInspectorApp = () => {
  const [isStreaming, setIsStreaming] = useState(false);
  const [detections, setDetections] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({ total: 0, withCap: 0, withLabel: 0 });
  const [config, setConfig] = useState({
    apiEndpoint: 'http://localhost:3001/api/detect',
    confidenceThreshold: 0.8,
    processingInterval: 1000, // ms between frame processing
    showBoundingBoxes: true,
    awsRegion: 'us-east-1',
    projectArn: '', // User needs to provide this
    modelVersion: '' // User needs to provide this
  });
  const [showSettings, setShowSettings] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);

  // Start camera stream
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsStreaming(true);
        setError(null);
        startProcessing();
      }
    } catch (err) {
      setError('Failed to access camera. Please ensure camera permissions are granted.');
      console.error('Camera error:', err);
    }
  };

  // Stop camera stream
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsStreaming(false);
    setDetections([]);
  };

  // Capture frame from video
  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);

  // Process frame with AWS Rekognition
  const processFrame = useCallback(async () => {
    if (isProcessing) return;

    setIsProcessing(true);
    const frameData = captureFrame();

    if (frameData) {
      try {
        const response = await fetch(config.apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            image: frameData,
            projectArn: config.projectArn,
            modelVersion: config.modelVersion,
            minConfidence: config.confidenceThreshold,
            awsRegion: config.awsRegion
          }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.statusText}`);
        }

        const result = await response.json();
        
        if (result.detections) {
          setDetections(result.detections);
          updateStats(result.detections);
        }
      } catch (err) {
        console.error('Processing error:', err);
        setError('Failed to process image. Check your backend connection.');
      }
    }

    setIsProcessing(false);
  }, [captureFrame, config, isProcessing]);

  // Start continuous processing
  const startProcessing = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      processFrame();
    }, config.processingInterval);
  };

  // Update statistics
  const updateStats = (newDetections) => {
    const hasCap = newDetections.some(d => 
      d.name.toLowerCase().includes('cap') && d.confidence >= config.confidenceThreshold
    );
    const hasLabel = newDetections.some(d => 
      d.name.toLowerCase().includes('label') && d.confidence >= config.confidenceThreshold
    );

    setStats(prev => ({
      total: prev.total + 1,
      withCap: prev.withCap + (hasCap ? 1 : 0),
      withLabel: prev.withLabel + (hasLabel ? 1 : 0)
    }));
  };

  // Draw bounding boxes on video overlay
  const drawBoundingBoxes = () => {
    if (!config.showBoundingBoxes || !videoRef.current) return;

    const video = videoRef.current;
    const videoRect = video.getBoundingClientRect();

    return detections.map((detection, idx) => {
      if (detection.confidence < config.confidenceThreshold) return null;

      const box = detection.geometry?.boundingBox;
      if (!box) return null;

      const style = {
        position: 'absolute',
        left: `${box.left * 100}%`,
        top: `${box.top * 100}%`,
        width: `${box.width * 100}%`,
        height: `${box.height * 100}%`,
        border: `2px solid ${detection.name.toLowerCase().includes('cap') ? '#10b981' : '#3b82f6'}`,
        backgroundColor: 'rgba(255,255,255,0.1)',
        pointerEvents: 'none',
        zIndex: 10
      };

      return (
        <div key={idx} style={style}>
          <div className="absolute -top-6 left-0 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
            {detection.name} ({(detection.confidence * 100).toFixed(1)}%)
          </div>
        </div>
      );
    });
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <Camera className="h-8 w-8 text-blue-500" />
            <h1 className="text-2xl font-bold">Bottle Inspector</h1>
            <span className="text-sm text-gray-400">AWS Rekognition Custom Labels</span>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 hover:bg-gray-700 rounded-lg transition"
          >
            <Settings className="h-6 w-6" />
          </button>
        </div>
      </header>

      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-gray-800 border-b border-gray-700 p-4">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">AWS Project ARN</label>
              <input
                type="text"
                value={config.projectArn}
                onChange={(e) => setConfig({...config, projectArn: e.target.value})}
                placeholder="arn:aws:rekognition:region:account:project/name/version"
                className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Model Version</label>
              <input
                type="text"
                value={config.modelVersion}
                onChange={(e) => setConfig({...config, modelVersion: e.target.value})}
                placeholder="version_name.2024-01-01T00:00:00.000000"
                className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">API Endpoint</label>
              <input
                type="text"
                value={config.apiEndpoint}
                onChange={(e) => setConfig({...config, apiEndpoint: e.target.value})}
                className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Confidence Threshold: {(config.confidenceThreshold * 100).toFixed(0)}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={config.confidenceThreshold * 100}
                onChange={(e) => setConfig({...config, confidenceThreshold: e.target.value / 100})}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Processing Interval: {config.processingInterval}ms
              </label>
              <input
                type="range"
                min="500"
                max="3000"
                step="100"
                value={config.processingInterval}
                onChange={(e) => setConfig({...config, processingInterval: parseInt(e.target.value)})}
                className="w-full"
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="showBoxes"
                checked={config.showBoundingBoxes}
                onChange={(e) => setConfig({...config, showBoundingBoxes: e.target.checked})}
                className="h-4 w-4"
              />
              <label htmlFor="showBoxes" className="text-sm">Show Bounding Boxes</label>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Video Feed */}
          <div className="lg:col-span-2">
            <div className="bg-gray-800 rounded-lg overflow-hidden">
              <div className="relative aspect-video bg-gray-900">
                {!isStreaming ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <Camera className="h-24 w-24 text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-400 mb-4">Camera feed will appear here</p>
                      <button
                        onClick={startCamera}
                        className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg mx-auto transition"
                      >
                        <Play className="h-5 w-5" />
                        <span>Start Camera</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {config.showBoundingBoxes && drawBoundingBoxes()}
                    {isProcessing && (
                      <div className="absolute top-4 right-4 bg-black bg-opacity-50 p-2 rounded-lg">
                        <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                      </div>
                    )}
                  </>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>
              
              {isStreaming && (
                <div className="p-4 bg-gray-700 flex justify-center">
                  <button
                    onClick={stopCamera}
                    className="flex items-center space-x-2 bg-red-600 hover:bg-red-700 px-6 py-2 rounded-lg transition"
                  >
                    <Pause className="h-5 w-5" />
                    <span>Stop Camera</span>
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="mt-4 bg-red-900 bg-opacity-50 border border-red-500 rounded-lg p-4 flex items-start space-x-3">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm">{error}</p>
              </div>
            )}
          </div>

          {/* Detection Results & Stats */}
          <div className="space-y-6">
            {/* Current Detections */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">Current Detections</h2>
              {detections.length === 0 ? (
                <p className="text-gray-400 text-sm">No detections yet</p>
              ) : (
                <div className="space-y-3">
                  {detections
                    .filter(d => d.confidence >= config.confidenceThreshold)
                    .map((detection, idx) => (
                      <div key={idx} className="bg-gray-700 rounded-lg p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            {detection.name.toLowerCase().includes('cap') ? (
                              <CheckCircle className="h-5 w-5 text-green-500" />
                            ) : detection.name.toLowerCase().includes('label') ? (
                              <CheckCircle className="h-5 w-5 text-blue-500" />
                            ) : (
                              <AlertCircle className="h-5 w-5 text-yellow-500" />
                            )}
                            <span className="font-medium">{detection.name}</span>
                          </div>
                          <span className="text-sm text-gray-400">
                            {(detection.confidence * 100).toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Statistics */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">Session Statistics</h2>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Total Frames</span>
                  <span className="font-mono font-semibold">{stats.total}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Bottles with Cap</span>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-semibold">{stats.withCap}</span>
                    <span className="text-sm text-gray-500">
                      ({stats.total > 0 ? ((stats.withCap / stats.total) * 100).toFixed(1) : 0}%)
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Bottles with Label</span>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-semibold">{stats.withLabel}</span>
                    <span className="text-sm text-gray-500">
                      ({stats.total > 0 ? ((stats.withLabel / stats.total) * 100).toFixed(1) : 0}%)
                    </span>
                  </div>
                </div>
              </div>
              
              {stats.total > 0 && (
                <button
                  onClick={() => setStats({ total: 0, withCap: 0, withLabel: 0 })}
                  className="mt-4 w-full bg-gray-700 hover:bg-gray-600 py-2 rounded-lg text-sm transition"
                >
                  Reset Statistics
                </button>
              )}
            </div>

            {/* Detection Status */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">Quality Check</h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Cap Present</span>
                  {detections.some(d => 
                    d.name.toLowerCase().includes('cap') && 
                    d.confidence >= config.confidenceThreshold
                  ) ? (
                    <CheckCircle className="h-6 w-6 text-green-500" />
                  ) : (
                    <XCircle className="h-6 w-6 text-gray-600" />
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Label Present</span>
                  {detections.some(d => 
                    d.name.toLowerCase().includes('label') && 
                    d.confidence >= config.confidenceThreshold
                  ) ? (
                    <CheckCircle className="h-6 w-6 text-blue-500" />
                  ) : (
                    <XCircle className="h-6 w-6 text-gray-600" />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default BottleInspectorApp;