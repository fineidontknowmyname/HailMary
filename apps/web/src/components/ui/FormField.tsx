import { cloneElement, type ReactElement } from 'react';

export function FormField({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }> }) {
  return <div>
    <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
    {cloneElement(children, { id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined })}
    {error && <p id={`${id}-error`} className="text-sm mt-2" role="status">{error}</p>}
  </div>;
}
