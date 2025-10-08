import { useEffect, useRef, useState, useCallback } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';
import '@tensorflow/tfjs-backend-webgl';

// Advanced face detection with TensorFlow.js and MediaPipe FaceMesh (DeepFace-like model)
export const useFaceDetection = (videoElement) => {
  const [isLookingAway, setIsLookingAway] = useState(false);
  const [gazeWarnings, setGazeWarnings] = useState(0);
  const [faceConfidence, setFaceConfidence] = useState(0);
  const [gazeDirection, setGazeDirection] = useState({ x: 0, y: 0 });
  const [lenientMode, setLenientMode] = useState(false); // Default to strict mode for better gaze tracking
  
  const detectorRef = useRef(null);
  const intervalRef = useRef(null);
  const lastWarningTimeRef = useRef(0);
  const lookingAwayStartRef = useRef(0);
  const isInitializingRef = useRef(false);
  const performanceMetricsRef = useRef({ detections: 0, avgTime: 0, errors: 0 });
  const fallbackCanvasRef = useRef(null);
  const fallbackModeRef = useRef(false);
  const lastFrameDataRef = useRef(null);

  // Initialize TensorFlow.js and load the face landmarks model
  const initializeModel = useCallback(async () => {
    if (isInitializingRef.current || detectorRef.current) return;
    
    try {
      isInitializingRef.current = true;
      console.log('🚀 Initializing TensorFlow.js face detection model...');
      
      // Try different backends for compatibility
      try {
        await tf.setBackend('webgl');
        await tf.ready();
        console.log('✅ WebGL backend loaded successfully');
      } catch (webglError) {
        console.warn('⚠️ WebGL failed, trying CPU backend:', webglError);
        await tf.setBackend('cpu');
        await tf.ready();
        console.log('✅ CPU backend loaded successfully');
      }
      
      console.log('🤖 Loading MediaPipe FaceMesh model...');
      
      // Load MediaPipe FaceMesh model with more permissive settings
      const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
      const detectorConfig = {
        runtime: 'tfjs',
        refineLandmarks: false, // Disable for better compatibility
        maxFaces: 1,
        // Add more permissive detection settings
        scoreThreshold: 0.3, // Lower threshold for better detection
        iouThreshold: 0.3,
      };
      
      detectorRef.current = await faceLandmarksDetection.createDetector(model, detectorConfig);
      console.log('✅ Face detection model loaded successfully!');
      console.log('🎯 Model ready for face detection');
      
    } catch (error) {
      console.error('❌ Failed to initialize face detection model:', error);
      console.error('Error details:', error.message);
      performanceMetricsRef.current.errors++;
      
      // Fallback: Try to use a simpler detection method
      console.log('🔄 Attempting fallback initialization...');
      try {
        await tf.setBackend('cpu');
        await tf.ready();
        const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
        detectorRef.current = await faceLandmarksDetection.createDetector(model, {
          runtime: 'tfjs',
          maxFaces: 1,
        });
        console.log('✅ Fallback model loaded successfully');
      } catch (fallbackError) {
        console.error('❌ Fallback also failed:', fallbackError);
      }
    } finally {
      isInitializingRef.current = false;
    }
  }, []);

  const incrementWarning = useCallback(() => {
    const now = Date.now();
    // Much faster warning triggers - prevent duplicate warnings within 1 second only
    if (now - lastWarningTimeRef.current > 1000) {
      setGazeWarnings(prev => {
        const newCount = prev + 1;
        console.log(`⚠️ STRICT Gaze warning ${newCount} triggered - looking away for ${(now - lookingAwayStartRef.current) / 1000}s`);
        return newCount;
      });
      lastWarningTimeRef.current = now;
    }
  }, []);

  // Calculate gaze direction from eye landmarks
  const calculateGazeDirection = useCallback((landmarks) => {
    try {
      // Eye landmark indices for MediaPipe FaceMesh
      const leftEyeIndices = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
      const rightEyeIndices = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
      
      // Get eye center points
      const leftEyePoints = leftEyeIndices.map(i => landmarks[i]);
      const rightEyePoints = rightEyeIndices.map(i => landmarks[i]);
      
      const leftEyeCenter = {
        x: leftEyePoints.reduce((sum, p) => sum + p.x, 0) / leftEyePoints.length,
        y: leftEyePoints.reduce((sum, p) => sum + p.y, 0) / leftEyePoints.length
      };
      
      const rightEyeCenter = {
        x: rightEyePoints.reduce((sum, p) => sum + p.x, 0) / rightEyePoints.length,
        y: rightEyePoints.reduce((sum, p) => sum + p.y, 0) / rightEyePoints.length
      };
      
      // Calculate face center from nose tip (landmark 1)
      const noseTip = landmarks[1];
      const faceCenter = {
        x: (leftEyeCenter.x + rightEyeCenter.x) / 2,
        y: (leftEyeCenter.y + rightEyeCenter.y) / 2
      };
      
      // Calculate gaze vector (simplified approach)
      const gazeX = (noseTip.x - faceCenter.x) / 100; // Normalize
      const gazeY = (noseTip.y - faceCenter.y) / 100; // Normalize
      
      return { x: gazeX, y: gazeY };
    } catch (error) {
      console.warn('Error calculating gaze direction:', error);
      return { x: 0, y: 0 };
    }
  }, []);

  // Check if person is looking away based on face orientation and gaze
  const isPersonLookingAway = useCallback((landmarks, confidence) => {
    try {
      // Face orientation landmarks
      const noseTip = landmarks[1];
      const leftFace = landmarks[234];
      const rightFace = landmarks[454];
      const topHead = landmarks[10];
      const chin = landmarks[152];
      
      // Calculate face dimensions and orientation
      const faceWidth = Math.abs(rightFace.x - leftFace.x);
      const faceHeight = Math.abs(chin.y - topHead.y);
      const faceCenter = {
        x: (leftFace.x + rightFace.x) / 2,
        y: (topHead.y + chin.y) / 2
      };
      
      // Calculate nose deviation from face center (indicates head turn)
      const noseDeviationX = Math.abs(noseTip.x - faceCenter.x) / faceWidth;
      const noseDeviationY = Math.abs(noseTip.y - faceCenter.y) / faceHeight;
      
      // Calculate gaze direction
      const gaze = calculateGazeDirection(landmarks);
      setGazeDirection(gaze);
      
      // Extremely strict gaze detection thresholds
      const headThreshold = lenientMode ? 0.15 : 0.08; // Extremely strict head turn detection
      const gazeThreshold = lenientMode ? 0.2 : 0.12;  // Extremely strict gaze deviation
      const confidenceThreshold = lenientMode ? 0.5 : 0.6; // Much higher confidence required
      
      const isHeadTurnedAway = noseDeviationX > headThreshold || noseDeviationY > headThreshold;
      const isGazingAway = Math.abs(gaze.x) > gazeThreshold || Math.abs(gaze.y) > gazeThreshold;
      const lowConfidence = confidence < confidenceThreshold;
      
      console.log('STRICT Gaze analysis:', {
        mode: lenientMode ? 'LENIENT' : 'STRICT',
        noseDeviationX: noseDeviationX.toFixed(3),
        noseDeviationY: noseDeviationY.toFixed(3),
        gazeX: gaze.x.toFixed(3),
        gazeY: gaze.y.toFixed(3),
        confidence: confidence.toFixed(3),
        thresholds: {
          head: headThreshold,
          gaze: gazeThreshold,
          confidence: confidenceThreshold
        },
        isHeadTurnedAway,
        isGazingAway,
        lowConfidence,
        finalResult: isHeadTurnedAway || isGazingAway || lowConfidence
      });
      
      return isHeadTurnedAway || isGazingAway || lowConfidence;
    } catch (error) {
      console.warn('Error in gaze analysis:', error);
      return true; // Default to looking away on error
    }
  }, [calculateGazeDirection]);

  // Simple fallback face detection using brightness analysis
  const fallbackFaceDetection = useCallback((videoElement) => {
    try {
      if (!fallbackCanvasRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 120;
        fallbackCanvasRef.current = canvas;
      }

      const canvas = fallbackCanvasRef.current;
      const ctx = canvas.getContext('2d');
      
      ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      let brightPixels = 0;
      let totalPixels = 0;
      
      // Adaptive face detection that works at various distances and angles
      let facePixels = 0;
      let centerPixels = 0;
      let topHalfPixels = 0;
      let bottomHalfPixels = 0;
      
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      
      // Use multiple detection zones for different face sizes/positions
      const smallRadius = Math.min(canvas.width, canvas.height) / 6;  // Close face
      const mediumRadius = Math.min(canvas.width, canvas.height) / 4; // Medium distance
      const largeRadius = Math.min(canvas.width, canvas.height) / 3;  // Far face
      
      for (let y = 0; y < canvas.height; y += 2) { // Sample every 2nd pixel for performance
        for (let x = 0; x < canvas.width; x += 2) {
          const index = (y * canvas.width + x) * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          
          // More flexible skin tone detection for various lighting
          const brightness = (r + g + b) / 3;
          const maxColor = Math.max(r, g, b);
          const minColor = Math.min(r, g, b);
          
          // Multiple skin tone detection methods
          const method1 = (r > g && g >= b && brightness > 60 && brightness < 220); // Basic R>G>B
          const method2 = (r > 95 && g > 40 && b > 20 && r > b && r > g); // Absolute values
          const method3 = (maxColor - minColor > 15 && r === maxColor && brightness > 70); // Contrast based
          
          const isSkinTone = method1 || method2 || method3;
          
          if (isSkinTone) {
            facePixels++;
            
            // Check multiple zones for different face sizes
            const distFromCenter = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
            
            if (distFromCenter < largeRadius) {
              centerPixels++;
            }
            
            // Track top/bottom distribution for face-like shape
            if (y < centerY) {
              topHalfPixels++;
            } else {
              bottomHalfPixels++;
            }
          }
          totalPixels++;
        }
      }
      
      const faceRatio = facePixels / totalPixels;
      const centerRatio = centerPixels / (Math.PI * largeRadius * largeRadius);
      const topBottomRatio = Math.min(topHalfPixels, bottomHalfPixels) / Math.max(topHalfPixels, bottomHalfPixels);
      
      // More flexible detection criteria for various distances/angles
      const hasMinimumFace = facePixels > 50; // Absolute minimum face pixels
      const hasReasonableFaceRatio = faceRatio > 0.05 && faceRatio < 0.6; // Very wide range
      const hasSomeCenter = centerPixels > 10; // Lower threshold
      const hasBalancedShape = topBottomRatio > 0.3; // Some top-bottom balance
      
      // Check for out-of-frame detection
      const edgePixels = 5; // Check edge pixels
      let edgeFacePixels = 0;
      
      // Check edges for partial faces (out of frame)
      for (let x = 0; x < canvas.width; x++) {
        for (let y = 0; y < edgePixels; y++) { // Top edge
          const index = (y * canvas.width + x) * 4;
          const r = data[index], g = data[index + 1], b = data[index + 2];
          if (r > g && g >= b && (r + g + b) / 3 > 60) edgeFacePixels++;
        }
        for (let y = canvas.height - edgePixels; y < canvas.height; y++) { // Bottom edge
          const index = (y * canvas.width + x) * 4;
          const r = data[index], g = data[index + 1], b = data[index + 2];
          if (r > g && g >= b && (r + g + b) / 3 > 60) edgeFacePixels++;
        }
      }
      
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < edgePixels; x++) { // Left edge
          const index = (y * canvas.width + x) * 4;
          const r = data[index], g = data[index + 1], b = data[index + 2];
          if (r > g && g >= b && (r + g + b) / 3 > 60) edgeFacePixels++;
        }
        for (let x = canvas.width - edgePixels; x < canvas.width; x++) { // Right edge
          const index = (y * canvas.width + x) * 4;
          const r = data[index], g = data[index + 1], b = data[index + 2];
          if (r > g && g >= b && (r + g + b) / 3 > 60) edgeFacePixels++;
        }
      }
      
      const isPartiallyOutOfFrame = edgeFacePixels > 20 && centerPixels < 20;
      
      // Detect face if it meets basic criteria (much more flexible)
      // But reject if it's clearly out of frame
      const detected = hasMinimumFace && hasReasonableFaceRatio && (hasSomeCenter || hasBalancedShape) && !isPartiallyOutOfFrame;
      
      console.log(`🔄 Fallback detection:`, {
        facePixels,
        faceRatio: `${Math.round(faceRatio * 100)}%`,
        centerPixels,
        edgeFacePixels,
        topBottomRatio: topBottomRatio.toFixed(2),
        hasMinimumFace,
        hasReasonableFaceRatio,
        hasSomeCenter,
        hasBalancedShape,
        isPartiallyOutOfFrame,
        detected
      });
      
      return {
        detected,
        confidence: Math.min(faceRatio * 4, 1.0) // Even more generous confidence scoring
      };
    } catch (error) {
      console.warn('Fallback detection error:', error);
      return { detected: false, confidence: 0 };
    }
  }, []);

  const detectFace = useCallback(async () => {
    if (!videoElement) {
      console.log('Face detection skipped: missing video element');
      return;
    }

    // Check if video is ready
    if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      console.log('Face detection skipped: video not ready', {
        width: videoElement.videoWidth,
        height: videoElement.videoHeight,
        readyState: videoElement.readyState
      });
      return;
    }

    const now = Date.now();
    let faceDetected = false;
    let confidence = 0;
    let usedFallback = false;

    // Try TensorFlow.js detection first if available
    if (detectorRef.current && !fallbackModeRef.current) {
      console.log('🤖 Trying TensorFlow.js detection first...');
    } else {
      console.log('🔄 TensorFlow.js not available, using fallback detection...');
    }
    
    // Always try fallback detection as backup
    const fallbackResult = fallbackFaceDetection(videoElement);
    
    if (fallbackResult.detected) {
      faceDetected = true;
      confidence = fallbackResult.confidence;
      usedFallback = true;
      console.log(`✅ Fallback detected face with ${Math.round(confidence * 100)}% confidence`);
    } else {
      console.log(`❌ Fallback did not detect face`);
    }

    // Try TensorFlow.js detection as enhancement (but don't override fallback success)
    if (detectorRef.current && !fallbackModeRef.current) {
      try {
        const startTime = performance.now();
        
        console.log('🤖 Running TensorFlow.js face detection as enhancement...');
        
        // Detect faces using TensorFlow.js model
        const faces = await detectorRef.current.estimateFaces(videoElement, {
          flipHorizontal: false,
          staticImageMode: false,
          maxFaces: 1,
        });
        
        const detectionTime = performance.now() - startTime;
        
        // Update performance metrics
        const metrics = performanceMetricsRef.current;
        metrics.detections++;
        metrics.avgTime = (metrics.avgTime * (metrics.detections - 1) + detectionTime) / metrics.detections;
        
        console.log(`🤖 TensorFlow detection: ${faces.length} faces found in ${Math.round(detectionTime)}ms`);
        
        if (faces.length > 0) {
          const face = faces[0];
          const tfConfidence = face.box ? 1.0 : 0.8;
          
          console.log(`✅ TensorFlow face detected with ${face.keypoints?.length || 0} landmarks, confidence: ${Math.round(tfConfidence * 100)}%`);
          
          // Use TensorFlow result if it's better than fallback or fallback failed
          if (!faceDetected || tfConfidence > confidence) {
            faceDetected = true;
            confidence = tfConfidence;
            usedFallback = false;
            
            // Do gaze analysis only with TensorFlow landmarks
            if (face.keypoints && face.keypoints.length > 0) {
              const lookingAway = isPersonLookingAway(face.keypoints, confidence);
              console.log(`👁️ Gaze analysis: looking away = ${lookingAway}`);
              
              // For any gaze deviations, consider it as looking away (much stricter)
              if (lookingAway) {
                console.log(`⚠️ STRICT TensorFlow: Face detected but gaze analysis suggests looking away`);
                // Override face detection for any significant gaze deviation (much stricter)
                const gaze = calculateGazeDirection(face.keypoints);
                if (Math.abs(gaze.x) > 0.15 || Math.abs(gaze.y) > 0.15) {
                  faceDetected = false;
                  console.log(`❌ STRICT Override: Gaze deviation detected - treating as no face`);
                } else {
                  console.log(`✅ Gaze acceptable, keeping face detected`);
                }
              }
            }
          }
        }
        
      } catch (error) {
        console.error('❌ TensorFlow.js detection failed:', error);
        console.log('🔄 Switching to fallback-only mode');
        fallbackModeRef.current = true;
        performanceMetricsRef.current.errors++;
      }
    }

    // Update state based on detection results
    setFaceConfidence(confidence);
    
    if (!faceDetected) {
      console.log(`❌ No face detected (${usedFallback ? 'fallback' : 'TensorFlow'})`);
      setGazeDirection({ x: 0, y: 0 });
      
      if (!isLookingAway) {
        setIsLookingAway(true);
        lookingAwayStartRef.current = now;
        console.log('🔄 Setting looking away state to TRUE');
      }
            // Trigger warning after 0.5 seconds of no face detection (much stricter)
        if (now - lookingAwayStartRef.current > 500) {
          console.log('⚠️ STRICT: Triggering face detection warning');
          incrementWarning();
        }
    } else {
      console.log(`✅ Face detected and looking at camera (${usedFallback ? 'fallback' : 'TensorFlow'})`);
      
      // Aggressively reset the looking away state when face is detected
      if (isLookingAway) {
        setIsLookingAway(false);
        lookingAwayStartRef.current = 0;
        console.log('🔄 Face detected - RESETTING looking away to FALSE');
        
        // Also reset gaze direction to neutral when face is properly detected
        if (!usedFallback) {
          setGazeDirection({ x: 0, y: 0 });
        }
      }
    }
  }, [videoElement, isLookingAway, incrementWarning, isPersonLookingAway, fallbackFaceDetection]);

  // Initialize model when component mounts
  useEffect(() => {
    initializeModel();
    
    return () => {
      if (detectorRef.current) {
        detectorRef.current = null;
      }
    };
  }, [initializeModel]);

  // Start detection when video element is available (with or without TensorFlow model)
  useEffect(() => {
    if (!videoElement) return;

    // Run detection every 250ms for much more responsive strict warnings
    // Will use fallback detection if TensorFlow model is not loaded
    intervalRef.current = setInterval(detectFace, 250);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [videoElement, detectFace]);

  // Manual reset function to clear stuck states
  const resetDetection = useCallback(() => {
    console.log('🔄 Manual reset triggered');
    setIsLookingAway(false);
    setFaceConfidence(0);
    setGazeDirection({ x: 0, y: 0 });
    lookingAwayStartRef.current = 0;
    lastWarningTimeRef.current = 0;
  }, []);

  return { 
    isLookingAway, 
    gazeWarnings, 
    setGazeWarnings,
    faceConfidence,
    gazeDirection,
    isModelLoaded: !!detectorRef.current,
    performanceMetrics: performanceMetricsRef.current,
    resetDetection,
    lenientMode,
    setLenientMode
  };
};