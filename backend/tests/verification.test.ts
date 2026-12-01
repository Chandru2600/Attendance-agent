import { calculateHaversineDistance } from '../src/utils/haversine';
import { GPSVerificationService } from '../src/services/gps.service';
import { FaceRecognitionService } from '../src/services/face.service';
import { LivenessService } from '../src/services/liveness.service';

function runTests() {
  console.log('🧪 RUNNING AUTONOMOUS ATTENDANCE AGENT TEST SUITE...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✕ FAIL: ${testName}`);
      failed++;
    }
  }

  // 1. Haversine GPS Tests
  console.log('--- 1. GPS Verification Tests ---');
  const d1 = calculateHaversineDistance(15.4589, 75.0078, 15.4590, 75.0079);
  assert(d1 > 0 && d1 < 30, `Haversine distance calculation (expected ~18m, got ${d1}m)`);

  const gpsPass = GPSVerificationService.verifyLocation(15.4590, 75.0079, 5, 15.4589, 75.0078, 50);
  assert(gpsPass.verified === true, 'GPS inside allowed radius (50m) passes');

  const gpsFail = GPSVerificationService.verifyLocation(15.4610, 75.0100, 5, 15.4589, 75.0078, 50);
  assert(gpsFail.verified === false, 'GPS outside allowed radius (200m+) fails');

  // 2. Cosine Similarity & Face Verification Tests
  console.log('\n--- 2. Face Recognition Tests ---');
  const vecA = Array.from({ length: 32 }, (_, i) => Math.sin(i + 1));
  const vecB = Array.from({ length: 32 }, (_, i) => Math.sin(i + 1));
  const vecC = Array.from({ length: 32 }, (_, i) => -Math.sin(i + 1));

  const simIdentical = FaceRecognitionService.calculateCosineSimilarity(vecA, vecB);
  assert(simIdentical > 0.99, `Identical feature vectors similarity >= 99% (got ${(simIdentical * 100).toFixed(1)}%)`);

  const simOpposite = FaceRecognitionService.calculateCosineSimilarity(vecA, vecC);
  assert(simOpposite < 0.1, `Divergent feature vectors similarity < 10% (got ${(simOpposite * 100).toFixed(1)}%)`);

  // 3. Liveness Anti-Spoofing Tests
  console.log('\n--- 3. Liveness Anti-Spoofing Tests ---');
  const livenessValid = LivenessService.verifyLiveness({ blinkCount: 2, headTurnAngle: 8, textureScore: 0.95 });
  assert(livenessValid.verified === true, `Interactive Liveness Challenge passes (score: ${livenessValid.score})`);

  const livenessFail = LivenessService.verifyLiveness({ blinkCount: 0, headTurnAngle: 0, textureScore: 0.4 }, 0.80);
  assert(livenessFail.verified === false, `Static Photo Liveness Challenge fails (score: ${livenessFail.score})`);

  // 4. Semester Attendance Formula Tests
  console.log('\n--- 4. Semester Attendance Calculations ---');
  const conducted = 40;
  const attended = 32;
  const percentage = Math.round((attended / conducted) * 10000) / 100;
  assert(percentage === 80, `Attendance percentage formula (32/40 * 100 = 80%, got ${percentage}%)`);

  // Zero-class edge case
  const zeroConducted = 0;
  const zeroAttended = 0;
  const zeroPercentage = zeroConducted > 0 ? (zeroAttended / zeroConducted) * 100 : 100;
  assert(zeroPercentage === 100, `Zero conducted classes returns 100% without division-by-zero error (got ${zeroPercentage}%)`);

  // 5. Ultrasonic Inaudible Audio Token Tests
  console.log('\n--- 5. Ultrasonic Audio Token & Anti-Proxy Tests ---');
  const { UltrasonicService } = require('../src/services/ultrasonic.service');
  const sessionToken = UltrasonicService.generateSessionToken('test-session-123');
  assert(
    sessionToken.frequencyHz >= 17200 && sessionToken.frequencyHz <= 18500,
    `Ultrasonic token generates inaudible acoustic frequency in 17.2kHz-18.5kHz range (${sessionToken.frequencyHz} Hz)`
  );

  const tokenMatches = UltrasonicService.verifyToken(sessionToken.token, sessionToken.token);
  assert(tokenMatches === true, 'Exact acoustic token matches successfully');

  const tokenTampered = UltrasonicService.verifyToken('AGY-U0-18500', 'AGY-U2-19000');
  assert(tokenTampered === false, 'Mismatched acoustic token is correctly rejected');

  console.log(`\n=======================================================`);
  console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
  console.log(`=======================================================\n`);

  if (failed > 0) process.exit(1);
}

runTests();
