'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { RegisterBusinessPayload, sellerApi } from '../../lib/auth-seller';
import type { AppMessages } from '../i18n/LocaleProvider';

interface BusinessRegistrationFormProps {
  locale: Locale;
  messages: AppMessages;
  onSuccess?: (result: unknown) => void;
}

export function BusinessRegistrationForm({
  locale,
  messages,
  onSuccess,
}: BusinessRegistrationFormProps) {
  const [categories, setCategories] = useState<
    Array<{ id: string; nameEn: string; nameBn: string }>
  >([]);
  const [ownerName, setOwnerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [latitude, setLatitude] = useState('23.8103');
  const [longitude, setLongitude] = useState('90.4125');
  const [acceptAgreement, setAcceptAgreement] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    sellerApi
      .getCategories(locale)
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        setCategories(list);
        if (list.length > 0) {
          setCategoryId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {
        // ক্যাটাগরি লোড না হলে ম্যানুয়াল ID বা খালি লিস্টে fallback রাখা যায়
      });
    return () => {
      active = false;
    };
  }, [locale]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptAgreement) {
      setError(
        locale === 'bn'
          ? 'সেলার চুক্তিপত্র গ্রহণ করা আবশ্যক'
          : 'You must accept the Seller Agreement',
      );
      return;
    }

    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      setError(
        locale === 'bn'
          ? 'সঠিক অক্ষাংশ ও দ্রাঘিমাংশ দিন'
          : 'Please enter valid latitude and longitude',
      );
      return;
    }

    const payload: RegisterBusinessPayload = {
      ownerName,
      businessName,
      businessEmail,
      businessPhone,
      addressLine,
      district,
      area,
      latitude: latNum,
      longitude: lngNum,
      categoryId,
      acceptAgreement,
    };

    setLoading(true);
    try {
      const res = await sellerApi.registerBusiness(payload);
      setSubmitted(true);
      onSuccess?.(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 max-w-xl">
      <h2>{messages.seller.registerBusinessTitle}</h2>
      {error && <p role="alert">{error}</p>}
      {submitted && (
        <p>
          {locale === 'bn'
            ? 'ব্যবসার তথ্য সফলভাবে জমা দেওয়া হয়েছে।'
            : 'Business details submitted successfully.'}
        </p>
      )}
      <input
        type="text"
        placeholder={messages.seller.ownerName}
        value={ownerName}
        onChange={(e) => setOwnerName(e.target.value)}
        required
      />
      <input
        type="text"
        placeholder={messages.seller.businessName}
        value={businessName}
        onChange={(e) => setBusinessName(e.target.value)}
        required
      />
      <input
        type="email"
        placeholder={messages.seller.businessEmail}
        value={businessEmail}
        onChange={(e) => setBusinessEmail(e.target.value)}
        required
      />
      <input
        type="tel"
        placeholder={messages.seller.businessPhone}
        value={businessPhone}
        onChange={(e) => setBusinessPhone(e.target.value)}
        required
      />
      {categories.length > 0 ? (
        <select
          aria-label={messages.seller.category}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          required
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {locale === 'bn' ? cat.nameBn || cat.nameEn : cat.nameEn || cat.nameBn}
            </option>
          ))}
        </select>
      ) : (
        <input
          type="text"
          placeholder={messages.seller.category}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          required
        />
      )}
      <input
        type="text"
        placeholder={messages.seller.addressLine}
        value={addressLine}
        onChange={(e) => setAddressLine(e.target.value)}
        required
      />
      <input
        type="text"
        placeholder={messages.seller.district}
        value={district}
        onChange={(e) => setDistrict(e.target.value)}
        required
      />
      <input
        type="text"
        placeholder={messages.seller.area}
        value={area}
        onChange={(e) => setArea(e.target.value)}
        required
      />
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Latitude"
          value={latitude}
          onChange={(e) => setLatitude(e.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Longitude"
          value={longitude}
          onChange={(e) => setLongitude(e.target.value)}
          required
        />
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={acceptAgreement}
          onChange={(e) => setAcceptAgreement(e.target.checked)}
        />
        <span>{messages.seller.acceptAgreement}</span>
      </label>
      <button type="submit" disabled={loading}>
        {loading ? messages.common.loading : messages.common.submit}
      </button>
    </form>
  );
}
