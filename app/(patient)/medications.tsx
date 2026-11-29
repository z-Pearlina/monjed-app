import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, FlatList,
  TextInput, Modal, Alert, StatusBar, ActivityIndicator,
  Dimensions, Animated, PanResponder,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import {
  ArrowLeft, Plus, Search, Pill, Calendar,
  MoreVertical, Clock, Sun, Shield, X, Check,
  ChevronDown, AlarmClock, CheckCircle2, Timer, Trash2, Filter,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { supabase }  from '@/services/supabase';
import { useAuth }   from '@/hooks/useAuth';
import {
  scheduleMedication, cancelMedication, snoozeMedication,
  requestPermission, setupNotificationChannel,
  computeTodayDoses, getPeriod, PERIOD_META, type Period,
} from '@/services/notifications';
import { useI18n } from '@/hooks/useI18n';
import { Colors } from '@/constants/colors';
import { Fonts }  from '@/constants/fonts';
import { rs }     from '@/utils/responsive';

const { width: SW } = Dimensions.get('window');
const BG      = '#F5F5F5';
const CARD    = '#FFFFFF';
const DARK    = '#1A1A1A';
const MUTED   = '#9CA3AF';
const DIVIDER = '#F0F0F0';

const PALETTES = [
  { bg: '#E8F7F4', icon: '#38C7B5', time: '#38C7B5' },
  { bg: '#EEF2FF', icon: '#6366F1', time: '#6366F1' },
  { bg: '#FEF3C7', icon: '#F59E0B', time: '#F59E0B' },
  { bg: '#D1FAE5', icon: '#10B981', time: '#10B981' },
  { bg: '#FEE2E2', icon: '#EF4444', time: '#EF4444' },
  { bg: '#E0F2FE', icon: '#0EA5E9', time: '#0EA5E9' },
];

// Hook — all user-visible strings come from translations
function useMedsData() {
  const { t } = useI18n();
  const UNITS = [
    t('meds.unit_tablet'), t('meds.unit_capsule'), t('meds.unit_pill'),
    t('meds.unit_ampoule'), t('meds.unit_ml'), t('meds.unit_drop'),
  ];
  const SCHEDULES = [
    { label: t('meds.sched_6h'),     badgeBg: '#E8F7F4', badgeColor: '#38C7B5', icon: 'clock' },
    { label: t('meds.sched_8h'),     badgeBg: '#E8F7F4', badgeColor: '#38C7B5', icon: 'clock' },
    { label: t('meds.sched_12h'),    badgeBg: '#FEF3C7', badgeColor: '#F59E0B', icon: 'clock' },
    { label: t('meds.sched_1x'),     badgeBg: '#EEF2FF', badgeColor: '#6366F1', icon: 'sun'   },
    { label: t('meds.sched_2x'),     badgeBg: '#EEF2FF', badgeColor: '#6366F1', icon: 'sun'   },
    { label: t('meds.sched_3x'),     badgeBg: '#EEF2FF', badgeColor: '#6366F1', icon: 'sun'   },
    { label: t('meds.sched_before'), badgeBg: '#E0F2FE', badgeColor: '#0EA5E9', icon: 'sun'   },
    { label: t('meds.sched_after'),  badgeBg: '#E0F2FE', badgeColor: '#0EA5E9', icon: 'sun'   },
  ];
  const FILTERS = [
    { id: 'all',       label: t('meds.filter_all'),       icon: '💊', color: Colors.primary },
    { id: 'morning',   label: t('meds.filter_morning'),   icon: '🌅', color: '#F59E0B'       },
    { id: 'afternoon', label: t('meds.filter_afternoon'), icon: '☀️', color: '#EF4444'       },
    { id: 'evening',   label: t('meds.filter_evening'),   icon: '🌆', color: '#6366F1'       },
    { id: 'night',     label: t('meds.filter_night'),     icon: '🌙', color: '#1E40AF'       },
    { id: 'interval',  label: t('meds.filter_repeat'),    icon: '🔄', color: '#10B981'       },
  ];
  return { UNITS, SCHEDULES, FILTERS };
}

/* ── Wheel data ──────────────────────────────────────────── */
const HOURS   = ['01','02','03','04','05','06','07','08','09','10','11','12'];
const MINUTES = ['00','05','10','15','20','25','30','35','40','45','50','55'];
// PERIODS resolved dynamically in TimePickerModal via useI18n
const ITEM_H  = rs(44);

/* ── Types ───────────────────────────────────────────────── */
type Med = {
  id: string; name: string; description: string;
  quantity: number; unit: string; schedule: string;
  next_time: string; next_day: string;
  icon_color: string; bg_color: string; time_color: string;
  notification_id: string; is_active: boolean;
};
type DoseSlot = { med: Med; time: string; takenKey: string };
type FormData = {
  name: string; description: string; quantity: string;
  unit: string; schedule: string;
  hour: string; minute: string; period: string;
  next_day: string; paletteIdx: number;
};
function makeEmptyForm(t: TFn): FormData {
  return {
    name: '', description: '', quantity: '30',
    unit: t('meds.unit_tablet'),
    schedule: '',
    hour: '09', minute: '00',
    period: t('meds.period_am'),
    next_day: t('meds.day_today'),
    paletteIdx: 0,
  };
}

/* ── Helpers ─────────────────────────────────────────────── */
type TFn = (key: string) => string;

const fmtTime = (h: string, m: string, p: string) => `${h}:${m} ${p}`;
function parseTime(t: string, amLabel: string) {
  try {
    const parts = t.trim().split(' ');
    const [h, m] = parts[0].split(':');
    return { hour: h.padStart(2,'0'), minute: m||'00', period: parts[1]||amLabel };
  } catch { return { hour:'09', minute:'00', period: amLabel }; }
}
function periodFromTime(hour: string, period: string, amLabel: string, pmLabel: string): Period {
  let h = parseInt(hour);
  if (period === pmLabel && h !== 12) h += 12;
  if (period === amLabel && h === 12) h  = 0;
  if (h >= 5  && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

/* ════════════════════════════════════════════════════════════
   WHEEL COLUMN
════════════════════════════════════════════════════════════ */
function WheelColumn({ items, selected, onSelect, width = 72 }:
  { items: string[]; selected: string; onSelect: (v: string) => void; width?: number }) {
  const ref = useRef<ScrollView>(null);
  const idx = items.indexOf(selected);

  useEffect(() => {
    if (idx >= 0) setTimeout(() =>
      ref.current?.scrollTo({ y: idx * ITEM_H, animated: false }), 60);
  }, []);

  return (
    <View style={{ width, height: ITEM_H * 3, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: ITEM_H, left: 4, right: 4, height: ITEM_H,
        backgroundColor: Colors.bgMint, borderRadius: 14, zIndex: 0,
        borderWidth: 1.5, borderColor: Colors.primarySoft }} pointerEvents="none" />
      <ScrollView ref={ref} showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H} decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: ITEM_H }}
        onMomentumScrollEnd={e => {
          const i = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
          onSelect(items[Math.max(0, Math.min(i, items.length - 1))]);
        }}
        onScrollEndDrag={e => {
          const i = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
          onSelect(items[Math.max(0, Math.min(i, items.length - 1))]);
        }}
      >
        {items.map(item => {
          const sel = item === selected;
          return (
            <TouchableOpacity key={item}
              onPress={() => { onSelect(item); ref.current?.scrollTo({ y: items.indexOf(item) * ITEM_H, animated: true }); }}
              style={{ height: ITEM_H, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: sel ? Fonts.black : Fonts.regular,
                fontSize: sel ? 22 : 15, color: sel ? Colors.primary : '#C4C4C4' }}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════
   TIME PICKER MODAL
════════════════════════════════════════════════════════════ */
function TimePickerModal({ visible, hour, minute, period, onChange, onClose }:
  { visible: boolean; hour: string; minute: string; period: string;
    onChange: (h: string, m: string, p: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const PERIODS = [t('meds.period_am'), t('meds.period_pm')];
  const amLabel = PERIODS[0];
  const pmLabel = PERIODS[1];
  const [h, setH] = useState(hour);
  const [m, setM] = useState(minute);
  const [p, setP] = useState(period);
  useEffect(() => { setH(hour); setM(minute); setP(period); }, [visible]);

  const periodKey = periodFromTime(h, p, amLabel, pmLabel);
  const meta = PERIOD_META[periodKey];
  const PERIOD_LABELS: Record<string, string> = {
    morning:   t('meds.morning'),
    afternoon: t('meds.afternoon'),
    evening:   t('meds.evening'),
    night:     t('meds.night'),
  };
  const periodLabel = PERIOD_LABELS[periodKey] ?? meta.label;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} activeOpacity={1} onPress={onClose} />
      <View style={{ backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 24 }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginTop: 12 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}>
          <TouchableOpacity onPress={onClose}><X size={22} color={MUTED} strokeWidth={2} /></TouchableOpacity>
          <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: DARK }}>{t('meds.dose_time')}</Text>
          <View style={{ width: 22 }} />
        </View>

        {/* Period badge */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <View style={{ backgroundColor: meta.bg, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: meta.color }}>{periodLabel}</Text>
            <Text style={{ fontSize: 18 }}>{meta.icon}</Text>
          </View>
        </View>

        {/* Wheels: period | : | minutes | : | hours */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 4 }}>
          <WheelColumn items={PERIODS} selected={p} onSelect={setP} width={58} />
          <Text style={{ fontFamily: Fonts.black, fontSize: 28, color: Colors.primary, marginBottom: 4 }}>:</Text>
          <WheelColumn items={MINUTES} selected={m} onSelect={setM} width={72} />
          <Text style={{ fontFamily: Fonts.black, fontSize: 28, color: Colors.primary, marginBottom: 4 }}>:</Text>
          <WheelColumn items={HOURS}   selected={h} onSelect={setH} width={72} />
        </View>

        {/* Preview */}
        <View style={{ alignItems: 'center', marginTop: 16, marginBottom: 20 }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 30, color: Colors.primary, letterSpacing: 2 }}>
            {h}:{m} {p}
          </Text>
        </View>

        <TouchableOpacity onPress={() => { onChange(h, m, p); onClose(); }}
          style={{ marginHorizontal: 20, backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 11, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}>
          <Check size={16} color="#fff" strokeWidth={2.5} />
          <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#fff' }}>{t('meds.confirm_time')}</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

/* ════════════════════════════════════════════════════════════
   PICKER SHEET
════════════════════════════════════════════════════════════ */
function PickerSheet({ visible, title, options, selected, onSelect, onClose }:
  { visible: boolean; title: string; options: string[]; selected: string;
    onSelect: (v: string) => void; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} activeOpacity={1} onPress={onClose} />
      <View style={{ backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32, maxHeight: '60%' }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginTop: 12, marginBottom: 4 }} />
        <Text style={{ fontFamily: Fonts.black, fontSize: 16, color: DARK, textAlign: 'center', paddingVertical: 14 }}>{title}</Text>
        <FlatList data={options} keyExtractor={i => i}
          renderItem={({ item }) => {
            const sel = item === selected;
            return (
              <TouchableOpacity onPress={() => { onSelect(item); onClose(); }}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: DIVIDER, backgroundColor: sel ? Colors.bgMint : CARD }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: sel ? Colors.primary : '#D1D5DB', backgroundColor: sel ? Colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {sel && <Check size={12} color="#fff" strokeWidth={3} />}
                </View>
                <Text style={{ flex: 1, fontFamily: sel ? Fonts.bold : Fonts.regular, fontSize: 14, color: sel ? Colors.primary : DARK, textAlign: 'right', marginRight: 12 }}>{item}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </Modal>
  );
}

/* ── Schedule badge ──────────────────────────────────────── */
function SchedBadge({ schedule }: { schedule: string }) {
  const { SCHEDULES } = useMedsData();
  const s = SCHEDULES.find(x => x.label === schedule);
  const bg = s?.badgeBg ?? '#E8F7F4', color = s?.badgeColor ?? Colors.primary;
  const Icon = s?.icon === 'clock' ? Clock : Sun;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-end', marginTop: 8 }}>
      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color }}>{schedule}</Text>
      <Icon size={12} color={color} strokeWidth={2} />
    </View>
  );
}

/* ── Medication list card ─────────────────────────────────── */
function MedCard({ med, onEdit, onDelete }: { med: Med; onEdit: () => void; onDelete: () => void }) {
  const { t } = useI18n();
  return (
    <View style={{ backgroundColor: CARD, marginHorizontal: 16, marginBottom: 12, borderRadius: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3, overflow: 'hidden' }}>
      {/* ⋮ menu — top-left in RTL UI */}
      <TouchableOpacity onPress={() => Alert.alert(med.name, '', [
        { text: t('common.edit'), onPress: onEdit },
        { text: t('common.delete'), style: 'destructive', onPress: onDelete },
        { text: t('common.cancel'), style: 'cancel' },
      ])} style={{ position: 'absolute', top: 10, left: 10, zIndex: 10, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <MoreVertical size={18} color={MUTED} strokeWidth={2} />
      </TouchableOpacity>

      {/* Row: [pill icon + info] | divider | [time column] */}
      <View style={{ flexDirection: 'row' }}>

        {/* RIGHT side — next dose time */}
        <View style={{ width: rs(88), paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: MUTED, marginBottom: 2 }}>{t('meds.next_dose')}</Text>
          <Text style={{ fontFamily: Fonts.black, fontSize: 17, color: med.time_color, textAlign: 'center' }}>{med.next_time}</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: MUTED, marginTop: 2 }}>{med.next_day}</Text>
        </View>

        {/* Divider */}
        <View style={{ width: 1, backgroundColor: DIVIDER, marginVertical: 14 }} />

        {/* LEFT side — icon, name, description, qty, schedule */}
        <View style={{ flex: 1, flexDirection: 'row-reverse', paddingHorizontal: 12, paddingVertical: 12, gap: 10, alignItems: 'flex-start' }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: med.bg_color, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Pill size={20} color={med.icon_color} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text numberOfLines={2} ellipsizeMode="tail" style={{ fontFamily: Fonts.black, fontSize: 14, color: DARK, textAlign: 'right', marginBottom: 2, flexShrink: 1 }}>{med.name}</Text>
            {!!med.description && (
              <Text numberOfLines={1} style={{ fontFamily: Fonts.regular, fontSize: 11, color: MUTED, textAlign: 'right', marginBottom: 3 }}>{med.description}</Text>
            )}
            <Text style={{ fontFamily: Fonts.bold, fontSize: 12, color: Colors.primary }}>{med.quantity} {med.unit}</Text>
            {med.schedule ? <SchedBadge schedule={med.schedule} /> : null}
          </View>
        </View>

      </View>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════
   SWIPEABLE DOSE CARD
   ── Swipe RIGHT to reveal the delete button (RTL)
════════════════════════════════════════════════════════════ */
const REVEAL_X  = rs(90);
const DELETE_X  = rs(220);

function SwipeableDoseCard({ slot, onTaken, onSnooze, onDelete, isTaken }:
  { slot: DoseSlot; onTaken: () => void; onSnooze: () => void;
    onDelete: () => void; isTaken: boolean }) {
  const { t } = useI18n();
  const tx      = useRef(new Animated.Value(0)).current;
  const isOpen  = useRef(false);
  const cardOpacity = useRef(new Animated.Value(1)).current;

  const snapClose = () => {
    Animated.spring(tx, { toValue: 0, tension: 100, friction: 12, useNativeDriver: true }).start();
    isOpen.current = false;
  };
  const snapOpen = () => {
    Animated.spring(tx, { toValue: REVEAL_X, tension: 100, friction: 12, useNativeDriver: true }).start();
    isOpen.current = true;
  };
  const animateDelete = () => {
    Animated.parallel([
      Animated.timing(tx,           { toValue: SW,  duration: 220, useNativeDriver: true }),
      Animated.timing(cardOpacity,  { toValue: 0,   duration: 220, useNativeDriver: true }),
    ]).start(() => onDelete());
  };

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, g) =>
      Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,

    onPanResponderMove: (_, g) => {
      const base = isOpen.current ? REVEAL_X : 0;
      const newX = base + g.dx;
      tx.setValue(Math.max(0, Math.min(newX, DELETE_X)));
    },

    onPanResponderRelease: (_, g) => {
      const base = isOpen.current ? REVEAL_X : 0;
      const finalX = base + g.dx;
      if (finalX > DELETE_X) {
        animateDelete();
      } else if (finalX > REVEAL_X / 2) {
        snapOpen();
      } else {
        snapClose();
      }
    },
  })).current;

  /* Delete bg opacity: 0 when closed → 1 when open */
  const bgOpacity = tx.interpolate({ inputRange: [0, REVEAL_X], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <Animated.View style={{ opacity: cardOpacity, marginBottom: 10 }}>
      {/* ── Red delete background (LEFT side, revealed as card slides right) ── */}
      <Animated.View style={{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: REVEAL_X,
        backgroundColor: '#EF4444', borderRadius: 16,
        alignItems: 'center', justifyContent: 'center',
        opacity: bgOpacity,
      }}>
        <TouchableOpacity onPress={() => { snapClose(); setTimeout(onDelete, 150); }}
          style={{ alignItems: 'center', gap: 4, padding: 12 }}>
          <Trash2 size={22} color="#fff" strokeWidth={2} />
          <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: '#fff' }}>{t('common.delete')}</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* ── The card itself ── */}
      <Animated.View
        {...pan.panHandlers}
        style={{ transform: [{ translateX: tx }] }}
      >
        {/* Tap to close if open */}
        {isOpen.current && (
          <TouchableOpacity
            style={{ position: 'absolute', inset: 0, zIndex: 5 }}
            onPress={snapClose}
            activeOpacity={1}
          />
        )}

        <View style={{ backgroundColor: CARD, borderRadius: 14, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2, borderWidth: isTaken ? 1.5 : 0, borderColor: isTaken ? '#10B981' : 'transparent' }}>
          {/* Pill icon */}
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: slot.med.bg_color, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {isTaken
              ? <CheckCircle2 size={22} color="#10B981" strokeWidth={2} />
              : <Pill size={18} color={slot.med.icon_color} strokeWidth={1.8} />
            }
          </View>

          {/* Info */}
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: isTaken ? MUTED : DARK }}>{slot.med.name}</Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: MUTED, marginTop: 2 }}>
              {slot.med.quantity} {slot.med.unit}  •  {slot.time}
            </Text>
          </View>

          {/* Swipe hint (only when not taken) */}
          {!isTaken && (
            <View style={{ alignItems: 'center', gap: 2, marginRight: 2 }}>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: '#D1D5DB', letterSpacing: -1 }}>←</Text>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: '#D1D5DB' }}>{t('meds.swipe_hint').split(' ')[0]}</Text>
            </View>
          )}

          {/* Action buttons */}
          {!isTaken ? (
            <View style={{ gap: 5, flexShrink: 0 }}>
              <TouchableOpacity onPress={onTaken}
                style={{ backgroundColor: Colors.primary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Check size={11} color="#fff" strokeWidth={2.5} />
                <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: '#fff' }}>{t('meds.take_btn')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onSnooze}
                style={{ backgroundColor: '#F3F4F6', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Timer size={11} color={MUTED} strokeWidth={2} />
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 11, color: MUTED }}>{t('meds.snooze_btn')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ backgroundColor: '#D1FAE5', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, flexShrink: 0 }}>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 12, color: '#10B981' }}>{t('meds.done_badge')}</Text>
            </View>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/* ════════════════════════════════════════════════════════════
   ADD / EDIT MODAL
════════════════════════════════════════════════════════════ */
function MedModal({ visible, editing, form, onChange, onSave, onClose, saving }:
  { visible: boolean; editing: boolean; form: FormData; onChange: (f: Partial<FormData>) => void;
    onSave: () => void; onClose: () => void; saving: boolean }) {
  const { t, isRTL } = useI18n();
  const { UNITS, SCHEDULES } = useMedsData();
  const amLabel = t('meds.period_am');
  const pmLabel = t('meds.period_pm');
  const [unitOpen,  setUnitOpen]  = useState(false);
  const [schedOpen, setSchedOpen] = useState(false);
  const [timeOpen,  setTimeOpen]  = useState(false);

  const timeStr = fmtTime(form.hour, form.minute, form.period);
  const modalPeriodKey = periodFromTime(form.hour, form.period, amLabel, pmLabel);
  const meta    = PERIOD_META[modalPeriodKey];
  const MODAL_PERIOD_LABELS: Record<string, string> = {
    morning:   t('meds.morning'),
    afternoon: t('meds.afternoon'),
    evening:   t('meds.evening'),
    night:     t('meds.night'),
  };
  const modalPeriodLabel = MODAL_PERIOD_LABELS[modalPeriodKey] ?? meta.label;
  const textAlign = isRTL ? 'right' : 'left';
  const tx      = { backgroundColor: BG, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: Fonts.regular, fontSize: 13, color: DARK, borderWidth: 1, borderColor: '#E5E7EB', textAlign: textAlign as 'right' | 'left' };

  const selBtn = (label: string, value: string, onPress: () => void) => (
    <TouchableOpacity onPress={onPress} style={{ backgroundColor: BG, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, flexDirection: isRTL ? 'row' : 'row-reverse', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#E5E7EB' }}>
      <ChevronDown size={15} color={MUTED} strokeWidth={2} />
      <Text style={{ fontFamily: value ? Fonts.semiBold : Fonts.regular, fontSize: 13, color: value ? DARK : MUTED, textAlign }}>{value || `${label}...`}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} activeOpacity={1} onPress={onClose} />
      <View style={{ backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '92%' }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginTop: 12 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}>
          <TouchableOpacity onPress={onClose}><X size={22} color={MUTED} strokeWidth={2} /></TouchableOpacity>
          <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: DARK }}>{editing ? t('meds.save_btn') : t('meds.add_med')}</Text>
          <View style={{ width: 22 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">

          {/* Name */}
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, textAlign, marginBottom: 6 }}>{t('meds.name_label')}</Text>
            <TextInput value={form.name} onChangeText={v => onChange({ name: v })} placeholder={t('meds.name_ph')} placeholderTextColor={MUTED} textAlign={textAlign} style={tx} />
          </View>

          {/* Description */}
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, textAlign, marginBottom: 6 }}>{t('meds.desc_label')}</Text>
            <TextInput value={form.description} onChangeText={v => onChange({ description: v })} placeholder={t('meds.desc_ph')} placeholderTextColor={MUTED} textAlign={textAlign} style={tx} />
          </View>

          {/* Qty + Unit */}
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, textAlign, marginBottom: 6 }}>{t('meds.qty_label')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>{selBtn(t('meds.unit_ph'), form.unit, () => setUnitOpen(true))}</View>
              <TextInput value={form.quantity} onChangeText={v => onChange({ quantity: v })} keyboardType="numeric" placeholder="30" textAlign="center"
                style={{ flex: 1, backgroundColor: BG, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: Fonts.bold, fontSize: 14, color: DARK, borderWidth: 1, borderColor: '#E5E7EB' }} />
            </View>
          </View>

          {/* Schedule */}
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, textAlign, marginBottom: 6 }}>{t('meds.schedule_label')}</Text>
            {selBtn(t('meds.sched_ph'), form.schedule, () => setSchedOpen(true))}
          </View>

          {/* Time picker button */}
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, textAlign, marginBottom: 6 }}>{t('meds.time_label')}</Text>
            <TouchableOpacity onPress={() => setTimeOpen(true)}
              style={{ backgroundColor: CARD, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: Colors.primarySoft, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ backgroundColor: meta.bg, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ fontFamily: Fonts.semiBold, fontSize: 10, color: meta.color }}>{meta.icon} {modalPeriodLabel}</Text>
                </View>
                <AlarmClock size={14} color={Colors.primary} strokeWidth={2} />
              </View>
              <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: Colors.primary, letterSpacing: 1 }}>{timeStr}</Text>
            </TouchableOpacity>
          </View>

          {/* Palette */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, textAlign, marginBottom: 8 }}>{t('meds.color_label')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: isRTL ? 'flex-end' : 'flex-start' }}>
              {PALETTES.map((pal, i) => (
                <TouchableOpacity key={i} onPress={() => onChange({ paletteIdx: i })}
                  style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: pal.bg, alignItems: 'center', justifyContent: 'center', borderWidth: form.paletteIdx === i ? 2.5 : 0, borderColor: pal.icon }}>
                  <Pill size={17} color={pal.icon} strokeWidth={1.8} />
                  {form.paletteIdx === i && (
                    <View style={{ position: 'absolute', top: -3, right: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: pal.icon, alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={8} color="#fff" strokeWidth={3} />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Save */}
          <TouchableOpacity onPress={onSave} disabled={saving}
            style={{ backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 13, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}>
            {saving ? <ActivityIndicator color="#fff" /> : <>
              <Check size={16} color="#fff" strokeWidth={2.5} />
              <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#fff' }}>{editing ? t('meds.save_btn') : t('meds.add_btn')}</Text>
            </>}
          </TouchableOpacity>
        </ScrollView>
      </View>

      <PickerSheet visible={unitOpen}  title={t('meds.unit_picker')}  options={UNITS}                    selected={form.unit}     onSelect={v => onChange({ unit: v })}     onClose={() => setUnitOpen(false)} />
      <PickerSheet visible={schedOpen} title={t('meds.schedule_picker')} options={SCHEDULES.map(s => s.label)} selected={form.schedule} onSelect={v => onChange({ schedule: v })} onClose={() => setSchedOpen(false)} />
      <TimePickerModal visible={timeOpen} hour={form.hour} minute={form.minute} period={form.period}
        onChange={(h, m, p) => onChange({ hour: h, minute: m, period: p })}
        onClose={() => setTimeOpen(false)} />
    </Modal>
  );
}

/* ════════════════════════════════════════════════════════════
   MAIN SCREEN
════════════════════════════════════════════════════════════ */
export default function MedicationsScreen() {
  const { t, isRTL } = useI18n();
  const { UNITS, SCHEDULES, FILTERS } = useMedsData();
  const insets   = useSafeAreaInsets();
  const { user } = useAuth();

  const [meds,         setMeds]         = useState<Med[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [activeTab,    setActiveTab]    = useState<'meds' | 'schedule'>('meds');
  const [activeFilter, setActiveFilter] = useState('all');
  const [showModal,    setShowModal]    = useState(false);
  const [editingId,    setEditingId]    = useState<string | null>(null);
  const [form,         setForm]         = useState<FormData>(() => makeEmptyForm(t));
  const [saving,       setSaving]       = useState(false);
  const [takenKeys,    setTakenKeys]    = useState<Set<string>>(new Set());

  const loadMeds = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from('medications').select('*')
      .eq('user_id', user.id).eq('is_active', true).order('created_at', { ascending: false });
    setMeds(data ?? []);
    setLoading(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadMeds(); }, [loadMeds]));
  useEffect(() => { requestPermission(); setupNotificationChannel(); }, []);

  const filtered = useMemo(() => {
    let r = search.trim()
      ? meds.filter(m => m.name.includes(search) || m.description.includes(search))
      : [...meds];
    if (activeFilter !== 'all') {
      if (activeFilter === 'interval')
        r = r.filter(m => m.schedule.includes(t('meds.sched_hour_word')) || m.schedule.includes(t('meds.sched_hours_word')));
      else
        r = r.filter(m => m.next_time && getPeriod(m.next_time) === activeFilter);
    }
    return r;
  }, [meds, search, activeFilter]);

  const schedule = useMemo(() => {
    const slots: DoseSlot[] = [];
    meds.forEach(med => {
      if (!med.next_time) return;
      computeTodayDoses(med.next_time, med.schedule)
        .forEach(t => slots.push({ med, time: t, takenKey: `${med.id}-${t}` }));
    });
    slots.sort((a, b) => a.time.localeCompare(b.time));
    const grouped: Partial<Record<Period, DoseSlot[]>> = {};
    slots.forEach(slot => {
      const p = getPeriod(slot.time);
      if (!grouped[p]) grouped[p] = [];
      grouped[p]!.push(slot);
    });
    return grouped;
  }, [meds]);

  const openAdd  = () => { setForm(makeEmptyForm(t)); setEditingId(null); setShowModal(true); };
  const openEdit = (med: Med) => {
    const pIdx = PALETTES.findIndex(p => p.bg === med.bg_color);
    setForm({ name: med.name, description: med.description, quantity: String(med.quantity),
      unit: med.unit, schedule: med.schedule, ...parseTime(med.next_time, t('meds.period_am')),
      next_day: med.next_day, paletteIdx: pIdx >= 0 ? pIdx : 0 });
    setEditingId(med.id); setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim())     { Alert.alert(t('meds.alert_title'), t('meds.alert_name')); return; }
    if (!form.schedule.trim()) { Alert.alert(t('meds.alert_title'), t('meds.alert_sched')); return; }
    if (!user) return;
    setSaving(true);
    const pal = PALETTES[form.paletteIdx];
    const ts  = fmtTime(form.hour, form.minute, form.period);
    if (editingId) {
      const old = meds.find(m => m.id === editingId);
      if (old?.notification_id) await cancelMedication(old.notification_id);
    }
    const notifId = await scheduleMedication(editingId ?? 'new', form.name.trim(), form.unit, ts, form.schedule) ?? '';
    const payload = { user_id: user.id, name: form.name.trim(), description: form.description.trim(),
      quantity: parseInt(form.quantity)||0, unit: form.unit, schedule: form.schedule,
      next_time: ts, next_day: form.next_day, icon_color: pal.icon, bg_color: pal.bg,
      time_color: pal.time, notification_id: notifId, is_active: true };
    if (editingId) await supabase.from('medications').update(payload).eq('id', editingId);
    else           await supabase.from('medications').insert(payload);
    setSaving(false); setShowModal(false); loadMeds();
  };

  const deleteMed = async (med: Med) => {
    if (med.notification_id) await cancelMedication(med.notification_id);
    await supabase.from('medications').update({ is_active: false }).eq('id', med.id);
    loadMeds();
  };

  const markTaken = async (slot: DoseSlot) => {
    setTakenKeys(prev => new Set([...prev, slot.takenKey]));
    if (user) await supabase.from('medication_logs').insert({
      user_id: user.id, medication_id: slot.med.id, med_name: slot.med.name, status: 'taken',
    });
  };

  const markSnoozed = async (slot: DoseSlot) => {
    await snoozeMedication(slot.med.name);
    Alert.alert(t('meds.snooze_title'), `${t('meds.snooze_body')} — ${slot.med.name}`);
  };

  const todayStr = new Date().toLocaleDateString('ar', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const periodOrder: Period[] = ['morning', 'afternoon', 'evening', 'night'];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BG }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* ── Header ── */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 }}>
        <TouchableOpacity onPress={() => router.back()}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
          <ArrowLeft size={20} color={DARK} strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: DARK }}>{t('meds.title')}</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED, marginTop: 1 }}>{t('meds.subtitle')}</Text>
        </View>
        <TouchableOpacity onPress={openAdd}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
          <Plus size={22} color={Colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {/* ── Sub-tabs ── */}
      <View style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: 14, backgroundColor: CARD, borderRadius: 16, padding: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 }}>
        {[{ id:'schedule', label: t('meds.schedule'), icon: Calendar },
          { id:'meds',     label: t('meds.my_meds'), icon: Pill }].map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity key={tab.id} onPress={() => setActiveTab(tab.id as any)}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 12, backgroundColor: active ? Colors.primary : 'transparent' }}>
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: active ? '#fff' : MUTED }}>{tab.label}</Text>
              <Icon size={16} color={active ? '#fff' : MUTED} strokeWidth={1.8} />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Meds search + filter ── */}
      {activeTab === 'meds' && (
        <>
          <View style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, gap: 10 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 14, paddingHorizontal: 14, height: 44, gap: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}>
              <TextInput value={search} onChangeText={setSearch} placeholder={t('meds.search_ph')} placeholderTextColor={MUTED} textAlign={isRTL ? "right" : "left"} style={{ flex: 1, fontFamily: Fonts.regular, fontSize: 14, color: DARK }} />
              <Search size={16} color={MUTED} strokeWidth={2} />
            </View>
            <TouchableOpacity onPress={() => setActiveFilter('all')}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: activeFilter !== 'all' ? Colors.primary : CARD, borderRadius: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}>
              <Filter size={16} color={activeFilter !== 'all' ? '#fff' : DARK} strokeWidth={2} />
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, flexDirection: 'row', alignItems: 'center', paddingVertical: 2 }}
            style={{ marginBottom: 10, flexGrow: 0 }}>
            {FILTERS.map(f => {
              const active = activeFilter === f.id;
              return (
                <TouchableOpacity key={f.id} onPress={() => setActiveFilter(f.id)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: active ? f.color : CARD, borderWidth: 1.5, borderColor: active ? f.color : DIVIDER }}>
                  <Text style={{ fontSize: 13, lineHeight: 16 }}>{f.icon}</Text>
                  <Text style={{ fontFamily: active ? Fonts.bold : Fonts.semiBold, fontSize: 12, color: active ? '#fff' : DARK }}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      )}

      {/* ── Content ── */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>

        {/* ══ MEDS TAB ══ */}
        {activeTab === 'meds' && (
          loading ? <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          : filtered.length === 0 ? (
            <View style={{ alignItems: 'center', paddingTop: 50, gap: 14 }}>
              <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center' }}>
                <Pill size={36} color={Colors.primary} strokeWidth={1.5} />
              </View>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 16, color: DARK }}>
                {search || activeFilter !== 'all' ? t('meds.no_results') : t('meds.no_meds')}
              </Text>
              {!search && activeFilter === 'all' && (
                <TouchableOpacity onPress={openAdd}
                  style={{ backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Plus size={18} color="#fff" strokeWidth={2.5} />
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#fff' }}>{t('meds.add_med')}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED, textAlign: 'right', paddingHorizontal: 20, marginBottom: 10 }}>
                {filtered.length} {filtered.length === 1 ? t('meds.med_singular') : t('meds.med_plural')}
              </Text>
              {filtered.map(med => (
                <MedCard key={med.id} med={med}
                  onEdit={() => openEdit(med)}
                  onDelete={() => Alert.alert(t('common.delete'), t('meds.delete_confirm'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('common.delete'), style: 'destructive', onPress: () => deleteMed(med) },
                  ])} />
              ))}
              {/* Footer */}
              <View style={{ marginHorizontal: 16, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#D1FAE5', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Shield size={22} color="#10B981" strokeWidth={1.8} />
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.primary, marginBottom: 3 }}>{t('meds.note_title')}</Text>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED, lineHeight: 18, textAlign: isRTL ? 'right' : 'left' }}>
                    {t('meds.note_body')}
                  </Text>
                </View>
              </View>
            </>
          )
        )}

        {/* ══ SCHEDULE TAB ══ */}
        {activeTab === 'schedule' && (
          <View style={{ paddingHorizontal: 16 }}>
            {/* Date header */}
            <View style={{ backgroundColor: Colors.primary, borderRadius: 16, padding: 16, marginBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <AlarmClock size={22} color="rgba(255,255,255,0.8)" strokeWidth={1.8} />
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: Fonts.black, fontSize: 16, color: '#fff' }}>{t('meds.schedule_title')}</Text>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>{todayStr}</Text>
              </View>
            </View>

            {/* Swipe hint */}
            {meds.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginBottom: 12 }}>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED }}>{t('meds.swipe_hint')}</Text>
                <Text style={{ fontSize: 14 }}>{isRTL ? '👈' : '👉'}</Text>
              </View>
            )}

            {meds.length === 0 ? (
              <View style={{ alignItems: 'center', paddingTop: 40, gap: 12 }}>
                <Calendar size={48} color={Colors.primarySoft} strokeWidth={1.5} />
                <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: DARK }}>{t('meds.no_schedule')}</Text>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: MUTED }}>{t('meds.add_from_tab')}</Text>
              </View>
            ) : (
              periodOrder.map(period => {
                const slots = schedule[period];
                if (!slots?.length) return null;
                const meta = PERIOD_META[period];
                return (
                  <View key={period} style={{ marginBottom: 20 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, justifyContent: 'flex-end' }}>
                      <View>
                        <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: DARK, textAlign: 'right' }}>{meta.label}</Text>
                        <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: MUTED, textAlign: 'right' }}>
                          {slots.length} {slots.length === 1 ? t('meds.dose_singular') : t('meds.dose_plural')}
                        </Text>
                      </View>
                      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: meta.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 20 }}>{meta.icon}</Text>
                      </View>
                    </View>

                    {slots.map(slot => (
                      <SwipeableDoseCard
                        key={slot.takenKey}
                        slot={slot}
                        isTaken={takenKeys.has(slot.takenKey)}
                        onTaken={() => markTaken(slot)}
                        onSnooze={() => markSnoozed(slot)}
                        onDelete={() => Alert.alert(
                          t('common.delete'),
                          `${t('meds.delete_confirm')} "${slot.med.name}"`,
                          [{ text: t('common.no'), style: 'cancel' },
                           { text: t('common.yes'), style: 'destructive', onPress: () => deleteMed(slot.med) }]
                        )}
                      />
                    ))}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Modal ── */}
      <MedModal visible={showModal} editing={!!editingId} form={form}
        onChange={partial => setForm(prev => ({ ...prev, ...partial }))}
        onSave={handleSave} onClose={() => setShowModal(false)} saving={saving}
      />
    </SafeAreaView>
  );
}