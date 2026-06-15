// lib/notifications.ts
//
// ── EXPO GO MODE ─────────────────────────────────────────────
// expo-notifications removed remote push support from Expo Go
// in SDK 53. This stub keeps all utilities working silently.
//
// ── APK MODE ─────────────────────────────────────────────────
// When ready to build the APK:
//   1. npm install expo-notifications
//   2. Replace this file with the real implementation
// ─────────────────────────────────────────────────────────────

/* ── Stub: no-op notification functions ─────────────────────
   All return safe values so the app works without crashing.   */

export async function setupNotificationChannel(): Promise<void> {}

export async function requestPermission(): Promise<boolean> {
  return false;
}

export async function scheduleMedication(
  _medId:    string,
  _medName:  string,
  _unit:     string,
  _nextTime: string,
  _schedule: string,
): Promise<string | null> {
  // no-op — returns mock ID so Supabase doesn't store empty string
  return 'expo-go-stub';
}

export async function cancelMedication(_notificationId: string): Promise<void> {}

export async function snoozeMedication(_medName: string): Promise<void> {}

export function registerResponseHandler(
  _onTaken:  (medId: string) => void,
  _onSnooze: (medId: string, medName: string) => void,
): { remove: () => void } {
  return { remove: () => {} };
}

/* ════════════════════════════════════════════════════════════
   UTILITY FUNCTIONS  ──  these work perfectly in Expo Go
   Used by the schedule tab to compute and display dose times.
════════════════════════════════════════════════════════════ */

/* ── Parse Arabic time string → { hour, minute } ─────────── */
export function parseArabicTime(timeStr: string): { hour: number; minute: number } {
  try {
    const parts  = timeStr.trim().split(' ');
    const [h, m] = parts[0].split(':').map(Number);
    const period = parts[1];             // 'م' = PM | 'ص' = AM
    let hour     = h ?? 9;
    const minute = m ?? 0;
    if (period === 'م' && hour !== 12) hour += 12;
    if (period === 'ص' && hour === 12) hour  = 0;
    return { hour: Math.min(hour, 23), minute: Math.min(minute, 59) };
  } catch {
    return { hour: 9, minute: 0 };
  }
}

/* ── Get repeat interval in seconds ──────────────────────── */
function intervalSeconds(schedule: string): number | null {
  if (schedule.includes('كل 6 ساعات'))  return 6  * 3600;
  if (schedule.includes('كل 8 ساعات'))  return 8  * 3600;
  if (schedule.includes('كل 12 ساعة')) return 12 * 3600;
  return null;
}

/* ── Compute all dose times for today ─────────────────────── */
export function computeTodayDoses(
  nextTime: string,
  schedule: string,
): string[] {
  const { hour, minute } = parseArabicTime(nextTime);
  const secs = intervalSeconds(schedule);
  if (!secs) return [nextTime]; // once daily or meal-based

  const intervalH = secs / 3600;
  const times: string[] = [];

  for (let h = 0; h < 24; h += intervalH) {
    const hr   = (Math.floor(hour / intervalH) * intervalH + h) % 24;
    const hrF  = Math.floor(hr);
    const pm   = hrF >= 12;
    const disp = hrF % 12 || 12;
    times.push(
      `${String(disp).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${pm ? 'م' : 'ص'}`
    );
  }
  return [...new Set(times)];
}

/* ── Classify time into day period ───────────────────────── */
export type Period = 'morning' | 'afternoon' | 'evening' | 'night';

export function getPeriod(timeStr: string): Period {
  const { hour } = parseArabicTime(timeStr);
  if (hour >= 5  && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export const PERIOD_META: Record<Period, {
  label: string; icon: string; color: string; bg: string;
}> = {
  morning:   { label: 'الصباح',  icon: '🌅', color: '#F59E0B', bg: '#FEF3C7' },
  afternoon: { label: 'الظهيرة', icon: '☀️', color: '#EF4444', bg: '#FEE2E2' },
  evening:   { label: 'المساء',  icon: '🌆', color: '#6366F1', bg: '#EEF2FF' },
  night:     { label: 'الليل',   icon: '🌙', color: '#1E40AF', bg: '#DBEAFE' },
};