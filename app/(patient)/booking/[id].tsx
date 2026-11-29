import React, { useState, useMemo, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StatusBar, Alert, Dimensions, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft, Calendar, Clock, Star,
  CheckCircle, ClipboardList, Wallet, Check,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Colors } from '@/constants/colors';
import { Fonts } from '@/constants/fonts';
import {
  supabase, getDoctorById, getMyPatientId,
  getDoctorSchedule, type Doctor, type DoctorSchedule,
} from '@/services/supabase';
import { generateAvailableSlotTimes } from '@/utils/scheduleUtils';
import { rs } from '@/utils/responsive';
import { getAvatarColor, getInitials } from '@/utils/doctorUtils';

const { width: SW } = Dimensions.get('window');

/* ── Types ────────────────────────────────────────────────── */
type TimeSlot = {
  time24:  string;   // "09:00", "14:30" — stored in DB
  display: string;   // "09:00", "02:30" — shown to user
  ampm:    string;   // "ص" or "م"
};

/* ── Time helpers ─────────────────────────────────────────── */
function to12Hour(time24: string): { display: string; ampm: string } {
  const [h, m] = time24.split(':').map(Number);
  const ampm = h < 12 ? 'ص' : 'م';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return {
    display: `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`,
    ampm,
  };
}

function generateSlotsFromSchedule(sched: DoctorSchedule): TimeSlot[] {
  return generateAvailableSlotTimes(sched).map(time24 => ({
    time24,
    ...to12Hour(time24),
  }));
}

/* Default slots — used only when doctor has no schedule at all */
const DEFAULT_SLOTS: TimeSlot[] = [
  '09:00','09:30','10:00','10:30','11:00','11:30',
  '12:00','12:30','13:00','13:30','14:00','14:30',
  '15:00','15:30','16:00','16:30',
].map(t => ({ time24: t, ...to12Hour(t) }));

/* ── Date helpers ─────────────────────────────────────────── */
const AR_DAYS   = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

function generateDates() {
  return Array.from({ length: 10 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      key:       d.toISOString().split('T')[0],
      dayOfWeek: d.getDay(),           // 0=Sun … 6=Sat (matches web portal)
      dayName:   AR_DAYS[d.getDay()],
      dayNum:    d.getDate(),
      month:     AR_MONTHS[d.getMonth()],
      year:      d.getFullYear(),
    };
  });
}

/* ── Fetch taken slots ────────────────────────────────────── */
async function fetchTakenSlots(doctorId: string, date: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('appointment_time')
    .eq('doctor_id', doctorId)
    .eq('appointment_date', date)
    .in('status', ['pending', 'confirmed']);
  if (error || !data) return [];
  return data.map(a => (a.appointment_time ?? '').slice(0, 5));
}

/* ── Step header ─────────────────────────────────────────── */
function StepHeader({ num, title, icon: Icon }: { num: string; title: string; icon: any }) {
  return (
    <View style={{
      flexDirection: 'row', justifyContent: 'flex-end',
      alignItems: 'center', gap: 10, marginBottom: 16,
    }}>
      <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#1A1A1A' }}>
        {num}. {title}
      </Text>
      <View style={{
        width: 38, height: 38, borderRadius: 11,
        backgroundColor: Colors.bgMint,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={18} color={Colors.primary} strokeWidth={1.8} />
      </View>
    </View>
  );
}

/* ── Summary row ─────────────────────────────────────────── */
function SummaryRow({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: '#1A1A1A', flex: 1 }}>
        {value}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: '#374151' }}>{label}</Text>
        <View style={{
          width: 32, height: 32, borderRadius: 9,
          backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon size={15} color={Colors.primary} strokeWidth={2} />
        </View>
      </View>
    </View>
  );
}

/* ── Screen ──────────────────────────────────────────────── */
export default function BookingScreen() {
  const { id }   = useLocalSearchParams<{ id: string }>();
  const insets   = useSafeAreaInsets();
  const dates    = useMemo(() => generateDates(), []);

  const [doctor, setDoctor]             = useState<Doctor | null>(null);
  const [schedule, setSchedule]         = useState<DoctorSchedule[]>([]);
  const [hasSchedule, setHasSchedule]   = useState(false);
  const [loading, setLoading]           = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [selectedDate, setSelectedDate] = useState(dates[0].key);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [takenSlots, setTakenSlots]     = useState<string[]>([]);

  /* Fetch doctor + schedule on mount */
  useEffect(() => {
    if (!id) return;
    Promise.all([getDoctorById(id), getDoctorSchedule(id)])
      .then(([doc, sched]) => {
        setDoctor(doc);
        setSchedule(sched);
        setHasSchedule(sched.length > 0);
        setLoading(false);
      });
  }, [id]);

  /* Fetch taken slots when date changes */
  useEffect(() => {
    if (!id || !selectedDate) return;
    fetchTakenSlots(id, selectedDate).then(setTakenSlots);
  }, [id, selectedDate]);

  /* Realtime: refresh taken slots when any appointment changes for this doctor */
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`booking-${id}-${selectedDate}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'appointments',
        filter: `doctor_id=eq.${id}`,
      }, () => {
        fetchTakenSlots(id, selectedDate).then(setTakenSlots);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, selectedDate]);

  /* Build time slots for the selected date */
  const selectedDateObj = dates.find(d => d.key === selectedDate)!;

  const { timeSlots, dayAvailable } = useMemo(() => {
    if (!hasSchedule) {
      // Doctor hasn't configured schedule → show default slots every day
      return { timeSlots: DEFAULT_SLOTS, dayAvailable: true };
    }
    // Find schedule for this day of week
    const daySched = schedule.find(
      s => s.day_of_week === selectedDateObj.dayOfWeek && s.is_available
    );
    if (!daySched) {
      return { timeSlots: [] as TimeSlot[], dayAvailable: false };
    }
    return { timeSlots: generateSlotsFromSchedule(daySched), dayAvailable: true };
  }, [selectedDateObj, schedule, hasSchedule]);

  /* Check if a date is available (for dimming in the date picker) */
  const isDayAvailable = (dayOfWeek: number) => {
    if (!hasSchedule) return true;
    return schedule.some(s => s.day_of_week === dayOfWeek && s.is_available);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#F2F6F5', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  if (!doctor) return null;

  const avatarColor = getAvatarColor(doctor);
  const initials    = getInitials(doctor.full_name);
  const SLOT_W      = (SW - 88) / 4;

  /* Find display info for summary */
  const selectedSlot = timeSlots.find(s => s.time24 === selectedTime);

  const handleConfirm = async () => {
    if (!selectedTime) {
      Alert.alert('تنبيه', 'يرجى اختيار وقت للموعد');
      return;
    }
    setSubmitting(true);

    const patientId = await getMyPatientId();
    if (!patientId) {
      setSubmitting(false);
      Alert.alert('خطأ', 'لم يتم العثور على حسابك. يرجى تحديث ملفك الشخصي أولاً.');
      return;
    }

    const { error } = await supabase
      .from('appointments')
      .insert({
        doctor_id:        doctor.id,
        patient_id:       patientId,
        appointment_date: selectedDate,
        appointment_time: selectedTime,   // 24h format e.g. "14:30"
        type:             'consultation',
        status:           'pending',
        notes:            '',
      });

    setSubmitting(false);

    if (error) {
      Alert.alert('خطأ', 'حدث خطأ أثناء الحجز. حاول مرة أخرى.');
      return;
    }

    Alert.alert(
      '✅ تم إرسال طلب الحجز',
      `${doctor.full_name}\n${selectedDateObj.dayName} ${selectedDateObj.dayNum} ${selectedDateObj.month} — ${selectedSlot?.display ?? selectedTime} ${selectedSlot?.ampm ?? ''}\n\nسيتم تأكيد الموعد من قبل الطبيب.`,
      [{ text: 'حسناً', onPress: () => router.back() }],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F2F6F5' }}>
      <StatusBar barStyle="dark-content" backgroundColor="#F2F6F5" />

      {/* ── Header ── */}
      <View style={{
        paddingTop: insets.top + 10, paddingBottom: 14, paddingHorizontal: 20,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <View style={{ width: 38 }} />
        <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: '#1A1A1A' }}>
          حجز موعد
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.white,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
          }}
        >
          <ArrowLeft size={20} color={Colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
      >
        {/* ── Doctor mini card ── */}
        <View style={{
          backgroundColor: Colors.white, borderRadius: 20, padding: 14,
          flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12,
          shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
        }}>
          <View style={{
            width: rs(80), height: rs(90), borderRadius: 16,
            backgroundColor: avatarColor + '18',
            alignItems: 'center', justifyContent: 'center',
            borderWidth: 2, borderColor: avatarColor + '30', flexShrink: 0,
          }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 30, color: avatarColor }}>
              {initials}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 16, color: '#1A1A1A', textAlign: 'right' }}>
              {doctor.full_name}
            </Text>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: Colors.primary, textAlign: 'right' }}>
              {doctor.specialty}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: Colors.textMuted }}>
                ({doctor.reviews_count || 0})
              </Text>
              <View style={{ flexDirection: 'row', gap: 2 }}>
                {[1,2,3,4,5].map(i => (
                  <Star key={i} size={11} color="#F59E0B"
                    fill={i <= Math.round(doctor.rating || 0) ? '#F59E0B' : 'transparent'}
                    strokeWidth={1.5} />
                ))}
              </View>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: '#1A1A1A' }}>
                {(doctor.rating || 0).toFixed(1)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 2 }}>
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 5,
                borderWidth: 1, borderColor: '#E5E7EB',
                borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
              }}>
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 11, color: '#374151' }}>
                  طبيب معتمد
                </Text>
                <View style={{
                  width: 18, height: 18, borderRadius: 9,
                  backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
                }}>
                  <CheckCircle size={11} color="#fff" strokeWidth={2.5} />
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* ── Step 1: Date ── */}
        <View style={{
          backgroundColor: Colors.white, borderRadius: 20, padding: 16, marginBottom: 12,
          shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
        }}>
          <StepHeader num="1" title="اختر التاريخ" icon={Calendar} />
          <ScrollView
            horizontal showsHorizontalScrollIndicator={false}
            style={{ transform: [{ scaleX: -1 }] }}
            contentContainerStyle={{ gap: 8, flexDirection: 'row' }}
          >
            {dates.map(d => {
              const active    = selectedDate === d.key;
              const available = isDayAvailable(d.dayOfWeek);
              return (
                <TouchableOpacity
                  key={d.key}
                  disabled={!available}
                  onPress={() => { setSelectedDate(d.key); setSelectedTime(null); }}
                  style={{
                    transform: [{ scaleX: -1 }],
                    alignItems: 'center',
                    paddingVertical: 12, paddingHorizontal: 10,
                    borderRadius: 14, minWidth: 64,
                    opacity: available ? 1 : 0.35,
                    backgroundColor: active ? Colors.bgMint : Colors.white,
                    borderWidth: 2,
                    borderColor: active ? Colors.primary : '#E5E7EB',
                  }}
                >
                  <Text style={{
                    fontFamily: Fonts.semiBold, fontSize: 11,
                    color: active ? Colors.primary : Colors.textMuted, marginBottom: 4,
                  }}>
                    {d.dayName}
                  </Text>
                  <Text style={{
                    fontFamily: Fonts.black, fontSize: 22,
                    color: active ? Colors.primary : '#1A1A1A', lineHeight: 26,
                  }}>
                    {d.dayNum}
                  </Text>
                  <Text style={{
                    fontFamily: Fonts.regular, fontSize: 10,
                    color: active ? Colors.primary : Colors.textMuted, marginTop: 3,
                  }}>
                    {d.month}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* ── Step 2: Time ── */}
        <View style={{
          backgroundColor: Colors.white, borderRadius: 20, padding: 16, marginBottom: 12,
          shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
        }}>
          <StepHeader num="2" title="اختر الوقت" icon={Clock} />

          {!dayAvailable ? (
            /* Doctor doesn't work this day */
            <View style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
              <Text style={{ fontSize: 32 }}>🚫</Text>
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: Colors.textMuted, textAlign: 'center' }}>
                الطبيب غير متاح في هذا اليوم
              </Text>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted, textAlign: 'center' }}>
                يرجى اختيار يوم آخر
              </Text>
            </View>
          ) : timeSlots.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
              <Text style={{ fontSize: 32 }}>⏳</Text>
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: Colors.textMuted, textAlign: 'center' }}>
                لا توجد أوقات متاحة في هذا اليوم
              </Text>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted, textAlign: 'center' }}>
                قد يكون الطبيب في إجازة جزئية — جرّب يوماً آخر
              </Text>
            </View>
          ) : (
            /* 4-column RTL grid */
            Array.from({ length: Math.ceil(timeSlots.length / 4) }, (_, row) => (
              <View key={row} style={{ flexDirection: 'row-reverse', gap: 8, marginBottom: 8 }}>
                {timeSlots.slice(row * 4, row * 4 + 4).map(s => {
                  const taken  = takenSlots.includes(s.time24);
                  const active = selectedTime === s.time24;
                  return (
                    <TouchableOpacity
                      key={s.time24}
                      disabled={taken}
                      onPress={() => setSelectedTime(s.time24)}
                      style={{
                        width: SLOT_W, paddingVertical: 11,
                        borderRadius: 12, alignItems: 'center',
                        backgroundColor: taken   ? '#F9FAFB'
                                        : active ? Colors.primary
                                                 : Colors.white,
                        borderWidth: 1.5,
                        borderColor: taken   ? '#E5E7EB'
                                    : active ? Colors.primary
                                             : '#E5E7EB',
                      }}
                    >
                      <Text style={{
                        fontFamily: active ? Fonts.bold : Fonts.semiBold,
                        fontSize: 13,
                        color: taken   ? '#C9CAD0'
                              : active ? '#fff'
                                       : '#1A1A1A',
                        textDecorationLine: taken ? 'line-through' : 'none',
                      }}>
                        {s.display} {s.ampm}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
        </View>

        {/* ── Step 3: Summary ── */}
        <View style={{
          backgroundColor: Colors.white, borderRadius: 20, padding: 16, marginBottom: 24,
          shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
        }}>
          <StepHeader num="3" title="ملخص الموعد" icon={ClipboardList} />
          <SummaryRow
            icon={Calendar} label="التاريخ"
            value={`${selectedDateObj.dayName} ${selectedDateObj.dayNum} ${selectedDateObj.month} ${selectedDateObj.year}`}
          />
          <View style={{ height: 1, backgroundColor: '#F3F4F6', marginVertical: 12 }} />
          <SummaryRow
            icon={Clock} label="الوقت"
            value={selectedSlot ? `${selectedSlot.display} ${selectedSlot.ampm}` : '—'}
          />
        </View>
      </ScrollView>

      {/* ── Bottom bar ── */}
      <View style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: Colors.white,
        paddingHorizontal: 20, paddingTop: 12,
        paddingBottom: insets.bottom + 10,
        borderTopWidth: 1, borderTopColor: '#F3F4F6',
        shadowColor: '#000', shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.06, shadowRadius: 10, elevation: 12,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{
              width: 36, height: 36, borderRadius: 10,
              backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center',
            }}>
              <Wallet size={17} color={Colors.primary} strokeWidth={1.8} />
            </View>
            <View>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: Colors.textMuted }}>
                سعر الكشف
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
                <Text style={{ fontFamily: Fonts.black, fontSize: 20, color: Colors.primary }}>
                  {(doctor.price || 0).toLocaleString()}
                </Text>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: Colors.primary }}>
                  د.ج
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleConfirm}
            disabled={submitting || !dayAvailable}
            activeOpacity={0.85}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 10,
              backgroundColor: (submitting || !dayAvailable) ? '#D1D5DB' : Colors.primary,
              borderRadius: 16,
              paddingVertical: 14, paddingHorizontal: 24,
              shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 },
              shadowOpacity: dayAvailable ? 0.35 : 0, shadowRadius: 10,
              elevation: dayAvailable ? 6 : 0,
            }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#fff' }}>
                  تأكيد الحجز
                </Text>
                <View style={{
                  width: 26, height: 26, borderRadius: 8,
                  backgroundColor: 'rgba(255,255,255,0.25)',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Check size={15} color="#fff" strokeWidth={2.5} />
                </View>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          <Text style={{ fontSize: 11 }}>🔒</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: Colors.textMuted }}>
            بياناتك محمية وآمنة
          </Text>
        </View>
      </View>
    </View>
  );
}