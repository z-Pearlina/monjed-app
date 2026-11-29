import React from 'react';
import {
  View, Text, ScrollView,
  TouchableOpacity, Alert, Animated, Pressable, ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import {
  Bell, Pill, Calendar, Stethoscope,
  AlertTriangle, Star, Clock, UserCircle,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { Colors } from '@/constants/colors';
import { APPOINTMENT_STATUS } from '@/constants/appointmentStatus';
import { Fonts } from '@/constants/fonts';
import { useI18n } from '@/hooks/useI18n';
import { rs } from '@/utils/responsive';
import { getAvatarColor, getInitials } from '@/utils/doctorUtils';
import { useEffect, useState } from 'react';
import { supabase, getDoctors, getMyPatientId, getNextAppointment, localized, type Doctor } from '@/services/supabase';

const soon = () => Alert.alert('منجد', 'قريباً');

/* ── Section Title ─────────────────────────────────────────────── */
function SectionTitle({ label, onSeeAll }: { label: string; onSeeAll?: () => void }) {
  const { t, isRTL } = useI18n();

  const titleGroup = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {!isRTL && <View style={{ width: 4, height: 24, borderRadius: 2, backgroundColor: Colors.primary }} />}
      <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: '#000000' }}>
        {label}
      </Text>
      {isRTL && <View style={{ width: 4, height: 24, borderRadius: 2, backgroundColor: Colors.primary }} />}
    </View>
  );

  const seeAllLink = onSeeAll ? (
    <TouchableOpacity onPress={onSeeAll}>
      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: Colors.primary }}>
        {t('home.view_all')}
      </Text>
    </TouchableOpacity>
  ) : (
    <View />
  );

  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', marginBottom: 16,
    }}>
      {isRTL ? seeAllLink   : titleGroup}
      {isRTL ? titleGroup   : seeAllLink}
    </View>
  );
}

/* ── Root Screen ─────────────────────────────────────────────── */
export default function HomeScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bgLight }} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: rs(44) }}
      >
        <Header />
        <Greeting />
        <AICard />
        <QuickActions />
        <NextAppointmentSection />
        <SuggestedDoctors />
      </ScrollView>
    </SafeAreaView>
  );
}

/* ── Header ──────────────────────────────────────────────────── */
function Header() {
  const { isRTL } = useI18n();

  const profileBtn = (
    <TouchableOpacity
      onPress={() => router.push('/(patient)/profile')}
      style={{
        width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.white,
        alignItems: 'center', justifyContent: 'center',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
      }}
    >
      <UserCircle size={20} color={Colors.primary} strokeWidth={1.8} />
    </TouchableOpacity>
  );

  const bellBtn = (
    <TouchableOpacity
      onPress={() => router.push('/(patient)/notifications')}
      style={{
        width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.white,
        alignItems: 'center', justifyContent: 'center',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
      }}>
      <Bell size={20} color={Colors.primary} strokeWidth={1.8} />
      <View style={{
        position: 'absolute', top: 10, right: 10,
        width: 7, height: 7, borderRadius: 3.5,
        backgroundColor: Colors.sos, borderWidth: 1.5, borderColor: Colors.white,
      }} />
    </TouchableOpacity>
  );

  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 10,
    }}>
      {isRTL ? profileBtn : bellBtn}
      <Image
        source={require('../../../assets/logo.png')}
        style={{ width: rs(72), height: rs(72) }} contentFit="contain"
      />
      {isRTL ? bellBtn : profileBtn}
    </View>
  );
}

/* ── Greeting ────────────────────────────────────────────────── */
function Greeting() {
  const { t, isRTL } = useI18n();
  const textAlign = isRTL ? 'right' : 'left';
  const [name, setName] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const fullName = data.user?.user_metadata?.full_name
        ?? data.user?.user_metadata?.name
        ?? data.user?.email?.split('@')[0]
        ?? '';
      setName(fullName);
    });
  }, []);

  return (
    <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
      <Text style={{ fontFamily: Fonts.black, fontSize: 26, color: '#000000', textAlign }}>
        {t('home.greeting_morning')}{name ? `, ${name}` : ''}
      </Text>
    </View>
  );
}

/* ── AI Card ─────────────────────────────────────────────────── */
function AICard() {
  const { t } = useI18n();
  const CARD_HEIGHT = rs(175);
  const ROBOT_W = rs(260);
  const ROBOT_H = rs(260);

  const scale = React.useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    Animated.spring(scale, {
      toValue: 0.93, useNativeDriver: true, speed: 40, bounciness: 4,
    }).start();
  };
  const onPressOut = () => {
    Animated.spring(scale, {
      toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6,
    }).start();
  };

  return (
    <View style={{ marginHorizontal: 20, marginBottom: 28 }}>
      <View style={{
        borderRadius: 24, overflow: 'hidden', height: CARD_HEIGHT,
        shadowColor: '#a0dbd6', shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.22, shadowRadius: 18, elevation: 8,
      }}>
        <LinearGradient
          colors={['#c6f5f1', '#9fede7']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        />
        <Svg
          style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
          width="100%" height={60} viewBox="0 0 400 60" preserveAspectRatio="none"
        >
          <Path d="M0 40 Q100 10 200 35 Q300 58 400 28 L400 60 L0 60 Z" fill="rgba(255,255,255,0.18)" />
          <Path d="M0 50 Q80 28 180 45 Q280 62 400 38 L400 60 L0 60 Z" fill="rgba(255,255,255,0.28)" />
        </Svg>
      </View>

      <View style={{
        position: 'absolute', top: 0, left: 0, width: '52%', height: CARD_HEIGHT,
        paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14,
        justifyContent: 'center', alignItems: 'center', gap: 12,
      }}>
        <View style={{ width: '100%', alignItems: 'center' }}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontFamily: Fonts.bold, fontSize: 20, color: '#0F172A', textAlign: 'center', letterSpacing: 0.3, width: '100%' }}
          >
            {t('home.ai_title')}
          </Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: '#4B5563', textAlign: 'center', lineHeight: 18 }}>
            {t('home.ai_subtitle')}
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/(patient)/ai')}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={{ width: '100%' }}
        >
          <Animated.View style={{
            transform: [{ scale }],
            backgroundColor: Colors.primary, borderRadius: 16,
            paddingVertical: 13, alignItems: 'center',
            shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2, shadowRadius: 8, elevation: 6,
          }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={{ fontFamily: Fonts.bold, fontSize: 16, color: Colors.white, letterSpacing: 0.3, paddingHorizontal: 8, width: '100%', textAlign: 'center' }}
            >
              {t('home.ai_button')}
            </Text>
          </Animated.View>
        </Pressable>
      </View>

      <View pointerEvents="none" style={{ position: 'absolute', right: -10, top: (CARD_HEIGHT - ROBOT_H) / 2, width: ROBOT_W, height: ROBOT_H }}>
        <Image
          source={require('../../../assets/robot.png')}
          style={{ width: ROBOT_W, height: ROBOT_H }}
          contentFit="contain" contentPosition="center"
        />
      </View>
    </View>
  );
}

/* ── Quick Actions ───────────────────────────────────────────── */
function QuickActions() {
  const { t } = useI18n();
  const QUICK_ACTIONS = [
    { label: t('home.action_meds'),      Icon: Pill,          color: Colors.primary, onPress: () => router.push('/(patient)/medications') },
    { label: t('home.action_appts'),     Icon: Calendar,      color: Colors.primary, onPress: () => router.push('/(patient)/appointments') },
    { label: t('home.action_doctors'),   Icon: Stethoscope,   color: Colors.primary, onPress: () => router.push('/(patient)/doctors') },
    { label: t('home.action_emergency'), Icon: AlertTriangle, color: Colors.sos,     onPress: () => router.push('/(patient)/emergency') },
  ];
  return (
    <View style={{ paddingHorizontal: 20, marginBottom: 28 }}>
      <SectionTitle label={t('home.quick_services')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {QUICK_ACTIONS.map(({ label, Icon, color, onPress }) => (
          <TouchableOpacity
            key={label} onPress={onPress}
            style={{
              flex: 1, backgroundColor: Colors.white, borderRadius: 18,
              paddingVertical: 18, alignItems: 'center', gap: 10,
              shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
            }}
            activeOpacity={0.75}
          >
            <Icon size={26} color={color} strokeWidth={1.8} />
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: '#0F172A', textAlign: 'center' }}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

/* ── Next Appointment (status-aware + realtime) ────────────── */
function NextAppointmentSection() {
  const { t, isRTL, lang } = useI18n();
  const textAlign = isRTL ? 'right' : 'left';
  const rowJustify = isRTL ? 'flex-end' : 'flex-start';

  const [appt, setAppt]       = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const pid = await getMyPatientId();
      if (pid) {
        const data = await getNextAppointment(pid);
        setAppt(data);
      }
      setLoading(false);
    })();
  }, []);

  /* Realtime: instant status update when doctor confirms/cancels */
  useEffect(() => {
    if (!appt) return;
    const channel = supabase
      .channel('home-appt')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'appointments',
      }, (payload) => {
        if (payload.new.id === appt.id) {
          setAppt((prev: any) => prev ? { ...prev, status: (payload.new as any).status } : prev);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [appt?.id]);

  if (!loading && !appt) return null;

  if (loading) {
    return (
      <View style={{ paddingHorizontal: 20, marginBottom: 28 }}>
        <SectionTitle label={t('home.next_appt')} />
        <View style={{ backgroundColor: Colors.white, borderRadius: 20, padding: 24, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={Colors.primary} />
        </View>
      </View>
    );
  }

  const doctor  = appt.doctor;
  const status  = appt.status || 'pending';
  const sStyle  = APPOINTMENT_STATUS[status as keyof typeof APPOINTMENT_STATUS] || APPOINTMENT_STATUS.pending;
  const dateStr = new Date(appt.appointment_date).toLocaleDateString(isRTL ? 'ar-DZ' : 'en-US', {
    day: 'numeric', month: 'long',
  });
  const timeStr = appt.appointment_time?.slice(0, 5) || '';

  const statusLabel: Record<string, string> = {
    pending:   t('appt.status_pending'),
    confirmed: t('appt.status_confirmed'),
    cancelled: t('appt.status_cancelled'),
    rejected:  t('appt.status_rejected'),
  };

  const btnColor = status === 'confirmed' ? Colors.primary
                 : status === 'pending'   ? '#F59E0B'
                 : '#9CA3AF';

  const btnLabel = status === 'confirmed' ? t('home.view_details')
                 : status === 'pending'   ? t('appt.waiting')
                 : t('appt.rebook');

  return (
    <View style={{ paddingHorizontal: 20, marginBottom: 28 }}>
      <SectionTitle label={t('home.next_appt')} />
      <View style={{
        backgroundColor: Colors.white, borderRadius: 20,
        padding: 16,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07, shadowRadius: 12, elevation: 4,
        borderWidth: 1.5, borderColor: sStyle.border,
      }}>

        {/* Status badge */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          alignSelf: isRTL ? 'flex-end' : 'flex-start',
          backgroundColor: sStyle.bg, borderRadius: 20,
          paddingHorizontal: 12, paddingVertical: 5, marginBottom: 12,
        }}>
          <Text style={{ fontSize: 14 }}>{sStyle.icon}</Text>
          <Text style={{ fontFamily: Fonts.bold, fontSize: 12, color: sStyle.color }}>
            {statusLabel[status] || status}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {/* Doctor avatar */}
          <View style={{
            width: rs(76), height: rs(76), borderRadius: 16,
            backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center',
            overflow: 'hidden',
          }}>
            {doctor?.avatar_url ? (
              <Image source={{ uri: doctor.avatar_url }} style={{ width: rs(76), height: rs(76) }} contentFit="cover" />
            ) : (
              <Stethoscope size={34} color={Colors.primary} strokeWidth={1.5} />
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 17, color: '#000000', textAlign }}>
              {localized(doctor || {}, 'full_name', lang) || t('doctors.title')}
            </Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign }}>
              {localized(doctor || {}, 'specialty', lang) || ''}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: rowJustify, marginTop: 10, gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted }}>{timeStr}</Text>
                <Clock size={13} color={Colors.textMuted} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted }}>{dateStr}</Text>
                <Calendar size={13} color={Colors.textMuted} />
              </View>
            </View>
            <TouchableOpacity
              onPress={() => router.push(`/(patient)/doctor/${doctor?.id}` as any)}
              style={{
                backgroundColor: btnColor, borderRadius: 12,
                paddingVertical: 9, marginTop: 12, alignItems: 'center',
                shadowColor: btnColor, shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
              }}
            >
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: Colors.white }}>
                {btnLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

/* ── Suggested Doctors (with photos + localized) ───────────── */
function SuggestedDoctors() {
  const { t, isRTL, lang } = useI18n();
  const textAlign = isRTL ? 'right' : 'left';

  const scrollStyle    = isRTL ? { transform: [{ scaleX: -1 as number }] } : {};
  const cardFlipStyle  = isRTL ? { transform: [{ scaleX: -1 as number }] } : {};
  const docRowDirection = isRTL ? 'row' : 'row-reverse';

  const [doctors, setDoctors] = useState<Doctor[]>([]);

  useEffect(() => {
    getDoctors().then(all => {
      const top = all
        .filter(d => d.is_available)
        .slice(0, 3);
      setDoctors(top.length > 0 ? top : all.slice(0, 3));
    });
  }, []);

  if (doctors.length === 0) return null;

  return (
    <View style={{ marginBottom: 0 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <SectionTitle
          label={t('home.suggested_docs')}
          onSeeAll={() => router.push('/(patient)/doctors')}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={scrollStyle}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingBottom: 4 }}
      >
        {doctors.map((doc) => {
          const color = getAvatarColor(doc);
          const name  = localized(doc, 'full_name', lang);
          const spec  = localized(doc, 'specialty', lang);
          return (
            <TouchableOpacity
              key={doc.id}
              onPress={() => router.push(`/(patient)/doctor/${doc.id}` as any)}
              activeOpacity={0.82}
              style={{
                ...cardFlipStyle,
                backgroundColor: Colors.white,
                borderRadius: 22, width: 230, padding: 16,
                shadowColor: '#38C7B5', shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.1, shadowRadius: 12, elevation: 4,
              }}
            >
              <View style={{ flexDirection: docRowDirection as any, alignItems: 'flex-start', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#000000', textAlign }}>
                    {name}
                  </Text>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted, textAlign, marginTop: 3 }}>
                    {spec}
                  </Text>
                </View>
                <View style={{
                  width: 54, height: 54, borderRadius: 16,
                  backgroundColor: color + '18',
                  borderWidth: 1.5, borderColor: color + '35',
                  alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  overflow: 'hidden',
                }}>
                  {doc.avatar_url ? (
                    <Image source={{ uri: doc.avatar_url }} style={{ width: 54, height: 54, borderRadius: 16 }} contentFit="cover" />
                  ) : (
                    <Text style={{ fontFamily: Fonts.black, fontSize: 22, color }}>
                      {getInitials(name)}
                    </Text>
                  )}
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Star size={14} color="#F59E0B" fill="#F59E0B" />
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#000000' }}>
                    {(doc.rating || 0).toFixed(1)}
                  </Text>
                </View>
                <View style={{ backgroundColor: Colors.bgMint, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 }}>
                  <Text style={{ fontFamily: Fonts.semiBold, fontSize: 11, color: Colors.primaryDark }}>
                    {t('home.available_now')}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}