import { User, AttendanceSession, VerificationResponse, StudentSemesterSummary } from '../types';

const API_BASE = import.meta.env.VITE_BACKEND_URL
  ? `${import.meta.env.VITE_BACKEND_URL.replace(/\/$/, '')}/api`
  : '/api';

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('agent_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

const CACHE_PREFIX = 'attendai_cache_';

async function request(url: string, options: RequestInit = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = `${CACHE_PREFIX}${url}`;

  // If known offline and this is a GET query, attempt instant local cache hit
  if (!navigator.onLine && method === 'GET') {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (cachedRaw) {
      try {
        const cached = JSON.parse(cachedRaw);
        window.dispatchEvent(
          new CustomEvent('attendai:cached_data', {
            detail: { url, timestamp: cached.timestamp, offline: true },
          })
        );
        return cached.data;
      } catch {
        // Fall through to fetch attempt if parse fails
      }
    }
  }

  const headers = {
    ...getAuthHeaders(),
    ...(options.headers as Record<string, string>),
  };

  try {
    const response = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg = data.message || data.error || 'API Request failed';
      const err: any = new Error(errorMsg);
      err.data = data;
      throw err;
    }

    // Cache successful GET responses in localStorage for offline availability
    if (method === 'GET') {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data }));
      } catch (storageErr) {
        // Ignore quota errors silently
      }
    }

    return data;
  } catch (error: any) {
    // If request failed due to network / offline condition on a GET request, check cache
    if (method === 'GET') {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        try {
          const cached = JSON.parse(cachedRaw);
          window.dispatchEvent(
            new CustomEvent('attendai:cached_data', {
              detail: { url, timestamp: cached.timestamp, offline: true },
            })
          );
          return cached.data;
        } catch {
          // Parse error, rethrow original error
        }
      }
    }

    throw error;
  }
}

export const api = {
  // Auth
  login: (data: any) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data: any) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (data: { emailOrCollegeId: string; verifyName: string; newPassword: string }) =>
    request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    request('/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
  me: () => request('/auth/me'),
  updateProfile: (data: any) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),
  deleteProfile: () => request('/auth/profile', { method: 'DELETE' }),

  // Meta
  getMeta: () => request('/meta'),
  createSubject: (data: { code: string; name: string; department: string; semesterNumber: number }) =>
    request('/meta/subjects', { method: 'POST', body: JSON.stringify(data) }),

  // Sessions
  createSession: (data: any) => request('/attendance/sessions', { method: 'POST', body: JSON.stringify(data) }),
  getActiveSessions: () => request('/attendance/sessions/active'),
  endSession: (id: string) => request(`/attendance/sessions/${id}/end`, { method: 'POST' }),
  getSessionLiveView: (sessionId: string) => request(`/attendance/session/${sessionId}`),
  approveAttendance: (sessionId: string, studentId: string) =>
    request(`/attendance/sessions/${sessionId}/approve/${studentId}`, { method: 'POST' }),
  approveAllPendingAttendance: (sessionId: string) =>
    request(`/attendance/sessions/${sessionId}/approve-all`, { method: 'POST' }),
  rejectAttendance: (sessionId: string, studentId: string) =>
    request(`/attendance/sessions/${sessionId}/reject/${studentId}`, { method: 'POST' }),

  registerFace: (payload: any, qualityScore = 0.98) => {
    const body = Array.isArray(payload)
      ? { embedding: payload, qualityScore }
      : { ...payload, qualityScore: payload.qualityScore || qualityScore };
    return request('/face/register', { method: 'POST', body: JSON.stringify(body) });
  },
  getFaceStatus: () => request('/face/status'),
  verifyAttendance: (payload: any) =>
    request('/attendance/verify', { method: 'POST', body: JSON.stringify(payload) }),
  getStudentAttendance: (studentId = 'me') => request(`/attendance/student/${studentId}`),
  getAvailableSubjects: () => request('/attendance/subjects/available'),
  enrollInSubject: (subjectId: string) =>
    request('/attendance/student/enroll', { method: 'POST', body: JSON.stringify({ subjectId }) }),

  // Reports
  getClassReport: () => request('/reports/attendance'),
  getLowAttendanceReport: (threshold?: number) =>
    request(`/reports/low-attendance${threshold ? `?threshold=${threshold}` : ''}`),

  // AI Agent Chat
  sendAgentMessage: (message: string) =>
    request('/agent/chat', { method: 'POST', body: JSON.stringify({ message }) }),

  // Automated Notifications & Dispatcher
  getDefaulters: (threshold = 75) => request(`/notifications/defaulters?threshold=${threshold}`),
  dispatchDefaulters: (channels: string[] = ['WHATSAPP', 'EMAIL'], threshold = 75) =>
    request('/notifications/dispatch-defaulters', {
      method: 'POST',
      body: JSON.stringify({ channels, threshold }),
    }),
  getNotificationHistory: (limit = 50, channel?: string) =>
    request(`/notifications/history?limit=${limit}${channel ? `&channel=${channel}` : ''}`),
  sendTestNotification: (data: { phone?: string; email?: string; channel?: string; studentName?: string }) =>
    request('/notifications/test-dispatch', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Architecture & Scalability Metrics
  getSystemMetrics: () => request('/system/metrics'),

  // Offline Cache Management
  clearOfflineCache: () => {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('attendai_cache_')) {
        localStorage.removeItem(key);
      }
    });
  },
};

