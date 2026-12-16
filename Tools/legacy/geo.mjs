// Scene frame shared by every tool: X east, Y up, Z north, 1 unit = 1 metre.
export const ORIGIN = {lon: 139.683, lat: 35.6054, mLon: 90512, mLat: 110950};
export const toLocal = (lon, lat) => [(lon - ORIGIN.lon) * ORIGIN.mLon, (lat - ORIGIN.lat) * ORIGIN.mLat];
