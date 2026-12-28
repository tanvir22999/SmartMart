import type { DeliveryMethodCode, DeliveryQuoteView } from './cart';

type Locale = 'bn' | 'en';

const METHOD_LABELS: Record<DeliveryMethodCode, { bn: string; en: string }> = {
  HOME_DELIVERY: { bn: 'হোম ডেলিভারি', en: 'Home delivery' },
  LOCAL_DELIVERY: { bn: 'লোকাল ডেলিভারি', en: 'Local delivery' },
  COURIER: { bn: 'কুরিয়ার', en: 'Courier' },
  PICKUP: { bn: 'শপ থেকে সংগ্রহ (পিকআপ)', en: 'Pickup' },
};

export function deliveryMethodLabel(method: DeliveryMethodCode, locale: Locale): string {
  return METHOD_LABELS[method]?.[locale] ?? method;
}

/** Describes only the estimate fields the server actually returned. */
export function etaText(quote: Pick<DeliveryQuoteView, 'estimatedMinMinutes' | 'estimatedMaxMinutes'>, locale: Locale): string | null {
  const { estimatedMinMinutes: min, estimatedMaxMinutes: max } = quote;
  const bn = locale === 'bn';
  if (min !== null && max !== null) {
    return min === max
      ? (bn ? `আনুমানিক ${min} মিনিট` : `About ${min} minutes`)
      : (bn ? `আনুমানিক ${min}–${max} মিনিট` : `About ${min}–${max} minutes`);
  }
  if (max !== null) return bn ? `সর্বোচ্চ ${max} মিনিট` : `Up to ${max} minutes`;
  if (min !== null) return bn ? `কমপক্ষে ${min} মিনিট` : `At least ${min} minutes`;
  return null;
}

export type QuoteState =
  | { kind: 'priced'; pickup: boolean }
  | { kind: 'no-address' }
  | { kind: 'no-zone' }
  | { kind: 'unavailable' };

/**
 * Classifies a server quote for display. A priced quote needs a non-null charge;
 * a null charge is never rendered as zero.
 */
export function classifyQuote(quote: DeliveryQuoteView): QuoteState {
  if (quote.deliveryCharge !== null && quote.selectedMethod !== null) {
    return { kind: 'priced', pickup: quote.selectedMethod === 'PICKUP' };
  }
  if (quote.addressId === null) return { kind: 'no-address' };
  if (!quote.zoneMatched) return { kind: 'no-zone' };
  return { kind: 'unavailable' };
}
