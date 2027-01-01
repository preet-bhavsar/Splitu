import React from 'react';
import { X, CheckCircle2, AlertCircle, Info, Wallet } from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { formatINR } from '@/core/money';
import { useAppStore } from '@/store/useAppStore';

/* -------------------------------------------------------------------------- */
/* Brand Logo                                                                 */
/* -------------------------------------------------------------------------- */
export function BrandLogo({ size = 'md', showTagline = false }: { size?: 'sm' | 'md' | 'lg'; showTagline?: boolean }) {
  const iconBox = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-11 w-11 rounded-xl' : 'h-9 w-9 rounded-xl';
  const iconSz = size === 'sm' ? 16 : size === 'lg' ? 22 : 18;
  const textSz = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5">
      <div className={cn('flex items-center justify-center bg-emerald-600 text-white shadow-sm', iconBox)}>
        <Wallet size={iconSz} strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <div className={cn('font-extrabold tracking-tight text-slate-900', textSz)}>
          Split<span className="text-emerald-600">u</span>
        </div>
        {showTagline ? (
          <p className="text-xs font-medium text-slate-500">Split bills, not friendships.</p>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const styles = {
    primary: 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-sm',
    secondary: 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
    outline: 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50',
    ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
  }[variant];

  const sizes = {
    sm: 'h-9 px-3.5 text-sm rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-12 px-6 text-base rounded-xl gap-2',
  }[size];

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        styles,
        sizes,
        className,
      )}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : null}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Card                                                                       */
/* -------------------------------------------------------------------------- */
export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Form Controls                                                              */
/* -------------------------------------------------------------------------- */
interface FieldProps {
  label?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export function Field({ label, error, hint, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      {label ? <label className="block text-sm font-semibold text-slate-800">{label}</label> : null}
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }
>(({ className, error, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50 disabled:text-slate-500',
      error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 transition-colors focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20',
      className,
    )}
    {...props}
  />
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

/* -------------------------------------------------------------------------- */
/* MoneyText (tabular numerals)                                               */
/* -------------------------------------------------------------------------- */
export function MoneyText({
  paise,
  colored = false,
  showSign = false,
  compactWhole = false,
  className,
}: {
  paise: number;
  colored?: boolean;
  showSign?: boolean;
  compactWhole?: boolean;
  className?: string;
}) {
  const colorClass = !colored
    ? ''
    : paise > 0
      ? 'text-emerald-600'
      : paise < 0
        ? 'text-rose-600'
        : 'text-slate-500';
  return (
    <span className={cn('tabular-nums font-semibold', colorClass, className)}>
      {formatINR(paise, { showSign, compactWhole })}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatar & Badge                                                             */
/* -------------------------------------------------------------------------- */
export function Avatar({
  name,
  color = '#059669',
  size = 'md',
  photoURL,
}: {
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  photoURL?: string | null;
}) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const sz = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  }[size];

  if (photoURL && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={name}
        title={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={cn('inline-block shrink-0 rounded-full object-cover', sz)}
      />
    );
  }

  return (
    <div
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white', sz)}
      style={{ backgroundColor: color }}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'emerald' | 'rose' | 'amber' | 'sky';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-700',
    emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15',
    rose: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/15',
    amber: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20',
    sky: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/15',
  }[tone];

  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', tones, className)}>
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* PageHeader & EmptyState                                                    */
/* -------------------------------------------------------------------------- */
export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2.5">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
      {icon ? (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal & ConfirmDialog                                                      */
/* -------------------------------------------------------------------------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn('w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated', maxWidth)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* ToastContainer                                                             */
/* -------------------------------------------------------------------------- */
export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  const dismiss = useAppStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 md:bottom-5" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.tone === 'error' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2;
        const style =
          t.tone === 'error'
            ? 'border-rose-200 bg-rose-50 text-rose-800'
            : t.tone === 'info'
              ? 'border-sky-200 bg-sky-50 text-sky-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900';
        return (
          <div
            key={t.id}
            className={cn(
              'flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-elevated',
              style,
            )}
          >
            <Icon size={17} className="shrink-0" />
            <span>{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)} className="ml-2 opacity-60 hover:opacity-100">
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
