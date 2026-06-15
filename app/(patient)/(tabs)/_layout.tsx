import React, { useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, Animated,
  Dimensions, ScrollView, Alert,
} from 'react-native';
import { Tabs, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomTabBar  from '@/components/ui/CustomTabBar';
import FloatingSOS   from '@/components/ui/FloatingSOS';
import { useAuth }   from '@/hooks/useAuth';
import { useI18n }   from '@/hooks/useI18n';
import { Colors }    from '@/constants/colors';
import { Fonts }     from '@/constants/fonts';
import {
  Home, MapPin, Stethoscope, HeartPulse,
  Calendar, Pill, FileText, Phone,
  Bell, Settings, Shield, User,
  ChevronLeft, X, Star,
} from 'lucide-react-native';

const { width: SW } = Dimensions.get('window');
const SIDEBAR_W = SW * 0.82;

/* ── Sidebar item row ─────────────────────────────────────── */
function SidebarItem({ item, onPress }: { item: any; onPress: () => void }) {
  const Icon  = item.icon;
  const isRed = item.color === '#EF4444';
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.72}
      style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13, gap: 12 }}>
      <ChevronLeft size={15} color="#D1D5DB" strokeWidth={2} />
      <Text style={{ flex: 1, textAlign: 'right', fontFamily: Fonts.semiBold, fontSize: 14, color: isRed ? '#EF4444' : '#1A1A1A' }}>
        {item.label}
      </Text>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: item.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={18} color={item.color} strokeWidth={1.8} />
      </View>
    </TouchableOpacity>
  );
}

function Divider({ label }: { label?: string }) {
  if (!label) return <View style={{ height: 1, backgroundColor: '#F3F4F6', marginHorizontal: 20, marginVertical: 6 }} />;
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 }}>
      <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: Colors.textMuted, textAlign: 'right' }}>{label}</Text>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════
   LAYOUT
════════════════════════════════════════════════════════════ */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { t }  = useI18n();
  const soon   = () => Alert.alert(t('common.soon'));

  const NAV_MAIN = [
    { id: 'home',    label: t('nav.home'),         icon: Home,        color: '#38C7B5', bg: '#E8F7F4', onPress: () => router.push('/(patient)/(tabs)' as any) },
    { id: 'map',     label: t('nav.map'),           icon: MapPin,      color: '#EF4444', bg: '#FEE2E2', onPress: () => router.push('/(patient)/map') },
    { id: 'doctors', label: t('nav.doctors'),       icon: Stethoscope, color: '#6366F1', bg: '#EEF2FF', onPress: () => router.push('/(patient)/doctors') },
    { id: 'ai',      label: t('nav.ai'),            icon: HeartPulse,  color: '#10B981', bg: '#D1FAE5', onPress: () => router.push('/(patient)/ai') },
    { id: 'appts',   label: t('nav.appointments'),  icon: Calendar,    color: '#F59E0B', bg: '#FEF3C7', onPress: () => router.push('/(patient)/appointments') },
    { id: 'meds',    label: t('nav.medications'),   icon: Pill,        color: '#8B5CF6', bg: '#EDE9FE', onPress: () => router.push('/(patient)/medications') },
    { id: 'record',  label: t('nav.record'),        icon: FileText,    color: '#0EA5E9', bg: '#E0F2FE', onPress: soon },
    { id: 'ratings', label: t('nav.ratings'),       icon: Star,        color: '#F59E0B', bg: '#FEF3C7', onPress: soon },
  ];
  const NAV_EMERGENCY = [
    { id: 'emergency', label: t('nav.emergency'), icon: Phone, color: '#EF4444', bg: '#FEE2E2', onPress: () => router.push('/(patient)/emergency') },
  ];
  const NAV_ACCOUNT = [
    { id: 'profile',  label: t('nav.profile'),       icon: User,     color: '#38C7B5', bg: '#E8F7F4', onPress: () => router.push('/(patient)/profile') },
    { id: 'notifs',   label: t('nav.notifications'), icon: Bell,     color: '#6366F1', bg: '#EEF2FF', onPress: () => router.push('/(patient)/notifications') },
    { id: 'privacy',  label: t('nav.privacy'),       icon: Shield,   color: '#10B981', bg: '#D1FAE5', onPress: soon },
    { id: 'settings', label: t('nav.settings'),      icon: Settings, color: '#6B7280', bg: '#F3F4F6', onPress: () => router.push('/(patient)/settings') },
  ];

  /* Real user data */
  const { profile, user, signOut } = useAuth();
  const displayName    = profile ? `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() || 'المريض' : 'المريض';
  const displayInitial = profile?.first_name?.[0] ?? profile?.last_name?.[0] ?? '؟';
  const displaySub     = user?.email ?? 'مريض • تطبيق صحتي';

  /* Sidebar slide */
  const sidebarX        = useRef(new Animated.Value(SIDEBAR_W)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);

  const openSidebar = () => {
    setOpen(true);
    Animated.parallel([
      Animated.spring(sidebarX, { toValue: 0, tension: 75, friction: 11, useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  };

  const closeSidebar = (cb?: () => void) => {
    Animated.parallel([
      Animated.spring(sidebarX, { toValue: SIDEBAR_W, tension: 75, friction: 11, useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => { setOpen(false); cb?.(); });
  };

  const handleItem = (item: any) => closeSidebar(() => setTimeout(() => item.onPress(), 50));

  const handleLogout = () => {
    closeSidebar(() => setTimeout(() => {
      Alert.alert(t('nav.logout'), t('common.confirm') + '?', [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('nav.logout'), style: 'destructive', onPress: async () => { await signOut(); router.replace('/(auth)/login'); } },
      ]);
    }, 50));
  };

  return (
    <View style={{ flex: 1 }}>

      {/* ── Tabs + search center button ── */}
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} onMenuPress={openSidebar} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index" options={{ title: 'الرئيسية' }} />
      </Tabs>

      {/* ── Floating SOS — bottom-right, always visible ── */}
      <FloatingSOS />

      {/* ── Sidebar ── */}
      {open && (
        <>
          <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.52)', zIndex: 1000, opacity: backdropOpacity }}>
            <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => closeSidebar()} />
          </Animated.View>

          <Animated.View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: SIDEBAR_W, backgroundColor: Colors.white, zIndex: 1001, transform: [{ translateX: sidebarX }], shadowColor: '#000', shadowOffset: { width: -6, height: 0 }, shadowOpacity: 0.18, shadowRadius: 20, elevation: 24 }}>

            {/* Teal header */}
            <View style={{ backgroundColor: Colors.primary, paddingTop: insets.top + 12, paddingBottom: 24, paddingHorizontal: 20 }}>
              <TouchableOpacity onPress={() => closeSidebar()}
                style={{ alignSelf: 'flex-start', width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
                <X size={18} color="#fff" strokeWidth={2.5} />
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontFamily: Fonts.black, fontSize: 17, color: '#fff' }}>{displayName}</Text>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: 'rgba(255,255,255,0.78)', marginTop: 3 }} numberOfLines={1}>{displaySub}</Text>
                </View>
                <TouchableOpacity onPress={() => handleItem({ onPress: () => router.push('/(patient)/profile') })}
                  style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.38)' }}>
                  <Text style={{ fontFamily: Fonts.black, fontSize: 22, color: '#fff' }}>{displayInitial}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Nav items */}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
              <Divider label={t('nav.services')} />
              {NAV_MAIN.map(item => <SidebarItem key={item.id} item={item} onPress={() => handleItem(item)} />)}

              <Divider label={t('nav.emergency_section')} />
              {NAV_EMERGENCY.map(item => <SidebarItem key={item.id} item={item} onPress={() => handleItem(item)} />)}

              <Divider label={t('nav.account')} />
              {NAV_ACCOUNT.map(item => <SidebarItem key={item.id} item={item} onPress={() => handleItem(item)} />)}

              <Divider />
              <TouchableOpacity onPress={handleLogout} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13, gap: 12 }} activeOpacity={0.72}>
                <ChevronLeft size={15} color="#D1D5DB" strokeWidth={2} />
                <Text style={{ flex: 1, textAlign: 'right', fontFamily: Fonts.semiBold, fontSize: 14, color: '#EF4444' }}>{t('nav.logout')}</Text>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={18} color="#EF4444" strokeWidth={1.8} />
                </View>
              </TouchableOpacity>

              <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: '#D1D5DB', textAlign: 'center', marginTop: 10 }}>{t('nav.version')}</Text>
            </ScrollView>
          </Animated.View>
        </>
      )}
    </View>
  );
}