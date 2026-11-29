import type { DoctorSchedule } from '@/services/supabase';

export type TimeoffPeriod = { start: string; end: string };

export function sliceTime(t: string | null | undefined): string {
  return (t ?? '09:00').slice(0, 5);
}

const MINUTES_PER_HOUR = 60;

export function timeToMinutes(t: string): number {
  const [h, m] = sliceTime(t).split(':').map(Number);
  return h * MINUTES_PER_HOUR + m;
}

/** Read vacation windows from schedule row (JSON array or legacy single pair). */
export function getTimeoffPeriods(sched: DoctorSchedule): TimeoffPeriod[] {
  if (Array.isArray(sched.timeoff_periods) && sched.timeoff_periods.length) {
    return sched.timeoff_periods
      .filter(p => p?.start && p?.end)
      .map(p => ({ start: sliceTime(p.start), end: sliceTime(p.end) }))
      .filter(p => timeToMinutes(p.start) < timeToMinutes(p.end));
  }
  if (sched.timeoff_start && sched.timeoff_end) {
    return [{
      start: sliceTime(sched.timeoff_start),
      end: sliceTime(sched.timeoff_end),
    }];
  }
  return [];
}

/** True when a bookable slot overlaps any configured vacation window. */
export function slotOverlapsTimeoff(
  slotStart: string,
  slotDurationMin: number,
  periods: TimeoffPeriod[],
): boolean {
  if (!periods.length) return false;
  const lo = timeToMinutes(slotStart);
  const hi = lo + slotDurationMin;
  return periods.some(p => lo < timeToMinutes(p.end) && hi > timeToMinutes(p.start));
}

/** Generate HH:MM slot starts between working hours, excluding vacation windows. */
export function generateAvailableSlotTimes(sched: DoctorSchedule): string[] {
  const periods = getTimeoffPeriods(sched);
  const dur = sched.slot_duration || 30;
  const [sH, sM] = sliceTime(sched.start_time).split(':').map(Number);
  const [eH, eM] = sliceTime(sched.end_time).split(':').map(Number);
  let cur = sH * 60 + sM;
  const end = eH * 60 + eM;
  const slots: string[] = [];

  while (cur < end) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    const time24 = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    if (!slotOverlapsTimeoff(time24, dur, periods)) slots.push(time24);
    cur += dur;
  }

  return slots;
}
