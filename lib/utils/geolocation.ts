export interface Coordinates {
  lat: number;
  lng: number;
}

// Default to NYC if geolocation is denied/unavailable
export const DEFAULT_COORDINATES: Coordinates = {
  lat: 40.7128,
  lng: -74.006,
};

export function getCurrentPosition(): Promise<Coordinates> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(DEFAULT_COORDINATES);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      () => resolve(DEFAULT_COORDINATES),
      { timeout: 5000, maximumAge: 60_000 }
    );
  });
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<string> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return "Your Location";

  try {
    const res = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?types=place&access_token=${token}`
    );
    const data = await res.json();
    return data?.features?.[0]?.place_name?.split(",")[0] ?? "Your Location";
  } catch {
    return "Your Location";
  }
}
