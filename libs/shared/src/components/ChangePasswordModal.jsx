import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { passwordRequest } from '../features/auth/passwordApi';

export default function ChangePasswordModal({ open, close, user }) {
  const ref = useRef(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      setError('');
      setSuccess(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      dialog.showModal();
    } else {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current) return;
    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from current password.');
      return;
    }

    lock.current = true;
    setBusy(true);
    setError('');

    try {
      await passwordRequest('change', {
        email: user?.email,
        currentPassword,
        newPassword,
      });
      setSuccess(true);
      setTimeout(() => {
        close();
      }, 2000);
    } catch (err) {
      setError(err.message || 'Failed to update password.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      className="profile-settings"
      ref={ref}
      aria-labelledby="change-password-modal-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      style={{ maxWidth: '480px' }}
    >
      <div className="section-header">
        <div>
          <h2 id="change-password-modal-title">Change Password</h2>
          <p>Update your permanent account password.</p>
        </div>
        <button type="button" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </div>

      <div className="profile-settings-body">
        {success ? (
          <div style={{ textAlign: 'center', padding: '1.5rem 0', color: '#137333' }}>
            <p style={{ fontWeight: 600, fontSize: '1.1rem' }}>✓ Password updated successfully!</p>
            <p className="hint">This modal will close automatically.</p>
          </div>
        ) : (
          <form id="change-password-form" onSubmit={handleSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label htmlFor="cp-current" style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 500 }}>
                  Current password
                </label>
                <input
                  id="cp-current"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ccc' }}
                  disabled={busy}
                />
              </div>

              <div>
                <label htmlFor="cp-new" style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 500 }}>
                  New password (min 12 characters)
                </label>
                <input
                  id="cp-new"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ccc' }}
                  disabled={busy}
                />
              </div>

              <div>
                <label htmlFor="cp-confirm" style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 500 }}>
                  Confirm new password
                </label>
                <input
                  id="cp-confirm"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ccc' }}
                  disabled={busy}
                />
              </div>

              {error && (
                <div role="alert" style={{ color: '#d93025', fontSize: '0.875rem', background: '#fce8e6', padding: '0.5rem', borderRadius: '4px' }}>
                  {error}
                </div>
              )}
            </div>
          </form>
        )}
      </div>

      <div className="form-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
        <button type="button" onClick={close} disabled={busy}>
          Cancel
        </button>
        {!success && (
          <button type="submit" form="change-password-form" className="primary" disabled={busy}>
            {busy ? 'Updating…' : 'Update password'}
          </button>
        )}
      </div>
    </dialog>
  );
}
