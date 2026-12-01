import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  User as UserIcon,
  Shield,
  GraduationCap,
  Sparkles,
  Camera,
  CheckCircle2,
  AlertCircle,
  Save,
  LogOut,
  Trash2,
  Copy,
  Check,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState<number>(7);
  const [section, setSection] = useState('A');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdStatus, setPwdStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingProfile, setDeletingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setDepartment(user.department || 'Artificial Intelligence & Machine Learning');
      setSemester(user.semester || 7);
      setSection(user.section || 'A');
    }
  }, [user, isOpen]);

  if (!isOpen || !user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setSaving(true);
      await api.updateProfile({
        name: name.trim(),
        department: department.trim(),
        semester: Number(semester),
        section: section.trim().toUpperCase(),
      });
      await refreshUser();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyId = () => {
    if (user.collegeId) {
      navigator.clipboard.writeText(user.collegeId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleClearCache = () => {
    api.clearOfflineCache();
    setCacheCleared(true);
    setTimeout(() => setCacheCleared(false), 2500);
  };

  const handleLogout = () => {
    onClose();
    logout();
    navigate('/login');
  };

  const handleNavigateFaceID = () => {
    onClose();
    navigate('/face-register');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdStatus(null);
    try {
      setPwdSaving(true);
      const res = await api.changePassword({ currentPassword, newPassword });
      setPwdStatus({ type: 'success', msg: res.message || 'Password updated!' });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      setPwdStatus({ type: 'error', msg: err.message || 'Failed to update password.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    try {
      setDeletingProfile(true);
      await api.deleteProfile();
      api.clearOfflineCache();
      setConfirmDelete(false);
      onClose();
      logout();
      navigate('/login');
    } catch (err: any) {
      alert(err.message || 'Failed to delete profile.');
    } finally {
      setDeletingProfile(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-slate-900/95 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 p-0.5 shadow-md shadow-indigo-500/20">
              <div className="w-full h-full rounded-[10px] bg-slate-950 flex items-center justify-center font-bold text-base text-indigo-300">
                {user.name?.charAt(0).toUpperCase() || 'U'}
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-white leading-snug">{user.name}</h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {user.role}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono flex items-center space-x-1">
                <span>{user.collegeId}</span>
                <span>•</span>
                <span>{user.email}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Identity & USN Card */}
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                {user.role === 'STUDENT' ? 'University Seat Number (USN)' : 'Institutional ID'}
              </p>
              <p className="text-sm font-mono font-bold text-white mt-0.5">{user.collegeId}</p>
            </div>
            <button
              onClick={handleCopyId}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-xs font-medium text-slate-300 transition"
            >
              {copiedId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Biometric Face Profile Status - Students Only */}
          {user.role === 'STUDENT' && (
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Camera className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-semibold text-white">Biometric Face Authentication</span>
                </div>
                {user.hasRegisteredFace ? (
                  <span className="flex items-center space-x-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Active Profile</span>
                  </span>
                ) : (
                  <span className="flex items-center space-x-1 text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                    <AlertCircle className="w-3 h-3" />
                    <span>Pending</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                {user.hasRegisteredFace
                  ? 'Your face profile is registered with 128-dimensional Euclidean vector embeddings for fast anti-spoof check-ins.'
                  : 'You have not registered your biometric profile yet. Registering is required to mark attendance in class.'}
              </p>
              <button
                onClick={handleNavigateFaceID}
                className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-indigo-600/80 to-blue-600/80 hover:from-indigo-600 hover:to-blue-600 text-xs font-semibold text-white flex items-center justify-center space-x-1.5 transition shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{user.hasRegisteredFace ? 'Update / Recalibrate Face Profile' : 'Register Face Profile Now'}</span>
              </button>
            </div>
          )}

          {/* Edit Profile Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Profile &amp; Academic Details
            </h3>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Full Legal Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Academic Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition"
              />
            </div>

            {user.role === 'STUDENT' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Current Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={sem} className="bg-slate-900 text-white">
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Section</label>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => setSection(e.target.value.toUpperCase())}
                    maxLength={2}
                    className="w-full px-3 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 uppercase transition"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : saveSuccess ? '✓ Profile Saved!' : 'Save Profile Changes'}</span>
            </button>
          </form>

          {/* Change / Reset Password */}
          <form onSubmit={handleChangePassword} autoComplete="off" className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
              <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
              <span>Reset / Change Password</span>
            </h3>
            {pwdStatus && (
              <div
                className={`p-2.5 rounded-xl text-xs border ${
                  pwdStatus.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                }`}
              >
                {pwdStatus.msg}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="password"
                required
                autoComplete="new-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition"
              />
              <input
                type="password"
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 4 chars)"
                className="w-full px-3 py-2 bg-slate-950/60 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition"
              />
            </div>
            <button
              type="submit"
              disabled={pwdSaving}
              className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-xs font-semibold transition disabled:opacity-50"
            >
              {pwdSaving ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>

          {/* Offline Cache Utilities */}
          <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-300">Offline PWA Cache</p>
              <p className="text-[11px] text-slate-400">Stores schedules and records locally</p>
            </div>
            <button
              onClick={handleClearCache}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-white/[0.08] hover:border-rose-500/30 text-xs font-medium flex items-center space-x-1 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{cacheCleared ? 'Cleared!' : 'Purge Cache'}</span>
            </button>
          </div>

          {/* Account Deletion (Danger Zone) */}
          <div className="pt-3 border-t border-rose-500/20 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-rose-300">Delete Profile</p>
                <p className="text-[11px] text-slate-400">
                  Permanently remove your account, face data, and attendance records
                </p>
              </div>
              {!confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-semibold flex items-center space-x-1 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            {confirmDelete && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-[11px] text-rose-200 font-medium">
                  This action cannot be undone. Confirm permanent deletion?
                </span>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deletingProfile}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-slate-300 text-xs font-medium transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    disabled={deletingProfile}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition disabled:opacity-50"
                  >
                    {deletingProfile ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-white/[0.01] flex items-center justify-between">
          <button
            onClick={handleLogout}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-medium transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-300 text-xs font-medium transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
