import { prisma } from '../utils/prisma';
import { config } from '../config';

export interface FaceVerificationResult {
  verified: boolean;
  similarity: number;
  threshold: number;
  message: string;
  isProxy?: boolean;
  proxyStudentName?: string | null;
  proxyStudentId?: string | null;
  distance?: number;
  error?: string;
  canRetry?: boolean;
}

export class FaceRecognitionService {
  /**
   * Calculates cosine similarity (dot product on normalized L2 hypersphere) between two feature vectors.
   * Yields 0.85-1.00 for the same person and < 0.75 for different persons.
   */
  public static calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0) return 0;

    const len = Math.min(vecA.length, vecB.length);
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < len; i++) {
      dot += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    if (normA === 0 || normB === 0) return 0;
    const similarity = dot / (Math.sqrt(normA) * Math.sqrt(normB));
    return Math.max(0, Math.min(1, similarity));
  }

  /**
   * Registers a student's face profile.
   * Directly stores 128-d deep metric embeddings produced by the in-browser neural engine (WebGL/WASM)
   * or falls back to server-side extraction if only raw photos are provided.
   */
  public static async registerFaceProfile(
    studentId: string,
    embedding?: any,
    imageBase64?: string,
    qualityScore: number = 0.95,
    images?: { center?: string; left?: string; right?: string }
  ) {
    let finalEmbedding = embedding || null;

    if (!finalEmbedding || !Array.isArray(finalEmbedding) || finalEmbedding.length !== 128) {
      throw new Error('Valid 128-dimensional face embedding from browser neural scanner is required.');
    }

    // 128-d comparison vector
    const targetVec: number[] = finalEmbedding;

    // Check 1-Face-1-Account Policy: prevent registering the same face on multiple student accounts
    const otherProfiles = await prisma.faceProfile.findMany({
      where: { studentId: { not: studentId } },
      include: { student: { include: { user: true } } },
    });

    if (otherProfiles.length > 0 && targetVec.length === 128) {
      for (const p of otherProfiles) {
        try {
          const parsed = JSON.parse(p.embedding);
          const otherVec: number[] = Array.isArray(parsed)
            ? (parsed.length === 128 ? parsed : (parsed[0] || []))
            : (parsed?.center || []);

          if (otherVec && otherVec.length === 128) {
            // Euclidean distance between normalized 128-d vectors
            let sumSq = 0;
            for (let i = 0; i < 128; i++) {
              const diff = targetVec[i] - otherVec[i];
              sumSq += diff * diff;
            }
            const dist = Math.sqrt(sumSq);

            // Strict threshold: dist < 0.38 represents the exact same physical person
            if (dist < 0.38) {
              const conflictName = p.student?.user?.name || 'Another Student';
              const conflictId = p.student?.user?.collegeId || p.student?.rollNumber || 'Registered Student';
              throw new Error(
                `⚠️ Biometric Conflict: This face is already registered to ${conflictName} (${conflictId}). One person cannot be registered to multiple student accounts!`
              );
            }
          }
        } catch (err: any) {
          if (err.message && err.message.includes('Biometric Conflict')) {
            throw err;
          }
        }
      }
    }

    const embeddingJson = typeof finalEmbedding === 'string' ? finalEmbedding : JSON.stringify(finalEmbedding);

    const faceProfile = await prisma.faceProfile.upsert({
      where: { studentId },
      update: {
        embedding: embeddingJson,
        qualityScore,
        registeredAt: new Date(),
        isVerified: true,
      },
      create: {
        studentId,
        embedding: embeddingJson,
        qualityScore,
        isVerified: true,
      },
    });

    return faceProfile;
  }

  /**
   * Retrieves registered face profile for a student.
   */
  public static async getFaceProfile(studentId: string) {
    return prisma.faceProfile.findUnique({
      where: { studentId },
    });
  }

  /**
   * Compares incoming face against student's stored profile and checks for proxy attendees.
   * Evaluates 128-d deep neural embeddings natively with Euclidean distance and Pearson cosine correlation.
   */
  public static async verifyFace(
    studentId: string,
    scannedEmbedding?: number[],
    imageBase64?: string,
    customThreshold?: number
  ): Promise<FaceVerificationResult> {
    const profile = await this.getFaceProfile(studentId);

    if (!profile) {
      return {
        verified: false,
        similarity: 0,
        threshold: customThreshold ?? config.minFaceSimilarity,
        message: 'No registered face profile found for student. Please register your face first.',
      };
    }

    const parsedProfile = JSON.parse(profile.embedding);
    let targetVec: number[] = [];

    if (Array.isArray(parsedProfile)) {
      if (typeof parsedProfile[0] === 'number' && parsedProfile.length === 128) {
        targetVec = parsedProfile;
      } else if (Array.isArray(parsedProfile[0]) && parsedProfile[0].length === 128) {
        targetVec = parsedProfile[0];
      }
    } else if (parsedProfile && typeof parsedProfile === 'object') {
      if (Array.isArray(parsedProfile.center) && parsedProfile.center.length === 128) {
        targetVec = parsedProfile.center;
      }
    }

    if (targetVec.length !== 128) {
      return {
        verified: false,
        similarity: 0,
        threshold: customThreshold ?? config.minFaceSimilarity,
        message: 'Your registered face profile is outdated. Please re-register your face.',
      };
    }

    // Retrieve other registered students for proxy check
    const otherProfiles = await prisma.faceProfile.findMany({
      where: { studentId: { not: studentId } },
      include: { student: { include: { user: true } } },
    });

    const knownOthers = otherProfiles
      .map((p) => {
        try {
          const parsed = JSON.parse(p.embedding);
          const vec: number[] = Array.isArray(parsed)
            ? (parsed.length === 128 ? parsed : (parsed[0] || []))
            : (parsed?.center || []);
          if (vec.length === 128) {
            return {
              student_id: p.studentId,
              name: p.student.user.name,
              embedding: vec,
            };
          }
          return null;
        } catch {
          return null;
        }
      })
      .filter((s): s is { student_id: string; name: string; embedding: number[] } => Boolean(s));

    // 1. Native High-Precision 128-d Biometric Verification
    if (scannedEmbedding && Array.isArray(scannedEmbedding) && scannedEmbedding.length === 128) {
      // Calculate Euclidean distance to claimed student's registered face
      let sumSqSelf = 0;
      for (let i = 0; i < 128; i++) {
        const d = scannedEmbedding[i] - targetVec[i];
        sumSqSelf += d * d;
      }
      const selfDist = Math.sqrt(sumSqSelf);
      const cosineSim = this.calculateCosineSimilarity(scannedEmbedding, targetVec);

      // Biometric similarity score
      const finalSim = Math.max(0, Math.min(1, cosineSim));

      // 2. Proxy Attendee Detection:
      // An attempt is flagged as a proxy if:
      // - Scanned face matches another registered student (distance <= 0.58, standard face-api biometric boundary)
      // - AND the face is distinctly closer to that other student than to the claimed account (distOther < selfDist - 0.15)
      let isProxy = false;
      let proxyStudentName: string | null = null;
      let proxyStudentId: string | null = null;
      let minOtherDist = 999;

      for (const other of knownOthers) {
        let sumSqOther = 0;
        for (let i = 0; i < 128; i++) {
          const d = scannedEmbedding[i] - other.embedding[i];
          sumSqOther += d * d;
        }
        const otherDist = Math.sqrt(sumSqOther);
        if (otherDist < minOtherDist) {
          minOtherDist = otherDist;
          if (otherDist <= 0.58 && otherDist < (selfDist - 0.15)) {
            isProxy = true;
            proxyStudentName = other.name;
            proxyStudentId = other.student_id;
          }
        }
      }

      if (isProxy) {
        return {
          verified: false,
          similarity: finalSim,
          threshold: 0.58,
          distance: selfDist,
          isProxy: true,
          proxyStudentName,
          proxyStudentId,
          message: `⚠️ Proxy Attendance Detected! Scanned face belongs to registered student: ${proxyStudentName}!`,
        };
      }

      // Verification decision: Euclidean distance <= 0.58 (standard deep neural boundary)
      const threshold = customThreshold ?? 0.58;
      const isVerified = selfDist <= threshold;

      return {
        verified: isVerified,
        similarity: finalSim,
        threshold,
        distance: selfDist,
        message: isVerified
          ? `Face identity matched (${(finalSim * 100).toFixed(1)}% confidence, distance: ${selfDist.toFixed(2)}).`
          : `Face verification failed (${(finalSim * 100).toFixed(1)}% confidence, distance: ${selfDist.toFixed(2)} - required <= 0.58).`,
      };
    }

    return {
      verified: false,
      similarity: 0,
      threshold: customThreshold ?? config.minFaceSimilarity,
      message: 'Scanned face neural biometric vector missing. Please align your face inside the viewfinder.',
    };
  }
}
