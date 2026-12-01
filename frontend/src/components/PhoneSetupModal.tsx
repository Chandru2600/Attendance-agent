import React, { useState, useEffect } from 'react';
import { X, Phone, CheckCircle2, AlertCircle, Save, MessageSquare, Shield } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface PhoneSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PhoneSetupModal: React.FC<PhoneSetupModalProps> = ({ isOpen, onClose }) => {
  const { user, refreshUser } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (user) {
      setPhoneNumber(user.phoneNumber || '');
      setParentPhone(user.parentPhone || '');
    }
  }, [user, isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSaving(true);

    try {
      await api.updateProfile({
        phoneNumber: phoneNumber.trim(),
        parentPhone: parentPhone.trim(),
      });

      await refreshUser();
      setSuccessMsg('✓ Contact numbers saved successfully!');
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to update contact numbers.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-slate-900 border border-white/[0.12] rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Phone className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Contact & WhatsApp Setup</h3>
              <p className="text-xs text-slate-400">Receive verified check-in receipts & alerts</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-white/[0.04] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs flex items-center space-x-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          {/* Student Phone */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Your Mobile Number</span>
              <span className="text-[11px] text-emerald-400 font-normal flex items-center space-x-1">
                <MessageSquare className="w-3 h-3" />
                <span>WhatsApp Active</span>
              </span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 font-mono transition placeholder:text-slate-500"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Instant digital attendance receipts will be sent here</p>
          </div>

          {/* Parent Phone (if student) */}
          {user?.role === 'STUDENT' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
                <span>Parent / Guardian Mobile</span>
                <span className="text-[11px] text-slate-400 font-normal">Optional</span>
              </label>
              <div className="relative">
                <Shield className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="tel"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43211"
                  className="w-full bg-[#0a0e1a] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 font-mono transition placeholder:text-slate-500"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Official low-attendance (&lt;75%) advisories will route here</p>
            </div>
          )}

          <div className="pt-2 flex items-center space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-slate-400 hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 font-bold text-white text-xs shadow-lg shadow-emerald-500/25 transition disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Numbers'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
