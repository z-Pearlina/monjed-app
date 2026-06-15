import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, Dimensions,
  StatusBar, ActivityIndicator, Alert, Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft, Calendar, Clock,
  ChevronLeft, ChevronRight,
  Trash2, X,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useI18n } from '@/hooks/useI18n';
import { Colors } from '@/constants/colors';
import { APPOINTMENT_STATUS } from '@/constants/appointmentStatus';
import { Fonts } from '@/constants/fonts';
import { supabase, getMyPatientId, localized, type Doctor } from '@/services/supabase';
import { getAvatarColor } from '@/utils/doctorUtils';

const { width: SW, height: SH } = Dimensions.get('window');
const isSmall = SW < 360;
const isBig   = SW > 400;

function to12Hour(time24: string): string {
  if (!time24) return '';
  const [h, m] = time24.split(':').map(Number);
  const ampm = h < 12 ? 'ص' : 'م';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
}

const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const EN_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const FR_MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const AR_DAYS_S = ['ح','ن','ث','ر','خ','ج','س'];
const EN_DAYS_S = ['Su','Mo','Tu','We','Th','Fr','Sa'];
const FR_DAYS_S = ['Di','Lu','Ma','Me','Je','Ve','Sa'];

/* ══════════════════════════════════════════════════════════════
   CALENDAR MODAL
   ══════════════════════════════════════════════════════════════ */
function CalendarModal({
  visible, onClose, onSelect, selectedDate, appointments, lang, isRTL,
}: {
  visible: boolean; onClose: () => void; onSelect: (date: string | null) => void;
  selectedDate: string | null; appointments: any[]; lang: string; isRTL: boolean;
}) {
  const [viewDate, setViewDate] = useState(new Date());
  const months = lang === 'fr' ? FR_MONTHS : lang === 'en' ? EN_MONTHS : AR_MONTHS;
  const daysShort = lang === 'fr' ? FR_DAYS_S : lang === 'en' ? EN_DAYS_S : AR_DAYS_S;

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = new Date().toISOString().split('T')[0];

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const apptDates = new Set(appointments.map(a => a.appointment_date));
  const calW = Math.min(SW - 40, 340);
  const cellSize = Math.floor(calW / 7);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose}
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center' }}>
        <TouchableOpacity activeOpacity={1} onPress={() => {}}
          style={{
            backgroundColor: '#fff', borderRadius: 24, width: calW + 40,
            padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.15, shadowRadius: 20, elevation: 10,
          }}>

          {/* Month nav */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <TouchableOpacity onPress={() => setViewDate(new Date(year, month + 1, 1))} style={{ padding: 8 }}>
              <ChevronLeft size={20} color={Colors.primary} strokeWidth={2.5} />
            </TouchableOpacity>
            <Text style={{ fontFamily: Fonts.black, fontSize: isSmall ? 14 : 16, color: '#1A1A1A' }}>
              {months[month]} {year}
            </Text>
            <TouchableOpacity onPress={() => setViewDate(new Date(year, month - 1, 1))} style={{ padding: 8 }}>
              <ChevronRight size={20} color={Colors.primary} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          {/* Day headers */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 4 }}>
            {daysShort.map((d, i) => (
              <View key={i} style={{ width: cellSize, alignItems: 'center' }}>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: '#9CA3AF' }}>{d}</Text>
              </View>
            ))}
          </View>

          {/* Grid */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
            {cells.map((day, i) => {
              if (!day) return <View key={`e${i}`} style={{ width: cellSize, height: cellSize }} />;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDate;
              const hasAppt = apptDates.has(dateStr);
              const dotSize = cellSize * 0.65;

              return (
                <TouchableOpacity
                  key={i}
                  onPress={() => { onSelect(isSelected ? null : dateStr); onClose(); }}
                  style={{ width: cellSize, height: cellSize, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{
                    width: dotSize, height: dotSize, borderRadius: dotSize / 3,
                    alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isSelected ? Colors.primary : isToday ? '#E8F7F4' : 'transparent',
                  }}>
                    <Text style={{
                      fontFamily: isToday || isSelected ? Fonts.black : Fonts.semiBold,
                      fontSize: isSmall ? 12 : 13,
                      color: isSelected ? '#fff' : isToday ? Colors.primary : '#374151',
                    }}>
                      {day}
                    </Text>
                  </View>
                  {hasAppt && !isSelected && (
                    <View style={{
                      position: 'absolute', bottom: 2,
                      width: 5, height: 5, borderRadius: 3,
                      backgroundColor: Colors.primary,
                    }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Clear filter */}
          {selectedDate && (
            <TouchableOpacity
              onPress={() => { onSelect(null); onClose(); }}
              style={{ marginTop: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: '#FEF2F2', alignItems: 'center' }}
            >
              <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: '#DC2626' }}>
                {lang === 'en' ? 'Clear date filter' : lang === 'fr' ? 'Effacer le filtre' : 'إلغاء التصفية بالتاريخ'}
              </Text>
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

/* ══════════════════════════════════════════════════════════════
   APPOINTMENT CARD
   ══════════════════════════════════════════════════════════════ */
function AppointmentCard({
  appt, lang, isRTL, statusLabel, onDelete,
}: {
  appt: any; lang: string; isRTL: boolean; statusLabel: string; onDelete?: () => void;
}) {
  const doctor = appt.doctor;
  const status = appt.status || 'pending';
  const cfg = APPOINTMENT_STATUS[status as keyof typeof APPOINTMENT_STATUS] || APPOINTMENT_STATUS.pending;
  const textAlign = isRTL ? 'right' as const : 'left' as const;
  const canDelete = status === 'cancelled' || status === 'rejected';

  const dateStr = new Date(appt.appointment_date).toLocaleDateString(
    isRTL ? 'ar-DZ' : lang === 'fr' ? 'fr-FR' : 'en-US',
    { weekday: 'short', day: 'numeric', month: 'short' }
  );
  const timeStr = to12Hour(appt.appointment_time?.slice(0, 5) || '');
  const avatarColor = getAvatarColor({ id: doctor?.id || '', avatar_color: doctor?.avatar_color });
  const doctorName = localized(doctor || {}, 'full_name', lang) || '';
  const doctorSpec = localized(doctor || {}, 'specialty', lang) || '';
  const initials = doctorName.replace(/^(د\.|Dr\.?)\s*/i, '').trim().charAt(0) || '?';

  const avatarSize = isSmall ? 44 : 52;
  const nameSize   = isSmall ? 13 : 15;
  const specSize   = isSmall ? 11 : 12;
  const metaSize   = isSmall ? 11 : 12;

  return (
    <TouchableOpacity
      onPress={() => doctor?.id && router.push(`/(patient)/doctor/${doctor.id}` as any)}
      activeOpacity={0.82}
      style={{
        backgroundColor: Colors.white, borderRadius: 18,
        marginBottom: isSmall ? 10 : 12,
        padding: isSmall ? 12 : 16,
        borderLeftWidth: isRTL ? 0 : 4, borderRightWidth: isRTL ? 4 : 0,
        borderLeftColor: cfg.dot, borderRightColor: cfg.dot,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
      }}
    >
      {/* Status + delete row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          backgroundColor: cfg.dot + '15', borderRadius: 20,
          paddingHorizontal: 10, paddingVertical: 4,
        }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: cfg.dot }} />
          <Text style={{ fontFamily: Fonts.bold, fontSize: isSmall ? 10 : 11, color: cfg.color }}>
            {statusLabel}
          </Text>
        </View>

        {canDelete && onDelete && (
          <TouchableOpacity onPress={onDelete} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Trash2 size={15} color="#EF4444" strokeWidth={2} />
          </TouchableOpacity>
        )}
      </View>

      {/* Doctor row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmall ? 10 : 12 }}>
        <View style={{
          width: avatarSize, height: avatarSize, borderRadius: avatarSize * 0.28,
          backgroundColor: avatarColor + '18',
          alignItems: 'center', justifyContent: 'center',
          borderWidth: 1.5, borderColor: avatarColor + '30',
          overflow: 'hidden', flexShrink: 0,
        }}>
          {doctor?.avatar_url ? (
            <Image source={{ uri: doctor.avatar_url }}
              style={{ width: avatarSize, height: avatarSize }} contentFit="cover" />
          ) : (
            <Text style={{ fontFamily: Fonts.black, fontSize: avatarSize * 0.4, color: avatarColor }}>
              {initials}
            </Text>
          )}
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: Fonts.bold, fontSize: nameSize, color: '#1A1A1A', textAlign }}>
            {doctorName}
          </Text>
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: specSize, color: Colors.primary, textAlign, marginTop: 1 }}>
            {doctorSpec}
          </Text>
        </View>
      </View>

      {/* Date + time */}
      <View style={{
        flexDirection: 'row', gap: isSmall ? 10 : 16, marginTop: 10, paddingTop: 10,
        borderTopWidth: 1, borderTopColor: '#F3F4F6',
        justifyContent: isRTL ? 'flex-end' : 'flex-start',
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Calendar size={12} color={Colors.textMuted} strokeWidth={2} />
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: metaSize, color: '#4B5563' }}>{dateStr}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Clock size={12} color={Colors.textMuted} strokeWidth={2} />
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: metaSize, color: '#4B5563' }}>{timeStr}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

/* ══════════════════════════════════════════════════════════════
   SCREEN
   ══════════════════════════════════════════════════════════════ */
export default function AppointmentsScreen() {
  const { t, isRTL, lang } = useI18n();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);
  const [activeTab, setActiveTab]       = useState('all');
  const [dateFilter, setDateFilter]     = useState<string | null>(null);
  const [showCal, setShowCal]           = useState(false);

  const statusLabels: Record<string, string> = useMemo(() => ({
    pending:   t('appt.status_pending'),
    confirmed: t('appt.status_confirmed'),
    completed: t('appt.status_completed'),
    cancelled: t('appt.status_cancelled'),
    rejected:  t('appt.status_rejected'),
  }), [t]);

  const fetchAppointments = useCallback(async () => {
    const pid = await getMyPatientId();
    if (!pid) { setLoading(false); return; }
    const { data, error } = await supabase
      .from('appointments')
      .select('*, doctor:doctors(id, full_name, full_name_en, full_name_fr, specialty, specialty_en, specialty_fr, avatar_url, avatar_color)')
      .eq('patient_id', pid)
      .order('appointment_date', { ascending: false })
      .order('appointment_time', { ascending: false });
    if (!error && data) setAppointments(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  useEffect(() => {
    const channel = supabase
      .channel('patient-appts-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, () => fetchAppointments())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchAppointments]);

  const handleDelete = useCallback((apptId: string) => {
    Alert.alert(t('appt.delete'), t('appt.delete_confirm'), [
      { text: t('common.cancel') || 'Cancel', style: 'cancel' },
      {
        text: t('appt.delete'), style: 'destructive',
        onPress: async () => {
          await supabase.from('appointments').delete().eq('id', apptId);
          setAppointments(prev => prev.filter(a => a.id !== apptId));
        },
      },
    ]);
  }, [t]);

  const TABS = [
    { key: 'all',       label: t('common.all') || 'الكل' },
    { key: 'pending',   label: statusLabels.pending },
    { key: 'confirmed', label: statusLabels.confirmed },
    { key: 'completed', label: statusLabels.completed },
    { key: 'cancelled', label: statusLabels.cancelled },
  ];

  const filtered = useMemo(() => {
    let list = appointments;
    if (activeTab !== 'all') {
      if (activeTab === 'cancelled') list = list.filter(a => a.status === 'cancelled' || a.status === 'rejected');
      else list = list.filter(a => a.status === activeTab);
    }
    if (dateFilter) list = list.filter(a => a.appointment_date === dateFilter);
    return list;
  }, [activeTab, appointments, dateFilter]);

  const tabFontSize = isSmall ? 11 : 13;
  const tabPadH     = isSmall ? 11 : 16;
  const tabPadV     = isSmall ? 7  : 9;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bgLight }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.white} />

      {/* ── Header ── */}
      <View style={{
        backgroundColor: Colors.white,
        paddingHorizontal: isSmall ? 16 : 20,
        paddingVertical: isSmall ? 12 : 14,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06, shadowRadius: 8, elevation: 4,
      }}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft size={22} color={Colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={{ fontFamily: Fonts.black, fontSize: isSmall ? 15 : 17, color: '#000' }}>
          {t('appt.title')}
        </Text>
        <TouchableOpacity
          onPress={() => setShowCal(true)}
          style={{
            width: 36, height: 36, borderRadius: 11,
            backgroundColor: dateFilter ? Colors.primary : Colors.bgMint,
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Calendar size={17} color={dateFilter ? '#fff' : Colors.primary} strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {/* ── Date filter badge ── */}
      {dateFilter && (
        <View style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
          gap: 8, paddingVertical: 7, backgroundColor: Colors.primary + '10',
        }}>
          <Text style={{ fontFamily: Fonts.bold, fontSize: 12, color: Colors.primary }}>
            {new Date(dateFilter).toLocaleDateString(
              isRTL ? 'ar-DZ' : lang === 'fr' ? 'fr-FR' : 'en-US',
              { weekday: 'long', day: 'numeric', month: 'long' }
            )}
          </Text>
          <TouchableOpacity onPress={() => setDateFilter(null)}>
            <X size={15} color={Colors.primary} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Filter tabs (fixed height) ── */}
      <View style={{ height: isSmall ? 48 : 52 }}>
        <ScrollView
          horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16, gap: isSmall ? 6 : 8,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            height: '100%',
          }}
        >
          {TABS.map(tab => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
                style={{
                  paddingHorizontal: tabPadH, paddingVertical: tabPadV, borderRadius: 20,
                  backgroundColor: active ? Colors.primary : Colors.white,
                  borderWidth: 1.5,
                  borderColor: active ? Colors.primary : '#E5E7EB',
                }}
              >
                <Text style={{
                  fontFamily: Fonts.bold, fontSize: tabFontSize,
                  color: active ? '#fff' : '#6B7280',
                }}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Count ── */}
      <View style={{ paddingHorizontal: isSmall ? 16 : 20, marginBottom: 4, marginTop: 2 }}>
        <Text style={{
          fontFamily: Fonts.semiBold,
          fontSize: isSmall ? 12 : 13,
          color: Colors.textMuted,
          textAlign: isRTL ? 'right' : 'left',
        }}>
          {filtered.length} {t('appt.count')}
        </Text>
      </View>

      {/* ── List ── */}
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 40 }}>
          <Text style={{ fontSize: isSmall ? 44 : 56 }}>📅</Text>
          <Text style={{ fontFamily: Fonts.bold, fontSize: isSmall ? 15 : 17, color: Colors.textDark, textAlign: 'center' }}>
            {t('appt.empty')}
          </Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: isSmall ? 12 : 13, color: Colors.textMuted, textAlign: 'center', lineHeight: 20 }}>
            {t('appt.empty_hint')}
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/(patient)/doctors')}
            style={{
              backgroundColor: Colors.primary, borderRadius: 14,
              paddingVertical: 12, paddingHorizontal: 24, marginTop: 8,
            }}
          >
            <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#fff' }}>{t('appt.book_now')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: isSmall ? 12 : 16, paddingBottom: 30, paddingTop: 4 }}
        >
          {filtered.map(appt => (
            <AppointmentCard
              key={appt.id} appt={appt} lang={lang} isRTL={isRTL}
              statusLabel={statusLabels[appt.status] || appt.status}
              onDelete={(appt.status === 'cancelled' || appt.status === 'rejected') ? () => handleDelete(appt.id) : undefined}
            />
          ))}
        </ScrollView>
      )}

      {/* ── Calendar modal ── */}
      <CalendarModal
        visible={showCal} onClose={() => setShowCal(false)}
        onSelect={setDateFilter} selectedDate={dateFilter}
        appointments={appointments} lang={lang} isRTL={isRTL}
      />
    </SafeAreaView>
  );
}