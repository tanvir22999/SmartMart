'use client';

import Image from 'next/image';
import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import {
  BrandOption, CatalogCandidate, CategoryAttribute, CategoryNode, Condition, MyBranch, MyListing, ListingMediaItem, addListingImage, addListingVideoLink, archiveListing, createListing, flattenCategories, getBrands,
  getCategories, getMyBranches, listMyListings, matchCatalog, reorderListingImages, removeListingMedia, setListingActive, updateListingMediaAltText, updateListingPrice, uploadListingImage, normalizeListingMedia,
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

function findCategory(nodes: CategoryNode[], id: string): CategoryNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const nested = findCategory(node.children, id);
    if (nested) return nested;
  }
  return undefined;
}

function buildAttributeValues(
  definitions: CategoryAttribute[],
  values: Record<string, string>,
  variant: boolean,
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const definition of definitions) {
    if (definition.isVariant !== variant) continue;
    const raw = values[definition.key];
    if (raw === undefined || raw.trim() === '') continue;
    if (definition.dataType === 'NUMBER') {
      const number = Number(raw);
      if (Number.isFinite(number)) result[definition.key] = number;
    } else if (definition.dataType === 'BOOLEAN') {
      result[definition.key] = raw === 'true';
    } else {
      result[definition.key] = raw.trim();
    }
  }
  return result;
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
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [productAttributeValues, setProductAttributeValues] = useState<Record<string, string>>({});
  const [variantAttributeValues, setVariantAttributeValues] = useState<Record<string, string>>({});
  const [condition, setCondition] = useState<Condition>('NEW');
  const [price, setPrice] = useState('');
  const [sale, setSale] = useState('');
  const [cost, setCost] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [mediaImages, setMediaImages] = useState<Array<{ file: File; altText: string }>>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoAltText, setVideoAltText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { getCategories(locale).then(setCategories).catch(() => undefined); }, [locale]);
  useEffect(() => { getBrands().then(setBrands).catch(() => undefined); }, []);
  const selectedCategory = findCategory(categories, categoryId);
  const categoryAttributes = selectedCategory?.attributes ?? [];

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
    if (mediaImages.length > 8 || mediaImages.some((item) =>
      item.file.size <= 0 || item.file.size > 5 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(item.file.type) ||
      item.altText.trim().length < 3
    )) {
      return setError(tr('Add up to 8 JPEG, PNG or WebP images (5 MB each) and write alternative text for every image.', 'সর্বোচ্চ ৮টি JPEG, PNG বা WebP ছবি (প্রতিটি ৫ MB) দিন এবং প্রতিটি ছবির বিকল্প বর্ণনা লিখুন।'));
    }
    if (videoUrl.trim() && videoAltText.trim().length < 3) {
      return setError(tr('Describe the video link with at least 3 characters.', 'ভিডিও লিংকের জন্য কমপক্ষে ৩ অক্ষরের বর্ণনা দিন।'));
    }
    if (!proposeNew && !variantId) return setError(tr('Choose a catalogue product or propose a new one.', 'ক্যাটালগের পণ্য বাছুন বা নতুন প্রস্তাব করুন।'));
    if (proposeNew && (!name.trim() || !categoryId)) return setError(tr('Product name and category are required.', 'পণ্যের নাম ও ক্যাটাগরি আবশ্যক।'));
    if (proposeNew) {
      const missing = categoryAttributes.filter((definition) => {
        if (!definition.isRequired) return false;
        const values = definition.isVariant ? variantAttributeValues : productAttributeValues;
        return !values[definition.key]?.trim();
      });
      if (missing.length) {
        return setError(tr(
          `Complete required attributes: ${missing.map((item) => item.labelEn).join(', ')}.`,
          `আবশ্যক বৈশিষ্ট্য পূরণ করুন: ${missing.map((item) => item.labelBn).join(', ')}।`,
        ));
      }
      const invalidNumbers = categoryAttributes.filter((definition) => {
        const values = definition.isVariant ? variantAttributeValues : productAttributeValues;
        const raw = values[definition.key];
        return definition.dataType === 'NUMBER' && raw !== undefined && raw.trim() !== '' && !Number.isFinite(Number(raw));
      });
      if (invalidNumbers.length) return setError(tr('Enter valid numbers for numeric attributes.', 'সংখ্যাসূচক বৈশিষ্ট্যে সঠিক সংখ্যা দিন।'));
    }
    setBusy(true);
    try {
      const result = await createListing({
        ...(proposeNew ? {
          newProduct: {
            nameEn: name.trim(),
            nameBn: nameBn.trim() || undefined,
            categoryId,
            ...(brandId ? { brandId } : {}),
            ...(Object.keys(buildAttributeValues(categoryAttributes, productAttributeValues, false)).length
              ? { attributes: buildAttributeValues(categoryAttributes, productAttributeValues, false) }
              : {}),
            ...(Object.keys(buildAttributeValues(categoryAttributes, variantAttributeValues, true)).length
              ? { variantAttributes: buildAttributeValues(categoryAttributes, variantAttributeValues, true) }
              : {}),
          },
        } : { variantId }),
        condition,
        regularPrice,
        ...(sale ? { salePrice: Number(sale) } : {}),
        ...(cost ? { purchaseCost: Number(cost) } : {}),
        stock: branchId && Number(quantity) > 0 ? [{ branchId, quantity: Number(quantity) }] : [],
      });
      const mediaErrors: string[] = [];
      for (const [index, image] of mediaImages.entries()) {
        try {
          const fileId = await uploadListingImage(image.file);
          await addListingImage(result.listing.id, fileId, image.altText.trim(), index === 0);
        } catch (mediaError) {
          mediaErrors.push(image.file.name);
        }
      }
      if (videoUrl.trim()) {
        try {
          await addListingVideoLink(result.listing.id, videoUrl.trim(), videoAltText.trim());
        } catch {
          mediaErrors.push(tr('video link', 'ভিডিও লিংক'));
        }
      }
      const reason = result.notPublishedReason && REASONS[result.notPublishedReason];
      const saved = result.published ? tr('Listing published.', 'তালিকা প্রকাশিত হয়েছে।') : reason ? tr(reason[0], reason[1]) : tr('Saved as draft.', 'খসড়া সংরক্ষিত।');
      onDone(mediaErrors.length
        ? `${saved} ${tr('Listing was saved, but some media could not be attached:', 'তালিকা সংরক্ষিত, তবে কিছু মিডিয়া যুক্ত হয়নি:')} ${mediaErrors.join(', ')}`
        : saved);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : tr('Could not save.', 'সংরক্ষণ করা যায়নি।');
      setError(message);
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
            <select value={categoryId} onChange={(e) => {
              setCategoryId(e.target.value);
              setProductAttributeValues({});
              setVariantAttributeValues({});
            }} className={input}>
              <option value="">—</option>
              {flattenCategories(categories).map((c) => <option key={c.id} value={c.id}>{`${'— '.repeat(c.depth)}${c.name}`}</option>)}
            </select></label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{tr('Brand', 'ব্র্যান্ড')}</span>
            <select value={brandId} onChange={(event) => setBrandId(event.target.value)} className={input}>
              <option value="">{tr('No brand', 'ব্র্যান্ড নেই')}</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {locale === 'bn' ? brand.nameBn || brand.name : brand.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {proposeNew && categoryAttributes.length > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 p-3">
          {([false, true] as const).map((isVariant) => {
            const definitions = categoryAttributes.filter((definition) => definition.isVariant === isVariant);
            if (definitions.length === 0) return null;
            const values = isVariant ? variantAttributeValues : productAttributeValues;
            const setValues = isVariant ? setVariantAttributeValues : setProductAttributeValues;
            return (
              <fieldset key={String(isVariant)} className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-2 text-sm font-bold text-[#102b52]">
                  {isVariant ? tr('Variant attributes', 'ভ্যারিয়েন্টের বৈশিষ্ট্য') : tr('Product attributes', 'পণ্যের বৈশিষ্ট্য')}
                </legend>
                {definitions.map((definition) => {
                  const label = locale === 'bn' ? definition.labelBn : definition.labelEn;
                  const fieldLabel = `${label}${definition.unit ? ` (${definition.unit})` : ''}${definition.isRequired ? ' *' : ''}`;
                  return (
                    <label key={definition.key}>
                      <span className="mb-1 block text-sm font-semibold">{fieldLabel}</span>
                      {definition.dataType === 'BOOLEAN' ? (
                        <select aria-label={label} value={values[definition.key] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [definition.key]: event.target.value }))} className={input}>
                          <option value="">—</option>
                          <option value="true">{tr('Yes', 'হ্যাঁ')}</option>
                          <option value="false">{tr('No', 'না')}</option>
                        </select>
                      ) : (
                        <input
                          aria-label={label}
                          type={definition.dataType === 'NUMBER' ? 'number' : 'text'}
                          step={definition.dataType === 'NUMBER' ? 'any' : undefined}
                          value={values[definition.key] ?? ''}
                          onChange={(event) => setValues((current) => ({ ...current, [definition.key]: event.target.value }))}
                          className={input}
                        />
                      )}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
        </div>
      )}

      <section className="space-y-3 rounded-xl border border-slate-200 p-3">
        <div>
          <h3 className="text-sm font-bold text-[#102b52]">{tr('Product photos', 'পণ্যের ছবি')}</h3>
          <p className="text-xs text-slate-500">{tr('Up to 8 JPEG, PNG or WebP images, 5 MB each. Alternative text is required.', 'সর্বোচ্চ ৮টি JPEG, PNG বা WebP ছবি, প্রতিটি ৫ MB। প্রতিটি ছবির বিকল্প বর্ণনা আবশ্যক।')}</p>
        </div>
        <label className="block text-sm font-semibold">
          {tr('Choose images', 'ছবি নির্বাচন করুন')}
          <input className={`${input} mt-1`} type="file" accept="image/jpeg,image/png,image/webp" multiple
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length + mediaImages.length > 8) {
                setError(tr('A listing can have at most 8 images.', 'একটি তালিকায় সর্বোচ্চ ৮টি ছবি দেওয়া যাবে।'));
                event.target.value = '';
                return;
              }
              if (files.some((file) => file.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type))) {
                setError(tr('Each image must be JPEG, PNG or WebP and 5 MB or smaller.', 'প্রতিটি ছবি JPEG, PNG বা WebP হতে হবে এবং ৫ MB-এর বেশি হতে পারবে না।'));
                event.target.value = '';
                return;
              }
              setMediaImages((current) => [...current, ...files.map((file) => ({ file, altText: '' }))]);
              setError(null);
              event.target.value = '';
            }} />
        </label>
        {mediaImages.map((image, index) => (
          <div key={`${image.file.name}-${image.file.size}-${image.file.lastModified}-${index}`} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
            <p className="truncate self-center text-xs text-slate-600">{index === 0 ? tr('Cover candidate · ', 'কভার ছবি · ') : ''}{image.file.name}</p>
            <label className="text-xs">
              {tr('Alternative text', 'ছবির বিকল্প বর্ণনা')}
              <input className={`${input} mt-1`} maxLength={200} required minLength={3} value={image.altText}
                onChange={(event) => setMediaImages((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, altText: event.target.value } : entry))} />
            </label>
            <button type="button" className="rounded-lg border border-rose-200 px-3 py-2 text-xs text-rose-700"
              onClick={() => setMediaImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>{tr('Remove', 'সরান')}</button>
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            {tr('Video link (optional)', 'ভিডিও লিংক (ঐচ্ছিক)')}
            <input className={`${input} mt-1`} type="url" maxLength={1000} placeholder="https://youtu.be/…" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} />
          </label>
          <label className="text-sm font-semibold">
            {tr('Video description', 'ভিডিওর বর্ণনা')}
            <input className={`${input} mt-1`} maxLength={200} value={videoAltText} onChange={(event) => setVideoAltText(event.target.value)} />
          </label>
        </div>
        <p className="text-xs text-slate-500">{tr('Only HTTPS links from YouTube or Vimeo are accepted. Video-file upload is not enabled.', 'শুধু YouTube বা Vimeo-এর HTTPS লিংক গ্রহণ করা হয়। ভিডিও ফাইল আপলোড এখনো চালু নয়।')}</p>
      </section>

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

function ListingMediaEditor({
  listing,
  onUpdated,
  onClose,
}: {
  listing: MyListing;
  onUpdated: (updated: MyListing) => void;
  onClose: () => void;
}) {
  const tr = useTr();
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newAlt, setNewAlt] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoAlt, setVideoAlt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const media = normalizeListingMedia(listing.media);
  const images = media.filter((item) => item.type === 'IMAGE').sort((a, b) => a.sortOrder - b.sortOrder);
  const video = media.find((item) => item.type === 'VIDEO_LINK');

  const run = async (action: () => Promise<MyListing>) => {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await action());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('Could not update listing media.', 'পণ্যের ছবি পরিবর্তন করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const addImage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newFile || newAlt.trim().length < 3) {
      setError(tr('Choose an image and add alternative text.', 'একটি ছবি নির্বাচন করে বিকল্প বর্ণনা লিখুন।'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const fileId = await uploadListingImage(newFile);
      const updated = await addListingImage(listing.id, fileId, newAlt.trim(), images.length === 0);
      onUpdated(updated);
      setNewFile(null);
      setNewAlt('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : tr('Image upload failed.', 'ছবি আপলোড করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const next = [...images];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    await run(() => reorderListingImages(listing.id, next.map((item) => item.id), next.find((item) => item.isCover)?.id ?? next[0].id));
  };

  const chooseCover = async (mediaId: string) => {
    await run(() => reorderListingImages(listing.id, images.map((item) => item.id), mediaId));
  };

  const saveAlt = async (media: ListingMediaItem, altText: string) => {
    if (altText.trim() === media.altText) return;
    if (altText.trim().length < 3) {
      setError(tr('Alternative text must have at least 3 characters.', 'বিকল্প বর্ণনায় কমপক্ষে ৩টি অক্ষর দিন।'));
      return;
    }
    await run(() => updateListingMediaAltText(listing.id, media.id, altText.trim()));
  };

  const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm';
  return (
    <section className="mt-4 space-y-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3" aria-label={tr('Manage product media', 'পণ্যের মিডিয়া ব্যবস্থাপনা')}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-[#102b52]">{tr('Product photos and video', 'পণ্যের ছবি ও ভিডিও')}</h3>
        <button type="button" onClick={onClose} className="rounded-lg border bg-white px-3 py-1.5 text-xs">{tr('Close', 'বন্ধ')}</button>
      </div>
      <p className="text-xs text-slate-500">{tr('Up to 8 images. Select a cover and use the arrows to reorder.', 'সর্বোচ্চ ৮টি ছবি। কভার নির্বাচন করুন এবং তীরচিহ্ন দিয়ে সাজান।')}</p>
      {images.length > 0 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {images.map((media, index) => (
            <div key={media.id} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-2">
              {media.url && <Image src={media.url} alt={media.altText} width={88} height={88} unoptimized className="h-20 w-20 shrink-0 rounded-md object-cover" />}
              <div className="min-w-0 flex-1 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="radio" name={`cover-${listing.id}`} checked={media.isCover} disabled={busy} onChange={() => void chooseCover(media.id)} />
                  {tr('Cover image', 'কভার ছবি')}
                </label>
                <label className="block text-xs">
                  {tr('Alternative text', 'বিকল্প বর্ণনা')}
                  <input key={`${media.id}-${media.altText}`} className={`${input} mt-1`} defaultValue={media.altText} maxLength={200} minLength={3} disabled={busy}
                    onBlur={(event) => void saveAlt(media, event.target.value)} />
                </label>
                <div className="flex flex-wrap gap-1">
                  <button type="button" disabled={busy || index === 0} onClick={() => void move(index, -1)} className="rounded border px-2 py-1 text-xs" aria-label={tr('Move image up', 'ছবি উপরে নিন')}>↑</button>
                  <button type="button" disabled={busy || index === images.length - 1} onClick={() => void move(index, 1)} className="rounded border px-2 py-1 text-xs" aria-label={tr('Move image down', 'ছবি নিচে নিন')}>↓</button>
                  <button type="button" disabled={busy} onClick={() => {
                    if (window.confirm(tr('Remove this image?', 'ছবিটি সরাবেন?'))) {
                      void run(() => removeListingMedia(listing.id, media.id));
                    }
                  }} className="rounded border border-rose-200 px-2 py-1 text-xs text-rose-700">{tr('Remove', 'সরান')}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : <p className="rounded-lg bg-white p-3 text-sm text-slate-500">{tr('No product photos yet.', 'এখনো কোনো পণ্যের ছবি নেই।')}</p>}

      {images.length < 8 && (
        <form onSubmit={addImage} className="grid gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">
            {tr('Add image (5 MB max)', 'ছবি যোগ করুন (সর্বোচ্চ ৫ MB)')}
            <input className={`${input} mt-1`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                if (file && (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
                  setError(tr('Choose a JPEG, PNG or WebP image up to 5 MB.', '৫ MB পর্যন্ত JPEG, PNG বা WebP ছবি নির্বাচন করুন।'));
                  event.target.value = '';
                  return;
                }
                setNewFile(file);
                setError(null);
              }} />
          </label>
          <label className="text-xs font-semibold">
            {tr('Alternative text', 'বিকল্প বর্ণনা')}
            <input className={`${input} mt-1`} value={newAlt} onChange={(event) => setNewAlt(event.target.value)} required minLength={3} maxLength={200} disabled={busy} />
          </label>
          <button type="submit" disabled={busy || !newFile} className="rounded-lg bg-[#102b52] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">
            {busy ? tr('Uploading…', 'আপলোড হচ্ছে…') : tr('Upload image', 'ছবি আপলোড করুন')}
          </button>
        </form>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <h4 className="text-sm font-semibold">{tr('Video link', 'ভিডিও লিংক')}</h4>
        {video ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <a href={video.videoUrl ?? '#'} target="_blank" rel="noreferrer" className="break-all text-sm text-blue-700 underline">{video.altText}</a>
            <button type="button" disabled={busy} onClick={() => void run(() => removeListingMedia(listing.id, video.id))} className="rounded border border-rose-200 px-2 py-1 text-xs text-rose-700">{tr('Remove', 'সরান')}</button>
          </div>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); void run(() => addListingVideoLink(listing.id, videoUrl, videoAlt)); }} className="mt-2 grid gap-2 sm:grid-cols-2">
            <input className={input} type="url" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://youtu.be/…" aria-label={tr('Video URL', 'ভিডিও URL')} required />
            <input className={input} value={videoAlt} onChange={(event) => setVideoAlt(event.target.value)} placeholder={tr('Video description', 'ভিডিওর বর্ণনা')} aria-label={tr('Video description', 'ভিডিওর বর্ণনা')} minLength={3} maxLength={200} required />
            <button type="submit" disabled={busy} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2">{tr('Add video link', 'ভিডিও লিংক যোগ করুন')}</button>
          </form>
        )}
        <p className="mt-2 text-xs text-slate-500">{tr('HTTPS links from YouTube or Vimeo only. Video-file upload is not enabled.', 'শুধু YouTube বা Vimeo-এর HTTPS লিংক। ভিডিও ফাইল আপলোড চালু নয়।')}</p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </section>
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
  const [mediaEditorFor, setMediaEditorFor] = useState<string | null>(null);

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
          {items.map((l) => {
            const media = normalizeListingMedia(l.media);
            const listing = { ...l, media };
            const cover = media.find((item) => item.type === 'IMAGE' && item.isCover) ?? media.find((item) => item.type === 'IMAGE');
            return (
              <li key={l.id} className="rounded-2xl border border-slate-100 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {cover?.url && <Image src={cover.url} alt={cover.altText} width={64} height={64} unoptimized className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
                    <div>
                      <p className="font-bold text-[#102b52]">{l.title}</p>
                      <p className="text-xs text-slate-500">SKU {l.sku} · {l.condition.replace('_', ' ')} · {tr('Stock', 'স্টক')} {l.stock.reduce((s, x) => s + x.available, 0)} · {media.filter((item) => item.type === 'IMAGE').length}/8 {tr('photos', 'টি ছবি')}</p>
                      <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[l.status]}`}>{l.status}</span>
                      {l.variant.product.status === 'PENDING' && <span className="ml-2 text-xs text-amber-700">{tr('Product awaiting approval', 'পণ্য অনুমোদনের অপেক্ষায়')}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="mr-2 text-lg font-extrabold text-blue-700">{formatPrice(l.effectivePrice, locale)}</span>
                    <button type="button" onClick={() => setMediaEditorFor(mediaEditorFor === l.id ? null : l.id)} className="rounded-lg border border-blue-200 px-2 py-1 text-blue-700">
                      {mediaEditorFor === l.id ? tr('Close photos', 'ছবি বন্ধ করুন') : tr('Manage photos', 'ছবি ব্যবস্থাপনা')}
                    </button>
                    <button onClick={() => editPrice(l)} className="rounded-lg border px-2 py-1">{tr('Edit price', 'দাম বদলান')}</button>
                    {l.status === 'ACTIVE'
                      ? <button onClick={() => act(() => setListingActive(l.id, false))} className="rounded-lg border px-2 py-1">{tr('Deactivate', 'নিষ্ক্রিয়')}</button>
                      : <button onClick={() => act(() => setListingActive(l.id, true))} className="rounded-lg border px-2 py-1">{tr('Activate', 'সক্রিয়')}</button>}
                    <button onClick={() => { if (window.confirm(tr('Archive this listing?', 'তালিকাটি আর্কাইভ করবেন?'))) void act(() => archiveListing(l.id)); }} className="rounded-lg border border-red-200 px-2 py-1 text-red-700">{tr('Archive', 'আর্কাইভ')}</button>
                  </div>
                </div>
                {mediaEditorFor === l.id && (
                  <ListingMediaEditor
                    listing={listing}
                    onUpdated={(updated) => setItems((current) => current?.map((item) => item.id === updated.id ? updated : item) ?? null)}
                    onClose={() => setMediaEditorFor(null)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ListingsManager({ initialLocale }: { initialLocale?: Locale }) {
  return (
    <CatalogueShell initialLocale={initialLocale} variant="seller">
      <Manager />
    </CatalogueShell>
  );
}
