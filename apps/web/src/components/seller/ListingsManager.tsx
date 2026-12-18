'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import {
  CatalogCandidate, CategoryAttribute, CategoryNode, Condition, MyBranch, MyListing, archiveListing, createListing, flattenCategories,
  buildAttributePayload, getCategories, getCategoryAttributes, getMyBranches, listMyListings, matchCatalog, setListingActive, updateListingPrice,
} from '../../lib/catalogue';
import { CatalogueShell, StatePanel, formatPrice, useTr } from '../catalogue/CatalogueShell';
import { useLocale } from '../i18n/LocaleProvider';

const REASONS: Record<string, [string, string]> = {
  SELLER_NOT_VERIFIED: ['Saved as draft. It goes live after your business is verified.', 'খসড়া হিসেবে সংরক্ষিত। ব্যবসা যাচাই হলে প্রকাশ হবে।'],
  PRODUCT_PENDING_APPROVAL: ['Saved as draft. The new product waits for admin approval.', 'খসড়া হিসেবে সংরক্ষিত। নতুন পণ্য অ্যাডমিনের অনুমোদনের অপেক্ষায়।'],
  NO_STOCK_ENTERED: ['Saved as draft. Add stock to publish.', 'খসড়া হিসেবে সংরক্ষিত। প্রকাশ করতে স্টক দিন।'],
};

function errorText(e: unknown, fallback: string) {
  if (e instanceof ApiError) return e.status === 401 ? 'AUTH' : e.message;
  return fallback;
}

function CreateForm({ branches, onDone }: { branches: MyBranch[]; onDone: (message: string) => void }) {
  const tr = useTr();
  const { locale } = useLocale();
  const [name, setName] = useState('');
  const [candidates, setCandidates] = useState<CatalogCandidate[] | null>(null);
  const [variantId, setVariantId] = useState('');
  const [proposeNew, setProposeNew] = useState(false);
  const [nameBn, setNameBn] = useState('');
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [definitions, setDefinitions] = useState<CategoryAttribute[]>([]);
  const [attrValues, setAttrValues] = useState<Record<string, string>>({});
  const [condition, setCondition] = useState<Condition>('NEW');
  const [price, setPrice] = useState('');
  const [sale, setSale] = useState('');
  const [cost, setCost] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { getCategories(locale).then(setCategories).catch(() => undefined); }, [locale]);

  // Each category defines what must be said about its products.
  useEffect(() => {
    let cancelled = false;
    if (!proposeNew || !categoryId) return;
    getCategoryAttributes(categoryId)
      .then((defs) => { if (!cancelled) { setDefinitions(defs); setAttrValues({}); } })
      .catch(() => { if (!cancelled) setDefinitions([]); });
    return () => { cancelled = true; };
  }, [proposeNew, categoryId]);

  const activeDefinitions = proposeNew && categoryId ? definitions : [];

  const search = async () => {
    setError(null);
    if (name.trim().length < 2) return;
    try {
      const r = await matchCatalog(name.trim());
      setCandidates(r.candidates);
      setProposeNew(r.candidates.length === 0);
    } catch (e) { setError(errorText(e, tr('Search failed.', 'অনুসন্ধান ব্যর্থ।'))); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const regularPrice = Number(price);
    if (!(regularPrice > 0)) return setError(tr('Enter a price above 0.', '০-এর বেশি দাম দিন।'));
    if (!proposeNew && !variantId) return setError(tr('Choose a catalogue product or propose a new one.', 'ক্যাটালগের পণ্য বাছুন বা নতুন প্রস্তাব করুন।'));
    if (proposeNew && (!name.trim() || !categoryId)) return setError(tr('Product name and category are required.', 'পণ্যের নাম ও ক্যাটাগরি আবশ্যক।'));
    const missing = activeDefinitions.filter((d) => d.isRequired && !(attrValues[d.key] ?? '').trim());
    if (proposeNew && missing.length) {
      return setError(tr('Fill in: ', 'পূরণ করুন: ') + missing.map((d) => (locale === 'bn' ? d.labelBn : d.labelEn)).join(', '));
    }
    setBusy(true);
    try {
      const result = await createListing({
        ...(proposeNew ? { newProduct: { nameEn: name.trim(), nameBn: nameBn.trim() || undefined, categoryId, ...buildAttributePayload(activeDefinitions, attrValues) } } : { variantId }),
        condition,
        regularPrice,
        ...(sale ? { salePrice: Number(sale) } : {}),
        ...(cost ? { purchaseCost: Number(cost) } : {}),
        stock: branchId && Number(quantity) > 0 ? [{ branchId, quantity: Number(quantity) }] : [],
      });
      const reason = result.notPublishedReason && REASONS[result.notPublishedReason];
      onDone(result.published ? tr('Listing published.', 'তালিকা প্রকাশিত হয়েছে।') : reason ? tr(reason[0], reason[1]) : tr('Saved as draft.', 'খসড়া সংরক্ষিত।'));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : tr('Could not save.', 'সংরক্ষণ করা যায়নি।');
      setError(err instanceof ApiError && err.fields?.length ? `${message} (${err.fields.join(', ')})` : message);
    } finally { setBusy(false); }
  };

  const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm';
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4" aria-label={tr('New listing', 'নতুন তালিকা')}>
      <h2 className="font-bold text-[#102b52]">{tr('New listing', 'নতুন তালিকা')}</h2>
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-sm font-semibold">{tr('Product name', 'পণ্যের নাম')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={input} />
        </label>
        <button type="button" onClick={search} className="self-end rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700">{tr('Find in catalogue', 'ক্যাটালগে খুঁজুন')}</button>
      </div>

      {candidates && candidates.length > 0 && (
        <fieldset className="space-y-1 text-sm">
          <legend className="font-semibold">{tr('Existing products', 'বিদ্যমান পণ্য')}</legend>
          {candidates.flatMap((c) => c.variants.map((v) => (
            <label key={v.id} className="flex items-center gap-2">
              <input type="radio" name="variant" checked={!proposeNew && variantId === v.id} onChange={() => { setVariantId(v.id); setProposeNew(false); }} />
              {c.nameEn}{v.variantKey !== 'default' ? ` (${v.variantKey})` : ''}
            </label>
          )))}
          <label className="flex items-center gap-2">
            <input type="radio" name="variant" checked={proposeNew} onChange={() => setProposeNew(true)} />
            {tr('None of these — propose a new product', 'এগুলোর কোনোটি নয় — নতুন পণ্য প্রস্তাব করুন')}
          </label>
        </fieldset>
      )}

      {proposeNew && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className="mb-1 block text-sm font-semibold">{tr('Name in Bangla (optional)', 'বাংলা নাম (ঐচ্ছিক)')}</span>
            <input value={nameBn} onChange={(e) => setNameBn(e.target.value)} className={input} /></label>
          <label><span className="mb-1 block text-sm font-semibold">{tr('Category', 'ক্যাটাগরি')}</span>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={input}>
              <option value="">—</option>
              {flattenCategories(categories).map((c) => <option key={c.id} value={c.id}>{`${'— '.repeat(c.depth)}${c.name}`}</option>)}
            </select></label>
        </div>
      )}

      {activeDefinitions.length > 0 && (
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-semibold">{tr('Product details', 'পণ্যের বিবরণ')}</legend>
          {activeDefinitions.map((d) => {
            const label = `${locale === 'bn' ? d.labelBn : d.labelEn}${d.unit ? ` (${d.unit})` : ''}${d.isRequired ? ' *' : ''}`;
            return (
              <label key={d.key}>
                <span className="mb-1 block text-sm">{label}</span>
                {d.dataType === 'BOOLEAN' ? (
                  <select value={attrValues[d.key] ?? ''} onChange={(e) => setAttrValues((v) => ({ ...v, [d.key]: e.target.value }))} className={input}>
                    <option value="">—</option>
                    <option value="true">{tr('Yes', 'হ্যাঁ')}</option>
                    <option value="false">{tr('No', 'না')}</option>
                  </select>
                ) : (
                  <input
                    type={d.dataType === 'NUMBER' ? 'number' : 'text'}
                    value={attrValues[d.key] ?? ''}
                    onChange={(e) => setAttrValues((v) => ({ ...v, [d.key]: e.target.value }))}
                    className={input}
                  />
                )}
              </label>
            );
          })}
        </fieldset>
      )}

      <div className="grid gap-3 sm:grid-cols-4">
        <label><span className="mb-1 block text-sm font-semibold">{tr('Condition', 'অবস্থা')}</span>
          <select value={condition} onChange={(e) => setCondition(e.target.value as Condition)} className={input}>
            {(['NEW', 'USED', 'REFURBISHED', 'OPEN_BOX'] as Condition[]).map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </select></label>
        <label><span className="mb-1 block text-sm font-semibold">{tr('Price ৳', 'দাম ৳')}</span>
          <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={input} /></label>
        <label><span className="mb-1 block text-sm font-semibold">{tr('Sale price ৳', 'ছাড়ের দাম ৳')}</span>
          <input type="number" min="0" step="0.01" value={sale} onChange={(e) => setSale(e.target.value)} className={input} /></label>
        <label><span className="mb-1 block text-sm font-semibold">{tr('Your cost ৳ (private)', 'ক্রয়মূল্য ৳ (গোপন)')}</span>
          <input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className={input} /></label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="mb-1 block text-sm font-semibold">{tr('Branch', 'শাখা')}</span>
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={input}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name} — {b.area}</option>)}
          </select></label>
        <label><span className="mb-1 block text-sm font-semibold">{tr('Opening stock', 'প্রারম্ভিক স্টক')}</span>
          <input type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={input} /></label>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-[#102b52] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? tr('Saving…', 'সংরক্ষণ হচ্ছে…') : tr('Save listing', 'তালিকা সংরক্ষণ')}
      </button>
    </form>
  );
}

function Manager() {
  const tr = useTr();
  const { locale } = useLocale();
  const [items, setItems] = useState<MyListing[] | null>(null);
  const [branches, setBranches] = useState<MyBranch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, b] = await Promise.all([listMyListings(), getMyBranches()]);
      setItems(list.items);
      setBranches(b);
      setError(null);
    } catch (e) {
      const text = errorText(e, tr('Could not load your listings.', 'তালিকা লোড করা যায়নি।'));
      setError(text === 'AUTH' ? 'AUTH' : text);
    }
  }, [tr]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listMyListings(), getMyBranches()])
      .then(([list, b]) => { if (!cancelled) { setItems(list.items); setBranches(b); } })
      .catch((e: unknown) => { if (!cancelled) setError(errorText(e, 'Could not load your listings.')); });
    return () => { cancelled = true; };
  }, []);

  const act = async (fn: () => Promise<unknown>) => {
    setNotice(null);
    try { await fn(); await load(); } catch (e) { setNotice(e instanceof ApiError ? e.message : tr('Action failed.', 'কাজটি ব্যর্থ হয়েছে।')); }
  };

  const editPrice = (l: MyListing) => {
    const value = window.prompt(tr('New price (৳)', 'নতুন দাম (৳)'), String(l.regularPrice));
    if (!value) return;
    const n = Number(value);
    if (!(n > 0)) return setNotice(tr('Enter a price above 0.', '০-এর বেশি দাম দিন।'));
    void act(() => updateListingPrice(l.id, n, null));
  };

  if (error === 'AUTH') {
    return <StatePanel kind="error">{tr('Please sign in with your business account.', 'আপনার ব্যবসার অ্যাকাউন্টে সাইন ইন করুন।')} <a href="/onboarding" className="font-semibold underline">{tr('Sign in', 'সাইন ইন')}</a></StatePanel>;
  }
  if (error) return <StatePanel kind="error">{error}</StatePanel>;
  if (!items) return <StatePanel kind="loading">{tr('Loading…', 'লোড হচ্ছে…')}</StatePanel>;

  const statusStyle: Record<string, string> = { ACTIVE: 'bg-green-50 text-green-700', DRAFT: 'bg-amber-50 text-amber-800', INACTIVE: 'bg-slate-100 text-slate-600', ARCHIVED: 'bg-slate-100 text-slate-400' };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#102b52]">{tr('My listings', 'আমার তালিকা')}</h1>
        <button onClick={() => setShowForm((v) => !v)} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">{showForm ? tr('Close', 'বন্ধ করুন') : tr('+ New listing', '+ নতুন তালিকা')}</button>
      </div>
      {notice && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">{notice}</p>}
      {showForm && <CreateForm branches={branches} onDone={(m) => { setNotice(m); setShowForm(false); void load(); }} />}
      {items.length === 0 ? (
        <StatePanel kind="empty">{tr('You have no listings yet.', 'আপনার এখনো কোনো তালিকা নেই।')}</StatePanel>
      ) : (
        <ul className="space-y-3">
          {items.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4">
              <div>
                <p className="font-bold text-[#102b52]">{l.title}</p>
                <p className="text-xs text-slate-500">SKU {l.sku} · {l.condition.replace('_', ' ')} · {tr('Stock', 'স্টক')} {l.stock.reduce((s, x) => s + x.available, 0)}</p>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[l.status]}`}>{l.status}</span>
                {l.variant.product.status === 'PENDING' && <span className="ml-2 text-xs text-amber-700">{tr('Product awaiting approval', 'পণ্য অনুমোদনের অপেক্ষায়')}</span>}
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="mr-2 text-lg font-extrabold text-blue-700">{formatPrice(l.effectivePrice, locale)}</span>
                <button onClick={() => editPrice(l)} className="rounded-lg border px-2 py-1">{tr('Edit price', 'দাম বদলান')}</button>
                {l.status === 'ACTIVE'
                  ? <button onClick={() => act(() => setListingActive(l.id, false))} className="rounded-lg border px-2 py-1">{tr('Deactivate', 'নিষ্ক্রিয়')}</button>
                  : <button onClick={() => act(() => setListingActive(l.id, true))} className="rounded-lg border px-2 py-1">{tr('Activate', 'সক্রিয়')}</button>}
                <button onClick={() => { if (window.confirm(tr('Archive this listing?', 'তালিকাটি আর্কাইভ করবেন?'))) void act(() => archiveListing(l.id)); }} className="rounded-lg border border-red-200 px-2 py-1 text-red-700">{tr('Archive', 'আর্কাইভ')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ListingsManager({ initialLocale }: { initialLocale?: Locale }) {
  return (
    <CatalogueShell initialLocale={initialLocale}>
      <Manager />
    </CatalogueShell>
  );
}
