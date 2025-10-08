import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, AlertTriangle, CheckCircle, Clock, RotateCcw } from "lucide-react";

const FaceDetectionDebug = ({ 
  isLookingAway, 
  gazeWarnings, 
  faceConfidence, 
  gazeDirection, 
  isModelLoaded, 
  performanceMetrics,
  resetDetection,
  lenientMode,
  setLenientMode
}) => {
  if (!isModelLoaded) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center space-x-2">
            <Clock className="w-4 h-4 animate-spin" />
            <span>Loading AI Face Detection Model</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground">
            Initializing TensorFlow.js MediaPipe FaceMesh...
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center space-x-2">
          <Eye className="w-4 h-4" />
          <span>AI Face Detection Status</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Face Detection Status */}
        <div className="flex items-center justify-between">
          <span className="text-sm">Face Detection:</span>
          <Badge variant={faceConfidence > 0 ? "default" : "destructive"}>
            {faceConfidence > 0 ? `${Math.round(faceConfidence * 100)}%` : 'No Face'}
          </Badge>
        </div>

        {/* Gaze Status */}
        <div className="flex items-center justify-between">
          <span className="text-sm">Gaze Status:</span>
          <Badge variant={isLookingAway ? "destructive" : "default"}>
            {isLookingAway ? (
              <><AlertTriangle className="w-3 h-3 mr-1" />Looking Away</>
            ) : (
              <><CheckCircle className="w-3 h-3 mr-1" />Focused</>
            )}
          </Badge>
        </div>

        {/* Gaze Warnings */}
        <div className="flex items-center justify-between">
          <span className="text-sm">Total Warnings:</span>
          <Badge variant={gazeWarnings > 0 ? "secondary" : "outline"}>
            {gazeWarnings}
          </Badge>
        </div>

        {/* Gaze Direction */}
        {gazeDirection && (
          <div className="flex items-center justify-between">
            <span className="text-sm">Gaze Direction:</span>
            <div className="text-sm font-mono">
              {gazeDirection.x > 0.2 ? '→' : gazeDirection.x < -0.2 ? '←' : ''}
              {gazeDirection.y > 0.2 ? '↓' : gazeDirection.y < -0.2 ? '↑' : ''}
              {Math.abs(gazeDirection.x) <= 0.2 && Math.abs(gazeDirection.y) <= 0.2 ? '👁️' : ''}
              <span className="ml-2 text-xs text-muted-foreground">
                ({gazeDirection.x.toFixed(2)}, {gazeDirection.y.toFixed(2)})
              </span>
            </div>
          </div>
        )}

        {/* Performance Metrics */}
        {performanceMetrics && performanceMetrics.detections > 0 && (
          <div className="pt-2 border-t space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span>Detections:</span>
              <span>{performanceMetrics.detections}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Avg Time:</span>
              <span>{Math.round(performanceMetrics.avgTime)}ms</span>
            </div>
            {performanceMetrics.errors > 0 && (
              <div className="flex items-center justify-between text-xs">
                <span>Errors:</span>
                <span className="text-destructive">{performanceMetrics.errors}</span>
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="pt-2 border-t space-y-2">
          {/* Lenient Mode Toggle */}
          {setLenientMode && (
            <Button 
              onClick={() => setLenientMode(!lenientMode)}
              variant={lenientMode ? "default" : "outline"}
              size="sm" 
              className="w-full"
            >
              {lenientMode ? "Lenient Mode: ON" : "Strict Mode: ON"}
            </Button>
          )}
          
          {/* Reset Button */}
          {resetDetection && (
            <Button 
              onClick={resetDetection}
              variant="outline" 
              size="sm" 
              className="w-full"
            >
              <RotateCcw className="w-3 h-3 mr-1" />
              Reset Detection
            </Button>
          )}
        </div>

        {/* Model Info */}
        <div className="pt-2 border-t text-xs text-muted-foreground">
          <div>Model: MediaPipe FaceMesh (TensorFlow.js)</div>
          <div>Backend: WebGL Accelerated</div>
        </div>
      </CardContent>
    </Card>
  );
};

export default FaceDetectionDebug;
