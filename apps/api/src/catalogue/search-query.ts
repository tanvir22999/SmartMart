const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Unicode-normalises, lower-cases and converts Bangla digits (FR-CUS-009). */
export function normalizeQuery(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export function tokenize(normalized: string): string[] {
  return (normalized.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).slice(0, 8);
}

export type SynonymRow = { term: string; canonical: string };

/**
 * One group of interchangeable words per token: the word itself, its
 * canonical meaning and every other word with that meaning. For example
 * "chal" becomes chal, rice and চাল.
 */
export function expandTokens(
  tokens: string[],
  synonyms: SynonymRow[],
): string[][] {
  return tokens.map((token) => {
    const matchingRows = synonyms.filter(
      (row) => row.term === token || row.canonical === token,
    );
    const canonicals = new Set(matchingRows.map((row) => row.canonical));
    const group = new Set([token, ...canonicals]);
    for (const row of synonyms) {
      if (canonicals.has(row.canonical)) group.add(row.term);
    }
    return [...group];
  });
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
