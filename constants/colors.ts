export const Colors = {
  primary:        '#42dfd8',
  primarySoft:    '#7BE3D4',
  primaryDark:    '#29B6A5',
  teal:           '#38C7B5',
  tealBright:     '#5DE8D5',
  tealDark:       '#2BB5A3',

  bgMint:         '#E8F7F4',
  bgLight:        '#F4FBF9',
  white:          '#FFFFFF',

  textDark:       '#1F2937',
  textMuted:      '#6B7280',

  sos:            '#FF6B6B',
  sosDark:        '#DC2626',
  sosGradient:    ['#FF8A8A', '#FF5252'] as const,
  success:        '#22C55E',
  dangerLight:    '#FEE2E2',

  card:           '#FFFFFF',
  cardBorder:     '#E5F3F1',

  gradientMint:   ['#E8F7F4', '#7BE3D4'] as const,
  gradientTeal:   ['#7BE3D4', '#38C7B5'] as const,
  gradientWave:   ['rgba(56,199,181,0.15)', 'rgba(123,227,212,0.35)'] as const,
} as const;

export const AVATAR_FALLBACK_COLORS = [
  '#38C7B5', '#6366F1', '#F59E0B', '#EC4899',
  '#8B5CF6', '#10B981', '#EF4444', '#0EA5E9',
] as const;