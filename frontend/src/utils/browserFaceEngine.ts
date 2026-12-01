import * as faceapi from '@vladmandic/face-api';

export interface FaceBiometricResult {
  detected: boolean;
  descriptor?: number[]; // 128-dimensional deep metric embedding vector
  confidence?: number;
  box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  landmarks?: {
    nose: { x: number; y: number };
    leftEye: { x: number; y: number };
    rightEye: { x: number; y: number };
    jaw: { x: number; y: number };
  };
  pose?: {
    yaw: number; // In degrees
    pitch: number;
    isCenter: boolean;
    isLeft: boolean;
    isRight: boolean;
    label: 'CENTER' | 'LEFT' | 'RIGHT' | 'TILTED';
  };
  liveness?: {
    ear: number; // Eye Aspect Ratio
    isBlinking: boolean;
  };
  message?: string;
}

export class BrowserFaceEngine {
  private static modelsLoaded = false;
  private static loadingPromise: Promise<boolean> | null = null;
  private static detectorOptions: faceapi.TinyFaceDetectorOptions | null = null;

  /**
   * Loads the lightweight mobile neural models (~3.5 MB total) once into WebGL / WASM memory.
   */
  public static async loadModels(modelBasePath: string = '/models'): Promise<boolean> {
    if (this.modelsLoaded) return true;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(modelBasePath),
          faceapi.nets.faceLandmark68Net.loadFromUri(modelBasePath),
          faceapi.nets.faceRecognitionNet.loadFromUri(modelBasePath),
        ]);

        this.detectorOptions = new faceapi.TinyFaceDetectorOptions({
          inputSize: 224, // Optimized for 30 FPS mobile browser execution
          scoreThreshold: 0.5,
        });

        this.modelsLoaded = true;
        return true;
      } catch (err: any) {
        console.error('[BrowserFaceEngine] Failed to load neural face models:', err);
        return false;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  public static areModelsLoaded(): boolean {
    return this.modelsLoaded;
  }

  /**
   * Runs local WebGL neural inference directly on the HTML5 Video Element.
   * Extracts face bounding box, 68 dense landmarks, real-time 3D pose, blink EAR, and 128-d deep embedding.
   */
  public static async detectFace(video: HTMLVideoElement): Promise<FaceBiometricResult> {
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      return { detected: false, message: 'Camera feed initializing...' };
    }

    if (!this.modelsLoaded) {
      const ok = await this.loadModels();
      if (!ok) return { detected: false, message: 'Neural biometric models loading...' };
    }

    try {
      const options = this.detectorOptions || new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });
      const detection = await faceapi
        .detectSingleFace(video, options)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        return {
          detected: false,
          message: 'No face detected. Align your face inside the viewfinder.',
        };
      }

      const landmarks = detection.landmarks;
      const positions = landmarks.positions;

      // Extract key landmark coordinates
      const noseTip = positions[30];
      const noseBridge = positions[27];
      const leftEyeOuter = positions[36];
      const rightEyeOuter = positions[45];
      const leftEyeInner = positions[39];
      const rightEyeInner = positions[42];
      const chin = positions[8];

      // Compute 3D Head Pose (Yaw & Pitch) from bilateral landmark asymmetry
      const distNoseToLeftEye = Math.hypot(noseTip.x - leftEyeOuter.x, noseTip.y - leftEyeOuter.y);
      const distNoseToRightEye = Math.hypot(noseTip.x - rightEyeOuter.x, noseTip.y - rightEyeOuter.y);
      const totalEyeSpan = distNoseToLeftEye + distNoseToRightEye || 1;

      // Asymmetry ratio: 0 = centered, positive = turned to user's right, negative = turned to left
      const asymmetry = (distNoseToLeftEye - distNoseToRightEye) / totalEyeSpan;
      const yaw = Math.round(asymmetry * 55);

      // Pitch calculation
      const noseHeight = noseTip.y - noseBridge.y;
      const chinDistance = chin.y - noseTip.y || 1;
      const pitchRatio = (chinDistance - noseHeight) / chinDistance;
      const pitch = Math.round(pitchRatio * 35);

      const isCenter = Math.abs(yaw) <= 8;
      const isRight = yaw > 10;
      const isLeft = yaw < -10;

      let label: 'CENTER' | 'LEFT' | 'RIGHT' | 'TILTED' = 'CENTER';
      if (isRight) label = 'RIGHT';
      else if (isLeft) label = 'LEFT';
      else if (!isCenter) label = 'TILTED';

      // Eye Aspect Ratio (EAR) for blink liveness verification
      const leftEyeTop = positions[37];
      const leftEyeBottom = positions[41];
      const leftEyeHeight = Math.hypot(leftEyeTop.x - leftEyeBottom.x, leftEyeTop.y - leftEyeBottom.y);
      const leftEyeWidth = Math.hypot(leftEyeOuter.x - leftEyeInner.x, leftEyeOuter.y - leftEyeInner.y) || 1;
      const ear = leftEyeHeight / (2 * leftEyeWidth);
      const isBlinking = ear < 0.19;

      const descriptorArray = Array.from(detection.descriptor);

      return {
        detected: true,
        descriptor: descriptorArray,
        confidence: Math.round(detection.detection.score * 100) / 100,
        box: {
          x: Math.round(detection.detection.box.x),
          y: Math.round(detection.detection.box.y),
          width: Math.round(detection.detection.box.width),
          height: Math.round(detection.detection.box.height),
        },
        landmarks: {
          nose: { x: Math.round(noseTip.x), y: Math.round(noseTip.y) },
          leftEye: { x: Math.round(leftEyeOuter.x), y: Math.round(leftEyeOuter.y) },
          rightEye: { x: Math.round(rightEyeOuter.x), y: Math.round(rightEyeOuter.y) },
          jaw: { x: Math.round(chin.x), y: Math.round(chin.y) },
        },
        pose: {
          yaw,
          pitch,
          isCenter,
          isLeft,
          isRight,
          label,
        },
        liveness: {
          ear: Math.round(ear * 100) / 100,
          isBlinking,
        },
        message: isCenter ? '✓ Face centered perfectly' : `Turn face to center (Yaw: ${yaw}°)`,
      };
    } catch (err: any) {
      console.warn('[BrowserFaceEngine] Detection frame error:', err.message);
      return {
        detected: false,
        message: 'Processing face biometrics...',
      };
    }
  }

  /**
   * Computes Euclidean Distance between two 128-d biometric vectors.
   * Standard threshold: d <= 0.50 is genuine same person; d > 0.50 is mismatch.
   */
  public static calculateEuclideanDistance(vecA: number[], vecB: number[]): number {
    if (!vecA || !vecB || vecA.length !== 128 || vecB.length !== 128) return 1.0;
    let sum = 0;
    for (let i = 0; i < 128; i++) {
      const diff = vecA[i] - vecB[i];
      sum += diff * diff;
    }
    return Math.sqrt(sum);
  }

  /**
   * Computes Zero-Mean Normalized Pearson Cosine Correlation between two 128-d vectors.
   * Returns similarity percentage (0.0 to 1.0).
   */
  public static calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!vecA || !vecB || vecA.length !== 128 || vecB.length !== 128) return 0.0;
    const len = 128;
    let sumA = 0, sumB = 0;
    for (let i = 0; i < len; i++) {
      sumA += vecA[i];
      sumB += vecB[i];
    }
    const meanA = sumA / len, meanB = sumB / len;

    let dotProduct = 0, normA = 0, normB = 0;
    for (let i = 0; i < len; i++) {
      const a = vecA[i] - meanA;
      const b = vecB[i] - meanB;
      dotProduct += a * b;
      normA += a * a;
      normB += b * b;
    }

    if (normA === 0 || normB === 0) return 0;
    const correlation = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    return Math.max(0, Math.min(1, correlation));
  }
}
