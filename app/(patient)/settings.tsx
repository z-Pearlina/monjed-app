import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StatusBar, Switch, Alert, Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft, User, Phone, Lock, Bell, Calendar,
  Globe, Moon, Shield, FileText, HelpCircle,
  MessageSquare, Star, Info, ChevronLeft,
  LogOut, Trash2, Heart, Stethoscope, ExternalLink, Check,
} from 'lucide-react-native';
import { router }       from 'expo-router';
import { useAuth }      from '@/hooks/useAuth';
import { useI18n, type Lang } from '@/hooks/useI18n';
import { Colors }       from '@/constants/colors';
import { Fonts }        from '@/constants/fonts';
import { rs }           from '@/utils/responsive';

const BG      = '#F5F5F5';
const CARD    = '#FFFFFF';
const DARK    = '#1A1A1A';
const MUTED   = '#9CA3AF';
const DIVIDER = '#F3F4F6';

/* ── Language options ────────────────────────────────────── */
const LANGUAGES: { code: Lang; flag: string; native: string }[] = [
  { code: 'ar', flag: '🇩🇿', native: 'العربية'  },
  { code: 'en', flag: '🇬🇧', native: 'English'  },
  { code: 'fr', flag: '🇫🇷', native: 'Français' },
];

/* ── Shared components ───────────────────────────────────── */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontFamily: Fonts.bold, fontSize: 12, color: MUTED, textAlign: 'right', paddingHorizontal: 20, marginBottom: 6, letterSpacing: 0.3 }}>
        {title}
      </Text>
      <View style={{ backgroundColor: CARD, marginHorizontal: 16, borderRadius: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2, overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  );
}

function Row({ icon: Icon, iconColor, iconBg, label, value, onPress, danger = false, last = false }:
  { icon: any; iconColor: string; iconBg: string; label: string; value?: string; onPress?: () => void; danger?: boolean; last?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={onPress ? 0.7 : 1}
      style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: DIVIDER }}>
      {value
        ? <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: MUTED }}>{value}</Text>
        : onPress ? <ChevronLeft size={16} color={danger ? '#EF4444' : MUTED} strokeWidth={2} /> : null}
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontFamily: Fonts.semiBold, fontSize: 15, color: danger ? '#EF4444' : DARK }}>{label}</Text>
        <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: danger ? '#FEE2E2' : iconBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={danger ? '#EF4444' : iconColor} strokeWidth={1.8} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function ToggleRow({ icon: Icon, iconColor, iconBg, label, sublabel, value, onChange, last = false }:
  { icon: any; iconColor: string; iconBg: string; label: string; sublabel?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: DIVIDER }}>
      <Switch value={value} onValueChange={onChange}
        trackColor={{ false: '#E5E7EB', true: Colors.primarySoft }}
        thumbColor={value ? Colors.primary : '#f4f3f4'}
        ios_backgroundColor="#E5E7EB"
        style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }} />
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 15, color: DARK }}>{label}</Text>
          {sublabel && <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED, marginTop: 2 }}>{sublabel}</Text>}
        </View>
        <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: iconBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={iconColor} strokeWidth={1.8} />
        </View>
      </View>
    </View>
  );
}

function SoonRow({ icon: Icon, iconColor, iconBg, label, last = false }:
  { icon: any; iconColor: string; iconBg: string; label: string; last?: boolean }) {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: DIVIDER, opacity: 0.55 }}>
      <View style={{ backgroundColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
        <Text style={{ fontFamily: Fonts.bold, fontSize: 10, color: '#9CA3AF' }}>{t('common.soon')}</Text>
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontFamily: Fonts.semiBold, fontSize: 15, color: DARK }}>{label}</Text>
        <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: iconBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={iconColor} strokeWidth={1.8} />
        </View>
      </View>
    </View>
  );
}

/* ── Language picker row ─────────────────────────────────── */
function LangRow({ last = false }: { last?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);

  const select = (code: Lang) => {
    setOpen(false);
    if (code === lang) return;
    Alert.alert(
      t('settings.language'),
      t('settings.lang_restart'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.confirm'), onPress: () => setLang(code) },
      ]
    );
  };

  const current = LANGUAGES.find(l => l.code === lang);

  return (
    <>
      <TouchableOpacity onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: (open || last) ? 0 : 1, borderBottomColor: DIVIDER }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 16 }}>{current?.flag}</Text>
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: Colors.primary }}>{current?.native}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 15, color: DARK }}>{t('settings.language')}</Text>
          <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: '#E0F2FE', alignItems: 'center', justifyContent: 'center' }}>
            <Globe size={18} color="#0EA5E9" strokeWidth={1.8} />
          </View>
        </View>
      </TouchableOpacity>

      {/* Language options */}
      {open && (
        <View style={{ backgroundColor: '#F9FAFB', borderTopWidth: 1, borderTopColor: DIVIDER, paddingVertical: 8 }}>
          {LANGUAGES.map((l, i) => (
            <TouchableOpacity key={l.code} onPress={() => select(l.code)}
              style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: i < LANGUAGES.length - 1 ? 1 : 0, borderBottomColor: DIVIDER }}>
              {lang === l.code
                ? <Check size={16} color={Colors.primary} strokeWidth={2.5} />
                : <View style={{ width: 16 }} />
              }
              <View style={{ flex: 1 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ fontFamily: lang === l.code ? Fonts.bold : Fonts.regular, fontSize: 14, color: lang === l.code ? Colors.primary : DARK }}>
                  {l.native}
                </Text>
                <Text style={{ fontSize: 20 }}>{l.flag}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </>
  );
}

/* ════════════════════════════════════════════════════════════
   MAIN SCREEN
════════════════════════════════════════════════════════════ */
export default function SettingsScreen() {
  const insets                       = useSafeAreaInsets();
  const { profile, user, signOut }   = useAuth();
  const { t }                        = useI18n();

  const [notifEnabled,  setNotifEnabled]  = useState(true);
  const [medReminders,  setMedReminders]  = useState(true);
  const [apptReminders, setApptReminders] = useState(true);
  const [healthTips,    setHealthTips]    = useState(false);
  const [dataSharing,   setDataSharing]   = useState(false);
  const [analytics,     setAnalytics]     = useState(true);

  const fullName  = profile ? `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() : t('home.patient');
  const initials  = profile?.first_name?.[0] ?? '؟';
  const patientId = profile?.patient_id ?? '—';
  const email     = user?.email ?? '—';

  const handleLogout = () =>
    Alert.alert(t('settings.logout'), t('common.cancel'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.logout'), style: 'destructive', onPress: async () => { await signOut(); router.replace('/(auth)/login'); } },
    ]);

  const handleDeleteAccount = () =>
    Alert.alert(t('settings.delete_account'), '', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => Alert.alert('', t('common.soon')) },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BG }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 }}>
        <View style={{ width: 40 }} />
        <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: DARK }}>{t('settings.title')}</Text>
        <TouchableOpacity onPress={() => router.back()}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
          <ArrowLeft size={20} color={DARK} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>

        {/* Profile card */}
        <TouchableOpacity onPress={() => router.push('/(patient)/profile')} activeOpacity={0.88}
          style={{ backgroundColor: Colors.primary, marginHorizontal: 16, marginBottom: 20, borderRadius: 22, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: 8 }}>
          <View style={{ width: rs(62), height: rs(62), borderRadius: rs(31), backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.4)' }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 26, color: '#fff' }}>{initials}</Text>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: '#fff', marginBottom: 3 }}>{fullName}</Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: 'rgba(255,255,255,0.8)', marginBottom: 6 }}>{email}</Text>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: 11, color: '#fff' }}>
                {t('profile.patient_no')}: {patientId}
              </Text>
            </View>
          </View>
          <ChevronLeft size={20} color="rgba(255,255,255,0.7)" strokeWidth={2} />
        </TouchableOpacity>

        {/* الحساب */}
        <Section title={t('settings.account')}>
          <Row icon={User}        iconColor="#38C7B5" iconBg="#E8F7F4" label={t('settings.profile_nav')}      onPress={() => router.push('/(patient)/profile')} />
          <Row icon={Phone}       iconColor="#EF4444" iconBg="#FEE2E2" label={t('settings.emergency_nav')}    onPress={() => router.push('/(patient)/emergency')} />
          <Row icon={Stethoscope} iconColor="#6366F1" iconBg="#EEF2FF" label={t('settings.appointments_nav')} onPress={() => router.push('/(patient)/doctors')} />
          <Row icon={Lock}        iconColor="#F59E0B" iconBg="#FEF3C7" label={t('settings.change_pass')}      onPress={() => Alert.alert('', t('common.soon'))} last />
        </Section>

        {/* الإشعارات */}
        <Section title={t('settings.notif_section')}>
          <ToggleRow icon={Bell}        iconColor="#38C7B5" iconBg="#E8F7F4" label={t('settings.all_notifs')}      sublabel={t('settings.all_notifs_sub')}     value={notifEnabled}  onChange={setNotifEnabled} />
          <ToggleRow icon={Stethoscope} iconColor="#6366F1" iconBg="#EEF2FF" label={t('settings.med_reminders')}   sublabel={t('settings.med_reminders_sub')}  value={medReminders}  onChange={setMedReminders} />
          <ToggleRow icon={Calendar}    iconColor="#F59E0B" iconBg="#FEF3C7" label={t('settings.appt_reminders')}  sublabel={t('settings.appt_reminders_sub')} value={apptReminders} onChange={setApptReminders} />
          <ToggleRow icon={Heart}       iconColor="#EF4444" iconBg="#FEE2E2" label={t('settings.health_tips')}     sublabel={t('settings.health_tips_sub')}    value={healthTips}    onChange={setHealthTips}    last />
        </Section>

        {/* التطبيق — with working language switcher */}
        <Section title={t('settings.app_section')}>
          <LangRow />
          <SoonRow icon={Moon} iconColor="#6366F1" iconBg="#EEF2FF" label={t('settings.dark_mode')} last />
        </Section>

        {/* الخصوصية */}
        <Section title={t('settings.privacy_section')}>
          <ToggleRow icon={Shield}   iconColor="#10B981" iconBg="#D1FAE5" label={t('settings.data_sharing')} sublabel={t('settings.data_sharing_sub')} value={dataSharing} onChange={setDataSharing} />
          <ToggleRow icon={Info}     iconColor="#6366F1" iconBg="#EEF2FF" label={t('settings.analytics')}    sublabel={t('settings.analytics_sub')}    value={analytics}   onChange={setAnalytics} />
          <Row icon={FileText} iconColor="#F59E0B" iconBg="#FEF3C7" label={t('settings.privacy_policy')} onPress={() => Linking.openURL('https://github.com/z-Pearlina/monjed-app#-security--privacy')} last />
        </Section>

        {/* الدعم */}
        <Section title={t('settings.support')}>
          <Row icon={HelpCircle}    iconColor="#38C7B5" iconBg="#E8F7F4" label={t('settings.help')}    onPress={() => Alert.alert('', t('common.soon'))} />
          <Row icon={MessageSquare} iconColor="#6366F1" iconBg="#EEF2FF" label={t('settings.contact')} onPress={() => Linking.openURL('mailto:support@sahti.app')} />
          <Row icon={Star}          iconColor="#F59E0B" iconBg="#FEF3C7" label={t('settings.rate')}    onPress={() => Alert.alert('', '⭐⭐⭐⭐⭐')} last />
        </Section>

        {/* حول التطبيق */}
        <Section title={t('settings.about')}>
          <Row icon={Info}         iconColor="#38C7B5" iconBg="#E8F7F4" label={t('settings.version')} value="1.0.0" />
          <Row icon={FileText}     iconColor="#6366F1" iconBg="#EEF2FF" label={t('settings.terms')}   onPress={() => Alert.alert('', t('common.soon'))} />
          <Row icon={ExternalLink} iconColor="#0EA5E9" iconBg="#E0F2FE" label={t('settings.website')} onPress={() => Linking.openURL('https://www.sahti.app')} last />
        </Section>

        {/* Logout + delete */}
        <View style={{ marginHorizontal: 16, marginBottom: 10, gap: 10 }}>
          <TouchableOpacity onPress={handleLogout}
            style={{ backgroundColor: CARD, borderRadius: 18, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1.5, borderColor: '#EF4444' + '40' }}>
            <LogOut size={18} color="#EF4444" strokeWidth={2} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#EF4444' }}>{t('settings.logout')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDeleteAccount}
            style={{ paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            <Trash2 size={14} color={MUTED} strokeWidth={2} />
            <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: MUTED }}>{t('settings.delete_account')}</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={{ alignItems: 'center', paddingVertical: 8, gap: 4 }}>
          <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.primary }}>منجد</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: MUTED }}>v1.0.0  •  Oran, Algeria</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: MUTED, marginTop: 2 }}>{t('settings.made_with')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}