'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ApiError, apiRequest } from '../../lib/api-client';
import { mergeGuestCartToAccount, readGuestCart } from '../../lib/cart';
import type { CartView, GuestCartItem } from '../../lib/cart';
import { useLocale } from '../i18n/LocaleProvider';
import { formatPrice } from '../catalogue/CatalogueShell';

export function ShoppingCart() {
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const t = useCallback((bangla: string, english: string) => bn ? bangla : english, [bn]);
  const [cart, setCart] = useState<CartView | null>(null);
  const [guestItems, setGuestItems] = useState<GuestCartItem[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draftQuantities, setDraftQuantities] = useState<Record<string, string>>({});

  const refreshCart = useCallback(async () => {
    const next = await apiRequest<CartView>('/me/cart');
    setCart(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        // A refresh-cookie session may restore the in-memory access token here.
        await apiRequest<CartView>('/me/cart');
        const merged = await mergeGuestCartToAccount();
        if (!active) return;
        setSignedIn(true);
        setGuestItems(merged.failedItems);
        const next = await apiRequest<CartView>('/me/cart');
        if (!active) return;
        setCart(next);
        if (merged.failedItems.length) {
          setNotice(t(
            `${merged.failedItems.length}টি অতিথি কার্টের পণ্য স্টক বা অফার পরিবর্তনের কারণে সংযুক্ত হয়নি; আপনার ডিভাইসে রাখা হয়েছে।`,
            `${merged.failedItems.length} guest cart item(s) could not be merged because stock or offers changed; they remain on this device.`,
          ));
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setSignedIn(false);
          setGuestItems(readGuestCart());
        } else {
          setError(err instanceof ApiError ? err.message : t('কার্ট লোড করা যায়নি।', 'Could not load your cart.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [t]);

  const updateGuestQuantity = (listingId: string, branchId: string, quantity: number) => {
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const next = guestItems.map((item) => item.listingId === listingId && item.branchId === branchId
      ? { ...item, quantity: Math.min(quantity, 100000) }
      : item);
    try {
      window.localStorage.setItem('smartmart_guest_cart_v1', JSON.stringify(next));
      setGuestItems(next);
    } catch {
      setError(t('কার্ট সংরক্ষণ করা যায়নি।', 'Could not save the cart on this device.'));
    }
  };

  const updateQuantity = async (itemId: string, quantity: number, acknowledgeChanges = false) => {
    setBusyId(itemId);
    setError(null);
    try {
      const next = await apiRequest<CartView>(`/me/cart/items/${itemId}`, {
        method: 'PATCH',
        body: { quantity, acknowledgeChanges },
      });
      setCart(next);
      setDraftQuantities((current) => { const nextDraft = { ...current }; delete nextDraft[itemId]; return nextDraft; });
      setNotice(acknowledgeChanges
        ? t('নতুন দাম ও স্টক নিশ্চিত করা হয়েছে।', 'Updated price and stock have been acknowledged.')
        : t('পরিমাণ পরিবর্তন হয়েছে।', 'Quantity updated.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('কার্ট আপডেট করা যায়নি।', 'Could not update the cart.'));
    } finally { setBusyId(null); }
  };

  const removeItem = async (itemId: string) => {
    setBusyId(itemId);
    setError(null);
    try {
      await apiRequest<void>(`/me/cart/items/${itemId}`, { method: 'DELETE' });
      await refreshCart();
      setNotice(t('পণ্যটি কার্ট থেকে সরানো হয়েছে।', 'Item removed from cart.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('পণ্য সরানো যায়নি।', 'Could not remove the item.'));
    } finally { setBusyId(null); }
  };

  const retryGuestMerge = async () => {
    setError(null);
    const result = await mergeGuestCartToAccount();
    setGuestItems(result.failedItems);
    await refreshCart();
    setNotice(result.failedItems.length
      ? t('কিছু পণ্য এখনো যোগ করা যায়নি; ডিভাইসে রাখা হয়েছে।', 'Some items still could not be added and remain on this device.')
      : t('অতিথি কার্ট সংযুক্ত হয়েছে।', 'Guest cart merged.'));
  };

  return (
    <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold">{t('আপনার শপিং কার্ট', 'Your shopping cart')}</h1>
          <p className="mt-1 text-sm text-muted">{t('দাম ও স্টক সার্ভার থেকে যাচাই করা হয়; কার্ট কোনো স্টক সংরক্ষণ করে না।', 'Prices and stock are checked by the server; the cart does not reserve inventory.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/checkout" className="min-h-11 rounded-xl bg-brand-action px-4 py-2 text-sm font-semibold text-white">{t('চেকআউট', 'Checkout')}</Link>
          <Link href="/search" className="min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-semibold">{t('কেনাকাটা চালিয়ে যান', 'Continue shopping')}</Link>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-blue-200 p-3 text-sm text-blue-900">{notice}</p>}

      {loading ? (
        <div aria-busy="true" className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      ) : !signedIn ? (
        <section className="space-y-4">
          {guestItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-8 text-center">
              <h2 className="text-lg font-semibold">{t('আপনার কার্ট খালি', 'Your cart is empty')}</h2>
              <p className="mt-1 text-sm text-muted">{t('পছন্দের পণ্য যোগ করলে এখানে দেখা যাবে।', 'Products you add will appear here.')}</p>
              <Link href="/search" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-action px-5 font-semibold text-white">{t('পণ্য খুঁজুন', 'Find products')}</Link>
            </div>
          ) : (
            <>
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{t('অতিথি কার্ট এই ডিভাইসে রাখা হয়েছে। বর্তমান দাম ও স্টক যাচাই এবং চেকআউটের জন্য সাইন ইন করুন।', 'Your guest cart is saved on this device. Sign in to verify live prices and stock and continue to checkout.')}</p>
              <GuestItems items={guestItems} locale={locale} onQuantityChange={updateGuestQuantity} onRemove={(listingId, branchId) => {
                const next = guestItems.filter(item => item.listingId !== listingId || item.branchId !== branchId);
                try {
                  window.localStorage.setItem('smartmart_guest_cart_v1', JSON.stringify(next));
                  setGuestItems(next);
                } catch { setError(t('কার্ট আপডেট করা যায়নি।', 'Could not update the guest cart.')); }
              }} />
              <Link href="/onboarding" className="inline-flex min-h-11 items-center rounded-xl bg-brand-action px-5 font-semibold text-white">{t('সাইন ইন করে কার্ট সংযুক্ত করুন', 'Sign in and merge cart')}</Link>
            </>
          )}
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="space-y-5">
            {cart?.groups.length ? cart.groups.map((group) => (
              <section key={group.shop.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
                <header className="border-b border-border bg-slate-50 px-4 py-3">
                  <h2 className="font-semibold">{group.shop.name}</h2>
                </header>
                <ul className="divide-y divide-border">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row">
                      {item.image && <Image src={item.image.url} alt={item.image.altText} width={96} height={96} className="h-24 w-24 rounded-xl border border-border object-cover" />}
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-semibold">{bn ? item.productName.nameBn || item.title : item.productName.nameEn || item.title}</h3>
                        <p className="text-xs text-muted">{item.branch.area}, {item.branch.district} · {item.branch.name}</p>
                        {item.unavailable && <p className="text-sm font-semibold text-red-700">{t('এই অফারটি এখন পাওয়া যাচ্ছে না; চেকআউটে অন্তর্ভুক্ত হবে না।', 'This offer is unavailable and will be excluded from checkout.')}</p>}
                        {item.priceChanged && <p className="text-sm text-amber-800">{t('দাম পরিবর্তিত হয়েছে। আগের দাম:', 'Price changed. Previous price:')} {formatPrice(item.acceptedUnitPrice, locale)} · {t('বর্তমান দাম:', 'Current price:')} {formatPrice(item.unitPrice ?? 0, locale)}</p>}
                        {item.stockChanged && <p className="text-sm text-amber-800">{t('স্টক পরিবর্তিত হয়েছে। এখন পাওয়া যায়:', 'Stock changed. Available now:')} {item.currentAvailable}</p>}
                        <p className="text-xs text-muted">{item.branch.deliveryAvailable ? t('ডেলিভারি পাওয়া যেতে পারে; চার্জ এখনো কনফিগার করা হয়নি।', 'Delivery may be available; its charge is not configured yet.') : t('এই শাখায় ডেলিভারি দেওয়া হয় না।', 'Delivery is not available at this branch.')}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <label className="text-xs font-medium">
                            {t('পরিমাণ', 'Quantity')}
                            <input type="number" min="0.001" max="100000" step="0.001" value={draftQuantities[item.id] ?? String(item.quantity)} onChange={(e) => setDraftQuantities(current => ({ ...current, [item.id]: e.target.value }))} onBlur={() => {
                              const value = Number(draftQuantities[item.id] ?? item.quantity);
                              if (Number.isFinite(value) && value > 0 && value !== item.quantity) void updateQuantity(item.id, value);
                            }} className="ml-2 min-h-10 w-24 rounded-lg border border-border bg-background px-2 text-sm" />
                          </label>
                          {item.requiresAcknowledgement && !item.unavailable && (
                            <button type="button" disabled={busyId === item.id} onClick={() => void updateQuantity(item.id, item.quantityExceedsStock ? item.currentAvailable : item.quantity, true)} className="min-h-10 rounded-lg bg-amber-100 px-3 text-xs font-semibold text-amber-950 disabled:opacity-50">
                              {item.quantityExceedsStock ? t('স্টক অনুযায়ী কমিয়ে নিশ্চিত করুন', 'Reduce to available stock and acknowledge') : t('পরিবর্তন নিশ্চিত করুন', 'Acknowledge changes')}
                            </button>
                          )}
                          <button type="button" disabled={busyId === item.id} onClick={() => void removeItem(item.id)} className="min-h-10 rounded-lg px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{t('সরান', 'Remove')}</button>
                          <span className="ml-auto font-bold">{item.lineSubtotal === null ? '—' : formatPrice(item.lineSubtotal, locale)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <footer className="flex flex-wrap justify-between gap-2 border-t border-border bg-slate-50 px-4 py-3 text-sm">
                  <span>{group.deliveryAvailable ? t('ডেলিভারি চার্জ চেকআউটে নির্ধারিত হবে', 'Delivery charge is pending checkout configuration') : t('ডেলিভারি অনুপলব্ধ', 'Delivery unavailable')}</span>
                  <strong>{t('পণ্যের উপমোট:', 'Items subtotal:')} {formatPrice(group.subtotal, locale)}</strong>
                </footer>
              </section>
            )) : (
              <div className="rounded-2xl border border-dashed p-8 text-center">
                <h2 className="text-lg font-semibold">{t('আপনার কার্ট খালি', 'Your cart is empty')}</h2>
                <p className="mt-1 text-sm text-muted">{t('পছন্দের পণ্য যোগ করলে এখানে দেখা যাবে।', 'Products you add will appear here.')}</p>
                <Link href="/search" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-action px-5 font-semibold text-white">{t('পণ্য খুঁজুন', 'Find products')}</Link>
              </div>
            )}
            {guestItems.length > 0 && (
              <section className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <h3 className="font-semibold">{t('অতিথি কার্টের অপেক্ষমাণ পণ্য', 'Guest items awaiting merge')}</h3>
                <GuestItems items={guestItems} locale={locale} onQuantityChange={updateGuestQuantity} onRemove={(listingId, branchId) => {
                  const next = guestItems.filter(item => item.listingId !== listingId || item.branchId !== branchId);
                  window.localStorage.setItem('smartmart_guest_cart_v1', JSON.stringify(next));
                  setGuestItems(next);
                }} />
                <button type="button" onClick={() => void retryGuestMerge()} className="min-h-11 rounded-lg border border-amber-300 px-3 text-sm font-semibold">{t('আবার সংযুক্ত করুন', 'Retry merge')}</button>
              </section>
            )}
          </section>
          <aside className="space-y-3 rounded-2xl border border-border bg-surface p-4">
            <h2 className="font-semibold">{t('কার্টের সারাংশ', 'Cart summary')}</h2>
            <div className="flex justify-between gap-2 text-sm"><span>{t('পণ্যের উপমোট', 'Items subtotal')}</span><strong>{formatPrice(cart?.subtotal ?? 0, locale)}</strong></div>
            <div className="flex justify-between gap-2 text-sm"><span>{t('ডেলিভারি চার্জ', 'Delivery charge')}</span><span className="text-right text-xs text-muted">{t('কনফিগার করা হয়নি', 'Not configured')}</span></div>
            <div className="border-t border-border pt-3 text-sm text-muted">{t('চেকআউট ও ডেলিভারি ফি কনফিগারেশন যুক্ত হলে চূড়ান্ত মোট দেখানো হবে।', 'Final total will be shown after checkout and delivery-fee configuration are implemented.')}</div>
            <button type="button" disabled className="min-h-11 w-full cursor-not-allowed rounded-xl bg-slate-200 px-4 text-sm font-semibold text-slate-500">{t('চেকআউট আসছে', 'Checkout not available yet')}</button>
          </aside>
        </div>
      )}
    </section>
  );
}

function GuestItems({ items, locale, onRemove, onQuantityChange }: {
  items: GuestCartItem[];
  locale: 'bn' | 'en';
  onQuantityChange: (listingId: string, branchId: string, quantity: number) => void;
  onRemove: (listingId: string, branchId: string) => void;
}) {
  const bn = locale === 'bn';
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
      {items.map(item => (
        <li key={item.listingId + item.branchId} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="font-semibold">{bn ? item.productNameBn || item.productName : item.productName}</p>
            <p className="text-xs text-muted">{item.shopName} · {formatPrice(item.unitPrice, locale)} {bn ? 'প্রতি পিস' : 'per unit'}</p>
            <label className="mt-1 flex items-center gap-2 text-xs">{bn ? 'পরিমাণ' : 'Quantity'}
              <input type="number" min="0.001" max="100000" step="0.001" value={item.quantity} onChange={(event) => onQuantityChange(item.listingId, item.branchId, Number(event.target.value))} className="min-h-9 w-24 rounded-lg border border-border bg-background px-2" />
            </label>
            <p className="text-sm font-semibold">{formatPrice(item.unitPrice * item.quantity, locale)}</p>
          </div>
          <button type="button" onClick={() => onRemove(item.listingId, item.branchId)} className="min-h-10 rounded-lg px-3 text-xs text-red-700">{bn ? 'সরান' : 'Remove'}</button>
        </li>
      ))}
    </ul>
  );
}
