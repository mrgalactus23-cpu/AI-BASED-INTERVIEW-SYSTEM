import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, Eye, ArrowRight, CheckCircle, Clock, Camera, AlertTriangle } from "lucide-react";
import { useFaceDetection } from "@/hooks/useFaceDetection";
import { useVideoRecording } from "@/hooks/useVideoRecording";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import FaceDetectionDebug from "@/components/FaceDetectionDebug";
import { evaluateAnswer, evaluateInterview } from "@/utils/evaluationService";
import { apiGet, apiPost } from "@/api/client";
import { getSession } from "@/api/auth";

  const Interview = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const videoRef = useRef(null);
  // Question state
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [isInterviewRecording, setIsInterviewRecording] = useState(false);

  // Use enhanced face detection hooks
  const { 
    isLookingAway, 
    gazeWarnings, 
    faceConfidence, 
    gazeDirection, 
    isModelLoaded, 
    performanceMetrics,
    resetDetection,
    lenientMode,
    setLenientMode
  } = useFaceDetection(videoRef.current);
  const { 
    isListening: speechIsListening, 
    transcript, 
    isSupported: speechSupported, 
    startListening, 
    stopListening, 
    resetTranscript: setTranscript 
  } = useSpeechRecognition();
  const [isAnswerRecording, setIsAnswerRecording] = useState(false);
  const { recordedBlob, startRecording: startVideoRecording, stopRecording: stopVideoRecording, uploadRecording } = useVideoRecording();

  // Load job-role specific questions and check authentication
  useEffect(() => {
    const loadQuestions = async () => {
      try {
        // Check authentication (local backend)
        const { user } = await getSession();
        if (!user) {
          navigate('/auth');
          return;
        }

        // Get job role from navigation state or profile
        let jobRole = location.state?.jobRole;
        
        if (!jobRole) {
          // Fetch from profile if not in state
          const profile = await apiGet('/api/profiles/me');
          jobRole = profile?.position_applied;
        }

        if (!jobRole) {
          toast({
            title: "No Job Role Selected",
            description: "Please select a job role before starting the interview",
            variant: "destructive"
          });
          navigate('/candidate/dashboard');
          return;
        }

        // Load role-specific questions from backend
        const questionsData = await apiGet(`/api/questions?job_role=${encodeURIComponent(jobRole)}`);

        if (!questionsData || questionsData.length === 0) {
          toast({
            title: "No Questions Available",
            description: "No questions found for the selected role",
            variant: "destructive"
          });
          navigate('/candidate/dashboard');
          return;
        }

        setQuestions(questionsData);
        setAnswers(new Array(questionsData.length).fill(""));
        setQuestionStartTime(Date.now());
      } catch (error) {
        console.error('Error in loadQuestions:', error);
        navigate('/auth');
      }
    };

    loadQuestions();
  }, [navigate, location.state, toast]);

  // Timer for question duration
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeElapsed(Date.now() - questionStartTime);
    }, 1000);

    return () => clearInterval(interval);
  }, [questionStartTime]);

  // Initialize camera and microphone
  useEffect(() => {
    const initializeMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720 },
          audio: true
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        setCameraReady(true);
        setMicReady(true);
        
        toast({
          title: "Media Access Granted",
          description: "Camera and microphone are ready for interview.",
        });

      } catch (error) {
        console.error('Media access error:', error);
        toast({
          title: "Media Access Required",
          description: "Please allow camera and microphone access to continue.",
          variant: "destructive"
        });
      }
    };

    initializeMedia();

    return () => {
      // Cleanup media stream
      if (videoRef.current?.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, [toast]);

  // Optimized gaze warning system to prevent spam
  const lastGazeWarningRef = useRef(0);
  useEffect(() => {
    if (isLookingAway) {
      const now = Date.now();
      // Only show toast warnings every 5 seconds to prevent spam
      if (now - lastGazeWarningRef.current > 5000) {
        toast({
          title: "Stay Focused",
          description: `Please maintain eye contact with the camera. Total warnings: ${gazeWarnings}`,
          variant: "destructive"
        });
        lastGazeWarningRef.current = now;
      }
    }
  }, [isLookingAway, gazeWarnings, toast]);

  const startInterview = () => {
    if (!isInterviewRecording && videoRef.current?.srcObject) {
      startVideoRecording(videoRef.current.srcObject);
      setIsInterviewRecording(true);
      toast({
        title: "Interview Recording Started",
        description: "Your camera and microphone are being recorded for the full interview.",
      });
    }
  };

  const startRecording = () => {
    setHasRecorded(false);
    // Only manage speech-to-text here; continuous video recording runs for entire interview
    if (speechSupported) {
      setTranscript();
      startListening();
    }
    setIsAnswerRecording(true);
    toast({
      title: "Answer Started",
      description: speechSupported ? "Speak clearly - your answer is being transcribed." : "Answer timer started.",
    });
  };

  const stopRecording = () => {
    setHasRecorded(true);
    // Do not stop the interview-wide video here; only stop speech recognition
    if (speechSupported) {
      stopListening();
    }
    
    setIsAnswerRecording(false);
    toast({
      title: "Answer Recorded",
      description: "Click Submit to proceed to the next question.",
    });
  };

  const submitAnswer = () => {
    // Check if minimum time has elapsed (10 seconds)
    if (timeElapsed < 10000) {
      toast({
        title: "Please Take More Time",
        description: `You need to spend at least 10 seconds on each question. ${Math.ceil((10000 - timeElapsed) / 1000)} seconds remaining.`,
        variant: "destructive"
      });
      return;
    }

    // Allow submission if either audio was recorded OR transcript is available
    const hasValidTranscript = speechSupported && transcript.trim().length >= 10;
    const hasValidAudio = !speechSupported && hasRecorded;
    
    if (!hasValidTranscript && !hasValidAudio && !hasRecorded) {
      toast({
        title: "No Answer Recorded",
        description: speechSupported ? 
          "Please provide a detailed answer (minimum 10 characters) or record audio." :
          "Please record your answer before submitting.",
        variant: "destructive"
      });
      return;
    }

    // Validate transcript length only if speech recognition is supported and we have a transcript
    if (speechSupported && transcript.trim() && transcript.trim().length < 10) {
      toast({
        title: "Answer Too Short",
        description: "Please provide a more detailed answer (at least 10 characters).",
        variant: "destructive"
      });
      return;
    }

    // Store the answer - use transcript if available and valid, otherwise indicate audio was recorded
    const currentAnswer = (speechSupported && transcript.trim().length >= 10) ? 
      transcript.trim() : 
      "Audio response recorded";
      
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = currentAnswer;
    setAnswers(newAnswers);

    // Move to next question or complete interview
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      resetForNextQuestion();
    } else {
      completeInterview(newAnswers);
    }
  };

  const resetForNextQuestion = () => {
    setHasRecorded(false);
    setTranscript();
    setQuestionStartTime(Date.now());
    setTimeElapsed(0);
    stopRecording();
  };

  const completeInterview = async (finalAnswers) => {
    try {
      const { user } = await getSession();
      if (!user) {
        navigate('/auth');
        return;
      }

      // Calculate STRICT total score using new evaluation system
      const scores = finalAnswers.map((answer, index) => 
        evaluateAnswer(answer, questions[index]?.question_text || "")
      );
      const averageAnswerScore = scores.length > 0 ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
      
      // Use comprehensive interview evaluation with strict gaze penalty
      const evaluationResult = evaluateInterview(finalAnswers, gazeWarnings, questions.length);
      const totalScore = evaluationResult.overallScore;
      
      console.log('STRICT Interview Evaluation:', {
        averageAnswerScore,
        gazeWarnings,
        totalScore,
        evaluationResult
      });
      
      // Stop the interview-wide recording and wait for blob, then upload
      if (isInterviewRecording) {
        stopVideoRecording();
      }
      const waitForBlob = async (timeoutMs = 7000) => {
        const start = Date.now();
        return new Promise((resolve) => {
          const interval = setInterval(() => {
            if (recordedBlob || Date.now() - start > timeoutMs) {
              clearInterval(interval);
              resolve();
            }
          }, 200);
        });
      };
      await waitForBlob();

      let videoPath = null;
      try {
        videoPath = await uploadRecording(user?.id || null, null);
      } catch (e) {
        console.error('Upload failed:', e);
      }

      // Create interview record via backend
      const interview = await apiPost('/api/interviews', {
        score: totalScore,
        gaze_warnings: gazeWarnings,
        completion_time: Math.round((Date.now() - questionStartTime) / 1000),
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        status: 'completed',
        job_role: questions[0]?.job_role || 'unknown',
        video_recording_url: videoPath
      });

      // Save answers
      if (interview) {
        const payload = finalAnswers
          .map((answer, index) => questions[index] ? ({
            question_id: questions[index].id,
            answer_text: answer,
            ai_score: scores[index],
            ai_feedback: "Answer evaluated successfully"
          }) : null)
          .filter(Boolean);
        if (payload.length) {
          await apiPost(`/api/interviews/${interview.id}/answers`, payload);
        }
      }
      
      setIsInterviewRecording(false);
      
      // Store STRICT evaluation results for completion page
      localStorage.setItem('interviewScore', totalScore.toString());
      localStorage.setItem('gazeWarnings', gazeWarnings.toString());
      localStorage.setItem('evaluationResult', JSON.stringify(evaluationResult));
      localStorage.setItem('answeredQuestions', finalAnswers.length.toString());
      
      console.log('STRICT Evaluation stored:', {
        score: totalScore,
        warnings: gazeWarnings,
        evaluation: evaluationResult
      });
      
      // Navigate to completion page
      navigate('/interview-complete', { 
        state: { 
          score: totalScore,
          answers: finalAnswers,
          gazeWarnings: gazeWarnings,
          evaluation: evaluationResult
        } 
      });
      
    } catch (error) {
      console.error('Error completing interview:', error);
      toast({
        title: "Error",
        description: "There was an error saving your interview. Please try again.",
        variant: "destructive"
      });
    }
  };

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-background/95 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading interview questions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-background/95 p-4">
      {/* Global Recording Banner */}
      {isInterviewRecording && (
        <div className="fixed top-0 inset-x-0 z-50">
          <div className="mx-auto max-w-6xl">
            <div className="m-2 rounded-md bg-red-600 text-white px-4 py-2 shadow-lg flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="inline-block w-2 h-2 bg-white rounded-full animate-pulse"></span>
                <span className="font-medium">Interview recording is active</span>
              </div>
              <span className="text-xs opacity-90">Your camera and microphone are being recorded</span>
            </div>
          </div>
        </div>
      )}
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">AI Interview Assessment</h1>
          <p className="text-muted-foreground">Answer the questions naturally and maintain eye contact with the camera</p>
        </div>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex justify-between text-sm mb-2">
            <span>Question Progress</span>
            <span>{currentQuestion + 1} of {questions.length}</span>
          </div>
          <Progress value={((currentQuestion + 1) / questions.length) * 100} className="h-2" />
        </div>

        {/* Question Card */}
        <Card className="mb-6 p-6 bg-card/50 backdrop-blur">
          {/* Start Interview control */}
          {!isInterviewRecording && (
            <div className="mb-4">
              <Button 
                onClick={startInterview}
                className="w-full bg-accent hover:bg-accent/90"
                disabled={!cameraReady || !micReady}
              >
                Start Interview (begins full video recording)
              </Button>
            </div>
          )}
          <div className="flex justify-between items-start mb-4">
            <h2 className="text-xl font-semibold flex-1">
              Question {currentQuestion + 1}: {questions[currentQuestion]?.question_text}
            </h2>
            <div className="flex items-center space-x-2 text-sm text-muted-foreground ml-4">
              <Clock className="w-4 h-4" />
              <span>
                {Math.floor(timeElapsed / 1000)}s
                {timeElapsed >= 10000 ? ' ✓' : ` (${Math.ceil((10000 - timeElapsed) / 1000)}s required)`}
              </span>
            </div>
          </div>

          {/* Media and Controls */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Video Feed */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Video Monitor</h3>
              <div className="relative bg-muted rounded-lg overflow-hidden aspect-video">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {isLookingAway && (
                  <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center">
                    <div className="bg-destructive text-destructive-foreground px-4 py-2 rounded-lg flex items-center space-x-2">
                      <AlertTriangle className="w-5 h-5" />
                      <span>
                        {faceConfidence === 0 ? 'Face not detected' : 'Please look at the camera'}
                      </span>
                    </div>
                  </div>
                )}
                
                {/* Face Detection Status Overlay */}
                {!isModelLoaded && (
                  <div className="absolute top-4 right-4 bg-blue-500/90 text-white px-3 py-1 rounded-lg text-sm">
                    Loading AI Model...
                  </div>
                )}
                
                {isModelLoaded && faceConfidence > 0 && (
                  <div className="absolute top-4 right-4 bg-green-500/90 text-white px-3 py-1 rounded-lg text-sm">
                    Face: {Math.round(faceConfidence * 100)}%
                  </div>
                )}
                <div className="absolute bottom-4 left-4 flex items-center space-x-2">
                  {(isInterviewRecording || isAnswerRecording) && (
                    <div className="flex items-center space-x-2 bg-destructive/90 text-destructive-foreground px-3 py-1 rounded-full">
                      <div className="w-2 h-2 bg-destructive-foreground rounded-full animate-pulse" />
                      <span className="text-sm">{isInterviewRecording ? 'Recording (Interview)' : 'Recording'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Enhanced Status Indicators */}
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <Camera className={`w-4 h-4 ${cameraReady ? 'text-accent' : 'text-destructive'}`} />
                      <span>Camera</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Mic className={`w-4 h-4 ${micReady ? 'text-accent' : 'text-destructive'}`} />
                      <span>Microphone</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Eye className={`w-4 h-4 ${isLookingAway ? 'text-destructive' : 'text-accent'}`} />
                    <span>Gaze Warnings: {gazeWarnings}</span>
                  </div>
                </div>
                
                {/* AI Face Detection Status */}
                <div className="flex justify-between items-center text-xs bg-muted/50 rounded p-2">
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-1">
                      <div className={`w-2 h-2 rounded-full ${isModelLoaded ? 'bg-green-500' : 'bg-yellow-500'}`} />
                      <span>AI Model: {isModelLoaded ? 'Ready' : 'Loading...'}</span>
                    </div>
                    {faceConfidence > 0 && (
                      <div className="flex items-center space-x-1">
                        <span>Face Confidence: {Math.round(faceConfidence * 100)}%</span>
                      </div>
                    )}
                  </div>
                  {performanceMetrics.detections > 0 && (
                    <div className="text-muted-foreground">
                      Avg: {Math.round(performanceMetrics.avgTime)}ms
                    </div>
                  )}
                </div>
                
                {/* Gaze Direction Indicator */}
                {gazeDirection && (Math.abs(gazeDirection.x) > 0.1 || Math.abs(gazeDirection.y) > 0.1) && (
                  <div className="flex items-center justify-center text-xs text-muted-foreground">
                    <span>
                      Gaze: {gazeDirection.x > 0.2 ? '→' : gazeDirection.x < -0.2 ? '←' : ''}
                      {gazeDirection.y > 0.2 ? '↓' : gazeDirection.y < -0.2 ? '↑' : ''}
                      {Math.abs(gazeDirection.x) <= 0.2 && Math.abs(gazeDirection.y) <= 0.2 ? '👁️ Centered' : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="space-y-6">
              <div className="flex space-x-4">
                {!isAnswerRecording ? (
                  <Button 
                    onClick={startRecording}
                    className="flex-1 bg-accent hover:bg-accent/90"
                    disabled={!cameraReady || !micReady || !isInterviewRecording}
                  >
                    <Mic className="w-4 h-4 mr-2" />
                    Start Answer
                  </Button>
                ) : (
                  <Button 
                    onClick={stopRecording}
                    variant="outline"
                    className="flex-1"
                  >
                    <MicOff className="w-4 h-4 mr-2" />
                    Stop Recording
                  </Button>
                )}
                
                <Button 
                  onClick={submitAnswer}
                  className="flex-1 bg-gradient-primary hover:opacity-90"
                  disabled={
                    isAnswerRecording || 
                    timeElapsed < 10000 ||
                    (speechSupported ? 
                      (!hasRecorded && transcript.trim().length < 10) : 
                      false
                    )
                  }
                >
                  {currentQuestion < questions.length - 1 ? 'Submit & Next' : 'Submit & Complete'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>

              {/* Transcript Display */}
              {speechSupported && transcript && (
                <Card className="p-4 bg-muted/50">
                  <h4 className="font-semibold mb-2 text-sm">Live Transcript:</h4>
                  <p className="text-sm text-muted-foreground italic">{transcript}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Characters: {transcript.length}/10 minimum {transcript.length >= 10 ? '✓' : ''}
                  </p>
                </Card>
              )}
              
              {/* Recording Status for Non-Speech Recognition */}
              {!speechSupported && hasRecorded && (
                <Card className="p-4 bg-accent/10 border-accent/20">
                  <div className="flex items-center space-x-2 text-accent">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-sm font-medium">Audio answer recorded successfully</span>
                  </div>
                </Card>
              )}
              
              {/* Status indicator for speech recognition browsers */}
              {speechSupported && !isAnswerRecording && (
                <Card className="p-3 bg-muted/30">
                  <div className="flex items-center justify-between text-sm">
                    <span>Answer Status:</span>
                    <div className="flex items-center space-x-2">
                      {transcript.trim().length >= 10 ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-accent" />
                          <span className="text-accent">Ready to submit</span>
                        </>
                      ) : hasRecorded ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-primary" />
                          <span className="text-primary">Audio recorded</span>
                        </>
                      ) : (
                        <>
                          <div className="w-4 h-4 border-2 border-muted-foreground rounded-full" />
                          <span className="text-muted-foreground">Not ready</span>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              )}

              {/* Instructions */}
              <Card className="p-4 bg-muted">
                <h4 className="font-semibold mb-2 flex items-center">
                  <CheckCircle className="w-4 h-4 mr-2 text-accent" />
                  Instructions
                </h4>
                <ul className="text-sm space-y-1 text-muted-foreground">
                  <li>• Look directly at the camera while answering</li>
                  <li>• Speak clearly and at a normal pace</li>
                  <li>• Spend at least 10 seconds per question</li>
                  <li>• Provide detailed answers (minimum 10 characters)</li>
                  {speechSupported && <li>• Your speech is automatically transcribed</li>}
                  {!speechSupported && <li>• Speech recognition not available in this browser</li>}
                </ul>
              </Card>
              
              {/* Face Detection Debug Component */}
              <FaceDetectionDebug
                isLookingAway={isLookingAway}
                gazeWarnings={gazeWarnings}
                faceConfidence={faceConfidence}
                gazeDirection={gazeDirection}
                isModelLoaded={isModelLoaded}
                performanceMetrics={performanceMetrics}
                resetDetection={resetDetection}
                lenientMode={lenientMode}
                setLenientMode={setLenientMode}
              />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Interview;