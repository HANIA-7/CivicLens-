"use client";

export interface ReverseGeocodeResult {
  address: string | null;
  error: string | null;
}

/**
 * MapTiler Geocoding with a 5 second budget. The public MapTiler key is the
 * same one the maps use; no new key or provider is needed.
 */
export async function reverseGeocode(
  longitude: number,
  latitude: number,
): Promise<ReverseGeocodeResult> {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY?.trim();
  if (!key) {
    return { address: null, error: "Address lookup is not available. You can type the landmark." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);

  try {
    const url = `https://api.maptiler.com/geocoding/${longitude},${latitude}.json?key=${encodeURIComponent(
      key,
    )}&language=en&limit=1`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      return { address: null, error: "We could not find an address here. You can type the landmark." };
    }
    const payload = (await response.json()) as {
      features?: Array<{ place_name?: string; text?: string; address?: string }>;
    };
    const feature = payload.features?.[0];
    const address = feature?.place_name?.trim() || feature?.text?.trim() || null;
    return address
      ? { address, error: null }
      : { address: null, error: "No address was found. You can type the landmark." };
  } catch {
    return { address: null, error: "Address lookup failed. You can type the landmark." };
  } finally {
    clearTimeout(timer);
  }
}
