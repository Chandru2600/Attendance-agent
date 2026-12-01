export interface UltrasonicConfig {
  baseFrequencyHz: number;
  stepHz: number;
  validFrequencies: number[];
}

export class UltrasonicService {
  public static readonly BASE_FREQ = 17200; // 17.2 kHz (inaudible to adults, compatible with smartphone mic ADCs)
  public static readonly STEP_HZ = 250;    // 250 Hz step
  public static readonly SLOTS = 5;        // 17.2, 17.45, 17.7, 17.95, 18.2 kHz

  /**
   * Generates a deterministic or session-bound ultrasonic token.
   * Maps to an inaudible frequency between 17.2 kHz and 18.2 kHz.
   */
  public static generateSessionToken(sessionId: string): { token: string; frequencyHz: number; slot: number } {
    // Generate a slot index (0 to 4) deterministically from sessionId hash
    let hash = 0;
    for (let i = 0; i < sessionId.length; i++) {
      hash = (hash * 31 + sessionId.charCodeAt(i)) >>> 0;
    }
    const slot = hash % this.SLOTS;
    const frequencyHz = this.BASE_FREQ + slot * this.STEP_HZ;
    const token = `AGY-U${slot}-${frequencyHz}`;

    return { token, frequencyHz, slot };
  }

  /**
   * Verifies if the student-reported acoustic token matches the session token.
   */
  public static verifyToken(
    reportedToken: string | undefined | null,
    expectedToken: string | undefined | null
  ): boolean {
    if (!reportedToken || !expectedToken) return false;
    return reportedToken.trim().toUpperCase() === expectedToken.trim().toUpperCase();
  }
}
