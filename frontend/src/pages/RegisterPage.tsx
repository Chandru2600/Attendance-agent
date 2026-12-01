import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { UserCheck, Lock, User as UserIcon, Hash, GraduationCap, BookOpen, Award, Briefcase, Building2, Layers, Copy, Check, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { FlowFieldCanvas } from '../components/3d/FlowFieldCanvas';
import { Tilt3DCard } from '../components/3d/Tilt3DCard';
import { SDMCET_DEPARTMENTS, findDepartmentConfig, inferDepartmentFromUSN } from '../config/departments';

export const RegisterPage: React.FC = () => {
  const [role, setRole] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [name, setName] = useState('');
  const [usnOrId, setUsnOrId] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Artificial Intelligence & Machine Learning');
  const [semester, setSemester] = useState(7);
  const [section, setSection] = useState('A');
  
  // Teacher-specific state
  const [subjectName, setSubjectName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');

  const activeDept = findDepartmentConfig(department) || SDMCET_DEPARTMENTS[1];
  const availableSections = activeDept.sections;
  const availableSemesters = activeDept.semesters;

  const handleUsnChange = (val: string) => {
    setUsnOrId(val);
    if (role === 'STUDENT') {
      const inferred = inferDepartmentFromUSN(val);
      if (inferred) {
        setDepartment(inferred.name);
        if (!inferred.sections.includes(section)) {
          setSection(inferred.sections[0]);
        }
        if (!inferred.semesters.includes(semester)) {
          setSemester(inferred.semesters[0]);
        }
      }
    }
  };

  const handleDepartmentChange = (deptName: string) => {
    setDepartment(deptName);
    const cfg = findDepartmentConfig(deptName);
    if (cfg) {
      if (!cfg.sections.includes(section)) setSection(cfg.sections[0]);
      if (!cfg.semesters.includes(semester)) setSemester(cfg.semesters[0]);
    }
  };

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [assignedFacultyId, setAssignedFacultyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const trimmedId = usnOrId.trim();
      const trimmedName = name.trim();

      if (!trimmedName) {
        throw new Error('Full Name is required.');
      }
      if (role === 'STUDENT' && !trimmedId) {
        throw new Error('USN is required.');
      }
      if (!password || password.length < 4) {
        throw new Error('Password must be at least 4 characters long.');
      }

      if (role === 'TEACHER') {
        if (!subjectName.trim()) {
          throw new Error('Subject Name is required for Teacher registration.');
        }
        if (!courseCode.trim()) {
          throw new Error('Course Code is required for Teacher registration.');
        }
      }

      const payload: any = {
        name: trimmedName,
        password,
        role,
        department,
        semester: Number(semester),
        section,
      };

      if (role === 'STUDENT') {
        payload.usn = trimmedId;
        payload.collegeId = trimmedId;
      } else {
        payload.subjectName = subjectName.trim();
        payload.courseCode = courseCode.trim().toUpperCase();
        payload.designation = designation;
      }

      const res = await api.register(payload);
      login(res.token, res.user);

      if (role === 'TEACHER') {
        setAssignedFacultyId(res.user.collegeId);
      } else {
        navigate('/face-register');
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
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
        {/* Header */}
        <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="Autonomous Attendance Agent"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white object-contain p-1 shadow-lg shadow-indigo-500/25 mx-auto mb-3"
          />
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Create an Account</h2>
          <p className="text-xs text-slate-400 mt-1">Join the institutional biometric attendance portal</p>
        </div>

        {/* Role Toggle Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/[0.03] rounded-xl sm:rounded-2xl border border-white/[0.06] mb-5">
          <button
            type="button"
            onClick={() => {
              setRole('STUDENT');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg sm:rounded-xl transition flex items-center justify-center space-x-2 ${
              role === 'STUDENT'
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Student</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('TEACHER');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg sm:rounded-xl transition flex items-center justify-center space-x-2 ${
              role === 'TEACHER'
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Teacher / Faculty</span>
          </button>
        </div>

        {assignedFacultyId ? (
          <div className="space-y-5 text-center py-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Faculty Account Created</h3>
              <p className="text-xs text-slate-400 mt-1">
                Save your auto-generated institutional Faculty ID for future logins:
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#0a0e1a] border border-indigo-500/30 flex items-center justify-between">
              <span className="font-mono text-lg font-bold text-indigo-300 tracking-wider">
                {assignedFacultyId}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(assignedFacultyId);
                  setCopiedId(true);
                  setTimeout(() => setCopiedId(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-xs font-semibold flex items-center space-x-1.5 transition"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/teacher')}
              className="w-full py-3 rounded-xl btn-primary font-semibold text-white text-xs sm:text-sm shadow-lg"
            >
              Continue to Faculty Dashboard
            </button>
          </div>
        ) : (
        <>
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={role === 'TEACHER' ? 'e.g. Dr. S R Biradar' : 'e.g. Chandrashekhar M Loni'}
                className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 transition placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* USN (Students) or Auto-Generated Faculty ID (Teachers) */}
          {role === 'STUDENT' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                USN (University Seat Number)
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={usnOrId}
                  onChange={(e) => handleUsnChange(e.target.value)}
                  placeholder="Enter your USN (e.g. 2SD23AI013)"
                  className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 font-mono uppercase transition placeholder:text-slate-500"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">This will be your permanent login identifier</p>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-indigo-300">Institutional Faculty ID</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Auto-assigned on registration (e.g. <span className="font-mono text-indigo-200">FAC-{activeDept.code}-001</span>)
                </p>
              </div>
              <Hash className="w-4 h-4 text-indigo-400 shrink-0" />
            </div>
          )}

          {/* Department / Branch */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Department / Branch (SDMCET)
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
              <select
                value={department}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 appearance-none cursor-pointer transition"
              >
                {SDMCET_DEPARTMENTS.map((dept) => (
                  <option key={dept.code} value={dept.name}>
                    {dept.shortName} — {dept.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Semester & Section */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {role === 'TEACHER' ? 'Semester' : 'Current Semester'}
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 appearance-none cursor-pointer transition"
                >
                  {availableSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Section {availableSections.length > 1 ? '(A / B)' : '(Single)'}
              </label>
              <div className="relative">
                <Layers className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 appearance-none cursor-pointer transition"
                >
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Teacher-specific Subject & Course Code fields */}
          {role === 'TEACHER' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject Name</label>
                  <div className="relative">
                    <BookOpen className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      placeholder="e.g. Applied AI"
                      className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 transition placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Course Code</label>
                  <div className="relative">
                    <Award className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                      placeholder="e.g. 22UAIE721"
                      className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono uppercase transition placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Designation</label>
                <select
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer transition"
                >
                  <option value="Assistant Professor">Assistant Professor</option>
                  <option value="Associate Professor">Associate Professor</option>
                  <option value="Professor">Professor</option>
                  <option value="Head of Department (AI & ML)">Head of Department (AI & ML)</option>
                  <option value="Visiting Faculty">Visiting Faculty</option>
                </select>
              </div>
            </>
          )}

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 transition placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 sm:py-3 rounded-xl btn-primary font-semibold text-white shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 transition disabled:opacity-50 mt-4 text-xs sm:text-sm cursor-pointer"
          >
            {loading
              ? 'Registering Account...'
              : role === 'TEACHER'
              ? 'Register as Faculty'
              : 'Register Student Account'}
          </button>
        </form>

        <p className="text-xs text-center text-slate-400 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-400 hover:text-indigo-300 hover:underline font-semibold">
            Sign In here
          </Link>
        </p>
        </>
        )}
      </Tilt3DCard>
    </div>
  );
};
