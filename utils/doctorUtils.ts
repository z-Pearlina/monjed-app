import { AVATAR_FALLBACK_COLORS } from '@/constants/colors';

export function getAvatarColor(doc: { id: string; avatar_color?: string | null }): string {
  if (doc.avatar_color) return doc.avatar_color;
  const id = doc.id || '';
  if (!id) return AVATAR_FALLBACK_COLORS[0];
  const hash = id.charCodeAt(0) + (id.charCodeAt(1) || 0);
  return AVATAR_FALLBACK_COLORS[hash % AVATAR_FALLBACK_COLORS.length];
}

export function getInitials(name: string): string {
  return name.replace(/^(د\.|Dr\.?)\s*/i, '').trim().charAt(0) || '?';
}
