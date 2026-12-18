import React, { useState, useEffect } from 'react';
import { LogIn, UserPlus, ShieldCheck, Info, Globe, Headphones, Cpu } from 'lucide-react';

const AuthPage = ({ initialMode = 'login', onAuthSuccess, onOpenAbout, statusMessage }) => {
  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    const targetPath = nextMode === 'register' ? '/register' : '/login';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login'
        ? { email: email.trim(), password }
        : { name: name.trim(), email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }

      setPassword('');
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container auth-page-container">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="36" height="36">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" x2="12" y1="19" y2="22"/>
            </svg>
          </div>
          <div>
            <h1>EchoSync</h1>
            <p>Real-Time Translation & Audiodub Companion</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="install-app-btn"
            onClick={onOpenAbout}
          >
            <Info size={14} />
            <span>About</span>
          </button>
          {statusMessage && (
            <div className="status-badge">
              <div className="dot" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>
      </header>

      <main className="auth-layout">
        {/* Left: App Overview Card */}
        <section className="card-panel auth-intro-card">
          <div className="panel-header" style={{ marginBottom: '1rem' }}>
            <h2 className="panel-title" style={{ fontSize: '1.4rem' }}>
              <ShieldCheck size={22} />
              Sign in to start translating
            </h2>
          </div>
          <p style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '1.25rem' }}>
            EchoSync translates live speech and typed phrases in real time across <strong>20 Indian</strong> and <strong>12 global</strong> languages with spoken audio output and phonetic <em>Sounds Like</em> guides.
          </p>

          <div className="auth-highlights">
            <div className="auth-highlight-item">
              <Cpu size={17} />
              <div>
                <strong>Chrome Keyless (Main) + Gemini AI (Backup)</strong>
                <span>Works free out of the box—no API key required.</span>
              </div>
            </div>
            <div className="auth-highlight-item">
              <Globe size={17} />
              <div>
                <strong>20 Indian Languages + Sounds Like</strong>
                <span>Live switching, quick pairs, and phonetic pronunciation.</span>
              </div>
            </div>
            <div className="auth-highlight-item">
              <Headphones size={17} />
              <div>
                <strong>Earbuds Fast Mode &amp; Mobile PWA</strong>
                <span>Zero-lag full-duplex audio and installable mobile view.</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Dedicated Login / Register Form */}
        <section className="card-panel auth-form-card">
          <div className="mode-selector" style={{ marginBottom: '1.25rem' }}>
            <button
              type="button"
              className={`mode-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              <LogIn size={15} />
              Sign In
            </button>
            <button
              type="button"
              className={`mode-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              <UserPlus size={15} />
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {mode === 'register' && (
              <div className="control-group">
                <label className="control-label" htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  className="form-input"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="control-group">
              <label className="control-label" htmlFor="auth-email">Email / Username</label>
              <input
                id="auth-email"
                name="email"
                type="text"
                required
                autoComplete="username"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="control-group">
              <label className="control-label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="form-input"
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <div style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
                fontSize: '0.84rem'
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.95rem', marginTop: '0.25rem' }}
              disabled={loading}
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};

export default AuthPage;
