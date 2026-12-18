export type HighlightInput = {
  id: string;
  price: number;
  deliveryCharge: number | null;
  inStock: boolean;
  distanceKm: number | null;
  rating?: number | null;
  reviewCount?: number;
};

export type Label = 'CHEAPEST' | 'LOWEST_TOTAL' | 'NEAREST' | 'BEST_RATED';

const MIN_REVIEWS_FOR_BEST_RATED = 3;

/**
 * FR-CUS-014. Only in-stock offers qualify, ties share a label, and the
 * total is price x quantity + delivery charge (no charge counts as zero).
 */
export function highlightOffers(offers: HighlightInput[], quantity = 1) {
  const totals = new Map<string, number>();
  const labels = new Map<string, Label[]>();
  for (const offer of offers) {
    totals.set(offer.id, offer.price * quantity + (offer.deliveryCharge ?? 0));
    labels.set(offer.id, []);
  }

  const candidates = offers.filter((offer) => offer.inStock);
  const award = (label: Label, value: (offer: HighlightInput) => number | null) => {
    const scored = candidates
      .map((offer) => ({ offer, value: value(offer) }))
      .filter((item): item is { offer: HighlightInput; value: number } =>
        item.value !== null,
      );
    if (scored.length === 0) return;
    const best = Math.min(...scored.map((item) => item.value));
    for (const item of scored) {
      if (Math.abs(item.value - best) < 1e-9) labels.get(item.offer.id)!.push(label);
    }
  };

  award('CHEAPEST', (offer) => offer.price);
  // Without any known delivery charge the total equals the price, so the label
  // would only repeat CHEAPEST. Delivery charges arrive with Phase 3.
  if (offers.some((offer) => offer.deliveryCharge !== null)) {
    award('LOWEST_TOTAL', (offer) => totals.get(offer.id)!);
  }
  award('NEAREST', (offer) => offer.distanceKm);
  award('BEST_RATED', (offer) =>
    offer.rating != null && (offer.reviewCount ?? 0) >= MIN_REVIEWS_FOR_BEST_RATED
      ? -offer.rating
      : null,
  );

  return { labels, totals };
}
