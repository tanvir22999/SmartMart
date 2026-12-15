"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ErrorNote, Field, Page, Submit } from "@/components/form";
import { useApp } from "@/components/providers";
import { api, ApiError } from "@/lib/api";

type Purpose = "EMAIL" | "PHONE";

function savedTarget(purpose: Purpose) {
  try {
    const saved = JSON.parse(sessionStorage.getItem("smartmart-verify") ?? "{}");
    return String((purpose === "EMAIL" ? saved.email : saved.phone) ?? "");
  } catch {
    return "";
  }
}

function CodeForm({ purpose, onActive }: { purpose: Purpose; onActive: () => void }) {
  const { t, errorText } = useApp();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const label = purpose === "EMAIL" ? t.email : t.phone;

  async function run(form: HTMLFormElement, resend: boolean) {
    const data = new FormData(form);
    const target = String(data.get("target"));
    setBusy(true);
    setError("");
    setNote("");
    try {
      if (resend) {
        await api("/auth/resend-otp", "POST", { purpose, target });
        setNote(t.codeSent);
      } else {
        const result = await api<{ accountActive: boolean }>(
          "/auth/verify-otp",
          "POST",
          { purpose, target, code: data.get("code") },
        );
        setDone(true);
        if (result.accountActive) onActive();
      }
    } catch (failure) {
      const wrongCode =
        !resend && failure instanceof ApiError && failure.status === 400;
      setError(wrongCode ? t.errorCode : errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p>✓ {label}: {t.verified}</p>;

  return (
    <form
      className="space-y-2 rounded border border-current/15 p-3"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void run(event.currentTarget, false);
      }}
    >
      <Field
        label={label}
        name="target"
        required
        defaultValue={typeof window === "undefined" ? "" : savedTarget(purpose)}
        suppressHydrationWarning
      />
      <Field
        label={purpose === "EMAIL" ? t.verifyEmail : t.verifyPhone}
        name="code"
        required
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        autoComplete="one-time-code"
      />
      <ErrorNote message={error} />
      {note && <p role="status">{note}</p>}
      <Submit busy={busy}>{t.verify}</Submit>
      <button
        type="button"
        disabled={busy}
        className="underline"
        onClick={(event) => void run(event.currentTarget.form!, true)}
      >
        {t.resend}
      </button>
    </form>
  );
}

export default function VerifyPage() {
  const { t } = useApp();
  const [active, setActive] = useState(false);

  return (
    <Page title={t.verifyTitle}>
      <p>{active ? t.allVerified : t.verifyHelp}</p>
      {active ? (
        <Link href="/login" className="underline">
          {t.login}
        </Link>
      ) : (
        <>
          <CodeForm purpose="EMAIL" onActive={() => setActive(true)} />
          <CodeForm purpose="PHONE" onActive={() => setActive(true)} />
        </>
      )}
    </Page>
  );
}
