// Assigns map coordinates to doctors.
// Known doctors (by id) get absolute coordinates.
// All others get sequential offsets from the user's current location (Tlemcen area).

export const DOCTOR_ABSOLUTE_COORDS: Record<string, { lat: number; lng: number }> = {
  // near Belgaid University, Oran (35.738°N, 0.641°W)
  'local-oran-001': { lat: 35.7380, lng: -0.6415 },
};

// Spread of offsets around Tlemcen city centre
const TLEMCEN_OFFSETS = [
  { latD:  0.0035, lngD:  0.0065 },
  { latD: -0.0042, lngD:  0.0115 },
  { latD:  0.0078, lngD: -0.0055 },
  { latD: -0.0055, lngD:  0.0035 },
  { latD:  0.0025, lngD: -0.0070 },
  { latD: -0.0085, lngD:  0.0050 },
  { latD:  0.0060, lngD:  0.0025 },
  { latD: -0.0030, lngD: -0.0085 },
  { latD:  0.0090, lngD:  0.0015 },
  { latD: -0.0015, lngD:  0.0095 },
];

export function getDoctorCoord(
  doctorId: string,
  index: number,
  userLat: number,
  userLng: number,
): { latitude: number; longitude: number } {
  const abs = DOCTOR_ABSOLUTE_COORDS[doctorId];
  if (abs) return { latitude: abs.lat, longitude: abs.lng };
  const off = TLEMCEN_OFFSETS[index % TLEMCEN_OFFSETS.length];
  return { latitude: userLat + off.latD, longitude: userLng + off.lngD };
}
