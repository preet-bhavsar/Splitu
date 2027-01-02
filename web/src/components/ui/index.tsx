import React from 'react';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { formatINR } from '@/core/money';
import { useAppStore } from '@/store/useAppStore';

/* -------------------------------------------------------------------------- */
/* Paymigo Brand Logo (Split-payment interlocking arrows in orange & red)     */
/* -------------------------------------------------------------------------- */
export function PaymigoIcon({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#171719" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="14.5" stroke="#303034" strokeWidth="3" />
      <path
        d="M16 25.5C16 22.46 18.46 20 21.5 20H39a2.5 2.5 0 0 1 0 5H21.5a.5.5 0 0 0-.5.5v4.5a2.5 2.5 0 0 1-5 0v-4.5z"
        fill="#FF7A00"
      />
      <path d="M40.5 16l7.5 6.5-7.5 6.5v-13z" fill="#FF7A00" />
      <path
        d="M48 38.5C48 41.54 45.54 44 42.5 44H25a2.5 2.5 0 0 1 0-5h17.5a.5.5 0 0 0 .5-.5V34a2.5 2.5 0 0 1 5 0v4.5z"
        fill="#F04438"
      />
      <path d="M23.5 48L16 41.5l7.5-6.5v13z" fill="#F04438" />
    </svg>
  );
}

export function BrandLogo({
  size = 'md',
  showTagline = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}) {
  const iconSz = size === 'sm' ? 32 : size === 'lg' ? 44 : 36;
  const textSz = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5">
      <PaymigoIcon size={iconSz} />
      <div className="leading-tight">
        <div className={cn('font-extrabold tracking-tight text-white', textSz)}>
          Pay<span className="text-[#FF7A00]">migo</span>
        </div>
        {showTagline ? (
          <p className="text-xs font-medium text-[#A1A1AA]">Split smart. Pay together.</p>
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
    primary:
      'bg-[#FF7A00] text-[#0B0B0D] font-bold hover:bg-[#FF8C1A] active:bg-[#E56E00] shadow-glow',
    secondary:
      'bg-[#FF7A00]/15 text-[#FF9933] border border-[#FF7A00]/25 hover:bg-[#FF7A00]/25 active:bg-[#FF7A00]/30',
    outline:
      'border border-[#303034] bg-[#222225] text-white hover:bg-[#2C2C31] hover:border-[#404047] active:bg-[#1B1B1E]',
    ghost: 'text-[#A1A1AA] hover:bg-[#222225] hover:text-white',
    danger:
      'bg-[#F04438] text-white hover:bg-[#D92D20] active:bg-[#B42318] shadow-sm',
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
        'inline-flex items-center justify-center font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7A00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap',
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
        'rounded-2xl border border-[#303034] bg-[#171719] p-5 shadow-card transition-colors',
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
      {label ? <label className="block text-sm font-semibold text-white">{label}</label> : null}
      {children}
      {error ? (
        <p className="text-xs font-medium text-[#F04438]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[#A1A1AA]">{hint}</p>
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
      'h-11 w-full rounded-xl border bg-[#222225] px-3.5 text-sm text-white placeholder:text-[#71717A] transition-colors focus:outline-none focus:ring-2 disabled:bg-[#171719] disabled:text-[#71717A]',
      error
        ? 'border-[#F04438] focus:border-[#F04438] focus:ring-[#F04438]/25'
        : 'border-[#303034] focus:border-[#FF7A00] focus:ring-[#FF7A00]/25',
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
      'h-11 w-full rounded-xl border border-[#303034] bg-[#222225] px-3.5 text-sm text-white transition-colors focus:border-[#FF7A00] focus:outline-none focus:ring-2 focus:ring-[#FF7A00]/25',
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
      'w-full rounded-xl border border-[#303034] bg-[#222225] px-3.5 py-2.5 text-sm text-white placeholder:text-[#71717A] transition-colors focus:border-[#FF7A00] focus:outline-none focus:ring-2 focus:ring-[#FF7A00]/25',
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
      ? 'text-[#22C55E]'
      : paise < 0
        ? 'text-[#F04438]'
        : 'text-[#A1A1AA]';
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
  color = '#FF7A00',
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
        className={cn('inline-block shrink-0 rounded-full object-cover ring-1 ring-[#303034]', sz)}
      />
    );
  }

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-1 ring-white/10',
        sz,
      )}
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
    neutral: 'bg-[#222225] text-[#A1A1AA] ring-1 ring-inset ring-[#303034]',
    emerald: 'bg-[#22C55E]/15 text-[#4ADE80] ring-1 ring-inset ring-[#22C55E]/30',
    rose: 'bg-[#F04438]/15 text-[#FF6B60] ring-1 ring-inset ring-[#F04438]/30',
    amber: 'bg-[#FF7A00]/15 text-[#FF9933] ring-1 ring-inset ring-[#FF7A00]/30',
    sky: 'bg-[#FF7A00]/10 text-[#FFB366] ring-1 ring-inset ring-[#FF7A00]/20',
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
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[28px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-[#A1A1AA]">{subtitle}</p> : null}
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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#303034] bg-[#171719] px-6 py-12 text-center">
      {icon ? (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF7A00]/15 text-[#FF7A00]">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-bold text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#A1A1AA]">{description}</p>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn('w-full rounded-2xl border border-[#303034] bg-[#171719] p-6 shadow-elevated', maxWidth)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-extrabold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#222225] hover:text-white"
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
      <p className="text-sm leading-relaxed text-[#A1A1AA]">{description}</p>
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
            ? 'border-[#F04438]/40 bg-[#1F1414] text-[#FF8A80]'
            : t.tone === 'info'
              ? 'border-[#FF7A00]/40 bg-[#1F1914] text-[#FFB366]'
              : 'border-[#22C55E]/40 bg-[#141F18] text-[#4ADE80]';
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
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="ml-2 opacity-60 transition-opacity hover:opacity-100"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
