import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  TextInput, Alert, StatusBar, ActivityIndicator,
  Modal, FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import {
  ChevronLeft, MoreHorizontal, Edit3,
  User, Phone, Mail, Calendar, Globe,
  Users, Activity, Droplets, Heart, Shield,
  Pill, Lock, Check, X, Ruler, Weight,
  Cigarette, Scissors, GitBranch, FileText,
  LogOut, ChevronDown, ChevronRight, Plus,
} from 'lucide-react-native';
import { router }                from 'expo-router';
import { useAuth }               from '@/hooks/useAuth';
import {
  upsertProfile, getEmergencyContacts,
  type EmergencyContact,
}                                from '@/services/supabase';
import { useI18n } from '@/hooks/useI18n';
import { Colors }                from '@/constants/colors';
import { Fonts }                 from '@/constants/fonts';
import { rs }                    from '@/utils/responsive';

/* ── colours ────────────────────────────────────────────── */
const BG        = '#F5F5F5';
const CARD      = '#FFFFFF';
const DARK      = '#1A1A1A';
const LABEL_CLR = '#9CA3AF';
const ICON_BG   = '#EBF9F7';
const DIVIDER   = '#F0F0F0';

/* ── picker options ─────────────────────────────────────── */
const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Hook — must be called inside a component (uses useI18n)
function usePickerOptions() {
  const { t } = useI18n();
  return {
    GENDERS:       [t('gender.male'),             t('gender.female')],
    MARITAL:       [t('marital.single'),           t('marital.married'),      t('marital.divorced'),       t('marital.widowed')],
    SMOKING:       [t('smoking.no'),               t('smoking.yes'),           t('smoking.former')],
    NATIONALITIES: [t('nationality.algerian'),     t('nationality.moroccan'),  t('nationality.tunisian'),
                    t('nationality.egyptian'),     t('nationality.saudi'),     t('nationality.french'),     t('nationality.other')],
  };
}

/* ── BMI ────────────────────────────────────────────────── */
function calcBMI(h: number, w: number) {
  if (!h || !w) return { value: '—', label: '—', color: LABEL_CLR };
  const b = w / Math.pow(h / 100, 2);
  const v = b.toFixed(1);
  if (b < 18.5) return { value: v, label: 'profile.thin',  color: '#0EA5E9' };
  if (b < 25)   return { value: v, label: 'profile.normal', color: '#10B981' };
  if (b < 30)   return { value: v, label: 'profile.overweight', color: '#F59E0B' };
  return             { value: v, label: 'profile.obese',  color: '#EF4444' };
}

/* ════════════════════════════════════════════════════════
   SHARED COMPONENTS
════════════════════════════════════════════════════════ */

function IconCircle({ icon: Icon, size = 18, bg = ICON_BG, color = Colors.primary }:
  { icon: any; size?: number; bg?: string; color?: string }) {
  return (
    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size} color={color} strokeWidth={1.8} />
    </View>
  );
}

function SectionHeader({ title, icon }: { title: string; icon: any }) {
  const { isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? 'row' : 'row-reverse', justifyContent: 'flex-end', alignItems: 'center', gap: 10, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
      <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: DARK }}>{title}</Text>
      <IconCircle icon={icon} size={18} />
    </View>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: CARD, marginHorizontal: 16, borderRadius: 20, paddingHorizontal: 18, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 }}>
      {children}
    </View>
  );
}

/* ── Bottom-sheet picker modal ──────────────────────────── */
function PickerModal({ visible, title, options, selected, onSelect, onClose }:
  { visible: boolean; title: string; options: string[]; selected: string; onSelect: (v: string) => void; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} activeOpacity={1} onPress={onClose} />
      <View style={{ backgroundColor: CARD, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 40 }}>
        {/* Handle */}
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginTop: 12, marginBottom: 4 }} />
        {/* Title */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={LABEL_CLR} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={{ fontFamily: Fonts.black, fontSize: 16, color: DARK }}>{title}</Text>
          <View style={{ width: 20 }} />
        </View>
        {/* Options */}
        <FlatList
          data={options}
          keyExtractor={i => i}
          renderItem={({ item }) => {
            const isSelected = item === selected;
            return (
              <TouchableOpacity
                onPress={() => { onSelect(item); onClose(); }}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: DIVIDER, backgroundColor: isSelected ? Colors.bgMint : CARD }}
              >
                {/* Checkmark */}
                <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: isSelected ? Colors.primary : '#D1D5DB', backgroundColor: isSelected ? Colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {isSelected && <Check size={13} color="#fff" strokeWidth={3} />}
                </View>
                <Text style={{ flex: 1, fontFamily: isSelected ? Fonts.bold : Fonts.regular, fontSize: 15, color: isSelected ? Colors.primary : DARK, textAlign: 'right', marginRight: 14 }}>
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </Modal>
  );
}

/* ── Text info row ──────────────────────────────────────── */
function InfoRow({ label, value, icon, editing, onChangeText, keyboardType = 'default' }:
  { label: string; value: string; icon: any; editing?: boolean; onChangeText?: (t: string) => void; keyboardType?: any }) {
  const { isRTL } = useI18n();
  const textAlign = isRTL ? 'right' : 'left';
  return (
    <View style={{ flexDirection: isRTL ? 'row' : 'row-reverse', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
      {editing && onChangeText ? (
        <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} textAlign={textAlign}
          style={{ flex: 1, fontFamily: Fonts.semiBold, fontSize: 14, color: DARK, backgroundColor: '#F0FAF8', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: Colors.primarySoft }} />
      ) : (
        <Text style={{ flex: 1, fontFamily: Fonts.semiBold, fontSize: 14, color: value ? DARK : LABEL_CLR, textAlign }}>{value || '—'}</Text>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: isRTL ? 16 : 0, marginLeft: isRTL ? 0 : 16, flexShrink: 0 }}>
        <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: LABEL_CLR }}>{label}</Text>
        <IconCircle icon={icon} size={16} />
      </View>
    </View>
  );
}

/* ── Select row (picker) ────────────────────────────────── */
function SelectRow({ label, value, icon, options, editing, onChange }:
  { label: string; value: string; icon: any; options: string[]; editing?: boolean; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const { t, isRTL } = useI18n();
  const textAlign = isRTL ? 'right' : 'left';
  return (
    <>
      <View style={{ flexDirection: isRTL ? 'row' : 'row-reverse', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
        <TouchableOpacity
          onPress={() => editing && setOpen(true)}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}
          disabled={!editing}
        >
          <Text style={{ flex: 1, fontFamily: Fonts.semiBold, fontSize: 14, color: value ? DARK : LABEL_CLR, textAlign }}>
            {value || t('common.filter') + '...'}
          </Text>
          {editing && <ChevronDown size={16} color={Colors.primary} strokeWidth={2} />}
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: isRTL ? 16 : 0, marginLeft: isRTL ? 0 : 16, flexShrink: 0 }}>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: LABEL_CLR }}>{label}</Text>
          <IconCircle icon={icon} size={16} />
        </View>
      </View>
      <PickerModal visible={open} title={label} options={options} selected={value} onSelect={onChange} onClose={() => setOpen(false)} />
    </>
  );
}

/* ── Multiline text field ───────────────────────────────── */
function MedTextRow({ label, value, icon, editing, onChangeText }:
  { label: string; value: string; icon: any; editing?: boolean; onChangeText?: (t: string) => void }) {
  const { isRTL } = useI18n();
  const textAlign = isRTL ? 'right' : 'left';
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
      <View style={{ flexDirection: isRTL ? 'row' : 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 8, justifyContent: 'flex-end' }}>
        <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: DARK }}>{label}</Text>
        <IconCircle icon={icon} size={15} />
      </View>
      {editing && onChangeText ? (
        <TextInput value={value} onChangeText={onChangeText} multiline textAlign={textAlign}
          style={{ fontFamily: Fonts.regular, fontSize: 13, color: DARK, backgroundColor: '#F0FAF8', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: Colors.primarySoft, minHeight: 56, lineHeight: 20 }} />
      ) : (
        <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: value && value !== '—' ? DARK : LABEL_CLR, textAlign, lineHeight: 20 }}>
          {value || '—'}
        </Text>
      )}
    </View>
  );
}

/* ── Quick stat card ────────────────────────────────────── */
function StatCard({ label, value, unit, icon: Icon, color }:
  { label: string; value: string; unit: string; icon: any; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: color + '12', borderRadius: 14, padding: 12, alignItems: 'center', gap: 2 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
        <Icon size={16} color={color} strokeWidth={2} />
      </View>
      <Text style={{ fontFamily: Fonts.black, fontSize: 20, color: DARK }}>{value || '—'}</Text>
      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 10, color }}>{unit}</Text>
      <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: LABEL_CLR }}>{label}</Text>
    </View>
  );
}

/* ── Medical 2×2 grid cell ──────────────────────────────── */
function MedCell({ icon, title, value, color = Colors.primary }:
  { icon: any; title: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 }}>
      <IconCircle icon={icon} size={18} bg={color + '18'} color={color} />
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: DARK, marginBottom: 2 }}>{title}</Text>
        <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: LABEL_CLR }}>{value || '—'}</Text>
      </View>
    </View>
  );
}

/* ════════════════════════════════════════════════════════
   MAIN SCREEN
════════════════════════════════════════════════════════ */
export default function ProfileScreen() {
  const { t, isRTL } = useI18n();
  const { GENDERS, MARITAL, SMOKING, NATIONALITIES } = usePickerOptions();
  const insets = useSafeAreaInsets();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const [editing,   setEditing]   = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [draft,     setDraft]     = useState<any>({});
  const [contacts,  setContacts]  = useState<EmergencyContact[]>([]);
  const [loadingC,  setLoadingC]  = useState(true);

  /* ── Load profile into draft ── */
  useEffect(() => { if (profile) setDraft({ ...profile }); }, [profile]);

  /* ── Load emergency contacts ── */
  const loadContacts = useCallback(async () => {
    if (!user) return;
    setLoadingC(true);
    const data = await getEmergencyContacts(user.id);
    setContacts(data);
    setLoadingC(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadContacts(); }, [loadContacts]));

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: BG, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: LABEL_CLR }}>{t('common.loading')}</Text>
      </View>
    );
  }

  /* Helpers */
  const get = (k: string) => (profile as any)[k] ?? '';
  const val = (k: string) => editing ? (draft[k] ?? '') : get(k);
  const set = (k: string) => (t: string) => setDraft((p: any) => ({ ...p, [k]: t }));

  const fullName = `${get('first_name')} ${get('last_name')}`.trim() || t('home.patient');
  const initials = get('first_name')[0] ?? get('last_name')[0] ?? '؟';
  const bmi      = calcBMI(Number(get('height')), Number(get('weight')));

  const startEdit  = () => { setDraft({ ...profile }); setEditing(true); };
  const cancelEdit = () => setEditing(false);

  const saveEdit = async () => {
    if (!user) return;
    setSaving(true);
    const ok = await upsertProfile({ id: user.id, ...draft });
    setSaving(false);
    if (ok) { await refreshProfile(); setEditing(false); Alert.alert('✅ ' + t('common.done'), t('profile.save_btn')); }
    else Alert.alert(t('common.error'), t('common.retry'));
  };

  const handleLogout = () =>
    Alert.alert(t('profile.logout_btn'), t('common.confirm') + '?', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('profile.logout_btn'), style: 'destructive', onPress: async () => { await signOut(); router.replace('/(auth)/login'); } },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* ── Header ───────────────────────────────── */}
      <View style={{ paddingTop: insets.top + 8, paddingBottom: 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: BG }}>
        {editing ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={cancelEdit} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
              <X size={17} color="#EF4444" strokeWidth={2.5} />
            </TouchableOpacity>
            <TouchableOpacity onPress={saveEdit} disabled={saving} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Check size={17} color="#fff" strokeWidth={2.5} />}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
            <MoreHorizontal size={20} color={LABEL_CLR} strokeWidth={2} />
          </TouchableOpacity>
        )}

        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 17, color: DARK }}>{t('profile.title')}</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: LABEL_CLR, marginTop: 2 }}>{t('profile.subtitle')}</Text>
        </View>

        <TouchableOpacity onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
          <ChevronLeft size={20} color={DARK} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>

        {/* ── Profile hero card ────────────────────── */}
        <View style={{ backgroundColor: CARD, marginHorizontal: 16, marginBottom: 12, borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 }}>
          <View style={{ flex: 1 }}>
            {editing ? (
              <View style={{ gap: 8, marginBottom: 6 }}>
                <TextInput value={draft.first_name ?? ''} onChangeText={set('first_name')} placeholder={t('profile.first_name_ph') ?? ''}  placeholderTextColor={LABEL_CLR} textAlign="right"
                  style={{ fontFamily: Fonts.bold, fontSize: 16, color: DARK, backgroundColor: '#F0FAF8', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: Colors.primarySoft }} />
                <TextInput value={draft.last_name ?? ''} onChangeText={set('last_name')} placeholder={t('profile.last_name_ph') ?? ''}  placeholderTextColor={LABEL_CLR} textAlign="right"
                  style={{ fontFamily: Fonts.bold, fontSize: 16, color: DARK, backgroundColor: '#F0FAF8', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: Colors.primarySoft }} />
              </View>
            ) : (
              <Text style={{ fontFamily: Fonts.black, fontSize: 20, color: DARK, marginBottom: 6, textAlign: 'right' }}>{fullName}</Text>
            )}
            <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: LABEL_CLR, textAlign: 'right', marginBottom: 12 }}>
              {get('gender') || t('home.patient')}
            </Text>
            <View style={{ alignSelf: 'flex-end' }}>
              <View style={{ borderWidth: 1.5, borderColor: Colors.primarySoft, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 5, backgroundColor: '#F0FAF8' }}>
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: Colors.primary }}>{t('profile.patient_no')}: {get('patient_id')}</Text>
              </View>
            </View>
          </View>

          <View style={{ position: 'relative' }}>
            <View style={{ width: rs(110), height: rs(110), borderRadius: rs(55), backgroundColor: '#D5F1EE', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: Fonts.black, fontSize: 42, color: Colors.primaryDark }}>{initials}</Text>
            </View>
            <TouchableOpacity onPress={startEdit} style={{ position: 'absolute', bottom: 2, right: 2, width: rs(30), height: rs(30), borderRadius: rs(15), backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: CARD }}>
              <Edit3 size={13} color="#fff" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Personal info ─────────────────────────── */}
        <Card>
          <SectionHeader title={t('profile.personal')} icon={User} />
          <InfoRow    label={t('profile.phone')}         icon={Phone}    editing={editing} value={val('phone')}         onChangeText={set('phone')}         keyboardType="phone-pad" />
          <InfoRow    label={t('profile.email')}  icon={Mail}     editing={false}   value={user?.email ?? '—'} />
          <InfoRow    label={t('profile.dob')}      icon={Calendar} editing={editing} value={val('date_of_birth')} onChangeText={set('date_of_birth')} />
          <SelectRow  label={t('profile.nationality')}            icon={Globe}    options={NATIONALITIES} editing={editing} value={val('nationality')}   onChange={set('nationality')} />
          <SelectRow  label={t('profile.gender')}              icon={User}     options={GENDERS}       editing={editing} value={val('gender')}        onChange={set('gender')} />
          <InfoRow    label={t('profile.city')}            icon={Globe}    editing={editing} value={val('city')}          onChangeText={set('city')} />
          <SelectRow  label={t('profile.marital')} icon={Users}    options={MARITAL}       editing={editing} value={val('marital_status')} onChange={set('marital_status')} />
        </Card>

        {/* ── Medical summary ───────────────────────── */}
        <Card>
          <SectionHeader title={t('profile.medical')} icon={Activity} />

          {/* Height / Weight / BMI stats */}
          <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
            {editing ? (
              <>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: LABEL_CLR, textAlign: 'center', marginBottom: 6 }}>{t('profile.height')} (cm)</Text>
                  <TextInput value={String(draft.height ?? '')} onChangeText={t => setDraft((p: any) => ({ ...p, height: parseInt(t) || 0 }))} keyboardType="numeric" placeholder="175" textAlign="center"
                    style={{ backgroundColor: '#F0FAF8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 10, fontFamily: Fonts.black, fontSize: 18, color: DARK, borderWidth: 1, borderColor: Colors.primarySoft }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: LABEL_CLR, textAlign: 'center', marginBottom: 6 }}>{t('profile.weight')} (kg)</Text>
                  <TextInput value={String(draft.weight ?? '')} onChangeText={t => setDraft((p: any) => ({ ...p, weight: parseFloat(t) || 0 }))} keyboardType="numeric" placeholder="70" textAlign="center"
                    style={{ backgroundColor: '#F0FAF8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 10, fontFamily: Fonts.black, fontSize: 18, color: DARK, borderWidth: 1, borderColor: Colors.primarySoft }} />
                </View>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: LABEL_CLR, marginBottom: 6 }}>{t('profile.bmi')}</Text>
                  {(() => { const b = calcBMI(Number(draft.height), Number(draft.weight)); return (
                    <>
                      <Text style={{ fontFamily: Fonts.black, fontSize: 22, color: b.color }}>{b.value}</Text>
                      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 10, color: b.color }}>{t(b.label)}</Text>
                    </>
                  ); })()}
                </View>
              </>
            ) : (
              <>
                <StatCard label={t('profile.height')}      value={String(get('height') || '—')} unit={t('profile.height_unit') ?? 'cm'}       icon={Ruler}    color="#6366F1" />
                <StatCard label={t('profile.weight')}      value={String(get('weight') || '—')} unit={t('profile.weight_unit') ?? 'kg'}       icon={Weight}   color={Colors.primary} />
                <StatCard label={t('profile.bmi')} value={bmi.value} unit={t(bmi.label)} icon={Activity} color={bmi.color} />
              </>
            )}
          </View>

          {/* Quick 2×2 grid (view only — shows current values) */}
          {!editing && (
            <View style={{ borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
              <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: DIVIDER }}>
                <View style={{ flex: 1, borderRightWidth: 1, borderRightColor: DIVIDER, paddingRight: 12 }}>
                  <MedCell icon={Heart}    title={t('profile.chronic')}  value={get('chronic_conditions')}  color="#EF4444" />
                </View>
                <View style={{ flex: 1, paddingLeft: 12 }}>
                  <MedCell icon={Droplets} title={t('profile.blood_type')}        value={get('blood_type')}           color={Colors.primary} />
                </View>
              </View>
              <View style={{ flexDirection: 'row' }}>
                <View style={{ flex: 1, borderRightWidth: 1, borderRightColor: DIVIDER, paddingRight: 12 }}>
                  <MedCell icon={Shield}   title={t('profile.allergies')}           value={get('allergies')}            color="#F59E0B" />
                </View>
                <View style={{ flex: 1, paddingLeft: 12 }}>
                  <MedCell icon={Pill}     title={t('profile.medications')}    value={get('current_medications')} color="#8B5CF6" />
                </View>
              </View>
            </View>
          )}

          {/* Detailed editable fields */}
          <SelectRow  label={t('profile.blood_type')}          icon={Droplets}  options={BLOOD_TYPES} editing={editing} value={val('blood_type')}           onChange={set('blood_type')} />
          <MedTextRow label={t('profile.chronic')}      icon={Heart}     editing={editing}     value={val('chronic_conditions')}   onChangeText={set('chronic_conditions')} />
          <MedTextRow label={t('profile.allergies')}             icon={Shield}    editing={editing}     value={val('allergies')}             onChangeText={set('allergies')} />
          <MedTextRow label={t('profile.medications')}      icon={Pill}      editing={editing}     value={val('current_medications')}  onChangeText={set('current_medications')} />
          <SelectRow  label={t('profile.smoking')}              icon={Cigarette} options={SMOKING}     editing={editing} value={val('smoking_status')}        onChange={set('smoking_status')} />
          <MedTextRow label={t('profile.surgeries')}  icon={Scissors}  editing={editing}     value={val('past_surgeries')}        onChangeText={set('past_surgeries')} />
          <MedTextRow label={t('profile.family_hist')} icon={GitBranch} editing={editing} value={val('family_history')}        onChangeText={set('family_history')} />
          <MedTextRow label={t('profile.notes')}         icon={FileText}  editing={editing}     value={val('medical_notes')}         onChangeText={set('medical_notes')} />
        </Card>

        {/* ── Edit / Save button ───────────────────── */}
        {!editing ? (
          <TouchableOpacity onPress={startEdit}
            style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}>
            <Edit3 size={16} color="#fff" strokeWidth={2} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#fff' }}>{t('profile.edit_btn')}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={saveEdit} disabled={saving}
            style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            {saving ? <ActivityIndicator color="#fff" /> : <>
              <Check size={16} color="#fff" strokeWidth={2.5} />
              <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#fff' }}>{t('profile.save_btn')}</Text>
            </>}
          </TouchableOpacity>
        )}

        {/* ── Emergency contacts ────────────────────── */}
        <Card>
          <SectionHeader title={t('profile.contacts')} icon={Phone} />

          {loadingC ? (
            <ActivityIndicator color={Colors.primary} style={{ paddingVertical: 16 }} />
          ) : contacts.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 16, gap: 8 }}>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: LABEL_CLR, textAlign: 'center' }}>
                {t('emergency.no_contacts')}
              </Text>
            </View>
          ) : (
            contacts.map((c, i) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: i < contacts.length - 1 ? 1 : 0, borderBottomColor: DIVIDER }}>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: DARK }}>{c.name}</Text>
                  {c.relation ? <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: LABEL_CLR, marginTop: 2 }}>{c.relation}</Text> : null}
                  {c.phone ? <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: Colors.primary, marginTop: 2 }}>{c.phone}</Text> : null}
                </View>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: ICON_BG, alignItems: 'center', justifyContent: 'center', marginLeft: 12 }}>
                  <User size={18} color={Colors.primary} strokeWidth={1.8} />
                </View>
              </View>
            ))
          )}

          {/* Manage contacts button */}
          <TouchableOpacity
            onPress={() => router.push('/(patient)/emergency')}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderTopWidth: contacts.length > 0 ? 1 : 0, borderTopColor: DIVIDER }}
          >
            <Plus size={15} color={Colors.primary} strokeWidth={2.5} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.primary }}>
              {contacts.length === 0 ? t('profile.add_contact') : t('profile.manage_contacts')}
            </Text>
            <ChevronRight size={15} color={Colors.primary} strokeWidth={2} />
          </TouchableOpacity>
        </Card>

        {/* ── Logout ──────────────────────────────── */}
        <TouchableOpacity onPress={handleLogout}
          style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: '#FEE2E2', borderRadius: 16, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          <LogOut size={16} color="#EF4444" strokeWidth={2} />
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 15, color: '#EF4444' }}>{t('profile.logout_btn')}</Text>
        </TouchableOpacity>

        {/* ── Privacy footer ───────────────────────── */}
        <View style={{ marginHorizontal: 16, backgroundColor: '#FAFAFA', borderRadius: 16, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderColor: '#EFEFEF' }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: ICON_BG, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Lock size={20} color={Colors.primary} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: DARK, marginBottom: 4 }}>{t('profile.privacy')}</Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: LABEL_CLR, lineHeight: 18, textAlign: 'right' }}>
              {t('profile.privacy_sub')}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}