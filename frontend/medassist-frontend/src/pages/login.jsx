// src/pages/Login.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const navigate = useNavigate();

  const handleLogin = (e) => {
    e.preventDefault();
    if (!email || !password) return alert('Please enter email and password');

    // fake login (demo)
    const token = btoa(email + ':' + Date.now());
    localStorage.setItem('medassist_token', token);
    localStorage.setItem('medassist_user', JSON.stringify({ email }));

    navigate('/');
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-slate-900"
      style={{
        backgroundImage:
          "url('https://images.unsplash.com/photo-1587502536263-5c2b9a1a3d16?q=80&w=1920&auto=format&fit=crop&ixlib=rb-4.0.3&s=2c0f8c2a5f3c0a2e4b0b3e5d7f9c9c7d')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/60 via-sky-900/40 to-violet-900/60 backdrop-blur-sm"></div>

      <div className="relative z-10 max-w-4xl w-full mx-4 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="hidden lg:flex flex-col justify-center gap-6 px-8">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center ring-1 ring-white/10">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-white">
                <path d="M12 2v20" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 7a7 7 0 0 1 14 0" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">MedAssist</h1>
              <p className="text-sm text-white/80">Find medicines fast • Save time & money</p>
            </div>
          </div>

          <div className="bg-white/5 border border-white/5 p-6 rounded-xl shadow-lg text-white/90">
            <h3 className="text-lg font-semibold mb-2">Smart Medicine Finder</h3>
            <p className="text-sm text-white/80">
              Snap or upload a prescription, and MedAssist will locate nearby pharmacies with the best price and availability.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-white/80">
              <li>• Image OCR powered search</li>
              <li>• Nearby stores with stock & price</li>
              <li>• Quick directions and recommendations</li>
            </ul>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="bg-white/70 backdrop-blur-md border border-white/20 rounded-2xl p-6 shadow-2xl">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-extrabold text-slate-900">Welcome back</h2>
              <p className="text-sm text-slate-700/90 mt-1">Sign in to continue to MedAssist</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block">
                <span className="text-sm text-slate-700">Email</span>
                <div className="mt-1 relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <svg className="w-5 h-5 text-slate-400" viewBox="0 0 24 24" fill="none">
                      <path d="M3 8.5v7.5A2 2 0 0 0 5 18h14a2 2 0 0 0 2-2V8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M21 6H3l9 7 9-7z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border rounded-md bg-white/90 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-sm text-slate-700">Password</span>
                <div className="mt-1 relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <svg className="w-5 h-5 text-slate-400" viewBox="0 0 24 24" fill="none">
                      <rect x="3" y="11" width="18" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M7 11V8a5 5 0 0 1 10 0v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </span>

                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2 border rounded-md bg-white/90 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                    placeholder="Enter your password"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-600"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? (
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
                        <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M9.88 9.88A3 3 0 0 0 14.12 14.12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M2.39 12.6C3.77 8.36 7.59 5 12 5c2.01 0 3.86.57 5.39 1.59" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M14.12 9.88L21 5.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
                        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </button>
                </div>
              </label>

              <div className="flex items-center justify-between text-sm">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 rounded border-slate-300" />
                  <span className="text-slate-700">Remember me</span>
                </label>
                <button type="button" className="text-emerald-700 hover:underline">Forgot?</button>
              </div>

              <button type="submit" className="w-full mt-3 py-2 rounded-md bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition">
                Sign in
              </button>
            </form>

            <div className="mt-4 text-center text-sm text-slate-800/70">
              <span className="inline-block px-3 py-1 bg-white/60 rounded-full">Or continue with</span>
            </div>

            <div className="mt-4 flex gap-3">
              <button
                onClick={() => alert('Demo Google Sign-in (not implemented)')}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-md border border-slate-200 bg-white hover:shadow"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
                  <path d="M21 12.2c0-.63-.06-1.24-.18-1.82H12v3.4h4.92c-.21 1.1-.84 2.07-1.78 2.71v2.26h2.88C19.74 18.52 21 15.6 21 12.2z" fill="#4285F4"/>
                  <path d="M12 22c2.43 0 4.47-.8 5.96-2.17l-2.88-2.26c-.8.54-1.81.86-3.08.86-2.36 0-4.36-1.6-5.08-3.75H3.96v2.36C5.46 19.9 8.48 22 12 22z" fill="#34A853"/>
                  <path d="M6.92 14.68A6.99 6.99 0 0 1 6.5 12c0-.83.14-1.62.42-2.34V7.3H3.96A10.01 10.01 0 0 0 2 12c0 1.68.41 3.27 1.12 4.68l3.8-1.99z" fill="#FBBC05"/>
                  <path d="M12 7.9c1.32 0 2.5.45 3.43 1.35l2.57-2.5C16.39 5.3 14.43 4.5 12 4.5 8.48 4.5 5.46 6.6 3.96 9.66l3.86 2.02C7.64 9.5 9.64 7.9 12 7.9z" fill="#EA4335"/>
                </svg>
                Google
              </button>

              <button onClick={() => alert('Demo SSO')} className="flex-1 py-2 rounded-md border border-slate-200 text-slate-700 bg-white/80 hover:shadow">
                SSO
              </button>
            </div>

            <div className="mt-4 text-center text-sm text-slate-700/80">
              <span>Don't have an account? </span>
              <button onClick={() => alert('Demo sign up')} className="text-emerald-700 hover:underline">Sign up</button>
            </div>
          </div>

          <div className="mt-4 text-center text-xs text-white/80">
            <span>© {new Date().getFullYear()} MedAssist</span>
          </div>
        </div>
      </div>
    </div>
  );
}
