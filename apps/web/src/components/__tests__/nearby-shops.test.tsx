import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { NearbyShopsPage } from '../catalogue/NearbyShopsPage';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
}));

vi.mock('../catalogue/NearbyShopsMap', async () => {
  const ReactModule = await import('react');
  return {
    NearbyShopsMap: ({
      items,
      onSelect,
      onError,
    }: {
      items: { branchId: string }[];
      onSelect: (branchId: string) => void;
      onError: () => void;
    }) => ReactModule.createElement(
      'div',
      { 'data-testid': 'nearby-multi-pin-map', 'data-pin-count': String(items.length) },
      ReactModule.createElement(
        'button',
        { type: 'button', onClick: () => items[1] && onSelect(items[1].branchId) },
        'Select second shop marker',
      ),
      ReactModule.createElement('button', { type: 'button', onClick: onError }, 'Simulate map failure'),
    ),
  };
});

const branch = (id: string, name: string, latitude: number, longitude: number) => ({
  branchId: id,
  shopId: `shop-${id}`,
  shopName: name,
  slug: `slug-${id}`,
  businessName: `${name} Business`,
  phone: '+8801712345678',
  addressLine: 'House 1, Road 2',
  area: 'Uttara',
  district: 'Dhaka',
  latitude,
  longitude,
  distanceKm: 1.2,
  isOpen: true,
  deliveryAvailable: true,
  hasPublicListings: true,
});

const json = (data: unknown, status = 200) => new Response(
  JSON.stringify(status >= 400 ? data : { data }),
  { status, headers: { 'Content-Type': 'application/json' } },
);

describe('nearby shops multi-pin discovery (FR-CUS-016)', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function searchForBranches(items: ReturnType<typeof branch>[]) {
    fetchMock.mockResolvedValue(json({ items, count: items.length, radiusKm: 5, suggestedRadiusKm: null }));
    render(
      <LocaleProvider initialLocale="en">
        <NearbyShopsPage />
      </LocaleProvider>,
    );
    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '23.8103' } });
    fireEvent.change(screen.getByLabelText('Longitude'), { target: { value: '90.4125' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText(`${items.length} nearby branch(es) found`);
  }

  it('passes every nearby branch to the interactive map and exposes the selected shop', async () => {
    await searchForBranches([
      branch('branch-1', 'North Market', 23.812, 90.414),
      branch('branch-2', 'Second Market', 23.816, 90.419),
      branch('branch-3', 'South Market', 23.804, 90.407),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    const map = await screen.findByTestId('nearby-multi-pin-map');
    expect(map.getAttribute('data-pin-count')).toBe('3');

    fireEvent.click(screen.getByRole('button', { name: 'Select second shop marker' }));
    expect(await screen.findByText('Selected shop')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Second Market' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Shop details' }).getAttribute('href')).toBe('/shops/slug-branch-2');
  });

  it('falls back to the working result list when the map fails', async () => {
    await searchForBranches([branch('branch-1', 'Corner Store', 23.812, 90.414)]);

    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Simulate map failure' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'List' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Corner Store' })).toBeTruthy();
  });

  it('shows an empty state without creating map pins when no branch matches', async () => {
    await searchForBranches([]);

    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    const map = await screen.findByTestId('nearby-multi-pin-map');
    expect(map.getAttribute('data-pin-count')).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    expect(screen.getByText('No shops found in this radius.')).toBeTruthy();
  });
});
