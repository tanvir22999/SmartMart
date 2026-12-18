import { distanceKm } from './geo.js';
import { highlightOffers } from './highlights.js';
import { escapeLike, expandTokens, normalizeQuery, tokenize } from './search-query.js';

describe('normalizeQuery', () => {
  it('converts Bangla digits, case and spacing', () => {
    expect(normalizeQuery('  Rice   ৫ কেজি ')).toBe('rice 5 কেজি');
    expect(normalizeQuery('x'.repeat(300))).toHaveLength(100);
  });

  it('keeps Bangla words together with their vowel signs', () => {
    expect(tokenize(normalizeQuery('মোবাইল ফোন, a15'))).toEqual(['মোবাইল', 'ফোন', 'a15']);
  });
});

describe('expandTokens', () => {
  const synonyms = [
    { term: 'chal', canonical: 'rice' },
    { term: 'চাল', canonical: 'rice' },
    { term: 'rice', canonical: 'rice' },
  ];

  it('links romanised Bangla, Bangla and English words', () => {
    for (const word of ['chal', 'চাল', 'rice']) {
      expect(expandTokens([word], synonyms)[0].sort()).toEqual(['chal', 'rice', 'চাল'].sort());
    }
  });

  it('leaves unknown words alone', () => {
    expect(expandTokens(['galaxy'], synonyms)).toEqual([['galaxy']]);
  });

  it('escapes LIKE wildcards', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
  });
});

describe('highlightOffers (SRS FR-CUS-014 example)', () => {
  const offers = [
    { id: 'A', price: 1000, deliveryCharge: 50, inStock: true, distanceKm: 1 },
    { id: 'B', price: 950, deliveryCharge: 30, inStock: true, distanceKm: 4 },
    { id: 'C', price: 1100, deliveryCharge: null, inStock: false, distanceKm: 2 },
  ];

  it('labels Shop B cheapest and lowest total, Shop A nearest, Shop C nothing', () => {
    const { labels, totals } = highlightOffers(offers);
    expect(labels.get('B')).toEqual(['CHEAPEST', 'LOWEST_TOTAL']);
    expect(labels.get('A')).toEqual(['NEAREST']);
    expect(labels.get('C')).toEqual([]);
    expect(totals.get('B')).toBe(980);
    expect(totals.get('A')).toBe(1050);
  });

  it('shares a label on ties, skips distance without a location, and needs 3 reviews', () => {
    const { labels } = highlightOffers([
      { id: 'X', price: 10, deliveryCharge: null, inStock: true, distanceKm: null, rating: 5, reviewCount: 2 },
      { id: 'Y', price: 10, deliveryCharge: null, inStock: true, distanceKm: null, rating: 4, reviewCount: 3 },
    ]);
    expect(labels.get('X')).toEqual(['CHEAPEST']);
    expect(labels.get('Y')).toEqual(['CHEAPEST', 'BEST_RATED']);
  });

  it('omits LOWEST_TOTAL while no delivery charge is known, and awards it once one is', () => {
    const none = highlightOffers([
      { id: 'P', price: 10, deliveryCharge: null, inStock: true, distanceKm: null },
      { id: 'Q', price: 12, deliveryCharge: null, inStock: true, distanceKm: null },
    ]);
    expect([...none.labels.values()].flat()).not.toContain('LOWEST_TOTAL');
    const some = highlightOffers([
      { id: 'P', price: 10, deliveryCharge: 60, inStock: true, distanceKm: null },
      { id: 'Q', price: 12, deliveryCharge: 0, inStock: true, distanceKm: null },
    ]);
    expect(some.labels.get('Q')).toContain('LOWEST_TOTAL');
    expect(some.labels.get('P')).not.toContain('LOWEST_TOTAL');
  });

  it('gives no label when nothing is in stock', () => {
    const { labels } = highlightOffers([
      { id: 'Z', price: 5, deliveryCharge: null, inStock: false, distanceKm: 1 },
    ]);
    expect(labels.get('Z')).toEqual([]);
  });
});

describe('distanceKm', () => {
  it('matches a known reference (Dhaka to Chattogram, about 215 km) within 3%', () => {
    const km = distanceKm({ lat: 23.8103, lng: 90.4125 }, { lat: 22.3569, lng: 91.7832 });
    expect(km).toBeGreaterThan(209);
    expect(km).toBeLessThan(217);
    expect(distanceKm({ lat: 1, lng: 1 }, { lat: 1, lng: 1 })).toBe(0);
  });
});
