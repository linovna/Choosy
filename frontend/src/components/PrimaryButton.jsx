export function PrimaryButton({ children, className = "", disabled, type = "button", ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        "rounded-m px-4 py-2 font-body text-m shadow-sm transition-transform duration-150",
        "bg-primary text-text-accent hover:bg-primary-hovered hover:shadow-md active:bg-primary-pressed active:shadow-sm",
        "disabled:bg-primary-disabled disabled:text-text-primary-disabled disabled:shadow-none disabled:cursor-not-allowed",
        "hover:scale-[1.02] active:scale-[1]",
        className
      ].join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
