import { describe, expect, it } from 'vitest';
import bn from '../../../messages/bn.json';
import en from '../../../messages/en.json';

const keys = (value: object, prefix = ''): string[] =>
  Object.entries(value)
    .flatMap(([key, child]) =>
      typeof child === 'object' && child !== null ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
    )
    .sort();

describe('UI message catalogues', () => {
  it('define the same keys in English and Bangla', () => {
    expect(keys(bn)).toEqual(keys(en));
  });

  it('contain no UTF-8 text decoded with the wrong character set', () => {
    // Bangla (U+0980–U+09FF) read as Windows-1252 starts with "à¦" or "à§".
    expect(JSON.stringify([en, bn])).not.toMatch(/à[¦§]/);
  });
});
