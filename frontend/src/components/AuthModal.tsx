import React, { useState } from 'react';
import { X, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, onNotify }) => {
  const { user, login, register, logout, updateProfile } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Inspector');
  const [company, setCompany] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (user) {
        await updateProfile({ full_name: fullName || user.full_name, role, company });
        onNotify('success', 'Profile updated.');
      } else if (mode === 'login') {
        await login(email, password);
        onNotify('success', 'Signed in successfully.');
        onClose();
      } else {
        await register({ full_name: fullName, email, password, role, company, organization_name: company });
        onNotify('success', 'Account created!');
        onClose();
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <button onClick={onClose} className="absolute right-4 top-4 text-slatebg hover:text-navy"><X className="h-5 w-5" /></button>
        {user ? (
          <form onSubmit={submit} className="space-y-3">
            <h3 className="font-serif text-xl font-bold text-navy">Account & Role</h3>
            <p className="text-xs text-slatebg">{user.email} • Current role: <strong>{user.role}</strong></p>
            <input value={fullName || user.full_name} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-full border border-[#d6cfc2] px-4 py-2 text-sm" />
            <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full rounded-full border border-[#d6cfc2] px-4 py-2 text-sm">
              <option value="Owner">Owner</option>
              <option value="Inspector">Inspector</option>
              <option value="Viewer">Viewer</option>
            </select>
            <button type="submit" disabled={busy} className="w-full rounded-full bg-navy py-2.5 text-sm font-semibold text-white">Save Profile</button>
            <button type="button" onClick={() => { logout(); onClose(); }} className="flex w-full items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50 py-2 text-sm font-semibold text-red-700">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </form>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <h3 className="font-serif text-2xl font-bold text-navy">{mode === 'login' ? 'Sign In' : 'Create Account'}</h3>
            <div className="grid grid-cols-2 rounded-full bg-cream p-1 text-xs font-bold">
              <button type="button" onClick={() => setMode('login')} className={`rounded-full py-1.5 ${mode === 'login' ? 'bg-navy text-white' : 'text-slatebg'}`}>Login</button>
              <button type="button" onClick={() => setMode('register')} className={`rounded-full py-1.5 ${mode === 'register' ? 'bg-navy text-white' : 'text-slatebg'}`}>Sign Up</button>
            </div>
            {mode === 'register' && (
              <>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full rounded-full border border-[#d6cfc2] px-4 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-full border border-[#d6cfc2] px-3 py-2 text-sm">
                    <option value="Owner">Owner</option>
                    <option value="Inspector">Inspector</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                  <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Organization" className="rounded-full border border-[#d6cfc2] px-3 py-2 text-sm" />
                </div>
              </>
            )}
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="w-full rounded-full border border-[#d6cfc2] px-4 py-2 text-sm" />
            <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min. 6 chars)" className="w-full rounded-full border border-[#d6cfc2] px-4 py-2 text-sm" />
            <button type="submit" disabled={busy} className="w-full rounded-full bg-navy py-2.5 text-sm font-semibold text-white">
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
