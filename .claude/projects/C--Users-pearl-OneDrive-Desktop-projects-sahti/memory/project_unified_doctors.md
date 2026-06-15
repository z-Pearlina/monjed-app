---
name: project-unified-doctors
description: Unified doctor system — doctors list, map markers, and AI recommendations all share the same data source
metadata:
  type: project
---

All three surfaces (Doctors list, Map, AI assistant) now pull from the same `getDoctors()` function which merges Supabase doctors with `LOCAL_DOCTORS` from `lib/localDoctors.ts`.

**Why:** User requested full consistency — no more split between hardcoded map clinics and real DB doctors.

**How to apply:** Any new doctor must be added either to Supabase (for real DB entries) or to `lib/localDoctors.ts` (for local-only entries like the Oran doctor). Location data lives in `lib/doctorLocations.ts`.

**Key changes (2026-06-14):**
- `lib/localDoctors.ts` — new file, contains Dr. Karim Bentaleb (Oran, id=`local-oran-001`)
- `lib/doctorLocations.ts` — maps doctor IDs to map coordinates; `local-oran-001` gets absolute coords near Belgaid University (35.738°N, -0.641°W); others get deterministic Tlemcen offsets
- `lib/supabase.ts` — `getDoctors()` appends LOCAL_DOCTORS; `getDoctorById()` checks local first
- `app/(patient)/map.tsx` — clinic entries removed from FACILITIES_DATA; DB doctors render as 🩺 markers; tapping a doctor marker routes to `/(patient)/doctor/:id`; added `DoctorDetailCard` with "View Profile" + "Book Appointment" buttons
- `app/(patient)/ai.tsx` — clinic recommendations now pick a real DB doctor via `doctorToFacility()`; FacilityCard shows "View Profile" button (routes to doctor profile) instead of "Show on Map" for doctor entries

**Navigation flow:**  Map marker → `/(patient)/doctor/:id` (profile) → `/(patient)/booking/:id` (booking)
AI card → "View Profile" → `/(patient)/doctor/:id` → "Book Appointment"
