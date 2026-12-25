'use client';

import { useEffect, useState } from 'react';
import { getMyBranches, type MyBranch } from '../../lib/catalogue';
import {
  getBranchDeliverySettings,
  updateBranchDeliverySettings,
  type DeliveryInventoryItem,
  type DeliveryMethod,
  type DeliverySettingsResponse,
  type DeliveryZone,
} from '../../lib/seller-delivery';
import { useLocale } from '../i18n/LocaleProvider';
import { useTr } from '../catalogue/CatalogueShell';

const deliveryMethods: DeliveryMethod[] = [
  'HOME_DELIVERY',
  'PICKUP',
  'LOCAL_DELIVERY',
  'COURIER',
];

const methodLabels: Record<DeliveryMethod, { en: string; bn: string }> = {
  HOME_DELIVERY: { en: 'Home delivery', bn: 'হোম ডেলিভারি' },
  PICKUP: { en: 'Customer pickup', bn: 'দোকান থেকে সংগ্রহ' },
  LOCAL_DELIVERY: { en: 'Local delivery', bn: 'এলাকাভিত্তিক ডেলিভারি' },
  COURIER: { en: 'Courier delivery', bn: 'কুরিয়ার ডেলিভারি' },
};

type ZoneDraft = Omit<DeliveryZone, 'id'> & { key: string };

function asZoneDraft(zone: DeliveryZone): ZoneDraft {
  return {
    key: zone.id,
    method: zone.method,
    district: zone.district,
    area: zone.area,
    deliveryFee: zone.deliveryFee,
    freeDeliveryThreshold: zone.freeDeliveryThreshold ?? '',
    estimatedMinMinutes: zone.estimatedMinMinutes,
    estimatedMaxMinutes: zone.estimatedMaxMinutes,
    isActive: zone.isActive,
  };
}

function displayError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function DeliverySettingsPage() {
  const { locale, toggleLocale, messages } = useLocale();
  const tr = useTr();
  const [branches, setBranches] = useState<MyBranch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [methods, setMethods] = useState<DeliveryMethod[]>([]);
  const [zones, setZones] = useState<ZoneDraft[]>([]);
  const [defaultThreshold, setDefaultThreshold] = useState('');
  const [defaultMinMinutes, setDefaultMinMinutes] = useState('');
  const [defaultMaxMinutes, setDefaultMaxMinutes] = useState('');
  const [inventoryItems, setInventoryItems] = useState<DeliveryInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');

  function applyResponse(response: DeliverySettingsResponse) {
    setMethods(response.settings.methods);
    setZones(response.settings.zones.map(asZoneDraft));
    setDefaultThreshold(response.settings.defaultFreeDeliveryThreshold ?? '');
    setDefaultMinMinutes(response.settings.estimatedMinMinutes?.toString() ?? '');
    setDefaultMaxMinutes(response.settings.estimatedMaxMinutes?.toString() ?? '');
    setInventoryItems(response.inventoryItems);
  }

  async function loadBranch(branchId: string) {
    setLoading(true);
    setLoadError('');
    setMessage('');
    try {
      const response = await getBranchDeliverySettings(branchId);
      applyResponse(response);
    } catch (error) {
      setLoadError(displayError(error, tr('Could not load delivery settings.', 'ডেলিভারি সেটিংস লোড করা যায়নি।')));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    getMyBranches()
      .then(async (rows) => {
        if (!active) return;
        setBranches(rows);
        const first = rows[0];
        if (!first) {
          setLoading(false);
          return;
        }
        setSelectedBranchId(first.id);
        try {
          const response = await getBranchDeliverySettings(first.id);
          if (active) applyResponse(response);
        } catch (error) {
          if (active) setLoadError(displayError(error, 'Could not load delivery settings.'));
        } finally {
          if (active) setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(displayError(error, tr('Could not load your branches.', 'আপনার দোকানের শাখাগুলো লোড করা যায়নি।')));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleMethod(method: DeliveryMethod, enabled: boolean) {
    setMethods((current) => {
      const next = enabled
        ? [...current, method]
        : current.filter((item) => item !== method);
      return deliveryMethods.filter((item) => next.includes(item));
    });
    if (!enabled) {
      setZones((current) => current.filter((zone) => zone.method !== method));
      setInventoryItems((current) => current.map((item) => ({
        ...item,
        blockedMethods: item.blockedMethods.filter((itemMethod) => itemMethod !== method),
      })));
    }
  }

  function updateZone(key: string, changes: Partial<ZoneDraft>) {
    setZones((current) => current.map((zone) => zone.key === key ? { ...zone, ...changes } : zone));
  }

  function addZone() {
    const method = methods.find((item) => item !== 'PICKUP');
    if (!method) {
      setMessage(tr('Enable a delivery method before adding a delivery area.', 'ডেলিভারি এলাকা যোগ করার আগে একটি ডেলিভারি পদ্ধতি চালু করুন।'));
      return;
    }
    setZones((current) => [...current, {
      key: `new-${Date.now()}-${current.length}`,
      method,
      district: '',
      area: '',
      deliveryFee: '0.00',
      freeDeliveryThreshold: '',
      estimatedMinMinutes: null,
      estimatedMaxMinutes: null,
      isActive: true,
    }]);
  }

  function toggleException(inventoryId: string, method: DeliveryMethod, blocked: boolean) {
    setInventoryItems((current) => current.map((item) => {
      if (item.inventoryId !== inventoryId) return item;
      const next = blocked
        ? [...item.blockedMethods, method]
        : item.blockedMethods.filter((value) => value !== method);
      return {
        ...item,
        blockedMethods: deliveryMethods.filter((value) => next.includes(value)),
      };
    }));
  }

  async function save() {
    if (!selectedBranchId) return;
    setSaving(true);
    setMessage('');
    setLoadError('');
    try {
      const response = await updateBranchDeliverySettings(selectedBranchId, {
        methods,
        defaultFreeDeliveryThreshold: defaultThreshold.trim() || null,
        estimatedMinMinutes: defaultMinMinutes ? Number(defaultMinMinutes) : null,
        estimatedMaxMinutes: defaultMaxMinutes ? Number(defaultMaxMinutes) : null,
        zones: zones.map((zone) => {
          const { key: _omittedKey, ...restZone } = zone;
          void _omittedKey;
          return ({
            ...restZone,
          freeDeliveryThreshold: zone.freeDeliveryThreshold?.trim() || null,
          });
        }),
        productExceptions: inventoryItems
          .filter((item) => item.blockedMethods.length > 0)
          .map((item) => ({
            inventoryId: item.inventoryId,
            blockedMethods: item.blockedMethods,
          })),
      });
      applyResponse(response);
      setMessage(tr('Delivery settings saved successfully.', 'ডেলিভারি সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে।'));
    } catch (error) {
      setLoadError(displayError(error, tr('Could not save delivery settings.', 'ডেলিভারি সেটিংস সংরক্ষণ করা যায়নি।')));
    } finally {
      setSaving(false);
    }
  }

  const inputClass = 'mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700';
  const selectedDeliveryMethods = methods.filter((method) => method !== 'PICKUP');

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">{tr('Seller tools', 'বিক্রেতা টুলস')}</p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{tr('Delivery settings', 'ডেলিভারি সেটিংস')}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">{tr('Choose delivery methods, configure area-based charges and set estimated delivery times for each branch.', 'প্রতিটি শাখার জন্য ডেলিভারি পদ্ধতি, এলাকাভিত্তিক চার্জ এবং সম্ভাব্য ডেলিভারি সময় নির্ধারণ করুন।')}</p>
        </div>
        <button type="button" onClick={toggleLocale} className="min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold">{messages.common.switchLang}</button>
      </header>

      {branches.length > 0 && (
        <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <label className="block text-sm font-semibold">
            {tr('Branch', 'শাখা')}
            <select
              className={inputClass}
              value={selectedBranchId}
              onChange={(event) => {
                const next = event.target.value;
                setSelectedBranchId(next);
                void loadBranch(next);
              }}
            >
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · {branch.area}</option>)}
            </select>
          </label>
        </section>
      )}

      {loading && <div className="rounded-xl border border-border p-5 text-sm text-muted" role="status">{tr('Loading delivery settings…', 'ডেলিভারি সেটিংস লোড হচ্ছে…')}</div>}
      {!loading && loadError && <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">{loadError}</div>}
      {!loading && !loadError && branches.length === 0 && <div className="rounded-xl border border-border bg-surface p-5 text-sm text-muted">{tr('No seller branch was found. Register a business first.', 'কোনো শাখা পাওয়া যায়নি। আগে ব্যবসা নিবন্ধন করুন।')}</div>}

      {!loading && !loadError && selectedBranchId && (
        <>
          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div>
              <h2 className="text-lg font-bold">{tr('Available methods', 'উপলভ্য পদ্ধতি')}</h2>
              <p className="mt-1 text-sm text-muted">{tr('Pickup does not require a delivery area or delivery charge.', 'দোকান থেকে সংগ্রহের জন্য ডেলিভারি এলাকা বা চার্জ প্রয়োজন নেই।')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {deliveryMethods.map((method) => (
                <label key={method} className="flex min-h-12 items-center gap-3 rounded-xl border border-border p-3 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-brand-700"
                    checked={methods.includes(method)}
                    onChange={(event) => toggleMethod(method, event.target.checked)}
                  />
                  {locale === 'bn' ? methodLabels[method].bn : methodLabels[method].en}
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div>
              <h2 className="text-lg font-bold">{tr('Default delivery rules', 'ডিফল্ট ডেলিভারি নিয়ম')}</h2>
              <p className="mt-1 text-sm text-muted">{tr('Used as the branch-wide fallback when a delivery area does not define its own value.', 'কোনো ডেলিভারি এলাকায় আলাদা মান না থাকলে শাখার ডিফল্ট মান ব্যবহার হবে।')}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm font-medium">
                {tr('Free delivery from (৳)', 'যে অঙ্ক থেকে ফ্রি ডেলিভারি (৳)')}
                <input className={inputClass} inputMode="decimal" type="number" min="0" step="0.01" value={defaultThreshold} onChange={(event) => setDefaultThreshold(event.target.value)} placeholder={tr('No free delivery', 'ফ্রি ডেলিভারি নেই')} />
              </label>
              <label className="text-sm font-medium">
                {tr('Minimum ETA (minutes)', 'সর্বনিম্ন সময় (মিনিট)')}
                <input className={inputClass} inputMode="numeric" type="number" min="1" max="10080" value={defaultMinMinutes} onChange={(event) => setDefaultMinMinutes(event.target.value)} placeholder="60" />
              </label>
              <label className="text-sm font-medium">
                {tr('Maximum ETA (minutes)', 'সর্বোচ্চ সময় (মিনিট)')}
                <input className={inputClass} inputMode="numeric" type="number" min="1" max="10080" value={defaultMaxMinutes} onChange={(event) => setDefaultMaxMinutes(event.target.value)} placeholder="180" />
              </label>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{tr('Delivery areas and charges', 'ডেলিভারি এলাকা ও চার্জ')}</h2>
                <p className="mt-1 text-sm text-muted">{tr('Set one price and estimated time per method, district and area.', 'প্রতিটি পদ্ধতি, জেলা ও এলাকার জন্য চার্জ এবং সম্ভাব্য সময় দিন।')}</p>
              </div>
              <button type="button" onClick={addZone} disabled={selectedDeliveryMethods.length === 0} className="min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50">{tr('Add area', 'এলাকা যোগ করুন')}</button>
            </div>
            {zones.length === 0 && <p className="rounded-lg bg-background p-4 text-sm text-muted">{tr('No delivery areas configured yet.', 'এখনো কোনো ডেলিভারি এলাকা কনফিগার করা হয়নি।')}</p>}
            <div className="space-y-4">
              {zones.map((zone) => (
                <article key={zone.key} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-sm font-medium">
                    {tr('Method', 'পদ্ধতি')}
                    <select className={inputClass} value={zone.method} onChange={(event) => updateZone(zone.key, { method: event.target.value as DeliveryMethod })}>
                      {selectedDeliveryMethods.map((method) => <option key={method} value={method}>{locale === 'bn' ? methodLabels[method].bn : methodLabels[method].en}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    {tr('District', 'জেলা')}
                    <input className={inputClass} maxLength={60} value={zone.district} onChange={(event) => updateZone(zone.key, { district: event.target.value })} />
                  </label>
                  <label className="text-sm font-medium">
                    {tr('Area', 'এলাকা')}
                    <input className={inputClass} maxLength={80} value={zone.area} onChange={(event) => updateZone(zone.key, { area: event.target.value })} />
                  </label>
                  <label className="text-sm font-medium">
                    {tr('Delivery fee (৳)', 'ডেলিভারি চার্জ (৳)')}
                    <input className={inputClass} inputMode="decimal" type="number" min="0" step="0.01" value={zone.deliveryFee} onChange={(event) => updateZone(zone.key, { deliveryFee: event.target.value })} />
                  </label>
                  <label className="text-sm font-medium">
                    {tr('Free delivery from (৳)', 'ফ্রি ডেলিভারি (৳)')}
                    <input className={inputClass} inputMode="decimal" type="number" min="0" step="0.01" value={zone.freeDeliveryThreshold ?? ''} onChange={(event) => updateZone(zone.key, { freeDeliveryThreshold: event.target.value })} placeholder={tr('Use branch default', 'শাখার ডিফল্ট ব্যবহার')} />
                  </label>
                  <label className="text-sm font-medium">
                    {tr('Minimum ETA (minutes)', 'সর্বনিম্ন সময় (মিনিট)')}
                    <input className={inputClass} type="number" min="1" max="10080" value={zone.estimatedMinMinutes ?? ''} onChange={(event) => updateZone(zone.key, { estimatedMinMinutes: event.target.value ? Number(event.target.value) : null })} />
                  </label>
                  <label className="text-sm font-medium">
                    {tr('Maximum ETA (minutes)', 'সর্বোচ্চ সময় (মিনিট)')}
                    <input className={inputClass} type="number" min="1" max="10080" value={zone.estimatedMaxMinutes ?? ''} onChange={(event) => updateZone(zone.key, { estimatedMaxMinutes: event.target.value ? Number(event.target.value) : null })} />
                  </label>
                  <div className="flex items-end justify-between gap-2">
                    <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                      <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={zone.isActive} onChange={(event) => updateZone(zone.key, { isActive: event.target.checked })} />
                      {tr('Active area', 'সক্রিয় এলাকা')}
                    </label>
                    <button type="button" className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50" onClick={() => setZones((current) => current.filter((item) => item.key !== zone.key))}>{tr('Remove', 'সরান')}</button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div>
              <h2 className="text-lg font-bold">{tr('Product delivery exceptions', 'পণ্যভিত্তিক ডেলিভারি ব্যতিক্রম')}</h2>
              <p className="mt-1 text-sm text-muted">{tr('Block selected delivery methods for specific inventory items at this branch.', 'এই শাখার নির্দিষ্ট পণ্যের জন্য প্রয়োজন হলে কিছু ডেলিভারি পদ্ধতি বন্ধ করুন।')}</p>
            </div>
            {inventoryItems.length === 0 && <p className="rounded-lg bg-background p-4 text-sm text-muted">{tr('There are no inventory items at this branch yet.', 'এই শাখায় এখনো কোনো ইনভেন্টরি পণ্য নেই।')}</p>}
            <div className="space-y-3">
              {inventoryItems.map((item) => (
                <article key={item.inventoryId} className="rounded-xl border border-border p-3">
                  <div>
                    <h3 className="font-semibold">{locale === 'bn' ? (item.productNameBn ?? item.productNameEn) : item.productNameEn}</h3>
                    <p className="text-xs text-muted">{item.title} · {tr('SKU', 'এসকেইউ')}: {item.sku}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {methods.map((method) => (
                      <label key={method} className="flex min-h-11 items-center gap-2 rounded-lg bg-background px-3 text-xs font-medium">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-brand-700"
                          checked={item.blockedMethods.includes(method)}
                          onChange={(event) => toggleException(item.inventoryId, method, event.target.checked)}
                        />
                        {tr('Block', 'বন্ধ')}: {locale === 'bn' ? methodLabels[method].bn : methodLabels[method].en}
                      </label>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>}
          {loadError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{loadError}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">{tr('These values are saved by the SmartMart API and will be used for later server-side cart delivery pricing.', 'এই মানগুলো SmartMart API-তে সংরক্ষিত হবে এবং পরবর্তী ধাপে সার্ভার-সাইড কার্ট ডেলিভারি চার্জে ব্যবহার করা হবে।')}</p>
            <button type="button" disabled={saving || loading} onClick={() => void save()} className="min-h-12 rounded-xl bg-brand-action px-5 py-3 text-sm font-semibold text-white hover:bg-brand-action-hover disabled:opacity-50">{saving ? tr('Saving…', 'সংরক্ষণ হচ্ছে…') : tr('Save delivery settings', 'ডেলিভারি সেটিংস সংরক্ষণ করুন')}</button>
          </div>
        </>
      )}
    </main>
  );
}
