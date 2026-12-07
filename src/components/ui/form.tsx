import { forwardRef } from "react";

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="eyebrow mb-3 block">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-[12px] text-white/40">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-line-strong bg-transparent px-4 py-3.5 text-[15px] text-white placeholder:text-white/30 outline-none transition-colors focus:border-white";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className = "", ...p }, ref) {
  return <input ref={ref} className={`${inputCls} ${className}`} {...p} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = "", ...p }, ref) {
  return <textarea ref={ref} className={`${inputCls} min-h-28 resize-y ${className}`} {...p} />;
});

export function Select({ className = "", children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputCls} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22><path d=%22M1 1l5 5 5-5%22 stroke=%22white%22 fill=%22none%22/></svg>')] bg-[right_1rem_center] bg-no-repeat pr-10 ${className}`} {...p}>
      {children}
    </select>
  );
}

export function Button({
  variant = "primary",
  className = "",
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" }) {
  const v =
    variant === "primary"
      ? "bg-white text-black hover:bg-white/90"
      : variant === "outline"
        ? "border border-line-strong text-white hover:border-white"
        : "text-white/70 hover:text-white";
  return (
    <button
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[14px] font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}
      {...p}
    />
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "warn"; children: React.ReactNode }) {
  const c = tone === "error" ? "border-red-400/40 text-red-200" : tone === "warn" ? "border-amber-300/30 text-amber-100/90" : "border-line-strong text-white/70";
  return <div className={`rounded-xl border px-4 py-3 text-[13px] leading-relaxed ${c}`}>{children}</div>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} aria-label="Loading" />;
}
