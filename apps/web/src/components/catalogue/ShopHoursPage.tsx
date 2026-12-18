'use client';

import { useEffect, useState } from 'react';
import { getMyBranches, updateBranchSchedule, type BranchOpeningHourInput } from '../../lib/catalogue';
import { formatDhakaDateTime, fromDhakaDateTimeLocal, toDhakaDateTimeLocal } from '../../lib/dhaka-time';
import { useLocale } from '../i18n/LocaleProvider';
import { useTr } from './CatalogueShell';

const daysEn = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const daysBn = ['রবিবার','সোমবার','মঙ্গলবার','বুধবার','বৃহস্পতিবার','শুক্রবার','শনিবার'];
type Branch = {id:string;name:string;area:string;deliveryAvailable?:boolean;openingHours?:BranchOpeningHourInput[];closures?:{startsAt:string;endsAt:string;reason:string|null}[]};

export function ShopHoursPage() {
  const { locale, messages, toggleLocale } = useLocale();
  const tr = useTr();
  const days = locale === 'bn' ? daysBn : daysEn;
  const [branches,setBranches]=useState<Branch[]>([]);
  const [selected,setSelected]=useState('');
  const [hours,setHours]=useState<BranchOpeningHourInput[]>(daysEn.map((_,dayOfWeek)=>({dayOfWeek,isClosed:true})));
  const [delivery,setDelivery]=useState(false);
  const [closureStart,setClosureStart]=useState('');
  const [closureEnd,setClosureEnd]=useState('');
  const [closureReason,setClosureReason]=useState('');
  const [closures,setClosures]=useState<{startsAt:string;endsAt:string;reason?:string}[]>([]);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);

  useEffect(() => {
    let active = true;
    getMyBranches()
      .then((rows) => {
        if (!active) return;
        const data = rows as Branch[];
        setBranches(data);
        const initial = data[0];
        if (initial) {
          setSelected(initial.id);
          setHours(initial.openingHours?.length === 7
            ? initial.openingHours
            : daysEn.map((_, dayOfWeek) => ({ dayOfWeek, isClosed: true })));
          setDelivery(!!initial.deliveryAvailable);
          setClosures((initial.closures ?? []).map((closure) => ({
            startsAt: toDhakaDateTimeLocal(closure.startsAt),
            endsAt: toDhakaDateTimeLocal(closure.endsAt),
            reason: closure.reason ?? undefined,
          })));
        }
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : 'Could not load your branches.');
      });
    return () => { active = false; };
  }, []);
  

  function changeBranch(branchId: string) {
    const branch = branches.find((item) => item.id === branchId);
    setSelected(branchId);
    setHours(branch?.openingHours?.length === 7
      ? branch.openingHours
      : daysEn.map((_, dayOfWeek) => ({ dayOfWeek, isClosed: true })));
    setDelivery(!!branch?.deliveryAvailable);
    setClosures((branch?.closures ?? []).map((closure) => ({
      startsAt: toDhakaDateTimeLocal(closure.startsAt),
      endsAt: toDhakaDateTimeLocal(closure.endsAt),
      reason: closure.reason ?? undefined,
    })));
  }

  function patch(day:number,changes:Partial<BranchOpeningHourInput>){setHours((current)=>current.map((hour)=>hour.dayOfWeek===day?{...hour,...changes}:hour));}
  async function save(){setBusy(true);setMessage('');try{await updateBranchSchedule(selected,{openingHours:hours,closures,deliveryAvailable:delivery});setMessage(tr('Branch schedule saved successfully.', 'দোকানের সময়সূচি সফলভাবে সংরক্ষণ করা হয়েছে।'));}catch(e){setMessage(e instanceof Error?e.message:tr('Could not save schedule.', 'সময়সূচি সংরক্ষণ করা যায়নি।'));}finally{setBusy(false);}}
  function addClosure() {
    if (!closureStart || !closureEnd) {
      setMessage(tr('Choose a valid closure start and end time.', 'সাময়িক বন্ধের সঠিক শুরুর ও শেষের সময় দিন.'));
      return;
    }
    const startsAt = fromDhakaDateTimeLocal(closureStart);
    const endsAt = fromDhakaDateTimeLocal(closureEnd);
    if (Date.parse(endsAt) <= Date.parse(startsAt)) {
      setMessage(tr('Choose a valid closure start and end time.', 'সাময়িক বন্ধের সঠিক শুরুর ও শেষের সময় দিন.'));
      return;
    }
    setClosures((current) => [...current, { startsAt, endsAt, reason: closureReason || undefined }]);
    setClosureStart('');
    setClosureEnd('');
    setClosureReason('');
  }
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-8"><header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">{tr('Seller tools', 'বিক্রেতা টুলস')}</p><h1 className="mt-2 text-3xl font-bold">{tr('Shop hours & closures', 'দোকানের সময়সূচি ও সাময়িক বন্ধ')}</h1><p className="mt-2 text-sm text-slate-600">{tr('Set weekly opening times, temporary closures and delivery availability. Times are interpreted in Asia/Dhaka.', 'সাপ্তাহিক খোলার সময়, সাময়িক বন্ধ এবং ডেলিভারির সুবিধা নির্ধারণ করুন। সময় বাংলাদেশ সময় অনুযায়ী গণনা করা হয়।')}</p></div><button type="button" onClick={toggleLocale} className="rounded-lg border px-3 py-2 text-sm font-semibold">{messages.common.switchLang}</button></header>
    <section className="rounded-2xl border bg-white p-5"><label className="block text-sm font-semibold">{tr('Branch', 'শাখা')}<select className="mt-1 w-full rounded-lg border p-2" value={selected} onChange={(e)=>changeBranch(e.target.value)}>{branches.map((branch)=><option key={branch.id} value={branch.id}>{branch.name} · {branch.area}</option>)}</select></label>
      {branches.length===0&&<p className="mt-3 text-sm text-slate-500">{tr('No seller branch was found. Register a business first.', 'কোনো দোকানের শাখা পাওয়া যায়নি। আগে ব্যবসা নিবন্ধন করুন।')}</p>}
      <div className="mt-5 space-y-3">{hours.map((hour)=><div key={hour.dayOfWeek} className="grid items-center gap-3 border-b pb-3 sm:grid-cols-[1fr_auto_1fr_1fr]"><strong className="text-sm">{days[hour.dayOfWeek]}</strong><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hour.isClosed} onChange={(e)=>patch(hour.dayOfWeek,{isClosed:e.target.checked,opensAt:e.target.checked?undefined:hour.opensAt??'09:00',closesAt:e.target.checked?undefined:hour.closesAt??'18:00'})}/>{tr('Closed', 'বন্ধ')}</label><label className="text-xs text-slate-500">{tr('Opens', 'খোলার সময়')}<input disabled={hour.isClosed} type="time" className="mt-1 block w-full rounded-lg border p-2 text-sm" value={hour.opensAt??''} onChange={(e)=>patch(hour.dayOfWeek,{opensAt:e.target.value})}/></label><label className="text-xs text-slate-500">{tr('Closes', 'বন্ধের সময়')}<input disabled={hour.isClosed} type="time" className="mt-1 block w-full rounded-lg border p-2 text-sm" value={hour.closesAt??''} onChange={(e)=>patch(hour.dayOfWeek,{closesAt:e.target.value})}/></label></div>)}</div>
      <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={delivery} onChange={(e)=>setDelivery(e.target.checked)}/> {tr('Delivery available from this branch', 'এই শাখা থেকে হোম ডেলিভারি পাওয়া যায়')}</label>
    </section>
    <section className="rounded-2xl border bg-white p-5"><h2 className="font-bold">{tr('Temporary closures', 'সাময়িক বন্ধ')}</h2><p className="mt-1 text-sm text-slate-500">{tr('Add holidays, maintenance or temporary shutdown periods.', 'ছুটি, রক্ষণাবেক্ষণ বা সাময়িক বন্ধের সময় যোগ করুন।')}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-slate-500">{tr('Starts', 'শুরু')}<input type="datetime-local" className="mt-1 w-full rounded-lg border p-2" value={closureStart} onChange={(e)=>setClosureStart(e.target.value)}/></label><label className="text-xs text-slate-500">{tr('Ends', 'শেষ')}<input type="datetime-local" className="mt-1 w-full rounded-lg border p-2" value={closureEnd} onChange={(e)=>setClosureEnd(e.target.value)}/></label></div><input className="mt-3 w-full rounded-lg border p-2 text-sm" placeholder={tr('Reason (optional)', 'কারণ (ঐচ্ছিক)')} value={closureReason} onChange={(e)=>setClosureReason(e.target.value)}/><button onClick={addClosure} className="mt-3 rounded-lg border px-3 py-2 text-sm">{tr('Add closure', 'সময় যোগ করুন')}</button>{closures.map((closure,index)=><div key={index} className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-2 text-xs"><span>{formatDhakaDateTime(closure.startsAt, locale === 'bn' ? 'bn-BD' : 'en-BD')} – {formatDhakaDateTime(closure.endsAt, locale === 'bn' ? 'bn-BD' : 'en-BD')} {closure.reason??''}</span><button className="text-red-700" onClick={()=>setClosures((items)=>items.filter((_,i)=>i!==index))}>{tr('Remove', 'সরান')}</button></div>)}</section>
    {message&&<p role="status" className="rounded-lg bg-slate-100 p-3 text-sm">{message}</p>}<button disabled={!selected||busy} onClick={()=>void save()} className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?tr('Saving…', 'সংরক্ষণ হচ্ছে…'):tr('Save branch schedule', 'দোকানের সময়সূচি সংরক্ষণ করুন')}</button>
  </main>;
}
