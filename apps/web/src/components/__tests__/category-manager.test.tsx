import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { tokenStore } from '../../lib/api-client';
import { CategoryManager } from '../admin/CategoryManager';

const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const cat = (id: string, parentId: string | null, over: Record<string, unknown> = {}) => ({
  id, parentId, nameEn: `Cat ${id}`, nameBn: `বিভাগ ${id}`, slug: `cat-${id}`, isActive: true, isRestricted: false,
  isPerishable: false, sortOrder: 0, productCount: 0, childCount: 0, sellerCount: 0, deletable: true, ...over,
});

describe('Category manager (FR-ADM-010)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => { tokenStore.set('admin'); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
  afterEach(() => vi.unstubAllGlobals());
  const call = (i: number) => ({ url: String(fetchMock.mock.calls[i][0]), method: fetchMock.mock.calls[i][1]?.method ?? 'GET',
    body: fetchMock.mock.calls[i][1]?.body ? JSON.parse(String(fetchMock.mock.calls[i][1]?.body)) : undefined });

  it('renders the tree with badges, usage and only the allowed actions', async () => {
    fetchMock.mockResolvedValueOnce(json([
      cat('a', null, { childCount: 1, deletable: false, productCount: 4 }),
      cat('b', 'a', { isActive: false, isRestricted: true }),
    ]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    expect(call(0).url).toMatch(/\/admin\/categories$/);
    expect(screen.getByText('4 products')).toBeTruthy();
    expect(screen.getByText('Inactive')).toBeTruthy();
    expect(screen.getByText('Restricted')).toBeTruthy();
    // Used category: no delete button, explanation shown. Unused child: delete is offered.
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
    expect(screen.getByText(/deactivate instead of deleting/)).toBeTruthy();
    // Inactive/restricted parent cannot receive subcategories; the active one can.
    expect(screen.getAllByRole('button', { name: 'Add subcategory' })).toHaveLength(1);
  });

  it('creates a subcategory with the parent, suggested slug and validated input', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null)]))
      .mockResolvedValueOnce(json({ id: 'n' }, 201))
      .mockResolvedValueOnce(json([cat('a', null, { childCount: 1 })]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Add subcategory' }));

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/English and Bangla/);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Name (English)'), { target: { value: 'Mobile Phones' } });
    fireEvent.change(screen.getByLabelText('Name (Bangla)'), { target: { value: 'মোবাইল ফোন' } });
    expect((screen.getByLabelText('Slug') as HTMLInputElement).value).toBe('mobile-phones');
    expect((screen.getByLabelText('Parent category') as HTMLSelectElement).value).toBe('a');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('“Mobile Phones” added.');
    expect(call(1)).toMatchObject({ method: 'POST', body: {
      nameEn: 'Mobile Phones', nameBn: 'মোবাইল ফোন', slug: 'mobile-phones', parentId: 'a', isPerishable: false, isRestricted: false, sortOrder: 0,
    } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3)); // list reloaded
  });

  it('rejects an invalid slug before calling the API and shows API conflicts', async () => {
    fetchMock.mockResolvedValueOnce(json([])).mockResolvedValueOnce(json({ message: 'This slug is already used.' }, 409)).mockResolvedValueOnce(json([]));
    render(<CategoryManager locale="en" />);
    await screen.findByText(/No categories yet/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Add category' })[0]);
    fireEvent.change(screen.getByLabelText('Name (English)'), { target: { value: 'Toys' } });
    fireEvent.change(screen.getByLabelText('Name (Bangla)'), { target: { value: 'খেলনা' } });
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'Bad Slug' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/lowercase letters/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'toys' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toBe('This slug is already used.');
  });

  it('edits names, flags and sort order without sending slug or parent', async () => {
    fetchMock.mockResolvedValueOnce(json([cat('a', null)])).mockResolvedValueOnce(json({ id: 'a' })).mockResolvedValueOnce(json([cat('a', null)]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.queryByLabelText('Slug')).toBeNull();
    fireEvent.change(screen.getByLabelText('Sort order'), { target: { value: '5' } });
    fireEvent.click(screen.getByLabelText('Perishable goods'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Category saved.');
    expect(call(1)).toMatchObject({ method: 'PATCH', url: expect.stringMatching(/\/admin\/categories\/a$/), body: {
      nameEn: 'Cat a', nameBn: 'বিভাগ a', isPerishable: true, isRestricted: false, isActive: true, sortOrder: 5,
    } });
    expect(call(1).body).not.toHaveProperty('slug');
  });

  it('deactivates in one click and deletes only after confirmation', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null)]))
      .mockResolvedValueOnce(json({ id: 'a' }))
      .mockResolvedValueOnce(json([cat('a', null, { isActive: false })]))
      .mockResolvedValueOnce(json(null, 204))
      .mockResolvedValueOnce(json([]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await screen.findByText('Category deactivated.');
    expect(call(1).body).toEqual({ isActive: false });
    await screen.findByRole('button', { name: 'Reactivate' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(fetchMock).toHaveBeenCalledTimes(3); // nothing deleted yet
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await screen.findByText('Category deleted.');
    expect(call(3).method).toBe('DELETE');
    await screen.findByText(/No categories yet/);
  });

  it('shows the server message and refreshes when delete is refused (409)', async () => {
    fetchMock
      .mockResolvedValueOnce(json([cat('a', null)]))
      .mockResolvedValueOnce(json({ message: 'This category is in use. Deactivate it instead of deleting it.' }, 409))
      .mockResolvedValueOnce(json([cat('a', null, { deletable: false, productCount: 1 })]));
    render(<CategoryManager locale="en" />);
    await screen.findByText('Cat a');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/in use/);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull());
  });

  it('explains a missing admin session and renders Bangla', async () => {
    fetchMock.mockResolvedValueOnce(json({ message: 'Forbidden' }, 403));
    const { unmount } = render(<CategoryManager locale="en" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/administrator account/);
    unmount();
    fetchMock.mockResolvedValueOnce(json([cat('a', null)]));
    render(<CategoryManager locale="bn" />);
    const row = (await screen.findByText('বিভাগ a')).closest('li')!;
    expect(within(row).getByRole('button', { name: 'সম্পাদনা' })).toBeTruthy();
  });
});
