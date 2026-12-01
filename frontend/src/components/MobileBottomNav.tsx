import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanFace,
  Sparkles,
  BarChart3,
  BookOpen,
  Home,
  LogIn,
  UserPlus,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface MobileBottomNavProps {
  onOpenAgent: () => void;
  onOpenProfile: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenAgent, onOpenProfile }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore vibrate failures
      }
    }
  };

  const handleAgentClick = () => {
    triggerHaptic();
    onOpenAgent();
  };

  const handleLogout = () => {
    triggerHaptic();
    logout();
    navigate('/login');
  };

  const isCurrent = (path: string) => location.pathname === path;
  const isLiveSession = location.pathname.startsWith('/live-session') || location.pathname.startsWith('/teacher/session');

  // Completely hide mobile bottom navigation bar in live session mode
  if (isLiveSession) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/92 backdrop-blur-2xl border-t border-white/10 shadow-[0_-8px_32px_rgba(0,0,0,0.6)] px-2 pt-1 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {!user ? (
          // Unauthenticated Navigation
          <>
            <NavLink
              to="/"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 ${
                  isActive
                    ? 'text-indigo-400'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <Home className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-medium tracking-tight">Home</span>
            </NavLink>

            {/* AI Agent Center Floating Orb */}
            <button
              onClick={handleAgentClick}
              className="relative -top-3 flex flex-col items-center group active:scale-90 transition-transform"
              title="Open AI Assistant"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-cyan-400 p-0.5 shadow-lg shadow-indigo-500/30 flex items-center justify-center">
                <div className="w-full h-full rounded-full bg-slate-950/80 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-indigo-300 animate-pulse" />
                </div>
              </div>
              <span className="text-[10px] font-bold text-indigo-300 mt-0.5">AI Agent</span>
            </button>

            <NavLink
              to="/login"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 ${
                  isActive
                    ? 'text-indigo-400'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <LogIn className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-medium tracking-tight">Sign In</span>
            </NavLink>

            <NavLink
              to="/register"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 ${
                  isActive
                    ? 'text-indigo-400'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <UserPlus className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-medium tracking-tight">Register</span>
            </NavLink>
          </>
        ) : user.role === 'STUDENT' ? (
          // Student Navigation
          <>
            <NavLink
              to="/student"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 relative ${
                  isActive
                    ? 'text-indigo-400 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <LayoutDashboard className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight">Dashboard</span>
              {isCurrent('/student') && (
                <span className="absolute bottom-0 w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-sm shadow-indigo-400/80" />
              )}
            </NavLink>

            <NavLink
              to="/face-register"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 relative ${
                  isActive
                    ? 'text-indigo-400 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <ScanFace className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight">Face ID</span>
              {isCurrent('/face-register') && (
                <span className="absolute bottom-0 w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-sm shadow-indigo-400/80" />
              )}
            </NavLink>

            {/* AI Agent Center Button */}
            <button
              onClick={handleAgentClick}
              className="relative -top-3 flex flex-col items-center group active:scale-90 transition-transform"
              title="Open Attendance AI Agent"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-cyan-400 p-0.5 shadow-lg shadow-indigo-500/40 flex items-center justify-center animate-pulse">
                <div className="w-full h-full rounded-full bg-slate-950/85 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-indigo-300" />
                </div>
              </div>
              <span className="text-[10px] font-bold text-indigo-300 mt-0.5">Agent AI</span>
            </button>

            <button
              onClick={() => {
                triggerHaptic();
                onOpenProfile();
              }}
              className="flex flex-col items-center justify-center py-1 px-2.5 text-slate-400 hover:text-white active:scale-95 transition-all"
              title={`Profile settings for ${user.name}`}
            >
              <UserIcon className="w-5 h-5 mb-0.5 text-slate-300" />
              <span className="text-[10px] tracking-tight truncate max-w-[54px]">
                Profile
              </span>
            </button>

            <button
              onClick={handleLogout}
              className="flex flex-col items-center justify-center py-1 px-2.5 text-rose-400/80 hover:text-rose-400 active:scale-95 transition-all"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight">Exit</span>
            </button>
          </>
        ) : (
          // Teacher / Admin Navigation
          <>
            <NavLink
              to="/teacher"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 relative ${
                  isActive
                    ? 'text-indigo-400 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <LayoutDashboard className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight">Classes</span>
              {isCurrent('/teacher') && (
                <span className="absolute bottom-0 w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-sm shadow-indigo-400/80" />
              )}
            </NavLink>

            <NavLink
              to="/reports"
              onClick={triggerHaptic}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 relative ${
                  isActive
                    ? 'text-indigo-400 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 active:scale-95'
                }`
              }
            >
              <BarChart3 className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight">Analytics</span>
              {isCurrent('/reports') && (
                <span className="absolute bottom-0 w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-sm shadow-indigo-400/80" />
              )}
            </NavLink>

            {/* AI Agent Center Button */}
            <button
              onClick={handleAgentClick}
              className="relative -top-3 flex flex-col items-center group active:scale-90 transition-transform"
              title="Open Attendance AI Agent"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-cyan-400 p-0.5 shadow-lg shadow-indigo-500/40 flex items-center justify-center animate-pulse">
                <div className="w-full h-full rounded-full bg-slate-950/85 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-indigo-300" />
                </div>
              </div>
              <span className="text-[10px] font-bold text-indigo-300 mt-0.5">Agent AI</span>
            </button>

            <button
              onClick={() => {
                triggerHaptic();
                onOpenProfile();
              }}
              className="flex flex-col items-center justify-center py-1 px-2.5 text-slate-400 hover:text-white active:scale-95 transition-all"
              title={`Profile settings for Prof. ${user.name}`}
            >
              <UserIcon className="w-5 h-5 mb-0.5 text-slate-300" />
              <span className="text-[10px] tracking-tight truncate max-w-[54px]">
                Profile
              </span>
            </button>

            <button
              onClick={handleLogout}
              className="flex flex-col items-center justify-center py-1 px-2.5 text-rose-400/80 hover:text-rose-400 active:scale-95 transition-all"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight">Exit</span>
            </button>
          </>
        )}
      </div>
    </nav>
  );
};
