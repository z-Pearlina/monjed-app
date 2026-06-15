export type AppointmentStatusKey = 'pending' | 'confirmed' | 'cancelled' | 'rejected' | 'completed';

export const APPOINTMENT_STATUS: Record<
  AppointmentStatusKey,
  { bg: string; border: string; color: string; icon: string; dot: string }
> = {
  pending:   { bg: '#FFF7ED', border: '#FDBA74', color: '#C2410C', icon: '⏳', dot: '#F59E0B' },
  confirmed: { bg: '#F0FDF4', border: '#86EFAC', color: '#15803D', icon: '✅', dot: '#16A34A' },
  completed: { bg: '#EFF6FF', border: '#93C5FD', color: '#1D4ED8', icon: '✓',  dot: '#2563EB' },
  cancelled: { bg: '#FEF2F2', border: '#FCA5A5', color: '#DC2626', icon: '❌', dot: '#EF4444' },
  rejected:  { bg: '#FEF2F2', border: '#FCA5A5', color: '#DC2626', icon: '⛔', dot: '#EF4444' },
};
