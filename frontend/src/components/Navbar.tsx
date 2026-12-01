import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ShieldCheck, Bot, LogOut, BarChart3, CheckCircle, Radio, Sparkles, Menu, X, User } from 'lucide-react';

interface NavbarProps {
  onOpenAgent: () => void;
  onOpenProfile?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenAgent, onOpenProfile }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile menu on page navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;
  const isLiveSession = location.pathname.startsWith('/live-session') || location.pathname.startsWith('/teacher/session');

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090d16]/90 backdrop-blur-xl transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Identity */}
          {isLiveSession ? (
            <div className="flex items-center space-x-2.5 sm:space-x-3 group shrink-0 select-none">
              <img
                src="/logo.png"
                alt="Autonomous Attendance Agent"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white object-contain p-0.5 shadow-md shadow-indigo-500/20"
              />
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="font-extrabold text-sm sm:text-base tracking-tight text-white font-sans">
                    Attend<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">AI</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                    Live
                  </span>
                </div>
                <span className="text-[9px] sm:text-[10px] text-emerald-400 font-medium tracking-normal block leading-tight">
                  Session in Progress
                </span>
              </div>
            </div>
          ) : (
            <Link to="/" className="flex items-center space-x-2.5 sm:space-x-3 group shrink-0">
              <img
                src="/logo.png"
                alt="Autonomous Attendance Agent"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white object-contain p-0.5 shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-300"
              />
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="font-extrabold text-sm sm:text-base tracking-tight text-white font-sans">
                    Attend<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">AI</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-mono font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                    v2.0
                  </span>
                </div>
                <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium tracking-normal block leading-tight">
                  Autonomous Verification
                </span>
              </div>
            </Link>
          )}

          {/* Desktop Navigation Items */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {user ? (
              <>
                {isLiveSession ? (
                  <div className="hidden sm:inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium mr-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    <span>Live Acoustic Broadcast</span>
                  </div>
                ) : (
                  (user.role === 'TEACHER' || user.role === 'ADMIN') && (
                    <nav className="hidden md:flex items-center space-x-1 mr-1">
                      <Link
                        to="/teacher"
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                          isActive('/teacher')
                            ? 'bg-white/[0.08] text-white border border-white/[0.1]'
                            : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        Dashboard
                      </Link>
                      <Link
                        to="/reports"
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 ${
                          isActive('/reports')
                            ? 'bg-white/[0.08] text-white border border-white/[0.1]'
                            : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Semester Reports</span>
                      </Link>
                    </nav>
                  )
                )}

                {user.role === 'STUDENT' && (
                  <nav className="hidden md:flex items-center space-x-1 mr-1">
                    <Link
                      to="/student"
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        isActive('/student')
                          ? 'bg-white/[0.08] text-white border border-white/[0.1]'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      My Dashboard
                    </Link>
                    <Link
                      to="/face-register"
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 ${
                        isActive('/face-register')
                          ? 'bg-white/[0.08] text-white border border-white/[0.1]'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Face Profile</span>
                    </Link>
                  </nav>
                )}

                {/* AI Assistant Button */}
                <button
                  onClick={onOpenAgent}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 hover:text-white transition-all flex items-center space-x-1.5 text-xs font-semibold shadow-sm"
                >
                  <Bot className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="hidden xs:inline">Ask AI</span>
                </button>

                {/* Desktop User Info & Logout */}
                <div className="hidden sm:flex items-center space-x-2 pl-2 border-l border-white/[0.08]">
                  <button
                    onClick={onOpenProfile}
                    className="flex items-center space-x-2 p-1.5 rounded-xl hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition text-left group cursor-pointer"
                    title="View & Edit Profile"
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold text-xs group-hover:bg-indigo-500/30 transition">
                      {user.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-semibold text-white leading-tight truncate max-w-[120px] group-hover:text-indigo-300 transition">
                        {user.name}
                      </p>
                      <span className="text-[10px] font-mono text-slate-400">
                        {user.role === 'ADMIN' ? 'HOD / Admin' : user.role === 'TEACHER' ? 'Instructor' : user.collegeId}
                      </span>
                    </div>
                  </button>

                  <button
                    onClick={handleLogout}
                    title="Sign out"
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>

                {/* Mobile Menu Hamburger Button */}
                {!isLiveSession && (
                  <button
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    className="md:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] border border-white/[0.08] transition"
                    aria-label="Toggle Navigation Menu"
                  >
                    {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                  </button>
                )}
              </>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.05] transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/20 hover:shadow-indigo-500/35 transition"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Slide-down Menu Drawer */}
        {user && !isLiveSession && mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-white/[0.08] space-y-3 animate-in slide-in-from-top-2 duration-200">
            {/* User Profile Snippet */}
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenProfile?.();
                }}
                className="flex items-center space-x-2.5 text-left hover:opacity-80 transition cursor-pointer"
                title="Open Profile"
              >
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold text-xs">
                  {user.name?.charAt(0) || 'U'}
                </div>
                <div>
                  <p className="text-xs font-semibold text-white hover:text-indigo-300">{user.name}</p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {user.role === 'ADMIN' ? 'HOD / Admin' : user.role === 'TEACHER' ? 'Faculty Instructor' : user.collegeId}
                  </p>
                </div>
              </button>
              <button
                onClick={handleLogout}
                className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 text-xs font-medium border border-rose-500/20 flex items-center space-x-1"
              >
                <LogOut className="w-3 h-3" />
                <span>Logout</span>
              </button>
            </div>

            {/* Mobile Navigation Links */}
            <nav className="flex flex-col space-y-1">
              {(user.role === 'TEACHER' || user.role === 'ADMIN') && (
                <>
                  <Link
                    to="/teacher"
                    className={`px-3 py-2 rounded-xl text-xs font-medium transition ${
                      isActive('/teacher')
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    Instructor Dashboard
                  </Link>
                  <Link
                    to="/reports"
                    className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center space-x-2 ${
                      isActive('/reports')
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <BarChart3 className="w-4 h-4 text-indigo-400" />
                    <span>Semester Analytics &amp; Reports</span>
                  </Link>
                </>
              )}

              {user.role === 'STUDENT' && (
                <>
                  <Link
                    to="/student"
                    className={`px-3 py-2 rounded-xl text-xs font-medium transition ${
                      isActive('/student')
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    Student Dashboard
                  </Link>
                  <Link
                    to="/face-register"
                    className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center space-x-2 ${
                      isActive('/face-register')
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    <span>Biometric Face Profile</span>
                  </Link>
                </>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};
