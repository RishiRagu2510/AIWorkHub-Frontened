import { useRef, useState } from 'react';
import { useAuth } from './context';
import { passwordRequest } from './passwordApi';

export default function PasswordSignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'mustChange' | 'forgot' | 'forgotSent'
  const [pendingEmail, setPendingEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const lock = useRef(false);
  const { restore } = useAuth();

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    try {
      const res = await passwordRequest('login', {
        email: values.email.trim(),
        password: values.password,
      });
      if (res?.requirePasswordChange) {
        setPendingEmail(values.email.trim());
        setCurrentPassword(values.password);
        setMode('mustChange');
        return;
      }
      form.reset();
      await restore();
    } catch (failure) {
      setError(failure.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    if (lock.current) return;
    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from temporary password.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await passwordRequest('change', {
        email: pendingEmail,
        currentPassword,
        newPassword,
      });
      await restore();
    } catch (failure) {
      setError(failure.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();
    if (lock.current) return;
    if (!forgotEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await passwordRequest('forgot', { email: forgotEmail.trim() });
      setMode('forgotSent');
    } catch (failure) {
      setError(failure.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (mode === 'forgotSent') {
    return (
      <section className="password-signin" aria-label="Password reset sent">
        <div style={{ marginBottom: '1rem', fontSize: '0.875rem', color: '#4b5563', lineHeight: '1.5' }}>
          <strong style={{ color: '#111827', display: 'block', marginBottom: '0.25rem' }}>Check your email</strong>
          If an account exists for <strong style={{ color: '#111827' }}>{forgotEmail}</strong>, we have sent a password reset link to your inbox.
        </div>
        <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '1rem' }}>
          The link is valid for 1 hour. You can also sign in anytime using your Google account.
        </p>
        <button
          type="button"
          className="primary"
          style={{ width: '100%' }}
          onClick={() => {
            setMode('login');
            setError('');
          }}
        >
          Return to sign in
        </button>
      </section>
    );
  }

  if (mode === 'forgot') {
    return (
      <section className="password-signin" aria-label="Forgot password">
        <div style={{ marginBottom: '1rem', fontSize: '0.875rem', color: '#4b5563', lineHeight: '1.4' }}>
          <strong style={{ color: '#111827' }}>Reset your password</strong>
          <br />
          Enter your company email and we will send you a link to reset your password.
        </div>
        <form onSubmit={handleForgotPassword}>
          <fieldset disabled={busy}>
            <label>
              Company email
              <input
                type="email"
                required
                maxLength={320}
                placeholder="you@company.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
              />
            </label>
            <button className="primary" type="submit">
              {busy ? 'Sending link…' : 'Send reset link'}
            </button>
            <button
              type="button"
              style={{
                marginTop: '0.5rem',
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                cursor: 'pointer',
                width: '100%',
                fontSize: '0.875rem',
              }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Back to sign in
            </button>
          </fieldset>
        </form>
        {error && (
          <p role="alert" className="password-auth-error">
            {error}
          </p>
        )}
      </section>
    );
  }

  if (mode === 'mustChange') {
    return (
      <section className="password-signin" aria-label="Change temporary password">
        <div style={{ marginBottom: '1rem', fontSize: '0.875rem', color: '#4b5563', lineHeight: '1.4' }}>
          <strong style={{ color: '#111827' }}>Temporary password verified.</strong>
          <br />
          Please set a permanent password to complete your account setup.
        </div>
        <form onSubmit={handleChangePassword}>
          <fieldset disabled={busy}>
            <label>
              New permanent password
              <input
                type="password"
                required
                minLength={12}
                maxLength={128}
                placeholder="At least 12 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                required
                minLength={12}
                maxLength={128}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>
            <button className="primary" type="submit">
              {busy ? 'Setting password…' : 'Set permanent password & sign in'}
            </button>
            <button
              type="button"
              style={{
                marginTop: '0.5rem',
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                cursor: 'pointer',
                width: '100%',
                fontSize: '0.875rem',
              }}
              onClick={() => {
                setMode('login');
                setError('');
                setNewPassword('');
                setConfirmPassword('');
              }}
            >
              Back to sign in
            </button>
          </fieldset>
        </form>
        {error && (
          <p role="alert" className="password-auth-error">
            {error}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="password-signin" aria-label="Email sign-in">
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>
            Company email
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              maxLength={320}
              placeholder="you@company.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-0.25rem', marginBottom: '0.75rem' }}>
            <button
              type="button"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#2563eb',
                cursor: 'pointer',
                fontSize: '0.85rem',
                padding: 0,
                textDecoration: 'underline',
              }}
              onClick={() => {
                setError('');
                setMode('forgot');
              }}
            >
              Forgot password?
            </button>
          </div>
          <button className="primary" type="submit">
            {busy ? 'Please wait…' : 'Sign in with email'}
          </button>
        </fieldset>
      </form>
      {error && (
        <p role="alert" className="password-auth-error">
          {error}
        </p>
      )}
    </section>
  );
}
