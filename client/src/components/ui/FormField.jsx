import { CircleAlert } from 'lucide-react';

// label + input + error/hint ka wrapper
export default function FormField({ label, htmlFor, error, hint, ok, optional, className = '', children }) {
  return (
    <div className={`field ${className}`}>
      {label && (
        <label htmlFor={htmlFor}>
          {label}
          {optional && <span className="dim"> (optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <span className="field-error" role="alert"><CircleAlert size={13} />{error}</span>
      ) : ok ? (
        <span className="field-ok">{ok}</span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </div>
  );
}