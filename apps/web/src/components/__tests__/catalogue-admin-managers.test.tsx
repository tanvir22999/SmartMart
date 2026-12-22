import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { tokenStore } from '../../lib/api-client';
import { CategoryManager } from '../admin/CategoryManager';
import { BrandManager } from '../admin/BrandManager';
import { AttributeManager } from '../admin/AttributeManager';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('category=c1') }));

const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const err = (status: number, message: string) => json({ message }, status);

const cat = (id: string, parentId: string | null, over: Record<string, unknown> = {}) => ({
  id, parentId, nameEn: `Cat ${id}`, nameBn: `বিভাগ ${id}`, slug: `cat-${id}`, isActive: true, isRestricted: false,
  isPerishable: false, sortOrder: 0, productCount: 0, childCount: 0, sellerCount: 0, attributeCount: 0, deletable: true, ...over,
});

const fetchMock = vi.fn<typeof fetch>();
const call = (i: number) => {
  const [url, init] = fetchMock.mock.calls[i];
  return { url: String(url), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined };
};
beforeEach(() => { tokenStore.set('admin'); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Category manager (FR-ADM-010)', () => {
  it('shows used categories without Delete and offers move-products, attributes and reorder controls', async () => {
    fetchMock.mockResolvedValueOnce(json([
      cat('a', null, { childCount: 1, deletable: false, productCount: 4, attributeCount: 2 }),
      cat('b', 'a'),
      cat('d', null),
    ]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    expect(call(0).url).toMatch(/\/admin\/categories$/);
    expect(screen.getByText('4 products')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2); // b and d only
    expect(screen.getAllByRole('button', { name: 'Move products' })).toHaveLength(1);
    expect(screen.getByText(/deactivate instead of deleting/)).toBeTruthy();
    expect((screen.getAllByRole('link', { name: 'Attributes' })[0] as HTMLAnchorElement).getAttribute('href')).toBe('/admin/attributes?category=a');
    // First sibling cannot move up; last cannot move down.
    expect((screen.getByRole('button', { name: 'Move Cat a up' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Move Cat d down' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('reorders siblings through the API', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null), cat('d', null)]))
      .mockResolvedValueOnce(json({ orderedIds: ['d', 'a'] }))
      .mockResolvedValueOnce(json([cat('d', null), cat('a', null)]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Move Cat d up' }));
    await screen.findByText('Order saved.');
    expect(call(1)).toMatchObject({ method: 'POST', body: { parentId: null, orderedIds: ['d', 'a'] } });
  });

  it('moves products to a chosen leaf category, then allows the refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null, { productCount: 2, deletable: false }), cat('t', null), cat('p', null, { childCount: 1 }), cat('k', 'p')]))
      .mockResolvedValueOnce(json({ moved: 2 }))
      .mockResolvedValueOnce(json([cat('a', null), cat('t', null, { productCount: 2 })]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Move products' }));
    const select = screen.getByLabelText('Move all products to') as HTMLSelectElement;
    const optionLabels = Array.from(select.options).map((o) => o.text);
    expect(optionLabels).toContain('Cat t');
    expect(optionLabels).not.toContain('Cat p'); // has a subcategory
    expect(optionLabels).not.toContain('Cat a'); // the source itself
    const confirm = screen.getAllByRole('button', { name: 'Move products' }).find((b) => !b.closest('li'))!;
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(select, { target: { value: 't' } });
    fireEvent.click(confirm);
    await screen.findByText('Products moved.');
    expect(call(1)).toMatchObject({ url: expect.stringMatching(/\/admin\/categories\/a\/move-products$/), method: 'POST', body: { targetCategoryId: 't' } });
  });

  it('moves a category under a new parent, sending parentId only when it changed', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null), cat('d', null)]))
      .mockResolvedValueOnce(json({ id: 'd' }))
      .mockResolvedValueOnce(json([cat('a', null, { childCount: 1 }), cat('d', 'a')]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[1]);
    const parent = screen.getByLabelText('Parent category') as HTMLSelectElement;
    expect(Array.from(parent.options).map((o) => o.text)).toEqual(['None (top level)', 'Cat a']); // not itself
    fireEvent.change(parent, { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Category saved.');
    expect(call(1)).toMatchObject({ method: 'PATCH', body: { parentId: 'a' } });
  });

  it('does not send parentId for a plain edit', async () => {
    fetchMock.mockResolvedValueOnce(json([cat('a', null)])).mockResolvedValueOnce(json({ id: 'a' })).mockResolvedValueOnce(json([cat('a', null)]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Category saved.');
    expect(call(1).body).not.toHaveProperty('parentId');
  });

  it('shows the server message and reloads on a conflict', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null)]))
      .mockResolvedValueOnce(err(409, 'The category hierarchy changed. Please retry.'))
      .mockResolvedValueOnce(json([cat('a', null)]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/hierarchy changed/);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  });

  it('shows a sign-in message on 403', async () => {
    fetchMock.mockResolvedValueOnce(err(403, 'Forbidden'));
    render(<CategoryManager locale="en" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/administrator account/);
  });
});

describe('Brand manager (FR-ADM-011)', () => {
  const brand = (id: string, over: Record<string, unknown> = {}) => ({ id, name: `Brand ${id}`, nameBn: null, isActive: true, productCount: 0, ...over });

  it('lists brands, searches and edits', async () => {
    fetchMock
      .mockResolvedValueOnce(json([brand('a', { productCount: 3 }), brand('b', { isActive: false })]))
      .mockResolvedValueOnce(json([brand('a', { productCount: 3 })]));
    render(<BrandManager locale="en" />);
    await screen.findByText('Brand a');
    expect(screen.getByText('3 products')).toBeTruthy();
    expect(screen.getByText('Inactive')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search brands'), { target: { value: 'ali' } });
    await waitFor(() => expect(call(1).url).toMatch(/\/admin\/brands\?q=ali$/));
  });

  it('creates a brand with validation', async () => {
    fetchMock.mockResolvedValueOnce(json([])).mockResolvedValueOnce(json({ id: 'n' }, 201)).mockResolvedValueOnce(json([brand('n')]));
    render(<BrandManager locale="en" />);
    await screen.findByText('No brands found.');
    fireEvent.click(screen.getByRole('button', { name: 'Add brand' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Enter the brand name/);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '  Walton ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('“Walton” added.');
    expect(call(1)).toMatchObject({ method: 'POST', body: { name: 'Walton' } });
  });

  it('shows a duplicate-name conflict from the API', async () => {
    fetchMock.mockResolvedValueOnce(json([brand('a')])).mockResolvedValueOnce(err(409, 'This brand already exists.')).mockResolvedValueOnce(json([brand('a')]));
    render(<BrandManager locale="en" />);
    await screen.findByText('Brand a');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/already exists/);
  });

  it('merges a brand into another active brand after explicit confirmation', async () => {
    fetchMock
      .mockResolvedValueOnce(json([brand('a', { productCount: 2 }), brand('b'), brand('c', { isActive: false })]))
      .mockResolvedValueOnce(json({ movedProducts: 2 }))
      .mockResolvedValueOnce(json([brand('b', { productCount: 2 })]));
    render(<BrandManager locale="en" />);
    await screen.findByText('Brand a');
    fireEvent.click(screen.getAllByRole('button', { name: 'Merge into…' })[0]);
    const select = screen.getByLabelText('Keep this brand') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.text)).toEqual(['Choose a brand', 'Brand b']); // no self, no inactive
    const confirm = screen.getByRole('button', { name: 'Confirm merge' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(select, { target: { value: 'b' } });
    fireEvent.click(confirm);
    await screen.findByText('Brands merged.');
    expect(call(1)).toMatchObject({ url: expect.stringMatching(/\/admin\/brands\/a\/merge$/), method: 'POST', body: { targetId: 'b' } });
  });

  it('deactivates a brand', async () => {
    fetchMock.mockResolvedValueOnce(json([brand('a')])).mockResolvedValueOnce(json(brand('a', { isActive: false }))).mockResolvedValueOnce(json([brand('a', { isActive: false })]));
    render(<BrandManager locale="en" />);
    await screen.findByText('Brand a');
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await screen.findByText('Brand deactivated.');
    expect(call(1)).toMatchObject({ method: 'PATCH', body: { isActive: false } });
  });
});

describe('Attribute manager (FR-ADM-011)', () => {
  const attr = (id: string, over: Record<string, unknown> = {}) => ({
    id, categoryId: 'c1', key: `key_${id}`, labelEn: `Label ${id}`, labelBn: `লেবেল ${id}`, dataType: 'TEXT', unit: null, isRequired: false, isVariant: false, ...over,
  });
  const loadAll = (attributes: unknown[]) =>
    fetchMock.mockResolvedValueOnce(json([cat('c1', null)])).mockResolvedValueOnce(json(attributes));

  it('preselects the category from the link and lists attributes with type, unit and flags', async () => {
    loadAll([attr('w', { dataType: 'NUMBER', unit: 'kg', isRequired: true })]);
    render(<AttributeManager locale="en" />);
    await screen.findByText('Label w');
    expect(call(1).url).toMatch(/\/admin\/categories\/c1\/attributes$/);
    expect(screen.getByText('Number')).toBeTruthy();
    expect(screen.getByText('kg')).toBeTruthy();
    expect(screen.getByText('Required')).toBeTruthy();
  });

  it('validates and creates an attribute with type and unit', async () => {
    loadAll([]);
    fetchMock.mockResolvedValueOnce(json({ id: 'n' }, 201)).mockResolvedValueOnce(json([attr('n')]));
    render(<AttributeManager locale="en" />);
    await screen.findByText('This category has no attributes yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Add attribute' }));
    fireEvent.change(screen.getByLabelText('Key'), { target: { value: 'Bad Key' } });
    fireEvent.change(screen.getByLabelText('Label (English)'), { target: { value: 'Weight' } });
    fireEvent.change(screen.getByLabelText('Label (Bangla)'), { target: { value: 'ওজন' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/lowercase letter/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fireEvent.change(screen.getByLabelText('Key'), { target: { value: 'weight' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'NUMBER' } });
    fireEvent.change(screen.getByLabelText('Unit (optional)'), { target: { value: 'kg' } });
    fireEvent.click(screen.getByLabelText('Required for listings'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Attribute added.');
    expect(call(2)).toMatchObject({
      method: 'POST', url: expect.stringMatching(/\/admin\/categories\/c1\/attributes$/),
      body: { key: 'weight', labelEn: 'Weight', labelBn: 'ওজন', dataType: 'NUMBER', unit: 'kg', isRequired: true, isVariant: false },
    });
  });

  it('edits without exposing the key and surfaces the in-use conflict', async () => {
    loadAll([attr('w')]);
    fetchMock.mockResolvedValueOnce(err(409, 'The type or variant setting cannot change while products use this attribute.')).mockResolvedValueOnce(json([attr('w')]));
    render(<AttributeManager locale="en" />);
    await screen.findByText('Label w');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.queryByLabelText('Key')).toBeNull();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'NUMBER' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/cannot change while products use/);
    expect(call(2)).toMatchObject({ method: 'PATCH', url: expect.stringMatching(/\/admin\/attributes\/w$/) });
    expect(call(2).body).not.toHaveProperty('key');
  });

  it('asks for confirmation before deleting and shows the server refusal', async () => {
    loadAll([attr('w')]);
    fetchMock.mockResolvedValueOnce(err(409, 'Cannot remove an attribute used by existing products or variants.')).mockResolvedValueOnce(json([attr('w')]));
    render(<AttributeManager locale="en" />);
    await screen.findByText('Label w');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(fetchMock).toHaveBeenCalledTimes(2); // nothing sent yet
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/used by existing products/);
    expect(call(2).method).toBe('DELETE');
  });
});
