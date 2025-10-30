interface Coordinates {
    lat: number;
    lon: number;
}

/**
 * Calculates the distance between two geographical coordinates in meters using the Haversine formula.
 * @param coord1 The first coordinate { lat, lon }.
 * @param coord2 The second coordinate { lat, lon }.
 * @returns The distance in meters.
 */
const getDistanceInMeters = (coord1: Coordinates, coord2: Coordinates): number => {
    const R = 6371e3; // Earth's radius in metres
    const φ1 = coord1.lat * Math.PI / 180; // φ, λ in radians
    const φ2 = coord2.lat * Math.PI / 180;
    const Δφ = (coord2.lat - coord1.lat) * Math.PI / 180;
    const Δλ = (coord2.lon - coord1.lon) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const d = R * c; // in metres
    return d;
}

export const locationService = {
    getDistanceInMeters,
};
