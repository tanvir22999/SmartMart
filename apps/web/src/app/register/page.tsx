"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Check, ErrorNote, Field, Page, Submit } from "@/components/form";
import { useApp } from "@/components/providers";
import { api } from "@/lib/api";

export default function RegisterPage() {
  const { t, errorText } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const phone = String(form.get("phone"));
    setBusy(true);
    setError("");
    try {
      await api("/auth/register", "POST", {
        name: form.get("name"),
        email,
        phone,
        password: form.get("password"),
        ageConfirmed: form.has("ageConfirmed"),
        acceptedTerms: form.has("acceptedTerms"),
        acceptedPrivacy: form.has("acceptedPrivacy"),
      });
      sessionStorage.setItem("smartmart-verify", JSON.stringify({ email, phone }));
      router.push("/verify");
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Page title={t.register}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t.name} name="name" required maxLength={120} autoComplete="name" />
        <Field label={t.email} name="email" type="email" required autoComplete="email" />
        <Field
          label={t.phone}
          hint={t.phoneHint}
          name="phone"
          required
          inputMode="tel"
          pattern="(\+8801|01)[3-9][0-9]{8}"
          autoComplete="tel"
        />
        <Field
          label={t.password}
          hint={t.passwordHint}
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
        />
        <Check name="ageConfirmed" label={t.confirmAge} />
        <Check name="acceptedTerms" label={t.acceptTerms} />
        <Check name="acceptedPrivacy" label={t.acceptPrivacy} />
        <ErrorNote message={error} />
        <Submit busy={busy}>{busy ? t.loading : t.register}</Submit>
      </form>
      <Link href="/login" className="underline">
        {t.haveAccount}
      </Link>
    </Page>
  );
}
