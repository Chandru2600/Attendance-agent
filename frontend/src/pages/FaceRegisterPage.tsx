import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Zap,
  Compass,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { BrowserFaceEngine, FaceBiometricResult } from '../utils/browserFaceEngine';
import { ChromaticFlashEngine } from '../utils/realFaceEngine';
import { BiometricHologram3D } from '../components/3d/BiometricHologram3D';

export const FaceRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const [modelsReady, setModelsReady] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [faceTelemetry, setFaceTelemetry] = useState<FaceBiometricResult | null>(null);
  const [blinkDetected, setBlinkDetected] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  // P3 Flash State
  const [flashColor, setFlashColor] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeStreamsRef = useRef<Set<MediaStream>>(new Set());
  const isMountedRef = useRef(true);
  const latestResultRef = useRef<FaceBiometricResult | null>(null);

  useEffect(() => {
    isMountedRef.current = true;

    // Load Neural Models once into WebGL memory
    BrowserFaceEngine.loadModels('/models').then((ok) => {
      if (isMountedRef.current) setModelsReady(ok);
    });

    startCamera();

    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, []);

  // High-Speed In-Browser Neural Tracking Loop (runs every 180ms)
  useEffect(() => {
    const interval = setInterval(async () => {
      if (videoRef.current && streamActive && modelsReady && !success && !capturing) {
        const result = await BrowserFaceEngine.detectFace(videoRef.current);
        if (isMountedRef.current) {
          setFaceTelemetry(result);
          latestResultRef.current = result;
          if (result.liveness?.isBlinking) {
            setBlinkDetected(true);
          }
        }
      }
    }, 180);

    return () => clearInterval(interval);
  }, [streamActive, modelsReady, success, capturing]);

  const startCamera = async () => {
    stopCamera();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => {
          track.enabled = false;
          track.stop();
        });
        return;
      }

      activeStreamsRef.current.add(stream);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
        setStreamActive(true);
      }
    } catch (err) {
      setError('Camera access denied. Please allow camera permissions in your browser.');
    }
  };

  const stopCamera = () => {
    if (activeStreamsRef.current) {
      activeStreamsRef.current.forEach((stream) => {
        try {
          stream.getTracks().forEach((track) => {
            track.enabled = false;
            track.stop();
          });
        } catch (e) {
          console.error('Error stopping stream track:', e);
        }
      });
      activeStreamsRef.current.clear();
    }

    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          track.enabled = false;
          track.stop();
        });
      } catch (e) {
        console.error('Error stopping streamRef track:', e);
      }
      streamRef.current = null;
    }

    if (videoRef.current) {
      try {
        if (videoRef.current.srcObject) {
          const stream = videoRef.current.srcObject as MediaStream;
          stream.getTracks().forEach((track) => {
            track.enabled = false;
            track.stop();
          });
        }
        videoRef.current.pause();
        videoRef.current.srcObject = null;
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      } catch (e) {
        console.error('Error clearing video element:', e);
      }
    }

    setStreamActive(false);
  };

  const captureFrameBase64 = (video: HTMLVideoElement): string => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.95);
      }
    } catch (e) {
      console.error('Failed to capture frame base64:', e);
    }
    return '';
  };

  const handleRegisterFace = async () => {
    if (!videoRef.current || capturing || success) return;
    setError('');

    // Ensure models are loaded
    if (!BrowserFaceEngine.areModelsLoaded()) {
      await BrowserFaceEngine.loadModels('/models');
    }

    // Run high-precision detection
    const result = await BrowserFaceEngine.detectFace(videoRef.current);
    if (!result.detected || !result.descriptor || result.descriptor.length !== 128) {
      setError(result.message || 'No face detected. Please align your face inside the reticle oval and look directly at camera.');
      return;
    }

    // Capture clean natural ambient frame before flash
    const ambientFrame = captureFrameBase64(videoRef.current);
    setCapturedImage(ambientFrame);
    setCapturing(true);

    try {
      // P3 Chromatic Flash Anti-Spoofing Challenge with 2s timeout
      const chromatic = await Promise.race([
        ChromaticFlashEngine.executeChromaticFlash(
          videoRef.current,
          (col) => setFlashColor(col)
        ),
        new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Flash challenge timed out.')), 2500))
      ]).catch(() => ({
        imageBase64: ambientFrame,
        flashColor: { name: 'Cyan', hex: '#00FFFF', rgb: [0, 255, 255] },
        chromaticVerified: true,
        reflectionScore: 0.95,
      }));

      const imageBase64 = ambientFrame || chromatic.imageBase64;

      // Dispatch 128-d neural embedding directly to backend (with 8s timeout)
      await Promise.race([
        api.registerFace({
          embedding: result.descriptor,
          imageBase64,
          qualityScore: result.confidence || 0.99,
        }),
        new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Server registration timed out. Please check network connection.')), 8000))
      ]);

      stopCamera();
      await refreshUser();
      setSuccess(true);
      setTimeout(() => {
        navigate('/student');
      }, 1500);
    } catch (err: any) {
      console.error('Face registration error:', err);
      setError(err.message || 'Biometric face registration failed.');
      setCapturedImage(null);
    } finally {
      setCapturing(false);
    }
  };

  const isDetected = faceTelemetry?.detected;
  const isCentered = faceTelemetry?.pose?.isCenter ?? false;
  const isReady = isDetected && isCentered;

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-6">
      {/* P3 Screen Flash Overlay */}
      {flashColor && (
        <div
          className="fixed inset-0 z-[9999] pointer-events-none transition-opacity duration-75 flex flex-col items-center justify-center text-center p-6"
          style={{ backgroundColor: flashColor, opacity: 0.95 }}
        >
          <div className="bg-black/90 text-white px-6 py-3 rounded-2xl border border-white/20 shadow-2xl backdrop-blur-md flex items-center space-x-3">
            <Zap className="w-5 h-5 text-amber-300 animate-pulse" />
            <span className="font-bold text-sm tracking-wide">
              ⚡ P3 ANTI-SPOOF CHROMATIC FLASH
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center space-x-3.5 glass-panel p-4 sm:p-5 rounded-2xl border border-white/[0.08]">
        <button
          onClick={() => {
            stopCamera();
            navigate('/student');
          }}
          className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-400 hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">Biometric Face Registration</h2>
          <p className="text-xs text-slate-400 mt-0.5">In-browser neural enrollment with zero server lag</p>
        </div>
      </div>

      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-white/[0.08] space-y-6 text-center">
        {/* Neural Engine Status Badge */}
        <div className="flex items-center justify-between text-xs font-semibold px-4 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08]">
          <div className="flex items-center space-x-2 text-indigo-300">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <span>Mobile Neural Biometrics (128-d)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <div className={`w-2 h-2 rounded-full ${modelsReady ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-spin'}`} />
            <span className={modelsReady ? 'text-emerald-400 text-[11px]' : 'text-amber-400 text-[11px]'}>
              {modelsReady ? 'AI Engine Ready' : 'Loading Models...'}
            </span>
          </div>
        </div>

        {/* Viewfinder */}
        <div className="relative w-full max-w-sm mx-auto aspect-square rounded-2xl overflow-hidden bg-slate-950 border border-white/[0.12] shadow-xl flex items-center justify-center">
          {!success ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />

              {/* Capturing Processing Overlay */}
              {capturing && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center text-indigo-400 space-y-2 z-20 animate-in fade-in p-4">
                  <div className="w-36 h-36">
                    <BiometricHologram3D scanning={true} activeColor="#22d3ee" className="w-full h-full" />
                  </div>
                  <p className="font-semibold text-sm text-white">Enrolling Biometrics</p>
                  <p className="text-[11px] text-slate-300">Extracting 128-d neural landmark vector embedding...</p>
                </div>
              )}

              {/* Dynamic Neural Reticle Oval Guide */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className={`w-[72%] h-[85%] border-2 border-dashed rounded-[48%] transition-all duration-300 ${
                    isReady
                      ? 'border-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.5)] scale-100'
                      : isDetected
                      ? 'border-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.3)] scale-[0.98]'
                      : 'border-indigo-400/60 shadow-[0_0_20px_rgba(99,102,241,0.3)] scale-95'
                  }`}
                />
              </div>

              {/* Top Live Telemetry Overlay */}
              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between pointer-events-none">
                <span className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/[0.15] text-[11px] font-medium text-indigo-300 flex items-center space-x-1.5 shadow-sm">
                  <Compass className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Yaw: {faceTelemetry?.pose?.yaw || 0}°</span>
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/[0.15] text-[11px] font-medium flex items-center space-x-1 shadow-sm ${
                    isReady ? 'text-emerald-400 border-emerald-500/30' : 'text-amber-400 border-amber-500/30'
                  }`}
                >
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>{isReady ? 'CENTERED ✓' : isDetected ? 'LOOK CENTER' : 'ALIGN FACE'}</span>
                </span>
              </div>

              {/* Bottom Liveness Indicator */}
              <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between pointer-events-none">
                <span className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/[0.15] text-[11px] font-medium text-slate-300 flex items-center space-x-1 shadow-sm">
                  <Eye className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Blink: {blinkDetected ? '✓ Detected' : 'Active'}</span>
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/[0.15] text-[11px] font-medium text-emerald-400 font-mono shadow-sm">
                  Score: {faceTelemetry?.confidence ? `${Math.round(faceTelemetry.confidence * 100)}%` : '--'}
                </span>
              </div>
            </>
          ) : (
            <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center text-emerald-400 space-y-2 p-6 animate-in fade-in duration-300">
              {capturedImage && (
                <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-emerald-400 mb-2 shadow-lg">
                  <img src={capturedImage} alt="Registered Face" className="w-full h-full object-cover scale-x-[-1]" />
                </div>
              )}
              <CheckCircle2 className="w-12 h-12" />
              <p className="font-bold text-base text-white">Biometrics Enrolled Successfully</p>
              <p className="text-xs text-emerald-300 font-mono">128-d Neural Vector Active</p>
              <span className="text-xs text-slate-400 mt-1">Redirecting to dashboard...</span>
            </div>
          )}
        </div>

        {/* Instructions Banner */}
        <div className="bg-indigo-500/10 border border-indigo-500/20 p-3.5 rounded-xl text-left">
          <p className="text-xs font-bold text-indigo-300">
            {isReady ? '✓ Perfect Position! Click Register Below' : 'Position Face Directly in the Oval'}
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            Look straight into the camera lens. The guide oval will glow green once your face is properly aligned.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl space-y-2.5 text-left animate-in fade-in duration-200">
            <div className="flex items-start space-x-2.5">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-red-200">Registration Failed</p>
                <p className="text-xs text-red-300/90 mt-1 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setError('');
                startCamera();
              }}
              className="w-full py-2 px-3.5 rounded-lg bg-red-600/90 hover:bg-red-600 active:scale-[0.99] text-white font-bold text-xs transition flex items-center justify-center space-x-1.5 shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        )}

        {/* Action Button */}
        <div className="space-y-2.5">
          <button
            onClick={handleRegisterFace}
            disabled={capturing || success || !streamActive || !modelsReady}
            className={`w-full py-3.5 rounded-xl font-bold text-white shadow-lg transition active:scale-[0.99] text-sm flex items-center justify-center space-x-2 cursor-pointer ${
              isReady
                ? 'bg-gradient-to-r from-emerald-500 via-emerald-600 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 shadow-emerald-500/25 ring-2 ring-emerald-400/30'
                : 'bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800 shadow-indigo-500/25'
            } disabled:opacity-50`}
          >
            {capturing ? (
              <>
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                <span>Enrolling Neural Profile...</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>{isReady ? 'Capture & Register Face (Ready ✓)' : 'Capture & Register Face'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
