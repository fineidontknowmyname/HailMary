import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type StatusTone = 'error' | 'success' | 'warning' | 'info';

interface StatusMessageProps {
  message: string;
  tone?: StatusTone;
  title?: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
}

const icons = {
  error: AlertCircle,
  success: CheckCircle2,
  warning: AlertTriangle,
  info: Info,
};

export function StatusMessage({ message, tone = 'info', title, action, onDismiss }: StatusMessageProps) {
  const Icon = icons[tone];
  return (
    <div
      className="reference-status"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      <Icon size={16} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <div className="reference-label">{title}</div>}
        <p className="m-0 text-sm">{message}</p>
      </div>
      {action}
      {onDismiss && (
        <button type="button" className="status-dismiss" aria-label="Dismiss message" onClick={onDismiss}>
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
