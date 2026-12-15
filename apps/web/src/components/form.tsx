import type { InputHTMLAttributes, ReactNode } from "react";

export const inputClass =
  "w-full rounded border border-current/25 bg-transparent px-3 py-2";

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1">
      <span className="font-medium">{label}</span>
      <input className={inputClass} {...input} />
      {hint && <span className="block text-sm opacity-70">{hint}</span>}
    </label>
  );
}

export function Check({ name, label }: { name: string; label: string }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" name={name} required />
      <span>{label}</span>
    </label>
  );
}

export function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded bg-emerald-700 px-4 py-2 font-medium text-white disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded border border-red-500 px-3 py-2">
      {message}
    </p>
  );
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md space-y-4 px-4 py-8">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}
