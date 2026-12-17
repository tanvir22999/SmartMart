const EARTH_RADIUS_KM = 6371;

/** Straight-line (great-circle) distance in kilometres. Approximate. */
export function distanceKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const a =
    Math.sin(rad(to.lat - from.lat) / 2) ** 2 +
    Math.cos(rad(from.lat)) *
      Math.cos(rad(to.lat)) *
      Math.sin(rad(to.lng - from.lng) / 2) ** 2;
  const clampedHaversine = Math.max(0, Math.min(1, a));
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.sqrt(clampedHaversine));
}
