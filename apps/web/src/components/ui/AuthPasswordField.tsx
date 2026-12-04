import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';

export function AuthPasswordField({ id, label, value, onChange, autoComplete = 'new-password', minLength = 8, error, disabled }: {
  id: string; label: string; value: string; onChange: (value: string) => void; autoComplete?: string; minLength?: number; error?: string; disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return <div className="auth-field">
    <label htmlFor={id} className="reference-label block mb-2">{label}</label>
    <div className="auth-field-control">
      <LockKeyhole size={16} className="auth-field-icon" aria-hidden="true" />
      <input id={id} type={visible ? 'text' : 'password'} value={value} onChange={event => onChange(event.target.value)} required minLength={minLength} autoComplete={autoComplete} disabled={disabled} className="reference-input" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
      <button type="button" className="auth-password-toggle" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} disabled={disabled}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </div>
    {error && <p id={`${id}-error`} role="status" className="text-sm mt-2">{error}</p>}
  </div>;
}
