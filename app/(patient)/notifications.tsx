import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StatusBar, ActivityIndicator, Animated,
  PanResponder, Dimensions, Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import {
  Bell, Pill, Calendar, Bot, Settings,
  CheckCheck, Trash2, ArrowLeft, Heart,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { supabase } from '@/services/supabase';
import { useAuth }  from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { Colors }   from '@/constants/colors';
import { Fonts }    from '@/constants/fonts';
import { rs }       from '@/utils/responsive';

const { width: SW } = Dimensions.get('window');
const BG      = '#F5F5F5';
const CARD    = '#FFFFFF';
const DARK    = '#1A1A1A';
const MUTED   = '#9CA3AF';
const DIVIDER = '#F0F0F0';

/* ── Types ───────────────────────────────────────────────── */
type NotifType = 'medication' | 'appointment' | 'ai' | 'system' | 'health';
type Notif = {
  id: string; type: NotifType; title: string;
  body: string; is_read: boolean; created_at: string;
};

// Static colour/icon data — labels resolved via hook
const TYPE_BASE: Record<NotifType, { Icon: any; color: string; bg: string }> = {
  medication:  { Icon: Pill,     color: '#38C7B5', bg: '#E8F7F4' },
  appointment: { Icon: Calendar, color: '#6366F1', bg: '#EEF2FF' },
  ai:          { Icon: Bot,      color: '#10B981', bg: '#D1FAE5' },
  system:      { Icon: Bell,     color: '#F59E0B', bg: '#FEF3C7' },
  health:      { Icon: Heart,    color: '#EF4444', bg: '#FEE2E2' },
};

function useNotifData() {
  const { t } = useI18n();
  const TYPE_META: Record<NotifType, { Icon: any; color: string; bg: string; label: string }> = {
    medication:  { ...TYPE_BASE.medication,  label: t('notif.type_medication')  },
    appointment: { ...TYPE_BASE.appointment, label: t('notif.type_appointment') },
    ai:          { ...TYPE_BASE.ai,          label: t('notif.type_ai_label')    },
    system:      { ...TYPE_BASE.system,      label: t('notif.type_system_label')},
    health:      { ...TYPE_BASE.health,      label: t('notif.type_health_label')},
  };
  const FILTERS = [
    { id: 'all',         label: t('notif.filter_all'),         Icon: Bell     },
    { id: 'medication',  label: t('notif.type_medication'),    Icon: Pill     },
    { id: 'appointment', label: t('notif.type_appointment'),   Icon: Calendar },
    { id: 'ai',          label: t('notif.type_ai_label'),      Icon: Bot      },
    { id: 'health',      label: t('notif.type_health_label'),  Icon: Heart    },
    { id: 'system',      label: t('notif.type_system_label'),  Icon: Settings },
  ];
  return { TYPE_META, FILTERS };
}

/* ── Build seed data from real user info ─────────────────── */
async function buildSeedData(userId: string, profile: any, t: TFn) {
  const now    = Date.now();
  const at     = (mins: number) => new Date(now - mins * 60_000).toISOString();
  const name   = profile?.first_name ?? t('notif.seed_patient');
  const rows: any[] = [];

  /* ── Load user's medications ── */
  const { data: meds } = await supabase
    .from('medications').select('name, schedule, next_time, unit')
    .eq('user_id', userId).eq('is_active', true).limit(4);

  if (meds && meds.length > 0) {
    meds.forEach((med, i) => {
      rows.push({
        user_id: userId, type: 'medication', is_read: i > 0,
        title: t('notif.seed_med_title'),
        body:  `${t('notif.seed_med_body')} ${med.name}${med.next_time ? ' – ' + med.next_time : ''}`,
        created_at: at(i === 0 ? 10 : i * 90),
      });
    });
    rows.push({
      user_id: userId, type: 'medication', is_read: true,
      title: t('notif.seed_dose_logged_title'),
      body:  `${t('notif.seed_dose_logged_body')} ${meds[0].name} ✓`,
      created_at: at(300),
    });
  } else {
    rows.push({
      user_id: userId, type: 'medication', is_read: false,
      title: t('notif.seed_med_title'),
      body:  t('notif.seed_med_empty_body'),
      created_at: at(20),
    });
  }

  /* ── Profile-based health alerts ── */
  if (profile?.chronic_conditions && profile.chronic_conditions !== 'لا يوجد' && profile.chronic_conditions !== 'No' && profile.chronic_conditions !== 'Non') {
    rows.push({
      user_id: userId, type: 'health', is_read: false,
      title: t('notif.seed_chronic_title'),
      body:  `${t('notif.seed_chronic_body')} ${profile.chronic_conditions}`,
      created_at: at(240),
    });
  }
  if (profile?.allergies && !['لا يوجد','No','Non','—'].includes(profile.allergies)) {
    rows.push({
      user_id: userId, type: 'health', is_read: true,
      title: t('notif.seed_allergy_title'),
      body:  `${t('notif.seed_allergy_body')} ${profile.allergies}`,
      created_at: at(1440 * 2),
    });
  }
  if (profile?.blood_type) {
    rows.push({
      user_id: userId, type: 'health', is_read: true,
      title: t('notif.seed_blood_title'),
      body:  `${t('notif.seed_blood_body')} ${profile.blood_type} — ${t('notif.seed_blood_tip')}`,
      created_at: at(1440 * 3),
    });
  }

  /* ── AI recommendations ── */
  rows.push({
    user_id: userId, type: 'ai', is_read: false,
    title: t('notif.seed_ai_title'),
    body:  t('notif.seed_ai_body'),
    created_at: at(180),
  });

  /* ── Appointment reminders ── */
  rows.push({
    user_id: userId, type: 'appointment', is_read: false,
    title: t('notif.seed_appt_title'),
    body:  `${name}${t('notif.seed_appt_body')}`,
    created_at: at(360),
  });
  rows.push({
    user_id: userId, type: 'appointment', is_read: true,
    title: t('notif.seed_appt_confirm_title'),
    body:  t('notif.seed_appt_confirm_body'),
    created_at: at(1440 * 4),
  });

  /* ── System ── */
  rows.push({
    user_id: userId, type: 'system', is_read: true,
    title:  `${t('notif.seed_welcome_title')} ${name}`,
    body:   t('notif.seed_welcome_body'),
    created_at: at(1440 * 7),
  });
  rows.push({
    user_id: userId, type: 'system', is_read: true,
    title: t('notif.seed_feature_title'),
    body:  t('notif.seed_feature_body'),
    created_at: at(1440 * 10),
  });

  return rows;
}

/* ── Helpers ─────────────────────────────────────────────── */
type TFn = (key: string) => string;

function relativeTime(iso: string, t: TFn): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1)   return t('notif.time_now');
  if (m < 60)  return `${m} ${t('notif.time_mins')}`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h} ${t('notif.time_hours')}`;
  const d = Math.floor(h / 24);
  if (d === 1) return t('notif.group_yesterday');
  return `${d} ${t('notif.time_days')}`;
}

function getGroupKey(iso: string): string {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d <= 7)  return 'week';
  return 'older';
}

/* ════════════════════════════════════════════════════════════
   SWIPEABLE NOTIFICATION CARD
════════════════════════════════════════════════════════════ */
const REVEAL_X = rs(82);
const AUTO_DEL = rs(210);

function NotifCard({ notif, onRead, onDelete }:
  { notif: Notif; onRead: () => void; onDelete: () => void }) {
  const { t, isRTL } = useI18n();
  const { TYPE_META } = useNotifData();
  const meta   = TYPE_META[notif.type] ?? TYPE_META.system;
  const { Icon } = meta;
  const tx     = useRef(new Animated.Value(0)).current;
  const op     = useRef(new Animated.Value(1)).current;
  const isOpen = useRef(false);

  const close = () => {
    Animated.spring(tx, { toValue: 0, tension: 100, friction: 12, useNativeDriver: true }).start();
    isOpen.current = false;
  };
  const open  = () => {
    Animated.spring(tx, { toValue: REVEAL_X, tension: 100, friction: 12, useNativeDriver: true }).start();
    isOpen.current = true;
  };
  const remove = () => {
    Animated.parallel([
      Animated.timing(tx, { toValue: SW, duration: 220, useNativeDriver: true }),
      Animated.timing(op, { toValue: 0,  duration: 220, useNativeDriver: true }),
    ]).start(onDelete);
  };

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder:  (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove:   (_, g) => tx.setValue(Math.max(0, Math.min((isOpen.current ? REVEAL_X : 0) + g.dx, AUTO_DEL))),
    onPanResponderRelease:(_, g) => {
      const f = (isOpen.current ? REVEAL_X : 0) + g.dx;
      if (f > AUTO_DEL) remove();
      else if (f > REVEAL_X / 2) open();
      else close();
    },
  })).current;

  const bgOp = tx.interpolate({ inputRange: [0, REVEAL_X], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <Animated.View style={{ opacity: op, marginBottom: 8 }}>
      {/* Red delete strip */}
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: REVEAL_X, backgroundColor: '#EF4444', borderRadius: 16, alignItems: 'center', justifyContent: 'center', opacity: bgOp }}>
        <TouchableOpacity onPress={() => { close(); setTimeout(onDelete, 150); }} style={{ alignItems: 'center', gap: 3, padding: 10 }}>
          <Trash2 size={20} color="#fff" strokeWidth={2} />
          <Text style={{ fontFamily: Fonts.bold, fontSize: 10, color: '#fff' }}>{t('notif.delete_label')}</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Card */}
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: tx }] }}>
        <TouchableOpacity activeOpacity={0.88} onPress={() => { if (!notif.is_read) onRead(); }}
          style={{ backgroundColor: CARD, borderRadius: 16, padding: 14, flexDirection: isRTL ? 'row' : 'row-reverse', alignItems: 'flex-start', gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: notif.is_read ? 1 : 2 }, shadowOpacity: notif.is_read ? 0.05 : 0.09, shadowRadius: notif.is_read ? 4 : 8, elevation: notif.is_read ? 1 : 3, borderLeftWidth: isRTL ? 0 : (notif.is_read ? 0 : 3.5), borderRightWidth: isRTL ? (notif.is_read ? 0 : 3.5) : 0, borderLeftColor: meta.color, borderRightColor: meta.color }}>

          {/* Type icon */}
          <View style={{ width: rs(46), height: rs(46), borderRadius: 14, backgroundColor: meta.bg, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon size={22} color={meta.color} strokeWidth={1.8} />
          </View>

          {/* Content */}
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {/* Time row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, width: '100%', justifyContent: isRTL ? 'flex-end' : 'flex-start', marginBottom: 4 }}>
              {!notif.is_read && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: meta.color }} />}
              <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: MUTED }}>{relativeTime(notif.created_at, t)}</Text>
            </View>
            {/* Title */}
            <Text style={{ fontFamily: notif.is_read ? Fonts.semiBold : Fonts.black, fontSize: 14, color: notif.is_read ? '#374151' : DARK, textAlign: isRTL ? 'right' : 'left', width: '100%', marginBottom: 5 }}>
              {notif.title}
            </Text>

            {/* Body */}
            <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: notif.is_read ? MUTED : '#4B5563', textAlign: isRTL ? 'right' : 'left', lineHeight: 20 }} numberOfLines={2}>
              {notif.body}
            </Text>

            {/* Footer */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginTop: 8 }}>
              {notif.is_read ? (
                <View />
              ) : (
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 11, color: meta.color }}>{t('notif.tap_to_read')}</Text>
              )}
              <View style={{ backgroundColor: meta.bg, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3 }}>
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 10, color: meta.color }}>{meta.label}</Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

/* ════════════════════════════════════════════════════════════
   MAIN SCREEN
════════════════════════════════════════════════════════════ */
export default function NotificationsScreen() {
  const { t, isRTL } = useI18n();
  const { TYPE_META, FILTERS } = useNotifData();
  const insets         = useSafeAreaInsets();
  const { user, profile } = useAuth();

  const [notifs,  setNotifs]  = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState('all');
  const [seeded,  setSeeded]  = useState(false);

  /* ── Load + seed ── */
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data } = await supabase
      .from('notifications').select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    let rows = (data ?? []) as Notif[];

    // Detect stale Arabic seed rows when the app is in a non-Arabic locale.
    const hasArabicContent = rows.some(n =>
      /[\u0600-\u06FF]/.test(n.title) || /[\u0600-\u06FF]/.test(n.body)
    );

    if (rows.length === 0 && !seeded) {
      // Fresh user — insert seed in current language
      const seed = await buildSeedData(user.id, profile, t);
      const { data: ins } = await supabase.from('notifications').insert(seed).select();
      rows = (ins ?? []) as Notif[];
      setSeeded(true);
    } else if (hasArabicContent && !isRTL && !seeded) {
      // Language switched away from Arabic — delete old Arabic seed and re-insert
      await supabase.from('notifications').delete().eq('user_id', user.id);
      const seed = await buildSeedData(user.id, profile, t);
      const { data: ins } = await supabase.from('notifications').insert(seed).select();
      rows = (ins ?? []) as Notif[];
      setSeeded(true);
    }

    setNotifs(rows);
    setLoading(false);
  }, [user, profile, seeded, isRTL]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  /* ── Computed ── */
  const unreadCount = useMemo(() => notifs.filter(n => !n.is_read).length, [notifs]);

  const filtered = useMemo(() =>
    filter === 'all' ? notifs : notifs.filter(n => n.type === filter),
    [notifs, filter]
  );

  const grouped = useMemo(() => {
    const map: Record<string, Notif[]> = {};
    const ORDER = ['today', 'yesterday', 'week', 'older'];
    const LABELS: Record<string, string> = {
      today:     t('notif.group_today'),
      yesterday: t('notif.group_yesterday'),
      week:      t('notif.group_week'),
      older:     t('notif.group_older'),
    };
    filtered.forEach(n => {
      const g = getGroupKey(n.created_at);
      if (!map[g]) map[g] = [];
      map[g].push(n);
    });
    return ORDER.filter(g => map[g]?.length).map(g => ({ title: LABELS[g], items: map[g] }));
  }, [filtered, t]);

  /* ── Actions ── */
  const markRead = async (id: string) => {
    setNotifs(p => p.map(n => n.id === id ? { ...n, is_read: true } : n));
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  };

  const markAllRead = async () => {
    if (!unreadCount) return;
    setNotifs(p => p.map(n => ({ ...n, is_read: true })));
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', user?.id);
  };

  const deleteOne = async (id: string) => {
    setNotifs(p => p.filter(n => n.id !== id));
    await supabase.from('notifications').delete().eq('id', id);
  };

  const deleteAll = () => Alert.alert(t('notif.delete_all'), t('notif.delete_confirm'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('common.delete'), style: 'destructive', onPress: async () => {
      setNotifs([]);
      await supabase.from('notifications').delete().eq('user_id', user?.id);
    }},
  ]);

  /* ── Greeting name ── */
  const name = profile?.first_name ?? '';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BG }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* ════ HEADER ════ */}
      <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Delete all */}
        <TouchableOpacity onPress={deleteAll}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: notifs.length > 0 ? '#FEE2E2' : CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
          <Trash2 size={18} color={notifs.length > 0 ? '#EF4444' : MUTED} strokeWidth={2} />
        </TouchableOpacity>

        {/* Title block */}
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: DARK }}>{t('notif.title')}</Text>
          {name ? (
            <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED, marginTop: 2 }}>
              {unreadCount > 0 ? `${unreadCount} ${t('notif.unread_count')}` : `${t('notif.welcome')} ${name}`}
            </Text>
          ) : unreadCount > 0 ? (
            <View style={{ backgroundColor: Colors.primary, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2, marginTop: 3 }}>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: '#fff' }}>{unreadCount} {t('notif.unread_count')}</Text>
            </View>
          ) : null}
        </View>

        {/* Back */}
        <TouchableOpacity onPress={() => router.back()}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
          <ArrowLeft size={20} color={DARK} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {/* ════ MARK ALL READ ════ */}
      {unreadCount > 0 && (
        <TouchableOpacity onPress={markAllRead}
          style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: Colors.bgMint, borderRadius: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: Colors.primarySoft }}>
          <CheckCheck size={16} color={Colors.primary} strokeWidth={2} />
          <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.primary }}>
            {t('notif.mark_all')}  ({unreadCount})
          </Text>
        </TouchableOpacity>
      )}

      {/* ════ FILTER CHIPS — fixed height, never shrinks ════ */}
      <View style={{ height: rs(52), marginBottom: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingVertical: 4,
            gap: 8,
            flexDirection: 'row',
            alignItems: 'center',
          }}
          style={{ flex: 1 }}
        >
          {FILTERS.map(f => {
            const active = filter === f.id;
            const FIcon  = f.Icon;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 24,
                  backgroundColor: active ? Colors.primary : CARD,
                  borderWidth: 1.5,
                  borderColor: active ? Colors.primary : DIVIDER,
                  shadowColor: active ? Colors.primary : '#000',
                  shadowOffset: { width: 0, height: active ? 2 : 0 },
                  shadowOpacity: active ? 0.2 : 0,
                  shadowRadius: 4,
                  elevation: active ? 3 : 0,
                }}
              >
                <FIcon size={14} color={active ? '#fff' : MUTED} strokeWidth={2} />
                <Text style={{
                  fontFamily: active ? Fonts.bold : Fonts.semiBold,
                  fontSize: 13,
                  color: active ? '#fff' : DARK,
                }}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ════ CONTENT ════ */}
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: MUTED }}>{t('common.loading')}</Text>
        </View>

      ) : filtered.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 40 }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center' }}>
            <Bell size={38} color={Colors.primarySoft} strokeWidth={1.5} />
          </View>
          <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: DARK }}>{t('notif.no_notifs')}</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: MUTED, textAlign: 'center', lineHeight: 22 }}>
            {filter === 'all'
              ? t('notif.no_all')
              : t('notif.no_type')}
          </Text>
        </View>

      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
        >
          {/* Swipe hint */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginBottom: 14 }}>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: MUTED }}>{t('meds.swipe_hint')}</Text>
            <Text>{isRTL ? '👈' : '👉'}</Text>
          </View>

          {/* Groups */}
          {grouped.map(group => (
            <View key={group.title} style={{ marginBottom: 22 }}>

              {/* Group header */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, justifyContent: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={{ fontFamily: Fonts.black, fontSize: 14, color: DARK, textAlign: isRTL ? 'right' : 'left' }}>{group.title}</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: DIVIDER }} />
                <View style={{ backgroundColor: Colors.bgMint, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: Colors.primary }}>
                    {group.items.length}
                  </Text>
                </View>
              </View>

              {/* Cards */}
              {group.items.map(notif => (
                <NotifCard
                  key={notif.id}
                  notif={notif}
                  onRead={() => markRead(notif.id)}
                  onDelete={() => deleteOne(notif.id)}
                />
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}