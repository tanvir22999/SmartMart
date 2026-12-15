"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  ErrorNote,
  Field,
  inputClass,
  Page,
  Submit,
} from "@/components/form";
import { useApp } from "@/components/providers";
import { api, ApiError } from "@/lib/api";

type Category = { id: string; nameBn: string; nameEn: string };
type Business = {
  businessName: string;
  status:
    | "DRAFT"
    | "PENDING_VERIFICATION"
    | "APPROVED"
    | "REJECTED"
    | "SUSPENDED";
  rejectionReason: string | null;
};

export default function SellerRegisterPage() {
  const { t, lang, user, setUser, errorText } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [business, setBusiness] = useState<Business | null | undefined>();
  const [position, setPosition] = useState({ latitude: "", longitude: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isSeller = user?.roles.includes("BUSINESS");

  useEffect(() => {
    api<Category[]>("/categories")
      .then(setCategories)
      .catch((failure) => setError(errorText(failure)));
  }, [errorText]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = isSeller
      ? api<Business>("/seller/business")
      : Promise.resolve(null);
    load
      .then((result) => active && setBusiness(result))
      .catch((failure) => {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 404) {
          setBusiness(null);
        } else {
          setError(errorText(failure));
        }
      });
    return () => {
      active = false;
    };
  }, [user, isSeller, errorText]);

  function locate() {
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) =>
        setPosition({
          latitude: coords.latitude.toFixed(6),
          longitude: coords.longitude.toFixed(6),
        }),
      () => setError(t.locationFailed),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name));
    setBusy(true);
    setError("");
    try {
      const created = await api<Business>("/seller/business", "POST", {
        ownerName: text("ownerName"),
        businessName: text("businessName"),
        businessEmail: text("businessEmail"),
        businessPhone: text("businessPhone"),
        categoryId: text("categoryId"),
        addressLine: text("addressLine"),
        district: text("district"),
        area: text("area"),
        latitude: Number(position.latitude),
        longitude: Number(position.longitude),
        acceptAgreement: form.has("acceptAgreement"),
      });
      setBusiness(created);
      if (user) setUser({ ...user, roles: [...user.roles, "BUSINESS"] });
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  if (user === null) {
    return (
      <Page title={t.businessTitle}>
        <p>{t.signInFirst}</p>
        <Link href="/login" className="block underline">
          {t.login}
        </Link>
        <Link href="/register" className="block underline">
          {t.register}
        </Link>
      </Page>
    );
  }

  if (business) {
    return (
      <Page title={t.yourBusiness}>
        <p className="text-xl">{business.businessName}</p>
        <p>
          {t.status}: <strong>{t[`status_${business.status}`]}</strong>
        </p>
        <ErrorNote message={business.rejectionReason ?? ""} />
      </Page>
    );
  }

  if (business === undefined) {
    return (
      <Page title={t.businessTitle}>
        <p>{t.loading}</p>
        <ErrorNote message={error} />
      </Page>
    );
  }

  return (
    <Page title={t.businessTitle}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t.ownerName} name="ownerName" required maxLength={120} />
        <Field label={t.businessName} name="businessName" required maxLength={180} />
        <Field label={t.businessEmail} name="businessEmail" type="email" required />
        <Field
          label={t.businessPhone}
          hint={t.phoneHint}
          name="businessPhone"
          required
          inputMode="tel"
          pattern="(\+8801|01)[3-9][0-9]{8}"
        />
        <label className="block space-y-1">
          <span className="font-medium">{t.category}</span>
          <select name="categoryId" required className={inputClass} defaultValue="">
            <option value="" disabled>
              {t.choose}
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id} className="text-black">
                {lang === "en" ? category.nameEn : category.nameBn}
              </option>
            ))}
          </select>
        </label>
        <Field label={t.addressLine} name="addressLine" required maxLength={250} />
        <Field label={t.district} name="district" required maxLength={60} />
        <Field label={t.area} name="area" required maxLength={80} />
        <button type="button" onClick={locate} className="underline">
          {t.useMyLocation}
        </button>
        {(["latitude", "longitude"] as const).map((key) => (
          <Field
            key={key}
            label={t[key]}
            type="number"
            step="any"
            required
            min={key === "latitude" ? -90 : -180}
            max={key === "latitude" ? 90 : 180}
            value={position[key]}
            onChange={(event) =>
              setPosition((old) => ({ ...old, [key]: event.target.value }))
            }
          />
        ))}
        <Check name="acceptAgreement" label={t.acceptAgreement} />
        <ErrorNote message={error} />
        <Submit busy={busy}>{busy ? t.loading : t.submit}</Submit>
      </form>
    </Page>
  );
}
