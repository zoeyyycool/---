import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, GestureRecognizer, DrawingUtils } from '@mediapipe/tasks-vision';
import { useAppStore } from '../store';
import { ViewMode, HandGesture } from '../types';

export const VisionController: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state, dispatch } = useAppStore();
  const [isLoaded, setIsLoaded] = useState(false);
  // Debug state for overlay
  const [debugInfo, setDebugInfo] = useState<{ gesture: string; isPinch: boolean }>({ gesture: 'None', isPinch: false });
  
  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const requestRef = useRef<number | null>(null);
  
  // Create a ref to track the current state to avoid stale closures in the predict loop
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Swipe Tracking Refs
  const lastHandPos = useRef<{x: number, y: number, time: number} | null>(null);
  const swipeCooldown = useRef<number>(0);
  const pinchCooldown = useRef<number>(0);
  const modeChangeCooldown = useRef<number>(0); 

  // Initialize MediaPipe - Run once on mount
  useEffect(() => {
    let isActive = true;

    const init = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm"
        );
        
        if (!isActive) return;

        let recognizer: GestureRecognizer;
        try {
            // Try initializing with GPU delegate
            recognizer = await GestureRecognizer.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
                    delegate: "GPU"
                },
                runningMode: "VIDEO",
                numHands: 1
            });
        } catch (gpuError) {
            console.log("GPU initialization failed, falling back to CPU (XNNPACK). This is normal.");
            if (!isActive) return;
            // Fallback to CPU
            recognizer = await GestureRecognizer.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
                    delegate: "CPU"
                },
                runningMode: "VIDEO",
                numHands: 1
            });
        }

        if (isActive) {
          recognizerRef.current = recognizer;
          setIsLoaded(true);
        } else {
          recognizer.close();
        }
      } catch (error) {
        console.error("Failed to initialize Gesture Recognizer:", error);
      }
    };

    if (!recognizerRef.current) {
        init();
    }

    return () => {
        isActive = false;
        if (recognizerRef.current) {
            recognizerRef.current = null;
        }
    };
  }, []);

  // Manage Webcam Stream and Prediction Loop
  useEffect(() => {
    if (!state.isWebcamEnabled || !isLoaded) {
        if (requestRef.current !== null) {
            cancelAnimationFrame(requestRef.current);
            requestRef.current = null;
        }
        if (videoRef.current && videoRef.current.srcObject) {
            const videoStream = videoRef.current.srcObject as MediaStream;
            videoStream.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
        return;
    }

    let stream: MediaStream | null = null;

    const startWebcam = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // Use onloadeddata to start prediction loop ensuring video is ready
          videoRef.current.onloadeddata = () => {
             predictWebcam();
          };
        }
      } catch (err) {
        console.error("Error accessing webcam:", err);
        dispatch({ type: 'TOGGLE_WEBCAM', payload: false });
      }
    };

    startWebcam();

    return () => {
        if (requestRef.current !== null) {
            cancelAnimationFrame(requestRef.current);
            requestRef.current = null;
        }
        if (stream) stream.getTracks().forEach(track => track.stop());
        if (videoRef.current) {
            videoRef.current.onloadeddata = null;
        }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isWebcamEnabled, isLoaded]);

  const predictWebcam = () => {
    // 1. Validation checks
    const currentState = stateRef.current;
    if (!currentState.isWebcamEnabled) return; 
    if (!videoRef.current || !canvasRef.current || !recognizerRef.current) return;
    
    // 2. Ensure video is playing and has data
    if (videoRef.current.readyState < 2) {
         requestRef.current = requestAnimationFrame(predictWebcam);
         return;
    }

    const nowInMs = Date.now();
    try {
        // 3. Perform Recognition
        const results = recognizerRef.current.recognizeForVideo(videoRef.current, nowInMs);

        // 4. Draw Visuals
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            if (results.landmarks) {
                const drawingUtils = new DrawingUtils(ctx);
                for (const landmarks of results.landmarks) {
                    drawingUtils.drawConnectors(landmarks, GestureRecognizer.HAND_CONNECTIONS, {
                        color: "#00FF00",
                        lineWidth: 1
                    });
                }
            }
        }

        // 5. Logic Processing
        let detectedGesture = HandGesture.NONE;
        let normalizedGesture = "";
        let isPinch = false;
        let landmarks = null;

        if (results.landmarks && results.landmarks.length > 0) {
            landmarks = results.landmarks[0];
            const thumbTip = landmarks[4];
            const indexTip = landmarks[8];
            
            // Pinch Detection (Independent of classifier)
            const distance = Math.hypot(indexTip.x - thumbTip.x, indexTip.y - thumbTip.y);
            isPinch = distance < 0.08; 

            // Swipe Detection
            detectSwipe(indexTip, nowInMs);
        }

        // Gesture Classification
        if (results.gestures.length > 0) {
            const topGesture = results.gestures[0][0];
            const rawName = topGesture.categoryName;
            const score = topGesture.score;

            if (score > 0.3) {
                detectedGesture = rawName as HandGesture;
                normalizedGesture = rawName.toLowerCase().replace(/_/g, '');
                
                if (detectedGesture !== HandGesture.NONE) {
                    dispatch({ type: 'SET_GESTURE', payload: detectedGesture });
                }
            } else {
                 dispatch({ type: 'SET_GESTURE', payload: HandGesture.NONE });
            }
        }

        setDebugInfo({ 
            gesture: detectedGesture === HandGesture.NONE ? (isPinch ? "Pinch" : "None") : detectedGesture,
            isPinch 
        });

        handleGestureLogic(normalizedGesture, detectedGesture, landmarks, isPinch, nowInMs, currentState);

    } catch (e) {
        console.warn("Recognition loop error", e);
    }

    // 6. Loop
    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  const detectSwipe = (indexTip: {x: number, y: number}, time: number) => {
    if (time < swipeCooldown.current) return;

    if (!lastHandPos.current) {
        lastHandPos.current = { x: indexTip.x, y: indexTip.y, time };
        return;
    }

    const dt = time - lastHandPos.current.time;
    if (dt > 100) {
        const dx = indexTip.x - lastHandPos.current.x;
        const dy = indexTip.y - lastHandPos.current.y;
        
        const THRESHOLD = 0.15; 

        let triggered = false;

        // Note: Camera is mirrored, so left is right
        if (Math.abs(dx) > THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
            if (dx > 0) {
                dispatch({ type: 'ROTATE_SCENE', payload: { x: 0, y: 0.8 } }); 
            } else {
                dispatch({ type: 'ROTATE_SCENE', payload: { x: 0, y: -0.8 } }); 
            }
            triggered = true;
        }
        else if (Math.abs(dy) > THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
             if (dy > 0) {
                 dispatch({ type: 'ROTATE_SCENE', payload: { x: 0.5, y: 0 } }); 
             } else {
                 dispatch({ type: 'ROTATE_SCENE', payload: { x: -0.5, y: 0 } });
             }
             triggered = true;
        }

        if (triggered) {
            swipeCooldown.current = time + 600; 
            lastHandPos.current = null; 
        } else {
            lastHandPos.current = { x: indexTip.x, y: indexTip.y, time };
        }
    }
  };

  const handleGestureLogic = (
      normalizedGesture: string,
      rawGesture: HandGesture,
      landmarks: any,
      isPinch: boolean, 
      time: number, 
      currentState: any
  ) => {
    if (time < modeChangeCooldown.current) return;

    // Fist OR Pointing Up -> Restore Tree
    const isRestoreGesture = 
        normalizedGesture === 'closedfist' || 
        normalizedGesture === 'fist' || 
        rawGesture === HandGesture.CLOSED_FIST ||
        normalizedGesture === 'pointingup' || 
        rawGesture === HandGesture.POINTING_UP;

    if (isRestoreGesture) {
        if (currentState.mode !== ViewMode.TREE) {
            dispatch({ type: 'SET_MODE', payload: ViewMode.TREE });
            modeChangeCooldown.current = time + 1500;
        }
        return;
    }

    // Palm -> Scatter
    if (normalizedGesture === 'openpalm' || rawGesture === HandGesture.OPEN_PALM) {
      if (currentState.mode === ViewMode.TREE) {
         dispatch({ type: 'SET_MODE', payload: ViewMode.SCATTER });
         modeChangeCooldown.current = time + 1000;
      } else if (currentState.mode === ViewMode.FOCUS) {
         // Exiting focus mode via Palm
         dispatch({ type: 'FOCUS_PHOTO', payload: null });
         modeChangeCooldown.current = time + 1000;
      }
      return;
    }

    // Hand Parallax (Scatter)
    if (currentState.mode === ViewMode.SCATTER && landmarks) {
       const x = landmarks[8].x; 
       const y = landmarks[8].y;
       
       // Reduce sensitivity significantly (from 2.0 to 0.4) 
       // This ensures the camera parallax is subtle and doesn't feel like the scene is speeding away
       const sensitivity = 0.4;
       
       const rotX = (y - 0.5) * sensitivity; 
       const rotY = (x - 0.5) * sensitivity;
       
       dispatch({ type: 'UPDATE_CAMERA_ROTATION', payload: { x: rotX, y: rotY } });
    }

    // Pinch -> Focus
    if (isPinch && time > pinchCooldown.current) {
         if (currentState.mode === ViewMode.SCATTER && currentState.photos.length > 0) {
             const randomIndex = Math.floor(Math.random() * currentState.photos.length);
             dispatch({ type: 'FOCUS_PHOTO', payload: currentState.photos[randomIndex].id });
             pinchCooldown.current = time + 1500;
         }
    }
  };

  return (
    <div className={`fixed bottom-4 right-4 z-50 border-2 border-green-500 rounded-lg overflow-hidden transition-opacity duration-300 ${state.isWebcamEnabled ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      <div className="relative w-48 h-36 bg-black">
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover transform -scale-x-100" autoPlay playsInline muted />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full transform -scale-x-100" width={192} height={144} />
        
        <div className="absolute top-0 left-0 bg-black/60 text-[10px] text-white p-1 pointer-events-none w-full">
            <div>Gesture: <span className="font-bold text-yellow-300">{debugInfo.gesture}</span></div>
            <div>Pinch: <span className={`font-bold ${debugInfo.isPinch ? 'text-green-400' : 'text-gray-400'}`}>{debugInfo.isPinch ? 'YES' : 'NO'}</span></div>
        </div>
      </div>
    </div>
  );
};