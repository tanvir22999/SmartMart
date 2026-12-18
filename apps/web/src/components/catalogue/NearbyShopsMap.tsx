'use client';

import { useEffect, useRef, useState } from 'react';
import type { Layer, Map as LeafletMap } from 'leaflet';

export interface NearbyBranch {
  branchId: string;
  shopId: string;
  shopName: string;
  slug: string;
  businessName: string;
  phone: string | null;
  addressLine: string;
  area: string;
  district: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  isOpen: boolean;
  deliveryAvailable: boolean;
  hasPublicListings: boolean;
}

interface NearbyShopsMapProps {
  items: NearbyBranch[];
  originLatitude: number | null;
  originLongitude: number | null;
  locale: 'bn' | 'en';
  onSelect: (branchId: string) => void;
  onError: () => void;
}

const defaultTileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const defaultAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>';

function isValidCoordinate(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180;
}

/** Interactive Leaflet map. The API remains the source of truth for radius and distance. */
export function NearbyShopsMap({
  items,
  originLatitude,
  originLongitude,
  locale,
  onSelect,
  onError,
}: NearbyShopsMapProps) {
  const mapElement = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;
    let tileErrorReported = false;

    async function initializeMap() {
      try {
        // Leaflet reads browser globals, so it must only be imported after mount.
        const L = await import('leaflet');
        if (disposed || !mapElement.current) return;

        const originIsValid = originLatitude !== null
          && originLongitude !== null
          && isValidCoordinate(originLatitude, originLongitude);
        const center: [number, number] = originIsValid
          ? [originLatitude, originLongitude]
          : [23.8103, 90.4125];

        map = L.map(mapElement.current, {
          center,
          zoom: originIsValid ? 13 : 11,
          scrollWheelZoom: false,
          zoomControl: true,
        });

        const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || defaultTileUrl;
        // Attribution is public deployment configuration supplied by the tile provider.
        const attribution = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION?.trim() || defaultAttribution;
        const tiles = L.tileLayer(tileUrl, { attribution, maxZoom: 19 });
        tiles.on('tileerror', () => {
          if (disposed || tileErrorReported) return;
          tileErrorReported = true;
          setLoading(false);
          onError();
        });
        tiles.addTo(map);

        const boundsLayers: Layer[] = [];
        const validItems = items.filter((item) => isValidCoordinate(item.latitude, item.longitude));

        validItems.forEach((item, index) => {
          const marker = L.marker([item.latitude, item.longitude], {
            title: `${index + 1}. ${item.shopName}`,
            alt: item.shopName,
            keyboard: true,
            icon: L.divIcon({
              className: 'smartmart-map-div-icon',
              html: `<span class="smartmart-map-pin"><span>${index + 1}</span></span>`,
              iconSize: [36, 42],
              iconAnchor: [18, 40],
            }),
          }).addTo(map!);

          const tooltip = document.createElement('span');
          tooltip.textContent = item.shopName;
          marker.bindTooltip(tooltip, { direction: 'top', offset: [0, -28] });

          // Use DOM text nodes for seller-supplied names and addresses; never inject them as HTML.
          const popup = document.createElement('div');
          popup.className = 'smartmart-map-popup';
          const heading = document.createElement('strong');
          heading.textContent = item.shopName;
          const address = document.createElement('p');
          address.textContent = `${item.addressLine}, ${item.area}, ${item.district}`;
          const distance = document.createElement('p');
          distance.textContent = `~${item.distanceKm} km ${locale === 'bn' ? 'আনুমানিক দূরত্ব' : 'approx. straight-line distance'}`;
          const details = document.createElement('a');
          details.href = `/shops/${encodeURIComponent(item.slug)}`;
          details.textContent = locale === 'bn' ? 'দোকানের বিস্তারিত' : 'Shop details';
          popup.append(heading, address, distance, details);
          marker.bindPopup(popup);
          marker.on('click', () => onSelect(item.branchId));
          boundsLayers.push(marker);
        });

        if (originIsValid) {
          const originMarker = L.circleMarker(center, {
            radius: 8,
            color: '#1d4ed8',
            weight: 2,
            fillColor: '#60a5fa',
            fillOpacity: 1,
          }).addTo(map);
          const originTooltip = document.createElement('span');
          originTooltip.textContent = locale === 'bn' ? 'আপনার নির্বাচিত অবস্থান' : 'Your selected location';
          originMarker.bindTooltip(originTooltip);
          boundsLayers.push(originMarker);
        }

        if (boundsLayers.length > 1) {
          map.fitBounds(L.featureGroup(boundsLayers).getBounds().pad(0.15), { maxZoom: 15 });
        } else if (originIsValid) {
          map.setView(center, 14);
        }

        setLoading(false);
        requestAnimationFrame(() => {
          if (!disposed) map?.invalidateSize();
        });
      } catch {
        if (!disposed) {
          setLoading(false);
          onError();
        }
      }
    }

    void initializeMap();

    return () => {
      disposed = true;
      map?.off();
      map?.remove();
      map = null;
    };
  }, [items, originLatitude, originLongitude, locale, onSelect, onError]);

  return (
    <div className="space-y-2">
      <div
        ref={mapElement}
        className="smartmart-map h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
        role="region"
        aria-label={locale === 'bn' ? 'কাছের সব দোকানের ইন্টারঅ্যাকটিভ মানচিত্র' : 'Interactive map of all nearby shops'}
        aria-busy={loading}
      />
      {loading && <p className="text-sm text-slate-600" role="status">{locale === 'bn' ? 'মানচিত্র লোড হচ্ছে…' : 'Loading map…'}</p>}
      <p className="text-xs text-slate-500">
        {locale === 'bn'
          ? 'প্রতিটি নম্বরযুক্ত পিন একটি দোকান দেখায়। দূরত্ব সরলরেখায় আনুমানিক; দিকনির্দেশনার জন্য দোকানের বিস্তারিত খুলুন।'
          : 'Each numbered pin represents one nearby shop. Distances are approximate straight-line measurements; open a shop for directions.'}
      </p>
    </div>
  );
}
