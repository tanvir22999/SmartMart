'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from '../../lib/api-client';
import {
  adjustSellerStock,
  getSellerStockMovements,
  exportSellerStockMovements,
  listSellerInventory,
  listSellerOfflineSales,
  voidSellerOfflineSale,
  recordOfflineSale,
  writeOffSellerStock,
  updateSellerLowStockThreshold,
  type SellerInventoryItem,
  type StockAdjustmentKind,
  type StockMovement,
  type StockMovementType,
  type SellerOfflineSale,
} from '../../lib/inventory';
import { CatalogueShell, StatePanel, useTr } from '../catalogue/CatalogueShell';
import { useLocale } from '../i18n/LocaleProvider';

function messageFor(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Please sign in again to manage inventory.';
    if (error.status === 403) return 'A verified business account is required to manage inventory.';
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

function statusClass(status: SellerInventoryItem['stockStatus']) {
  if (status === 'OUT_OF_STOCK') return 'bg-rose-50 text-rose-700';
  if (status === 'LOW_STOCK') return 'bg-amber-50 text-amber-800';
  return 'bg-emerald-50 text-emerald-700';
}

function InventoryContent() {
  const tr = useTr();
  const { locale } = useLocale();
  const [items, setItems] = useState<SellerInventoryItem[] | null>(null);
  const [sales, setSales] = useState<SellerOfflineSale[]>([]);
  const [salesPage, setSalesPage] = useState(1);
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesTotals, setSalesTotals] = useState({ recordCount: 0, completedCount: 0, voidedCount: 0, completedAmount: 0, voidedAmount: 0 });
  const [salesFrom, setSalesFrom] = useState('');
  const [salesTo, setSalesTo] = useState('');
  const [salesProduct, setSalesProduct] = useState('');
  const [voidingSaleId, setVoidingSaleId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [history, setHistory] = useState<StockMovement[] | null>(null);
  const [historyType, setHistoryType] = useState<StockMovementType | ''>('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [movement, setMovement] = useState<StockAdjustmentKind>('PURCHASE');
  const [delta, setDelta] = useState('1');
  const [adjustReason, setAdjustReason] = useState('');
  const [writeOffQuantity, setWriteOffQuantity] = useState('1');
  const [writeOffReason, setWriteOffReason] = useState('');
  const [saleQuantity, setSaleQuantity] = useState('1');
  const [saleUnitPrice, setSaleUnitPrice] = useState('');
  const [pendingSaleReference, setPendingSaleReference] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const response = await listSellerInventory();
      setItems(response.items);
      setError(null);
    } catch (e) {
      setError(messageFor(e));
      setItems([]);
    }
  }, []);

  const loadSales = useCallback(async (filters: { from?: string; to?: string; product?: string; page?: number } = {}) => {
    try {
      const response = await listSellerOfflineSales({ ...filters, page: filters.page ?? 1, pageSize: 20 });
      setSales(response.items);
      setSalesPage(response.page);
      setSalesTotal(response.total);
      setSalesTotals(response.totals);
    } catch (e) {
      setNotice(messageFor(e));
      setSales([]);
      setSalesTotal(0);
      setSalesTotals({ recordCount: 0, completedCount: 0, voidedCount: 0, completedAmount: 0, voidedAmount: 0 });
    }
  }, []);

  const refreshSales = () => loadSales({
    from: salesFrom || undefined,
    to: salesTo || undefined,
    product: salesProduct.trim() || undefined,
    page: salesPage,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setCurrentTime(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
      void loadSales({ page: 1 });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadSales]);

  const selectedItem = useMemo(
    () => items?.find((item) => item.id === selected) ?? null,
    [items, selected],
  );

  const runAdjustment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedItem) return;
    const quantityDelta = Number(delta);
    if (!Number.isFinite(quantityDelta) || quantityDelta === 0) {
      setNotice(tr('Enter a non-zero quantity change.', 'শূন্য ছাড়া পরিমাণ পরিবর্তন লিখুন।'));
      return;
    }
    if (!adjustReason.trim()) {
      setNotice(tr('Add a reason for this stock change.', 'স্টক পরিবর্তনের কারণ লিখুন।'));
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await adjustSellerStock({
        listingId: selectedItem.listingId,
        branchId: selectedItem.branchId,
        movement,
        quantityDelta,
        reason: adjustReason.trim(),
      });
      setNotice(tr('Stock updated successfully.', 'স্টক সফলভাবে আপডেট হয়েছে।'));
      setAdjustReason('');
      await load();
    } catch (e) {
      setNotice(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  const runWriteOff = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedItem) return;
    const quantity = Number(writeOffQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || !writeOffReason.trim()) {
      setNotice(tr('Enter a positive quantity and a reason.', 'সঠিক পরিমাণ ও কারণ লিখুন।'));
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await writeOffSellerStock({
        listingId: selectedItem.listingId,
        branchId: selectedItem.branchId,
        quantity,
        reason: writeOffReason.trim(),
      });
      setNotice(tr('Write-off recorded. Stock has been reduced.', 'ক্ষতির হিসাব সংরক্ষিত হয়েছে এবং স্টক কমেছে।'));
      setWriteOffReason('');
      await load();
    } catch (e) {
      setNotice(messageFor(e));
    } finally {
      setBusy(false);
    }
  };


  const runOfflineSale = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedItem) return;
    const quantity = Number(saleQuantity);
    const unitPrice = saleUnitPrice.trim() === ''
      ? (selectedItem.listing.salePrice ?? selectedItem.listing.regularPrice)
      : Number(saleUnitPrice);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > selectedItem.available) {
      setNotice(tr('Quantity must be positive and no greater than available stock.', 'পরিমাণ শূন্যের বেশি এবং ব্যবহারযোগ্য স্টকের মধ্যে হতে হবে।'));
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setNotice(tr('Enter a valid sale price.', 'সঠিক বিক্রয়মূল্য লিখুন।'));
      return;
    }
    setBusy(true);
    setNotice(null);
    const reference = pendingSaleReference ?? crypto.randomUUID();
    setPendingSaleReference(reference);
    try {
      const result = await recordOfflineSale({
        branchId: selectedItem.branchId,
        reference,
        items: [{ inventoryId: selectedItem.id, quantity, unitPrice }],
      });
      setNotice(tr(
        'Offline sale saved. Total: ৳' + Number(result.sale.totalAmount).toLocaleString('en-BD'),
        'দোকানের বিক্রয় সংরক্ষিত হয়েছে। মোট: ৳' + Number(result.sale.totalAmount).toLocaleString('bn-BD'),
      ));
      setPendingSaleReference(null);
      setSaleQuantity('1');
      setSaleUnitPrice('');
      await Promise.all([load(), loadSales({ from: salesFrom || undefined, to: salesTo || undefined, product: salesProduct.trim() || undefined, page: 1 })]);
    } catch (e) {
      setNotice(messageFor(e));
    } finally {
      setBusy(false);
    }
  };


  const runVoidSale = async (event: React.FormEvent, saleId: string) => {
    event.preventDefault();
    if (!voidReason.trim()) {
      setNotice(tr('A reason is required to void a sale.', 'বিক্রয় বাতিলের কারণ লিখুন।'));
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const result = await voidSellerOfflineSale(saleId, voidReason.trim());
      setNotice(result.replayed
        ? tr('This sale was already voided.', 'এই বিক্রয়টি আগেই বাতিল করা হয়েছে।')
        : tr('Sale voided and stock restored.', 'বিক্রয় বাতিল হয়েছে এবং স্টক ফেরত যোগ হয়েছে।'));
      setVoidingSaleId(null);
      setVoidReason('');
      await Promise.all([load(), refreshSales()]);
    } catch (e) {
      setNotice(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  const showHistory = async (item: SellerInventoryItem) => {
    setHistoryFor(item.id);
    setHistory(null);
    try {
      const filters = { type: historyType || undefined, from: historyFrom || undefined, to: historyTo || undefined };
      const result = await getSellerStockMovements(item.id, filters);
      setHistory(result.items);
    } catch (e) {
      setNotice(messageFor(e));
      setHistory([]);
    }
  };

  const exportHistory = async (inventoryId: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await exportSellerStockMovements(inventoryId, { type: historyType || undefined, from: historyFrom || undefined, to: historyTo || undefined });
      const blob = new Blob(['\uFEFF', result.csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setNotice(tr('Exported ' + result.count + ' stock movements.', result.count + 'টি স্টক পরিবর্তন CSV-তে export হয়েছে।'));
    } catch (e) { setNotice(messageFor(e)); }
    finally { setBusy(false); }
  };
  const number = (value: number) => new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    maximumFractionDigits: 3,
  }).format(value);
  const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
  const button = 'rounded-xl px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';

  if (items === null) return <StatePanel kind="loading">{tr('Loading inventory…', 'ইনভেন্টরি লোড হচ্ছে…')}</StatePanel>;

  const low = items.filter((item) => item.stockStatus === 'LOW_STOCK').length;
  const out = items.filter((item) => item.stockStatus === 'OUT_OF_STOCK').length;
  const alerts = items.filter((item) => item.lowStockAlertActive);
  const available = items.reduce((sum, item) => sum + item.available, 0);
  const reserved = items.reduce((sum, item) => sum + item.reserved, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{tr('Seller workspace', 'বিক্রেতা ড্যাশবোর্ড')}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#102b52] sm:text-3xl">{tr('Inventory', 'ইনভেন্টরি')}</h1>
          <p className="mt-1 text-sm text-slate-500">{tr('Track branch stock, record adjustments and review every movement.', 'শাখাভিত্তিক স্টক, পরিমাণ পরিবর্তন এবং প্রতিটি স্টক হিসাব দেখুন।')}</p>
        </div>
        <button type="button" onClick={() => void load()} className={`${button} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
          {tr('Refresh', 'রিফ্রেশ')}
        </button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">{notice}</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-4">
          <p className="text-sm text-slate-500">{tr('Available units', 'মজুত আছে')}</p>
          <p className="mt-1 text-2xl font-extrabold text-[#102b52]">{number(available)}</p>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-white p-4">
          <p className="text-sm text-slate-500">{tr('Reserved units', 'সংরক্ষিত')}</p>
          <p className="mt-1 text-2xl font-extrabold text-blue-800">{number(reserved)}</p>
          <p className="text-xs text-slate-400">{tr('Held for active orders', 'চলমান অর্ডারের জন্য রাখা')}</p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-white p-4">
          <p className="text-sm text-slate-500">{tr('Low stock', 'কম স্টক')}</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">{number(low)}</p>
          <p className="text-xs text-slate-400">{tr('Seller-defined thresholds', 'বিক্রেতার নির্ধারিত সীমা')}</p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-white p-4">
          <p className="text-sm text-slate-500">{tr('Out of stock', 'স্টক শেষ')}</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-700">{number(out)}</p>
        </div>
      </div>

      {alerts.length > 0 && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{tr('Low-stock alerts', 'কম স্টকের সতর্কতা')}: {alerts.map((item) => item.listing.title).join(', ')}</div>}


      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow duration-200 hover:shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-[#102b52]">{tr('Sales history', 'বিক্রয়ের ইতিহাস')}</h2>
            <p className="text-xs text-slate-500">{tr('Search and review recorded in-store sales. Voided entries remain visible.', 'দোকানের বিক্রয় খুঁজুন ও দেখুন। বাতিল হওয়া বিক্রয়ও সংরক্ষিত থাকবে।')}</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{number(salesTotal)} {tr('records', 'টি রেকর্ড')}</span>
        </div>
        <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('From date', 'শুরুর তারিখ')}</span><input type="date" value={salesFrom} onChange={(event) => setSalesFrom(event.target.value)} className={input} /></label>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('To date', 'শেষ তারিখ')}</span><input type="date" value={salesTo} onChange={(event) => setSalesTo(event.target.value)} className={input} /></label>
          <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Product name', 'পণ্যের নাম')}</span><input value={salesProduct} onChange={(event) => setSalesProduct(event.target.value)} maxLength={120} className={input} placeholder={tr('Search products in sales…', 'বিক্রয়ের পণ্যের নাম লিখুন…')} /></label>
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2 xl:col-span-4">
            <button type="button" disabled={busy} onClick={() => {
              if (salesFrom && salesTo && salesFrom > salesTo) { setNotice(tr('Start date must be on or before end date.', 'শুরুর তারিখ শেষ তারিখের পরে হতে পারবে না।')); return; }
              setNotice(null);
              void loadSales({ from: salesFrom || undefined, to: salesTo || undefined, product: salesProduct.trim() || undefined, page: 1 });
            }} className={`${button} bg-[#102b52] text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#183d70]`}>{tr('Apply filters', 'ফিল্টার দেখুন')}</button>
            <button type="button" disabled={busy} onClick={() => {
              setSalesFrom(''); setSalesTo(''); setSalesProduct(''); setNotice(null);
              void loadSales({ page: 1 });
            }} className={`${button} border border-slate-200 bg-white text-slate-700 hover:bg-slate-100`}>{tr('Clear', 'মুছুন')}</button>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 transition-transform duration-200 hover:-translate-y-0.5"><p className="text-xs font-medium text-emerald-800">{tr('Completed sales', 'সম্পন্ন বিক্রয়')}</p><p className="mt-1 text-lg font-extrabold text-emerald-900">{number(salesTotals.completedCount)}</p><p className="text-xs text-emerald-800">৳{number(salesTotals.completedAmount)}</p></div>
          <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3 transition-transform duration-200 hover:-translate-y-0.5"><p className="text-xs font-medium text-rose-800">{tr('Voided sales', 'বাতিল বিক্রয়')}</p><p className="mt-1 text-lg font-extrabold text-rose-900">{number(salesTotals.voidedCount)}</p><p className="text-xs text-rose-800">৳{number(salesTotals.voidedAmount)}</p></div>
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 transition-transform duration-200 hover:-translate-y-0.5"><p className="text-xs font-medium text-blue-800">{tr('All records', 'মোট রেকর্ড')}</p><p className="mt-1 text-lg font-extrabold text-blue-900">{number(salesTotals.recordCount)}</p><p className="text-xs text-blue-800">{tr('Completed and voided', 'সম্পন্ন ও বাতিল')}</p></div>
        </div>
        {sales.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">{tr('No sales match these filters.', 'এই ফিল্টারে কোনো বিক্রয় পাওয়া যায়নি।')}</p> : (
          <div className="mt-3 space-y-3">
            {sales.map((sale) => (
              <article key={sale.id} className="rounded-xl border border-slate-100 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-100 hover:shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-[#102b52]">{sale.lines.map((line) => line.productName).join(', ')}</strong>
                      <span className={sale.status === 'VOIDED' ? 'rounded-full bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700' : 'rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700'}>{sale.status === 'VOIDED' ? tr('Voided', 'বাতিল') : tr('Completed', 'সম্পন্ন')}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{sale.branch.name} · {new Date(sale.soldAt).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-BD', { timeZone: 'Asia/Dhaka' })}</p>
                    <p className="mt-1 text-xs text-slate-600">{sale.lines.map((line) => `${line.productName} × ${number(Number(line.quantity))} · ৳${number(Number(line.unitPrice))}`).join('  |  ')}</p>
                    {sale.voidReason && <p className="mt-1 text-xs text-rose-700">{tr('Void reason:', 'বাতিলের কারণ:')} {sale.voidReason}</p>}
                  </div>
                  <strong className="text-lg text-[#102b52]">৳{number(Number(sale.totalAmount))}</strong>
                </div>
                {sale.status === 'COMPLETED' && (
                  <div className="mt-3">
                    {voidingSaleId === sale.id ? (
                      <form onSubmit={(event) => void runVoidSale(event, sale.id)} className="flex flex-wrap gap-2">
                        <input aria-label={tr('Reason for voiding sale', 'বিক্রয় বাতিলের কারণ')} required maxLength={500} value={voidReason} onChange={(event) => setVoidReason(event.target.value)} className={input} placeholder={tr('Explain why this sale is incorrect', 'কেন বিক্রয়টি ভুল হয়েছে লিখুন')} />
                        <button disabled={busy} className={`${button} bg-rose-700 text-white`}>{tr('Confirm void', 'বাতিল নিশ্চিত করুন')}</button>
                        <button type="button" disabled={busy} onClick={() => { setVoidingSaleId(null); setVoidReason(''); }} className={`${button} border border-slate-200`}>{tr('Cancel', 'ফিরে যান')}</button>
                      </form>
                    ) : (
                      <button type="button" disabled={busy || currentTime > 0 && currentTime - new Date(sale.soldAt).getTime() > 7 * 24 * 60 * 60 * 1000} onClick={() => { setVoidingSaleId(sale.id); setVoidReason(''); }} className={`${button} border border-rose-200 text-rose-700 transition-colors hover:bg-rose-50`}>{tr('Void sale', 'বিক্রয় বাতিল')}</button>
                    )}
                    {currentTime > 0 && currentTime - new Date(sale.soldAt).getTime() > 7 * 24 * 60 * 60 * 1000 && <p className="mt-1 text-xs text-slate-500">{tr('Older than 7 days: use a documented stock adjustment.', '৭ দিনের বেশি পুরোনো: কারণসহ স্টক সংশোধন করুন।')}</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">{tr('Page', 'পৃষ্ঠা')} {salesPage} / {Math.max(1, Math.ceil(salesTotal / 20))}</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy || salesPage <= 1} onClick={() => void loadSales({ from: salesFrom || undefined, to: salesTo || undefined, product: salesProduct.trim() || undefined, page: salesPage - 1 })} className={`${button} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>{tr('Previous', 'আগের')}</button>
            <button type="button" disabled={busy || salesPage >= Math.ceil(salesTotal / 20)} onClick={() => void loadSales({ from: salesFrom || undefined, to: salesTo || undefined, product: salesProduct.trim() || undefined, page: salesPage + 1 })} className={`${button} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>{tr('Next', 'পরের')}</button>
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <StatePanel kind="empty">
          {tr('No inventory records yet. Add opening stock when creating a listing, or use the stock tools after a listing has been created.', 'এখনো কোনো ইনভেন্টরি নেই। তালিকা তৈরির সময় প্রারম্ভিক স্টক যোগ করুন।')}
          <div className="mt-3"><a href="/seller/listings" className="font-semibold text-blue-700 underline">{tr('Manage listings', 'পণ্যের তালিকা পরিচালনা')}</a></div>
        </StatePanel>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const productName = locale === 'bn'
              ? item.listing.variant.product.nameBn || item.listing.variant.product.nameEn
              : item.listing.variant.product.nameEn;
            return (
              <article key={item.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm shadow-slate-100/70">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-bold text-[#102b52]">{item.listing.title || productName}</h2>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(item.stockStatus)}`}>
                        {item.stockStatus === 'AVAILABLE' ? tr('Available', 'মজুত আছে') : item.stockStatus === 'LOW_STOCK' ? tr('Low stock', 'কম স্টক') : tr('Out of stock', 'স্টক শেষ')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">SKU {item.listing.sku} · {item.branch.name} · {item.branch.area}, {item.branch.district}</p>
                  </div>
                  <p className="text-sm font-bold text-[#102b52]">৳{number(item.listing.salePrice ?? item.listing.regularPrice)}</p>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div><p className="text-xs text-slate-500">{tr('On hand', 'মোট')}</p><p className="mt-1 font-bold">{number(item.onHand)}</p></div>
                  <div><p className="text-xs text-slate-500">{tr('Reserved', 'সংরক্ষিত')}</p><p className="mt-1 font-bold">{number(item.reserved)}</p></div>
                  <div><p className="text-xs text-slate-500">{tr('Available', 'ব্যবহারযোগ্য')}</p><p className="mt-1 font-bold">{number(item.available)}</p></div>
                </div>
                <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-amber-50/60 p-3">
                  <label className="min-w-0 flex-1"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Low-stock threshold (available units)', 'কম স্টকের সীমা (ব্যবহারযোগ্য পণ্য)')}</span>
                    <input aria-label={tr('Low-stock threshold', 'কম স্টকের সীমা')} type="number" min="0" max="1000000" step="1" value={thresholdDrafts[item.id] ?? String(item.lowStockThreshold)} onChange={(e) => setThresholdDrafts((current) => ({ ...current, [item.id]: e.target.value }))} className={input} />
                  </label>
                  <button type="button" disabled={busy} onClick={async () => {
                    const threshold = Number(thresholdDrafts[item.id] ?? item.lowStockThreshold);
                    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 1000000) { setNotice(tr('Enter a whole number from 0 to 1,000,000.', '০ থেকে ১০,০০,০০০-এর মধ্যে পূর্ণসংখ্যা লিখুন।')); return; }
                    setBusy(true); setNotice(null);
                    try { await updateSellerLowStockThreshold(item.id, threshold); setNotice(tr('Low-stock threshold saved.', 'কম স্টকের সীমা সংরক্ষিত হয়েছে।')); await load(); }
                    catch (e) { setNotice(messageFor(e)); }
                    finally { setBusy(false); }
                  }} className={`${button} border border-amber-200 bg-white text-amber-900 hover:bg-amber-100`}>{tr('Save threshold', 'সীমা সংরক্ষণ')}</button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setSelected(selected === item.id ? null : item.id); setHistoryFor(null); setPendingSaleReference(null); setNotice(null); }} className={`${button} bg-[#102b52] text-white hover:bg-[#183d70]`}>
                    {selected === item.id ? tr('Close stock tools', 'স্টক টুল বন্ধ') : tr('Adjust stock', 'স্টক পরিবর্তন')}
                  </button>
                  <button type="button" onClick={() => void showHistory(item)} className={`${button} border border-slate-200 text-slate-700 hover:bg-slate-50`}>
                    {tr('Movement history', 'স্টক ইতিহাস')}
                  </button>
                </div>

                {selected === item.id && (
                  <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2">
                    <form onSubmit={runAdjustment} className="space-y-3">
                      <h3 className="font-bold text-[#102b52]">{tr('Add or adjust quantity', 'স্টক যোগ বা সংশোধন')}</h3>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Movement type', 'পরিবর্তনের ধরন')}</span>
                        <select value={movement} onChange={(e) => setMovement(e.target.value as StockAdjustmentKind)} className={input}>
                          <option value="PURCHASE">{tr('New purchase / restock', 'নতুন ক্রয় / স্টক যোগ')}</option>
                          <option value="RETURN">{tr('Customer return', 'গ্রাহকের ফেরত')}</option>
                          <option value="COUNT_CORRECTION">{tr('Physical count correction (+ or −)', 'হাতে গোনা স্টক সংশোধন (+ বা −)')}</option>
                        </select>
                      </label>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Quantity change', 'পরিমাণ পরিবর্তন')}</span>
                        <input aria-label={tr('Quantity change', 'পরিমাণ পরিবর্তন')} type="number" step="0.001" value={delta} onChange={(e) => setDelta(e.target.value)} className={input} />
                      </label>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Reason', 'কারণ')}</span>
                        <input value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} maxLength={200} required className={input} placeholder={tr('e.g. Supplier invoice or stock count', 'যেমন: সরবরাহকারীর চালান বা স্টক গণনা')} />
                      </label>
                      <button disabled={busy} className={`${button} bg-blue-700 text-white hover:bg-blue-800`}>{tr('Save adjustment', 'পরিবর্তন সংরক্ষণ')}</button>
                    </form>

                    <form onSubmit={runWriteOff} className="space-y-3">
                      <h3 className="font-bold text-[#102b52]">{tr('Write off damaged or expired stock', 'নষ্ট বা মেয়াদোত্তীর্ণ স্টক বাদ দিন')}</h3>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Quantity to remove', 'বাদ দেওয়ার পরিমাণ')}</span>
                        <input aria-label={tr('Quantity to remove', 'বাদ দেওয়ার পরিমাণ')} type="number" min="0.001" step="0.001" value={writeOffQuantity} onChange={(e) => setWriteOffQuantity(e.target.value)} className={input} />
                      </label>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Reason', 'কারণ')}</span>
                        <input value={writeOffReason} onChange={(e) => setWriteOffReason(e.target.value)} maxLength={200} required className={input} placeholder={tr('e.g. Damaged, expired or lost', 'যেমন: নষ্ট, মেয়াদ শেষ বা হারিয়ে গেছে')} />
                      </label>
                      <p className="text-xs text-slate-500">{tr('Reserved stock cannot be written off.', 'সংরক্ষিত স্টক বাদ দেওয়া যাবে না।')}</p>
                      <button disabled={busy} className={`${button} border border-rose-200 text-rose-700 hover:bg-rose-50`}>{tr('Confirm write-off', 'স্টক বাদ নিশ্চিত করুন')}</button>
                    </form>

                    <form onSubmit={runOfflineSale} className="space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
                      <div>
                        <h3 className="font-bold text-[#102b52]">{tr('Record an in-store sale', 'দোকানের সরাসরি বিক্রয়')}</h3>
                        <p className="mt-1 text-xs text-slate-600">{tr('This sale immediately reduces online available stock. Reserved units are protected.', 'এই বিক্রয় অনলাইন স্টকও সঙ্গে সঙ্গে কমাবে। সংরক্ষিত স্টক সুরক্ষিত থাকবে।')}</p>
                      </div>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Quantity sold', 'বিক্রিত পরিমাণ')}</span>
                        <input aria-label={tr('Quantity sold', 'বিক্রিত পরিমাণ')} type="number" min="0.001" max={item.available} step="0.001" value={saleQuantity} onChange={(e) => { setSaleQuantity(e.target.value); setPendingSaleReference(null); }} className={input} />
                        <span className="mt-1 block text-xs text-slate-500">{tr('Available: ', 'ব্যবহারযোগ্য: ')}{number(item.available)}</span>
                      </label>
                      <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{tr('Unit sale price (৳)', 'প্রতি পণ্যের বিক্রয়মূল্য (৳)')}</span>
                        <input aria-label={tr('Unit sale price', 'প্রতি পণ্যের বিক্রয়মূল্য')} type="number" min="0" step="0.01" placeholder={String(item.listing.salePrice ?? item.listing.regularPrice)} value={saleUnitPrice} onChange={(e) => { setSaleUnitPrice(e.target.value); setPendingSaleReference(null); }} className={input} />
                        <span className="mt-1 block text-xs text-slate-500">{tr('Leave blank to use current price.', 'বর্তমান মূল্য ব্যবহার করতে খালি রাখুন।')}</span>
                      </label>
                      <div className="flex items-center justify-between rounded-xl bg-white p-3">
                        <span className="text-sm font-semibold text-slate-600">{tr('Review total', 'মোট যাচাই করুন')}</span>
                        <strong className="text-xl text-emerald-800">৳{number((Number(saleQuantity) || 0) * (saleUnitPrice.trim() === '' ? (item.listing.salePrice ?? item.listing.regularPrice) : (Number(saleUnitPrice) || 0)))}</strong>
                      </div>
                      <button disabled={busy || item.available <= 0} className={`${button} w-full bg-emerald-700 text-white hover:bg-emerald-800`}>{tr('Confirm offline sale', 'দোকানের বিক্রয় নিশ্চিত করুন')}</button>
                    </form>
                  </div>
                )}

                {historyFor === item.id && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-bold text-[#102b52]">{tr('Stock movement history', 'স্টক পরিবর্তনের ইতিহাস')}</h3>
                      <button type="button" disabled={busy} onClick={() => void exportHistory(item.id)} className={`${button} border border-blue-200 bg-white text-blue-800 hover:bg-blue-50`}>{tr('Export CSV', 'CSV ডাউনলোড')}</button>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <label className="text-xs font-semibold text-slate-600">{tr('Movement type', 'পরিবর্তনের ধরন')}
                        <select aria-label={tr('History movement type', 'ইতিহাসের পরিবর্তনের ধরন')} value={historyType} onChange={(e) => setHistoryType(e.target.value as StockMovementType | '')} className={input}>
                          <option value="">{tr('All types', 'সব ধরন')}</option>
                          {['OPENING', 'ADJUSTMENT', 'WRITE_OFF', 'SALE', 'SALE_OFFLINE', 'RETURN', 'RESERVE', 'RELEASE'].map((type) => <option key={type} value={type}>{type.replace('_', ' ')}</option>)}
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-600">{tr('From date', 'শুরুর তারিখ')}<input aria-label={tr('History from date', 'ইতিহাস শুরুর তারিখ')} type="date" value={historyFrom} onChange={(e) => setHistoryFrom(e.target.value)} className={input} /></label>
                      <label className="text-xs font-semibold text-slate-600">{tr('To date', 'শেষ তারিখ')}<input aria-label={tr('History to date', 'ইতিহাস শেষ তারিখ')} type="date" value={historyTo} onChange={(e) => setHistoryTo(e.target.value)} className={input} /></label>
                    </div>
                    <button type="button" disabled={busy} onClick={() => void showHistory(item)} className={`${button} mt-2 border border-slate-200 text-slate-700 hover:bg-slate-50`}>{tr('Apply filters', 'ফিল্টার প্রয়োগ')}</button>
                    {history === null ? <p className="py-4 text-sm text-slate-500">{tr('Loading history…', 'ইতিহাস লোড হচ্ছে…')}</p> : history.length === 0 ? (
                      <p className="py-4 text-sm text-slate-500">{tr('No stock movements yet.', 'এখনো কোনো স্টক পরিবর্তন নেই।')}</p>
                    ) : (
                      <ol className="mt-3 divide-y divide-slate-100">
                        {history.map((entry) => (
                          <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                            <div>
                              <p className="font-semibold text-slate-800">{entry.type.replace('_', ' ')}</p>
                              <p className="text-xs text-slate-500">{entry.reason || tr('No reason supplied', 'কারণ দেওয়া হয়নি')} · {new Date(entry.createdAt).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-BD')}</p>
                            </div>
                            <div className="text-right">
                              <p className={entry.onHandDelta < 0 ? 'font-bold text-rose-700' : 'font-bold text-emerald-700'}>{entry.onHandDelta > 0 ? '+' : ''}{number(entry.onHandDelta)}</p>
                              <p className="text-xs text-slate-500">{number(entry.onHandBefore)} → {number(entry.onHandAfter)}</p>
                              {entry.reservedDelta !== 0 && <p className="text-xs text-blue-700">{tr('Reserved', 'সংরক্ষিত')}: {entry.reservedDelta > 0 ? '+' : ''}{number(entry.reservedDelta)}</p>}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function InventoryManager() {
  return (
    <CatalogueShell>
      <InventoryContent />
    </CatalogueShell>
  );
}
