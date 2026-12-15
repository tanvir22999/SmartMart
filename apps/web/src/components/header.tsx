"use client";

import Link from "next/link";
import { useApp } from "./providers";

export function Header() {
  const { t, toggleLang, user, logout } = useApp();

  return (
    <header className="flex flex-wrap items-center gap-4 border-b border-current/10 px-4 py-3">
      <Link href="/" className="mr-auto text-lg font-semibold">
        {t.appName}
      </Link>
      <Link href="/seller/register">{t.sell}</Link>
      {user === null && <Link href="/login">{t.login}</Link>}
      {user && (
        <button type="button" onClick={() => void logout()}>
          {t.logout}
        </button>
      )}
      <button
        type="button"
        onClick={toggleLang}
        className="rounded border border-current/20 px-2 py-1"
      >
        {t.language}
      </button>
    </header>
  );
}
