# Autonomous Attendance Agent (SDMCET)

> **Tagline**: **SMART • SECURE • RELIABLE**

An AI-powered, multi-layer attendance verification and semester-long management platform built for **SDMCET** across all departments, semesters, and sections to eliminate proxy attendance.

---

## 🌟 Architecture & System Overview

The system uses a **Multi-Layer Deterministic Verification Engine** to verify student presence before marking attendance:

```mermaid
flowchart TD
    A[Teacher Starts Attendance Session] --> B[Active Session & Time Window Check]
    B --> C[Progressive Satellite GPS Geofence - Haversine]
    C --> D[128-D In-Browser Face Recognition - Cosine Similarity]
    D --> E[3D Liveness & P3 Chromatic Flash Reflection]
    E --> F[Class-Bound Ultrasonic Acoustic Beacon - 17.2 to 18.2 kHz]
    F --> G[Composite Uniqueness Enforcement]
    G -->|All Checks Pass| H[Attendance = PRESENT]
    G -->|Acoustic Muffled| I[PENDING_APPROVAL -> Teacher 1-Tap Approve]
    G -->|Any Check Fails| J[Attendance = REJECTED / Audit Logged]
```

---

## 🚀 Implemented Features

1. **Multi-Layer Anti-Proxy Verification Engine**:
   - **Session & Enrollment Check**: Enforces active session time windows and department/semester/section enrollment.
   - **Progressive Satellite GPS**: Multi-sample `watchPosition` GNSS lock with uncertainty-aware Haversine geofencing.
   - **128-D Edge Face Recognition**: Client-side `@vladmandic/face-api` (WebGL/WASM) extraction and server-side Cosine Similarity matching ($\ge 70\%$).
   - **Liveness Anti-Spoofing**: Blink detection (EAR), head pose rotation, and **P3 Chromatic Flash Reflection** to block 2D photo/screen replays.
   - **Inaudible Ultrasonic Beacon**: Teacher browser emits a session-bound $17.2\text{ kHz} - 18.2\text{ kHz}$ tone; student device detects it via 4096-bin FFT (cannot penetrate walls or pass over VoIP/WhatsApp calls).
   - **1-Tap Acoustic Approval Fallback**: Students passing Face + GPS with muffled microphones enter `PENDING_APPROVAL` for instant 1-tap teacher confirmation.
   - **Duplicate Prevention**: Atomic concurrency lock + composite `UNIQUE(studentId, sessionId)` database constraint.

2. **SDMCET Multi-Department & Multi-Section Support**:
   - Supports **CSE, AIML, ISE, ECE (Sections A & B), EEE, ME (Sections A & B), Civil, Chemical, and MBA**.
   - Auto-detects student department from VTU/SDMCET USNs (e.g., `2SD23AI013`, `2SD23ME045`) and auto-enrolls students into their class and semester subjects.
   - Auto-generates sequential institutional Faculty IDs (`FAC-<DEPT>-001`).

3. **Account Security & Management**:
   - Case-insensitive USN/Faculty ID login, show/hide password toggle, public **Reset Password**, authenticated **Change Password**, and **Delete Profile** with cascading cleanup.

4. **Teacher Command Dashboard & Real-Time Radar**:
   - Cascading Department → Class/Section → Subject selector with inline **Add Subject** support.
   - Real-time **Socket.io** live attendance feed, KPI counters, Recharts analytics, and PDF/CSV export.

5. **Student Portal**:
   - Guided 4-step verification wizard, biometric face registration, Bunk Calculator, Subject Eligibility Matrix, and 3D interactive visualizations.

6. **AI Attendance Assistant & Notification Dispatcher**:
   - Google Gemini-powered natural language assistant for querying defaulters ($< 75\%$), daily summaries, and student compliance.
   - Multi-channel WhatsApp / Email / SMS defaulter alert dispatcher.

---

## 🛠️ Local Setup

### Prerequisites
- Node.js `v18+`
- PostgreSQL database (e.g., [Neon](https://neon.tech))

### 1. Backend Setup
```bash
cd backend
npm install
# Configure backend/.env with DATABASE_URL, JWT_SECRET, and optional GEMINI_API_KEY
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```
*Backend runs on `http://localhost:5000` (Health check: `GET /health`)*

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
*Frontend runs on `http://localhost:3000`*

### 3. Run Test Suite
```bash
cd backend
npm test
```

---

## 🌐 Online Deployment (Neon + Render + Vercel)

1. **Database (Neon PostgreSQL)**:
   - Provision a PostgreSQL database and run `npx prisma db push` against it.
2. **Backend (Render)**:
   - Deploy `backend/` using [`render.yaml`](render.yaml) (`npm install && npx prisma generate && npm run build`, start with `npm start`).
   - Set `DATABASE_URL`, `JWT_SECRET`, and `GEMINI_API_KEY` in Render environment variables.
3. **Frontend (Vercel)**:
   - Deploy `frontend/` (`npm run build`, output directory `dist`).
   - Set `VITE_BACKEND_URL` to your Render backend URL (e.g., `https://attendance-agent-backend.onrender.com`).
