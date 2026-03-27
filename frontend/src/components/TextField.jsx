export function TextField({ label, id, className = "", ...rest }) {
  const inputId = id || (label ? label.replace(/\s+/g, "-").toLowerCase() : undefined);
  return (
    <label className={`flex flex-col gap-1 text-s text-text-main ${className}`} htmlFor={inputId}>
      {label ? <span className="text-text-main">{label}</span> : null}
      <input
        id={inputId}
        className="rounded-m border border-divider-main bg-surface-main px-3 py-2 text-m text-text-accent outline-none transition-colors focus:border-primary"
        {...rest}
      />
    </label>
  );
}
