import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ShieldCheck, Lock, Hash, Eye, EyeOff, KeyRound, User as UserIcon } from 'lucide-react';
import { api } from '../services/api';
import { FlowFieldCanvas } from '../components/3d/FlowFieldCanvas';
import { Tilt3DCard } from '../components/3d/Tilt3DCard';

export const LoginPage: React.FC = () => {
  const [emailOrCollegeId, setEmailOrCollegeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Reset Password mode state
  const [isResetMode, setIsResetMode] = useState(false);
  const [verifyName, setVerifyName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.login({ emailOrCollegeId: emailOrCollegeId.trim(), password });
      login(res.token, res.user);

      if (res.user.role === 'TEACHER' || res.user.role === 'ADMIN') {
        navigate('/teacher');
      } else {
        navigate('/student');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await api.resetPassword({
        emailOrCollegeId: emailOrCollegeId.trim(),
        verifyName: verifyName.trim(),
        newPassword,
      });
      setSuccessMsg(res.message || 'Password reset successful! Please sign in.');
      setIsResetMode(false);
      setPassword('');
      setNewPassword('');
      setVerifyName('');
    } catch (err: any) {
      setError(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[85vh] flex items-center justify-center p-3.5 sm:p-4 overflow-hidden">
      <FlowFieldCanvas particleCount={85} color="#4f46e5" showRadarScan={false} />
      <Tilt3DCard
        className="w-full max-w-md glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-white/[0.08] shadow-2xl relative z-10"
        glowColor="rgba(99, 102, 241, 0.25)"
      >
        <div className="text-center mb-6 sm:mb-8">
          <img
            src="/logo.png"
            alt="Autonomous Attendance Agent"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white object-contain p-1 shadow-lg shadow-indigo-500/25 mx-auto mb-3"
          />
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {isResetMode ? 'Reset Password' : 'Welcome Back'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isResetMode
              ? 'Verify your ID and registered full name to set a new password'
              : 'Sign in to your SDMCET AttendAI institutional account'}
          </p>
        </div>

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs text-center font-medium">
            {successMsg}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs text-center font-medium">
            {error}
          </div>
        )}

        {isResetMode ? (
          <form onSubmit={handleResetPassword} autoComplete="off" className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">USN, Faculty ID, or Email</label>
              <div className="relative">
                <Hash className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={emailOrCollegeId}
                  onChange={(e) => setEmailOrCollegeId(e.target.value)}
                  placeholder="Enter USN, Faculty ID, or Email"
                  className="w-full bg-[#0d121e] border border-white/[0.1] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Registered Full Name</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={verifyName}
                  onChange={(e) => setVerifyName(e.target.value)}
                  placeholder="Enter your registered full name"
                  className="w-full bg-[#0d121e] border border-white/[0.1] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">New Password</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 4 chars)"
                  className="w-full bg-[#0d121e] border border-white/[0.1] rounded-xl pl-9 pr-10 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200 transition p-0.5"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl btn-primary font-bold text-white text-xs shadow-md transition disabled:opacity-50"
            >
              {loading ? 'Resetting Password...' : 'Reset Password'}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsResetMode(false);
                setError('');
              }}
              className="w-full py-2 text-xs text-slate-400 hover:text-white transition"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
        <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">USN, Faculty ID, or Email</label>
            <div className="relative">
              <Hash className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                required
                autoComplete="off"
                value={emailOrCollegeId}
                onChange={(e) => setEmailOrCollegeId(e.target.value)}
                placeholder="Enter USN, Faculty ID, or Email"
                className="w-full bg-[#0d121e] border border-white/[0.1] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono transition"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-300">Password</label>
              <button
                type="button"
                onClick={() => {
                  setIsResetMode(true);
                  setError('');
                  setSuccessMsg('');
                }}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium hover:underline"
              >
                Forgot / Reset Password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-[#0d121e] border border-white/[0.1] rounded-xl pl-9 pr-10 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200 transition p-0.5"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl btn-primary font-bold text-white text-xs shadow-md transition disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In to Account'}
          </button>
        </form>
        )}

        <div className="text-center mt-5 sm:mt-6 pt-5 sm:pt-6 border-t border-white/[0.06]">
          <p className="text-xs text-slate-400">
            Don't have an institutional profile?{' '}
            <Link to="/register" className="text-indigo-400 hover:text-indigo-300 font-semibold hover:underline">
              Register Account
            </Link>
          </p>
        </div>
      </Tilt3DCard>
    </div>
  );
};
