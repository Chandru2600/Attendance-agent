import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Clock, Navigation, RefreshCw, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { SDMCET_DEPARTMENTS, findDepartmentConfig } from '../config/departments';

interface StartSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSessionCreated: (session: any) => void;
}

export const StartSessionModal: React.FC<StartSessionModalProps> = ({
  isOpen,
  onClose,
  onSessionCreated,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [selectedDepartment, setSelectedDepartment] = useState(
    user?.department || 'Artificial Intelligence & Machine Learning'
  );
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [section, setSection] = useState('A');

  // Inline subject creator state
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubSem, setNewSubSem] = useState<number>(user?.semester || 7);
  const [addingSubject, setAddingSubject] = useState(false);

  const [durationMinutes, setDurationMinutes] = useState(15);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [allowedRadius, setAllowedRadius] = useState(100);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'acquiring' | 'ready' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (user?.department) {
        setSelectedDepartment(user.department);
      }
      fetchMeta();
      acquireLiveLocation();
    }
  }, [isOpen]);

  const deptConfig = useMemo(
    () => findDepartmentConfig(selectedDepartment) || SDMCET_DEPARTMENTS[1],
    [selectedDepartment]
  );

  const filteredClasses = useMemo(
    () => classes.filter((c) => c.department === selectedDepartment),
    [classes, selectedDepartment]
  );

  const filteredSubjects = useMemo(() => {
    const deptSubs = subjects.filter((s) => s.department === selectedDepartment);
    return deptSubs.length > 0 ? deptSubs : subjects;
  }, [subjects, selectedDepartment]);

  useEffect(() => {
    if (filteredClasses.length > 0) {
      const preferred =
        filteredClasses.find((c) => c.name.includes(`Sem ${user?.semester || 7}`)) || filteredClasses[0];
      setSelectedClass(preferred.id);
      setSection(preferred.section || 'A');
    } else {
      setSelectedClass('');
    }
  }, [selectedDepartment, classes]);

  useEffect(() => {
    if (filteredSubjects.length > 0) {
      const stillValid = filteredSubjects.some((s) => s.id === selectedSubject);
      if (!stillValid) {
        setSelectedSubject(filteredSubjects[0].id);
      }
    }
  }, [selectedDepartment, subjects]);

  const fetchMeta = async () => {
    try {
      setLoadingMeta(true);
      const res = await api.getMeta();
      setClasses(res.classes || []);
      setSubjects(res.subjects || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load classes and subjects.');
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleAddSubject = async () => {
    if (!newSubCode.trim() || !newSubName.trim()) {
      setError('Please enter both Subject Code and Subject Name.');
      return;
    }
    try {
      setAddingSubject(true);
      setError('');
      const created = await api.createSubject({
        code: newSubCode.trim().toUpperCase(),
        name: newSubName.trim(),
        department: selectedDepartment,
        semesterNumber: newSubSem,
      });
      setSubjects((prev) => [...prev, created]);
      setSelectedSubject(created.id);
      setNewSubCode('');
      setNewSubName('');
      setShowAddSubject(false);
    } catch (err: any) {
      setError(err.message || 'Failed to add subject.');
    } finally {
      setAddingSubject(false);
    }
  };

  const applyPresetLocation = (lat = 15.525806, lon = 74.930808) => {
    setLatitude(lat);
    setLongitude(lon);
    setAccuracy(50);
    setGpsStatus('ready');
    setAllowedRadius(150);
    setGpsMessage(`Campus Classroom Preset active: ${lat.toFixed(4)}, ${lon.toFixed(4)} (±50m)`);
    setError('');
  };

  const acquireLiveLocation = () => {
    setGpsStatus('acquiring');
    setGpsMessage('Detecting mobile device location (GPS / Wi-Fi)...');
    setError('');

    if (!('geolocation' in navigator)) {
      setGpsStatus('error');
      setGpsMessage('Geolocation is not supported by your browser.');
      setError('Geolocation is not supported by your browser.');
      return;
    }

    let finalized = false;
    const finalize = (fix: { lat: number; lon: number; acc: number }) => {
      if (finalized) return;
      finalized = true;
      setLatitude(fix.lat);
      setLongitude(fix.lon);
      setAccuracy(fix.acc);
      setGpsStatus('ready');
      if (fix.acc >= 150) {
        setAllowedRadius(250);
      }
      setGpsMessage(`Location locked: ${fix.lat.toFixed(4)}, ${fix.lon.toFixed(4)} (Accuracy: ±${fix.acc}m)`);
    };

    // Primary: Try with cached allowance (up to 60s) and 7s timeout
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        finalize({
          lat: Number(pos.coords.latitude.toFixed(7)),
          lon: Number(pos.coords.longitude.toFixed(7)),
          acc: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        console.warn('High accuracy GPS timed out, falling back to cellular/Wi-Fi assisted position...', err);
        // Fallback: enableHighAccuracy = false (cellular towers + Wi-Fi) with 10s timeout
        navigator.geolocation.getCurrentPosition(
          (fallbackPos) => {
            finalize({
              lat: Number(fallbackPos.coords.latitude.toFixed(7)),
              lon: Number(fallbackPos.coords.longitude.toFixed(7)),
              acc: Math.round(fallbackPos.coords.accuracy),
            });
          },
          (fallbackErr) => {
            setGpsStatus('error');
            let msg = 'Could not fetch device location.';
            if (fallbackErr.code === 1) msg = 'Location permission denied. Please allow location in your mobile browser.';
            else if (fallbackErr.code === 2) msg = 'Location unavailable. Turn on Location/GPS in phone settings.';
            else if (fallbackErr.code === 3) msg = 'GPS request timed out. You can tap "Use Campus Preset" below.';
            setGpsMessage(msg);
            setError(msg);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 }
        );
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (latitude === null || longitude === null) {
      setError('Current live GPS coordinates are required before starting the session.');
      acquireLiveLocation();
      return;
    }

    setSubmitting(true);

    try {
      const session = await api.createSession({
        classId: selectedClass,
        subjectId: selectedSubject,
        section,
        durationMinutes,
        latitude,
        longitude,
        allowedRadius,
      });

      const targetId = session?.id || session?.session?.id;
      onSessionCreated(session);
      onClose();
      if (targetId) {
        navigate(`/live-session/${targetId}`);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to start attendance session.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#0e1422] rounded-2xl border border-white/[0.12] shadow-2xl p-6 sm:p-7 relative animate-in fade-in zoom-in duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3.5 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Create Attendance Session</h2>
            <p className="text-xs text-slate-400 mt-0.5">Captures your device's live GPS to set classroom boundary</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs">
            {error}
          </div>
        )}

        {loadingMeta ? (
          <div className="py-8 text-center text-slate-400 text-sm">Loading course metadata...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Department / Branch */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Department / Branch (SDMCET)</label>
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              >
                {SDMCET_DEPARTMENTS.map((dept) => (
                  <option key={dept.code} value={dept.name}>
                    {dept.shortName} — {dept.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Class & Subject */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Class / Semester</label>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    const clsId = e.target.value;
                    setSelectedClass(clsId);
                    const cls = filteredClasses.find((c) => c.id === clsId);
                    if (cls?.section) setSection(cls.section);
                  }}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                >
                  {filteredClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Sec {c.section})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">Subject</label>
                  <button
                    type="button"
                    onClick={() => setShowAddSubject((prev) => !prev)}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 font-medium"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showAddSubject ? 'Cancel' : 'Add Subject'}</span>
                  </button>
                </div>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                >
                  {filteredSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} - {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {showAddSubject && (
              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 space-y-2.5">
                <p className="text-[11px] font-semibold text-indigo-300">
                  Add New Subject to {deptConfig.shortName}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Code (e.g. 22UME501)"
                    value={newSubCode}
                    onChange={(e) => setNewSubCode(e.target.value)}
                    className="bg-slate-900 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono uppercase"
                  />
                  <input
                    type="text"
                    placeholder="Subject Name"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    className="bg-slate-900 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <select
                    value={newSubSem}
                    onChange={(e) => setNewSubSem(Number(e.target.value))}
                    className="bg-slate-900 border border-white/[0.1] rounded-lg px-2 py-1.5 text-xs text-white"
                  >
                    {deptConfig.semesters.map((sem) => (
                      <option key={sem} value={sem}>
                        Sem {sem}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddSubject}
                  disabled={addingSubject}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium disabled:opacity-50"
                >
                  {addingSubject ? 'Saving...' : 'Save Subject'}
                </button>
              </div>
            )}

            {/* Section & Duration */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Section {deptConfig.sections.length > 1 ? '(A / B)' : '(Single)'}
                </label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                >
                  {deptConfig.sections.map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Window Duration (Min)</label>
                <input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  min={1}
                  max={120}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Live GPS Coordinates Section */}
            <div className="bg-slate-900/90 border border-white/[0.08] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white">Classroom Geofence Center</h4>
                    <p className="text-[11px] text-slate-400">Captured via device browser location</p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => applyPresetLocation(15.525806, 74.930808)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-xs font-medium flex items-center space-x-1 transition border border-indigo-500/30"
                    title="Set SDM Campus / Classroom Coordinates"
                  >
                    <span>📍 Campus Preset</span>
                  </button>
                  <button
                    type="button"
                    onClick={acquireLiveLocation}
                    disabled={gpsStatus === 'acquiring'}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-xs font-medium flex items-center space-x-1.5 transition border border-white/[0.1] disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${gpsStatus === 'acquiring' ? 'animate-spin text-indigo-400' : ''}`} />
                    <span>{gpsStatus === 'acquiring' ? 'Detecting...' : 'Refresh GPS'}</span>
                  </button>
                </div>
              </div>

              {/* Status Banner */}
              {gpsStatus === 'ready' && latitude !== null && longitude !== null ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>GPS Fix Acquired</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyPresetLocation(15.525806, 74.930808)}
                      className="text-[10px] text-emerald-400/80 hover:text-emerald-300 underline"
                    >
                      Reset to Campus Preset
                    </button>
                  </div>
                  <p className="font-mono text-[11px] text-slate-300">
                    Lat: <span className="text-white font-semibold">{latitude.toFixed(6)}</span> • Lon: <span className="text-white font-semibold">{longitude.toFixed(6)}</span>
                    {accuracy ? ` (Accuracy: ±${accuracy}m)` : ''}
                  </p>
                </div>
              ) : gpsStatus === 'acquiring' ? (
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs flex items-center space-x-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>Acquiring GPS / Wi-Fi coordinates...</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs space-y-2">
                  <div className="flex items-center space-x-1.5 font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>GPS Coordinates Needed</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {gpsMessage || 'GPS timed out or unavailable on this device.'}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => applyPresetLocation(15.525806, 74.930808)}
                      className="w-full py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow transition flex items-center justify-center space-x-1.5"
                    >
                      <span>📍 Click here to use Campus Classroom Preset (15.5258, 74.9308)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Allowed Radius */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Allowed Geofence Radius
                  </label>
                  <span className="text-[10px] text-indigo-300 font-mono">
                    Selected: {allowedRadius}m
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { rad: 50, label: '50m' },
                    { rad: 100, label: '100m' },
                    { rad: 150, label: '150m' },
                    { rad: 250, label: '250m' },
                  ].map(({ rad, label }) => (
                    <button
                      key={rad}
                      type="button"
                      onClick={() => setAllowedRadius(rad)}
                      className={`py-1.5 rounded-lg border text-xs font-mono font-medium transition ${
                        allowedRadius === rad
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                          : 'bg-slate-800/80 border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Recommended: 100m covers standard multi-floor classroom wings and accommodates indoor GPS/Wi-Fi drift.
                </p>
              </div>
            </div>

            {/* Submit Action */}
            <button
              type="submit"
              disabled={submitting || latitude === null || longitude === null}
              className="w-full py-3 rounded-xl btn-primary font-medium text-white shadow-sm transition disabled:opacity-50 mt-4 text-sm flex items-center justify-center space-x-2"
            >
              <span>{submitting ? 'Starting Session...' : 'Launch Attendance Session'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
