import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'border border-brand-action bg-brand-action text-white shadow-sm hover:border-brand-action-hover hover:bg-brand-action-hover',
  secondary: 'border border-border bg-surface text-foreground shadow-sm hover:border-brand-200 hover:bg-brand-50',
  quiet: 'border border-transparent bg-transparent text-muted hover:bg-background hover:text-foreground',
  danger: 'border border-danger-action bg-danger-action text-white shadow-sm hover:bg-danger-action-hover',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 text-sm',
  md: 'min-h-11 px-4 text-sm',
  lg: 'min-h-12 px-5 text-base',
};

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  className = '',
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return `inline-flex min-w-11 items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55 ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return <button type="button" className={buttonClasses({ variant, size, className })} {...props} />;
}

const fieldClasses =
  'min-h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base text-foreground shadow-sm outline-none transition placeholder:text-muted/75 hover:border-slate-400 focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/20 disabled:cursor-not-allowed disabled:bg-background disabled:text-muted sm:text-sm';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${fieldClasses} ${className ?? ''}`} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${fieldClasses} ${className ?? ''}`} {...props} />;
}

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`min-w-0 rounded-2xl border border-border bg-surface shadow-card ${className ?? ''}`}
      {...props}
    />
  );
}

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger';
}) {
  const tones = {
    neutral: 'bg-background text-foreground',
    brand: 'bg-brand-50 text-brand-950',
    success: 'bg-success-50 text-success-800',
    warning: 'bg-warning-50 text-warning-800',
    danger: 'bg-danger-50 text-danger-800',
  };
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-5 ${tones[tone]} ${className ?? ''}`}
      {...props}
    />
  );
}

export type FeedbackKind = 'loading' | 'empty' | 'error' | 'success';

export function Feedback({
  kind,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { kind: FeedbackKind }) {
  const styles: Record<FeedbackKind, string> = {
    loading: 'border-brand-100 bg-brand-50 text-brand-950',
    empty: 'border-dashed border-border bg-surface text-muted',
    error: 'border-danger-200 bg-danger-50 text-danger-800',
    success: 'border-success-200 bg-success-50 text-success-800',
  };
  const role = kind === 'error' ? 'alert' : 'status';
  return (
    <div
      role={role}
      aria-live={kind === 'error' ? 'assertive' : 'polite'}
      className={`rounded-2xl border p-4 text-sm leading-6 sm:p-5 ${styles[kind]} ${className ?? ''}`}
      {...props}
    />
  );
}

export function PageContainer({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className ?? ''}`}
      {...props}
    />
  );
}

/** Label + control (+ optional hint) with the label programmatically tied to the control. */
export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ''}`}>
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Checkbox row with a 44px-tall touch target. */
export function CheckboxField({
  label,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string }) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl text-sm ${className ?? ''}`}>
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 rounded border-border accent-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
