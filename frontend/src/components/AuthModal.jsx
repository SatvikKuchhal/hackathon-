import React, { useEffect, useState } from 'react';
import { X, Eye, EyeOff, Loader2, UserCheck, Building2, ArrowRight, AlertCircle } from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import { api } from '../lib/api.js';

export default function AuthModal({
  open,
  initialMode = 'login',
  initialRole = 'visitor',
  onClose,
  onSuccess,
}) {
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setRole(initialRole);
      setError('');
    }
  }, [open, initialMode, initialRole]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isRegister = mode === 'register';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (isRegister && trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const result = isRegister
        ? await api.register({
            name: trimmedName,
            email: trimmedEmail,
            password,
            role,
          })
        : await api.login({
            email: trimmedEmail,
            password,
          });
      onSuccess(result);
    } catch (err) {
      setError(err.message || 'Could not complete sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/50 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-[440px] bg-white rounded-2xl border border-ink-200 shadow-elevated overflow-hidden animate-fade-up">
        {/* Top bar */}
        <div className="flex items-start justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark size="md" />
            <div>
              <h2 id="auth-modal-title" className="text-lg font-semibold text-ink-900 leading-tight">
                {isRegister ? 'Create your account' : 'Sign in to FieldNote'}
              </h2>
              <p className="text-xs text-ink-500 mt-0.5">
                {isRegister
                  ? 'Pick your workspace to get started.'
                  : 'We will open the right workspace for your role.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="px-6 mb-5">
          <div className="grid grid-cols-2 p-1 bg-ink-100 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-lg transition ${
                !isRegister ? 'bg-white text-ink-900 shadow-subtle' : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-lg transition ${
                isRegister ? 'bg-white text-ink-900 shadow-subtle' : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              Create account
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {isRegister && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-ink-700">
                I am signing up as a
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('visitor')}
                  className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition ${
                    role === 'visitor'
                      ? 'border-brand-600 bg-brand-50/60 ring-1 ring-brand-600/20'
                      : 'border-ink-200 hover:border-ink-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
                    <UserCheck
                      className={`w-3.5 h-3.5 ${
                        role === 'visitor' ? 'text-brand-700' : 'text-ink-400'
                      }`}
                    />
                    Field Agent
                  </div>
                  <span className="text-[11px] text-ink-500 leading-snug">
                    Record visits & track follow-ups
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('manager')}
                  className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition ${
                    role === 'manager'
                      ? 'border-brand-600 bg-brand-50/60 ring-1 ring-brand-600/20'
                      : 'border-ink-200 hover:border-ink-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
                    <Building2
                      className={`w-3.5 h-3.5 ${
                        role === 'manager' ? 'text-brand-700' : 'text-ink-400'
                      }`}
                    />
                    Manager
                  </div>
                  <span className="text-[11px] text-ink-500 leading-snug">
                    Review team visits & spot risks
                  </span>
                </button>
              </div>
            </div>
          )}

          {isRegister && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-ink-700">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahul Verma"
                className="w-full h-10 rounded-xl border border-ink-200 bg-ink-50/40 px-3.5 text-sm text-ink-900 placeholder:text-ink-400 focus:bg-white focus:border-brand-600 transition"
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-ink-700">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full h-10 rounded-xl border border-ink-200 bg-ink-50/40 px-3.5 text-sm text-ink-900 placeholder:text-ink-400 focus:bg-white focus:border-brand-600 transition"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-ink-700">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 6 characters' : 'Enter your password'}
                className="w-full h-10 rounded-xl border border-ink-200 bg-ink-50/40 pl-3.5 pr-10 text-sm text-ink-900 placeholder:text-ink-400 focus:bg-white focus:border-brand-600 transition"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-ink-900 hover:bg-ink-800 disabled:bg-ink-300 text-white text-sm font-medium transition shadow-subtle"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isRegister ? 'Creating account...' : 'Signing in...'}
              </>
            ) : (
              <>
                {isRegister
                  ? `Create ${role === 'manager' ? 'Manager' : 'Field Agent'} Account`
                  : 'Sign in'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <p className="text-[11px] text-center text-ink-500 pt-1">
            {isRegister ? 'Already have an account? ' : 'New to FieldNote? '}
            <button
              type="button"
              onClick={() => {
                setMode(isRegister ? 'login' : 'register');
                setError('');
              }}
              className="font-semibold text-brand-700 hover:text-brand-800"
            >
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
