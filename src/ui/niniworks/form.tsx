"use client";

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { flushSync } from "react-dom";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "./cn";
import { formatAngka } from "./format";
import { parseDecimal, parseMoney } from "./input-rules";

export const control =
  "block w-full min-h-11 rounded-control border-[1.5px] border-line-strong bg-surface px-4 py-2.5 text-base text-ink placeholder:text-ink-subtle transition-shadow md:text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/20 disabled:bg-canvas disabled:text-ink-subtle aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15";

interface FieldMeta {
  label?: string;
  hint?: string;
  error?: string;
}

export function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  className,
  children,
}: FieldMeta & {
  id: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (!label && !hint && !error) return <div className={className}>{children}</div>;
  return (
    <div className={cn("min-w-0", className)}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
          {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-msg`} role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="mt-1.5 text-xs text-ink-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function describedBy(id: string, meta: FieldMeta) {
  return meta.error || meta.hint ? `${id}-msg` : undefined;
}

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size">,
    FieldMeta {
  wrapperClassName?: string;
}

export function Input({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  required,
  ...props
}: InputProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell
      id={fid}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <input
        id={fid}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, { hint, error })}
        className={cn(control, className)}
        {...props}
      />
    </FieldShell>
  );
}

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    FieldMeta {
  wrapperClassName?: string;
}

export function Textarea({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  required,
  rows = 4,
  ...props
}: TextareaProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell
      id={fid}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <textarea
        id={fid}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, { hint, error })}
        className={cn(control, "resize-y", className)}
        {...props}
      />
    </FieldShell>
  );
}

export interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement>,
    FieldMeta {
  wrapperClassName?: string;
}

export function Select({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  required,
  children,
  ...props
}: SelectProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell
      id={fid}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <div className="relative">
        <select
          id={fid}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, { hint, error })}
          className={cn(control, "appearance-none pr-10", className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
        />
      </div>
    </FieldShell>
  );
}

interface NumberFieldProps extends FieldMeta {
  value: number | null;
  onValueChange: (value: number | null) => void;
  id?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  wrapperClassName?: string;
}

/**
 * Angka polos saat fokus, format id-ID saat blur. Selama fokus, ketikan disimpan
 * apa adanya supaya koma tidak hilang sebelum angka di belakangnya diketik.
 */
function NumberField({
  value,
  onValueChange,
  label,
  hint,
  error,
  id,
  required,
  wrapperClassName,
  parse,
  plain,
  format,
  allowNegative,
  prefix,
  className,
  ...props
}: NumberFieldProps & {
  parse: (raw: string) => number | null;
  plain: (value: number) => string;
  format: (value: number) => string;
  allowNegative?: boolean;
  prefix?: ReactNode;
  className?: string;
  inputMode: "numeric" | "decimal";
}) {
  const auto = useId();
  const fid = id ?? auto;
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  let shown = "";
  // Ketikan dipakai hanya selama masih cocok dengan nilai dari induk.
  if (focused && draft !== null && parse(draft) === value) shown = draft;
  else if (value !== null) shown = focused ? plain(value) : format(value);

  return (
    <FieldShell
      id={fid}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <div className="relative">
        {prefix}
        <input
          id={fid}
          autoComplete="off"
          required={required}
          value={shown}
          onFocus={(e) => {
            const el = e.currentTarget;
            // Tab menyeleksi seluruh isian; seleksi itu hilang saat nilainya ditulis ulang.
            const all = el.value !== "" && el.selectionStart === 0 && el.selectionEnd === el.value.length;
            flushSync(() => setFocused(true));
            if (all) el.select();
          }}
          onBlur={() => {
            setFocused(false);
            setDraft(null);
          }}
          onChange={(e) => {
            const next = e.target.value.replace(allowNegative ? /[^\d.,-]/g : /[^\d.,]/g, "");
            setDraft(next);
            onValueChange(parse(next));
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, { hint, error })}
          className={cn(control, "tabular-nums", className)}
          {...props}
        />
      </div>
    </FieldShell>
  );
}

export interface MoneyInputProps extends NumberFieldProps {
  allowNegative?: boolean;
}

/** Input nominal Rupiah: tampil 1.500.000, nilai tersimpan angka bulat. */
export function MoneyInput({ allowNegative, placeholder = "0", ...props }: MoneyInputProps) {
  return (
    <NumberField
      {...props}
      placeholder={placeholder}
      inputMode="numeric"
      allowNegative={allowNegative}
      parse={(raw) => parseMoney(raw, { allowNegative })}
      plain={(v) => String(Math.round(v))}
      format={(v) => formatAngka(Math.round(v))}
      className="pl-11"
      prefix={
        <span
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-subtle"
        >
          Rp
        </span>
      }
    />
  );
}

const desimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 20 });
const desimalPolos = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 20,
  useGrouping: false,
});

export type DecimalInputProps = NumberFieldProps;

/** Input jumlah berkoma (kg, meter, jam): tampil 1.234,5. */
export function DecimalInput(props: DecimalInputProps) {
  return (
    <NumberField
      {...props}
      inputMode="decimal"
      parse={parseDecimal}
      plain={(v) => desimalPolos.format(v)}
      format={(v) => desimal.format(v)}
    />
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Cari...",
  className,
  "aria-label": ariaLabel = "Cari",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(control, "pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden")}
      />
      {value && (
        <button
          type="button"
          aria-label="Hapus pencarian"
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-control text-ink-subtle hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode }) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-ink",
        className,
      )}
    >
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 rounded-md border-line-strong accent-accent-strong"
        {...props}
      />
      <span className="min-w-0">{label}</span>
    </label>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{label}</p>
        {description && <p className="text-xs text-ink-subtle">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={typeof label === "string" ? label : undefined}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full border-[1.5px] border-line-strong transition-colors disabled:opacity-50",
          checked ? "bg-accent-strong" : "bg-soft",
          focus && "ring-4 ring-accent/20",
        )}
      >
        <span
          className={cn(
            "absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-[1.5px] border-line-strong bg-surface transition-[left] duration-200",
            checked ? "left-[calc(100%-22px)]" : "left-0.5",
          )}
        />
      </button>
    </div>
  );
}
