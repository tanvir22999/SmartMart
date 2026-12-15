"use client";

import Link from "next/link";
import { Page } from "@/components/form";
import { useApp } from "@/components/providers";

export default function Home() {
  const { t, user } = useApp();
  const button =
    "block rounded border border-current/25 px-4 py-3 text-center font-medium";

  return (
    <Page title={t.appName}>
      <p>{t.tagline}</p>
      {user === undefined && <p>{t.loading}</p>}
      {user && (
        <p>
          {t.signedInAs}: <strong>{user.name}</strong>
        </p>
      )}
      {user === null && (
        <>
          <Link href="/register" className={button}>
            {t.register}
          </Link>
          <Link href="/login" className={button}>
            {t.login}
          </Link>
        </>
      )}
      <Link href="/seller/register" className={button}>
        {t.sell}
      </Link>
    </Page>
  );
}
