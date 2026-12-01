import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  jwtSecret: process.env.JWT_SECRET || 'autonomous_attendance_agent_super_secret_jwt_key_2026',
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  minFaceSimilarity: parseFloat(process.env.MIN_FACE_SIMILARITY || '0.70'),
  minLivenessScore: parseFloat(process.env.MIN_LIVENESS_SCORE || '0.80'),
  lowAttendanceThreshold: parseFloat(process.env.LOW_ATTENDANCE_THRESHOLD || '75.0'),
};
