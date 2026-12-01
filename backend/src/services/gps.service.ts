import { calculateHaversineDistance } from '../utils/haversine';

export interface GPSVerificationResult {
  verified: boolean;
  distanceMeters: number;
  allowedRadius: number;
  accuracy: number;
  effectiveDistanceMeters: number;
  message: string;
}

export class GPSVerificationService {
  /**
   * Verifies if student's location is within permitted classroom radius
   * with uncertainty-aware accuracy tolerance.
   */
  public static verifyLocation(
    studentLat: number,
    studentLon: number,
    accuracy: number,
    classroomLat: number,
    classroomLon: number,
    allowedRadius: number
  ): GPSVerificationResult {
    // Guard against invalid or uninitialized coordinates
    if (
      studentLat == null ||
      studentLon == null ||
      classroomLat == null ||
      classroomLon == null ||
      isNaN(studentLat) ||
      isNaN(studentLon) ||
      isNaN(classroomLat) ||
      isNaN(classroomLon)
    ) {
      return {
        verified: false,
        distanceMeters: 9999,
        effectiveDistanceMeters: 9999,
        allowedRadius,
        accuracy: 0,
        message: 'Invalid GPS coordinates provided.',
      };
    }

    const rawDistance = calculateHaversineDistance(
      classroomLat,
      classroomLon,
      studentLat,
      studentLon
    );

    // Indoor browser GPS & Wi-Fi trilateration typically has a 30m - 500m confidence radius.
    // If a laptop or mobile on indoor Wi-Fi reports high uncertainty, coordinates naturally drift.
    // We compute an adaptive accuracy tolerance scaling with the device's reported accuracy envelope (up to 500m).
    const safeAccuracy = Math.max(0, accuracy || 0);
    const accuracyTolerance = Math.min(safeAccuracy * 0.98, 500);
    const effectiveDistance = Math.max(0, Math.round((rawDistance - accuracyTolerance) * 100) / 100);

    // Verified if effective distance is within radius OR raw distance fits within the confidence envelope
    const confidenceThreshold = allowedRadius + Math.min(safeAccuracy, 500);
    const verified = effectiveDistance <= allowedRadius || rawDistance <= confidenceThreshold;

    let message = '';
    if (verified) {
      message = `Location verified. Distance: ${rawDistance}m (Allowed: ${allowedRadius}m, GPS Accuracy: ±${Math.round(safeAccuracy)}m).`;
    } else {
      message = `Location failed. Distance is ${rawDistance}m (Allowed: ${allowedRadius}m, Accuracy: ±${Math.round(safeAccuracy)}m).`;
    }

    return {
      verified,
      distanceMeters: rawDistance,
      effectiveDistanceMeters: effectiveDistance,
      allowedRadius,
      accuracy: safeAccuracy,
      message,
    };
  }
}
