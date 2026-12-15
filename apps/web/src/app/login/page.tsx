"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ErrorNote, Field, Page, Submit } from "@/components/form";
import { useApp } from "@/components/providers";
import { signIn } from "@/lib/api";

export default function LoginPage() {
  const { t, errorText, setUser } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      setUser(
        await signIn(String(form.get("identifier")), String(form.get("password"))),
      );
      router.push("/");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title={t.login}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t.identifier} name="identifier" required autoComplete="username" />
        <Field
          label={t.password}
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="current-password"
        />
        <ErrorNote message={error} />
        <Submit busy={busy}>{busy ? t.loading : t.login}</Submit>
      </form>
      <Link href="/register" className="block underline">
        {t.noAccount}
      </Link>
      <Link href="/verify" className="block underline">
        {t.verifyTitle}
      </Link>
    </Page>
  );
}
