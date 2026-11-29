import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  Linking, Animated, Alert, TextInput,
  Modal, ActivityIndicator, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft, Phone, MapPin, Clock,
  Bell, Shield, Plus,
  Trash2, X, Check, User, AlertTriangle,
  Navigation, Send, ChevronRight,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import {
  getEmergencyContacts, addEmergencyContact,
  deleteEmergencyContact, type EmergencyContact,
} from '@/services/supabase';
import { useI18n } from '@/hooks/useI18n';
import { Colors } from '@/constants/colors';
import { Fonts }  from '@/constants/fonts';
import { rs }     from '@/utils/responsive';

/* ── helpers ── */
function nowLabel() {
  const d = new Date();
  return d.toLocaleDateString('ar-DZ', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    + '  ' + d.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' });
}

function mapsLink(lat: number, lng: number) {
  return `https://maps.google.com/?q=${lat},${lng}`;
}

function buildSosMessage(name: string, lat: number | null, lng: number | null) {
  const time = nowLabel();
  const loc  = lat && lng
    ? `\nالموقع: ${mapsLink(lat, lng)}`
    : '\n(الموقع غير متاح)';
  return `🆘 نداء استغاثة من ${name}\n${time}${loc}\nيرجى التواصل فوراً!`;
}

const INFO_ITEMS = [
  { Icon: Bell,   label: 'تنبيه فوري',     sub: 'إشعار لجميع جهات الاتصال' },
  { Icon: Clock,  label: 'الوقت والتاريخ', sub: 'وقت إرسال طلب المساعدة'   },
  { Icon: MapPin, label: 'موقعك الحالي',   sub: 'الموقع المباشر على الخريطة' },
];

/* ═══════════════════════════════
   SOS COUNTDOWN MODAL
═══════════════════════════════ */
function SosCountdownModal({ visible, onConfirm, onCancel }: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [count, setCount] = useState(5);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) { setCount(5); return; }
    setCount(5);

    // Pulse each second
    const pulse = () =>
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.15, duration: 180, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1,    duration: 180, useNativeDriver: true }),
      ]).start();

    timerRef.current = setInterval(() => {
      pulse();
      setCount(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          onConfirm();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 28, padding: 32, alignItems: 'center', width: '100%' }}>
          <View style={{ width: rs(60), height: rs(60), borderRadius: rs(30), backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
            <AlertTriangle size={28} color="#DC2626" strokeWidth={2} />
          </View>
          <Text style={{ fontFamily: Fonts.black, fontSize: 20, color: '#000', textAlign: 'center', marginBottom: 8 }}>
            إرسال نداء الاستغاثة
          </Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: 28 }}>
            سيتم إرسال رسالة طارئة مع موقعك لجميع جهات الاتصال الطارئة
          </Text>

          {/* Countdown circle */}
          <Animated.View style={{
            width: rs(90), height: rs(90), borderRadius: rs(45),
            backgroundColor: '#DC2626',
            alignItems: 'center', justifyContent: 'center',
            marginBottom: 28,
            shadowColor: '#DC2626', shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.4, shadowRadius: 14, elevation: 10,
            transform: [{ scale: scaleAnim }],
          }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 38, color: '#fff' }}>{count}</Text>
          </Animated.View>

          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: Colors.textMuted, textAlign: 'center', marginBottom: 20 }}>
            سيُرسل تلقائياً بعد {count} ثوانٍ
          </Text>

          <TouchableOpacity onPress={onCancel}
            style={{ width: '100%', paddingVertical: 15, borderRadius: 16, borderWidth: 2, borderColor: '#E5E7EB', alignItems: 'center' }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: Colors.textMuted }}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/* ═══════════════════════════════
   SOS SENT CONFIRMATION MODAL
═══════════════════════════════ */
function SosSentModal({ visible, sentCount, onClose }: {
  visible: boolean; sentCount: number; onClose: () => void;
}) {
  const check = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(check, { toValue: 1, useNativeDriver: true, tension: 80, friction: 8 }).start();
    } else {
      check.setValue(0);
    }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 28, padding: 32, alignItems: 'center', width: '100%' }}>
          <Animated.View style={{
            width: rs(72), height: rs(72), borderRadius: rs(36), backgroundColor: '#22C55E',
            alignItems: 'center', justifyContent: 'center', marginBottom: 20,
            transform: [{ scale: check }],
          }}>
            <Check size={34} color="#fff" strokeWidth={3} />
          </Animated.View>
          <Text style={{ fontFamily: Fonts.black, fontSize: 20, color: '#000', textAlign: 'center', marginBottom: 8 }}>
            تم إرسال نداء الاستغاثة
          </Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: 28 }}>
            {sentCount > 0
              ? `تم إرسال رسالة طارئة إلى ${sentCount} جهة اتصال مع موقعك الحالي`
              : 'تم الاتصال بالطوارئ 14'}
          </Text>
          <TouchableOpacity onPress={onClose}
            style={{ width: '100%', paddingVertical: 15, borderRadius: 16, backgroundColor: Colors.primary, alignItems: 'center' }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#fff' }}>حسناً</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/* ═══════════════════════════════
   COUNTRY CODES DATA
═══════════════════════════════ */
const COUNTRIES = [
  { code: '+213', flag: '🇩🇿', name: 'الجزائر',      short: 'DZ' },
  { code: '+212', flag: '🇲🇦', name: 'المغرب',       short: 'MA' },
  { code: '+216', flag: '🇹🇳', name: 'تونس',         short: 'TN' },
  { code: '+218', flag: '🇱🇾', name: 'ليبيا',        short: 'LY' },
  { code: '+20',  flag: '🇪🇬', name: 'مصر',          short: 'EG' },
  { code: '+966', flag: '🇸🇦', name: 'السعودية',     short: 'SA' },
  { code: '+971', flag: '🇦🇪', name: 'الإمارات',     short: 'AE' },
  { code: '+974', flag: '🇶🇦', name: 'قطر',          short: 'QA' },
  { code: '+965', flag: '🇰🇼', name: 'الكويت',       short: 'KW' },
  { code: '+962', flag: '🇯🇴', name: 'الأردن',       short: 'JO' },
  { code: '+961', flag: '🇱🇧', name: 'لبنان',        short: 'LB' },
  { code: '+963', flag: '🇸🇾', name: 'سوريا',        short: 'SY' },
  { code: '+964', flag: '🇮🇶', name: 'العراق',       short: 'IQ' },
  { code: '+33',  flag: '🇫🇷', name: 'فرنسا',        short: 'FR' },
  { code: '+44',  flag: '🇬🇧', name: 'المملكة المتحدة', short: 'GB' },
  { code: '+1',   flag: '🇺🇸', name: 'الولايات المتحدة', short: 'US' },
  { code: '+49',  flag: '🇩🇪', name: 'ألمانيا',      short: 'DE' },
  { code: '+34',  flag: '🇪🇸', name: 'إسبانيا',      short: 'ES' },
  { code: '+39',  flag: '🇮🇹', name: 'إيطاليا',      short: 'IT' },
  { code: '+7',   flag: '🇷🇺', name: 'روسيا',        short: 'RU' },
];

/* ── Country Picker Modal ── */
function CountryPickerModal({ visible, selected, onSelect, onClose }: {
  visible: boolean;
  selected: typeof COUNTRIES[0];
  onSelect: (c: typeof COUNTRIES[0]) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const filtered = COUNTRIES.filter(c =>
    c.name.includes(search) || c.code.includes(search) || c.short.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '75%' }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 }}>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={Colors.textMuted} strokeWidth={2} />
            </TouchableOpacity>
            <Text style={{ fontFamily: Fonts.black, fontSize: 16, color: '#000' }}>اختر رمز البلد</Text>
            <View style={{ width: 20 }} />
          </View>
          {/* Search */}
          <View style={{ marginHorizontal: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 12, paddingHorizontal: 12, gap: 8 }}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="ابحث..."
              placeholderTextColor={Colors.textMuted}
              textAlign="right"
              style={{ flex: 1, fontFamily: Fonts.regular, fontSize: 14, color: '#000', paddingVertical: 10 }}
            />
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
            {filtered.map(c => (
              <TouchableOpacity key={c.short} onPress={() => { onSelect(c); onClose(); }}
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                  paddingHorizontal: 20, paddingVertical: 13,
                  backgroundColor: selected.short === c.short ? Colors.bgMint : 'transparent',
                  borderBottomWidth: 1, borderBottomColor: '#F9FAFB',
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {selected.short === c.short && (
                    <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={11} color="#fff" strokeWidth={3} />
                    </View>
                  )}
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.primary }}>{c.code}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: '#1F2937' }}>{c.name}</Text>
                  <Text style={{ fontSize: 24 }}>{c.flag}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* ═══════════════════════════════
   RELATION PICKER MODAL
═══════════════════════════════ */
const PRESET_RELATIONS = ['أب', 'أم', 'أخ', 'أخت', 'زوج', 'زوجة', 'ابن', 'ابنة', 'صديق', 'طبيب', 'زميل', 'جار', 'أخرى'];

function RelationPickerModal({ visible, selected, onSelect, onClose }: {
  visible: boolean;
  selected: string;
  onSelect: (r: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '65%' }}>
          {/* Handle */}
          <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB' }} />
          </View>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 }}>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={Colors.textMuted} strokeWidth={2} />
            </TouchableOpacity>
            <Text style={{ fontFamily: Fonts.black, fontSize: 16, color: '#000' }}>صلة القرابة</Text>
            <View style={{ width: 20 }} />
          </View>
          {/* List */}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
            {PRESET_RELATIONS.map((r, i) => {
              const active = selected === r;
              const isLast = i === PRESET_RELATIONS.length - 1;
              return (
                <TouchableOpacity key={r} onPress={() => { onSelect(r); onClose(); }}
                  activeOpacity={0.7}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                    paddingHorizontal: 22, paddingVertical: 16,
                    borderBottomWidth: isLast ? 0 : 1, borderBottomColor: '#F3F4F6',
                    backgroundColor: active ? Colors.bgMint : 'transparent',
                  }}>
                  {/* Left: check circle */}
                  <View style={{
                    width: 24, height: 24, borderRadius: 12,
                    borderWidth: 2,
                    borderColor: active ? Colors.primary : '#D1D5DB',
                    backgroundColor: active ? Colors.primary : 'transparent',
                    alignItems: 'center', justifyContent: 'center',
                  }}>
                    {active && <Check size={13} color="#fff" strokeWidth={3} />}
                  </View>
                  {/* Right: label */}
                  <Text style={{ fontFamily: active ? Fonts.bold : Fonts.regular, fontSize: 16, color: active ? Colors.primary : '#1F2937' }}>
                    {r}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* ═══════════════════════════════
   ADD / EDIT CONTACT MODAL
═══════════════════════════════ */
function AddModal({ visible, onClose, onSave, initial }: {
  visible: boolean; onClose: () => void;
  onSave: (c: { name: string; phone: string; relation: string }) => Promise<void>;
  initial?: { name: string; phone: string; relation: string } | null;
}) {
  const { t } = useI18n();
  const [name,           setName]           = useState('');
  const [localPhone,     setLocalPhone]     = useState('');
  const [relationPick,   setRelationPick]   = useState('');
  const [customRel,      setCustomRel]      = useState('');
  const [saving,         setSaving]         = useState(false);
  const [country,        setCountry]        = useState(COUNTRIES[0]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showRelPicker,  setShowRelPicker]  = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (initial) {
      setName(initial.name);
      const matched = COUNTRIES.find(c => initial.phone.startsWith(c.code));
      if (matched) { setCountry(matched); setLocalPhone(initial.phone.slice(matched.code.length)); }
      else { setLocalPhone(initial.phone); }
      if (PRESET_RELATIONS.includes(initial.relation)) { setRelationPick(initial.relation); setCustomRel(''); }
      else { setRelationPick('أخرى'); setCustomRel(initial.relation); }
    } else {
      setName(''); setLocalPhone(''); setRelationPick(''); setCustomRel(''); setCountry(COUNTRIES[0]);
    }
  }, [visible, initial]);

  const finalRelation = relationPick === 'أخرى' ? customRel.trim() : relationPick;
  const fullPhone = `${country.code}${localPhone.replace(/^0+/, '')}`;

  const handleSave = async () => {
    if (!name.trim())       { Alert.alert('تنبيه', 'يرجى إدخال الاسم'); return; }
    if (!localPhone.trim()) { Alert.alert('تنبيه', 'يرجى إدخال رقم الهاتف'); return; }
    setSaving(true);
    await onSave({ name: name.trim(), phone: fullPhone, relation: finalRelation });
    setSaving(false);
    onClose();
  };

  const relationLabel = relationPick
    ? (relationPick === 'أخرى' ? (customRel || 'أخرى') : relationPick)
    : 'اختر صلة القرابة';
  const relationChosen = !!relationPick;

  return (
    <>
      <Modal visible={visible} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 32 }}>

            {/* Handle */}
            <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB' }} />
            </View>

            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }}>
              <TouchableOpacity onPress={onClose}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' }}>
                <X size={18} color={Colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
              <Text style={{ fontFamily: Fonts.black, fontSize: 17, color: '#000' }}>
                {initial ? 'تعديل جهة الاتصال' : t('emergency.add_contact')}
              </Text>
              <View style={{ width: 36 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">

              {/* Name */}
              <View style={{ marginBottom: 18 }}>
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#374151', textAlign: 'right', marginBottom: 8 }}>الاسم الكامل</Text>
                <TextInput
                  value={name} onChangeText={setName}
                  placeholder="محمد بن علي"
                  placeholderTextColor={Colors.textMuted}
                  textAlign="right"
                  style={{ backgroundColor: '#F9FAFB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontFamily: Fonts.regular, fontSize: 15, color: '#000', borderWidth: 1.5, borderColor: '#E5E7EB' }}
                />
              </View>

              {/* Phone */}
              <View style={{ marginBottom: 18 }}>
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#374151', textAlign: 'right', marginBottom: 8 }}>رقم الهاتف</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TextInput
                    value={localPhone} onChangeText={setLocalPhone}
                    placeholder="555 123 456"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="phone-pad"
                    textAlign="right"
                    style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontFamily: Fonts.regular, fontSize: 15, color: '#000', borderWidth: 1.5, borderColor: '#E5E7EB' }}
                  />
                  <TouchableOpacity onPress={() => setShowCountryPicker(true)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F9FAFB', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14, borderWidth: 1.5, borderColor: '#E5E7EB' }}>
                    <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.primary }}>{country.code}</Text>
                    <Text style={{ fontSize: 20 }}>{country.flag}</Text>
                  </TouchableOpacity>
                </View>
                {localPhone.length > 0 && (
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted, textAlign: 'right', marginTop: 6 }}>
                    الرقم الكامل: {fullPhone}
                  </Text>
                )}
              </View>

              {/* Relation — tappable field that opens picker */}
              <View style={{ marginBottom: 24 }}>
                <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#374151', textAlign: 'right', marginBottom: 8 }}>صلة القرابة</Text>
                <TouchableOpacity onPress={() => setShowRelPicker(true)} activeOpacity={0.7}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                    backgroundColor: '#F9FAFB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 16,
                    borderWidth: 1.5, borderColor: relationChosen ? Colors.primary : '#E5E7EB',
                  }}>
                  <ChevronRight size={18} color={relationChosen ? Colors.primary : '#9CA3AF'} strokeWidth={2} />
                  <Text style={{ fontFamily: relationChosen ? Fonts.bold : Fonts.regular, fontSize: 15, color: relationChosen ? Colors.primary : Colors.textMuted }}>
                    {relationLabel}
                  </Text>
                </TouchableOpacity>

                {/* Custom input shown only when أخرى is selected */}
                {relationPick === 'أخرى' && (
                  <TextInput
                    value={customRel}
                    onChangeText={setCustomRel}
                    placeholder="اكتب صلة القرابة..."
                    placeholderTextColor={Colors.textMuted}
                    textAlign="right"
                    autoFocus
                    style={{ marginTop: 10, backgroundColor: '#F9FAFB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontFamily: Fonts.regular, fontSize: 15, color: '#000', borderWidth: 1.5, borderColor: Colors.primary }}
                  />
                )}
              </View>

              {/* Save */}
              <TouchableOpacity onPress={handleSave} disabled={saving}
                style={{ backgroundColor: Colors.primary, borderRadius: 16, height: rs(54), alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6 }}>
                {saving
                  ? <ActivityIndicator color="#fff" />
                  : <><Check size={18} color="#fff" strokeWidth={2.5} /><Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#fff' }}>{initial ? 'حفظ التعديلات' : 'حفظ جهة الاتصال'}</Text></>
                }
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <CountryPickerModal
        visible={showCountryPicker}
        selected={country}
        onSelect={setCountry}
        onClose={() => setShowCountryPicker(false)}
      />

      <RelationPickerModal
        visible={showRelPicker}
        selected={relationPick}
        onSelect={setRelationPick}
        onClose={() => setShowRelPicker(false)}
      />
    </>
  );
}

/* ════════════════════════════════════════════════════
   MAIN SCREEN
════════════════════════════════════════════════════ */
export default function EmergencyScreen() {
  const { t } = useI18n();
  const { user } = useAuth();
  const pulse = useRef(new Animated.Value(1)).current;

  const [contacts,       setContacts]       = useState<EmergencyContact[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [showModal,      setShowModal]      = useState(false);
  const [editingContact, setEditingContact] = useState<EmergencyContact | null>(null);
  const [showCountdown,  setShowCountdown]  = useState(false);
  const [showSent,       setShowSent]       = useState(false);
  const [sentCount,      setSentCount]      = useState(0);
  const [location,       setLocation]       = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus,      setLocStatus]      = useState<'idle' | 'fetching' | 'ok' | 'denied'>('idle');

  /* ── Pulse animation ── */
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.07, duration: 1300, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1,    duration: 1300, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  /* ── Get location on mount ── */
  useEffect(() => {
    (async () => {
      setLocStatus('fetching');
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLocStatus('denied'); return; }
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocStatus('ok');
      } catch {
        setLocStatus('denied');
      }
    })();
  }, []);

  /* ── Load contacts ── */
  const loadContacts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const data = await getEmergencyContacts(user.id);
    setContacts(data);
    setLoading(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadContacts(); }, [loadContacts]));

  /* ── Trigger SOS: show countdown first ── */
  const triggerSos = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setShowCountdown(true);
  };

  /* ── Confirmed SOS: send SMS + call 14 ── */
  const confirmSos = useCallback(async () => {
    setShowCountdown(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    const userName = user?.user_metadata?.name ?? user?.email ?? 'مستخدم';
    const msg = buildSosMessage(userName, location?.lat ?? null, location?.lng ?? null);

    let sent = 0;

    // Send via native SMS app using sms: URI scheme
    // Android supports multiple recipients with ; separator, iOS with ,
    if (contacts.length > 0) {
      const phones = contacts.map(c => c.phone).filter(Boolean);
      const separator = Platform.OS === 'ios' ? ',' : ';';
      const recipients = phones.join(separator);
      const encoded = encodeURIComponent(msg);
      // iOS: sms:num1,num2?&body=msg  Android: sms:num1;num2?body=msg
      const smsUrl = Platform.OS === 'ios'
        ? `sms:${recipients}&body=${encoded}`
        : `sms:${recipients}?body=${encoded}`;

      const canSms = await Linking.canOpenURL(`sms:${phones[0]}`);
      if (canSms) {
        await Linking.openURL(smsUrl);
        sent = phones.length;
      } else {
        // Fallback: WhatsApp for first contact
        const waUrl = `whatsapp://send?phone=${phones[0]}&text=${encoded}`;
        if (await Linking.canOpenURL(waUrl)) {
          await Linking.openURL(waUrl);
          sent = 1;
        }
      }
    }

    // Call emergency number
    const callUrl = 'tel:14';
    const canCall = await Linking.canOpenURL(callUrl);
    if (canCall) Linking.openURL(callUrl);

    setSentCount(sent);
    setShowSent(true);
  }, [contacts, location, user]);

  /* ── Call single contact ── */
  const callContact = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  /* ── WhatsApp single contact ── */
  const waContact = async (contact: EmergencyContact) => {
    const userName = user?.user_metadata?.name ?? user?.email ?? 'مستخدم';
    const msg = buildSosMessage(userName, location?.lat ?? null, location?.lng ?? null);
    const encoded = encodeURIComponent(msg);
    const url = `whatsapp://send?phone=${contact.phone}&text=${encoded}`;
    const ok = await Linking.canOpenURL(url);
    if (ok) Linking.openURL(url);
    else Alert.alert('تنبيه', 'واتساب غير مثبت على هذا الجهاز');
  };

  /* ── Add or update contact ── */
  const handleSaveContact = async (contact: { name: string; phone: string; relation: string }) => {
    if (!user) return;
    if (editingContact) {
      await deleteEmergencyContact(editingContact.id);
      await addEmergencyContact(user.id, { ...contact, is_primary: editingContact.is_primary ?? false });
    } else {
      await addEmergencyContact(user.id, { ...contact, is_primary: contacts.length === 0 });
    }
    setEditingContact(null);
    loadContacts();
  };

  /* ── Delete contact ── */
  const handleDelete = (id: string, name: string) => {
    Alert.alert(t('common.delete'), `${name}?`, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => {
        await deleteEmergencyContact(id);
        loadContacts();
      }},
    ]);
  };

  /* ── Location pill label ── */
  const locLabel = locStatus === 'fetching' ? 'جاري تحديد موقعك...'
    : locStatus === 'ok' && location ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
    : locStatus === 'denied' ? 'تعذّر الوصول للموقع'
    : 'الموقع غير محدد';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }} edges={['top', 'bottom']}>

      {/* ── Header ── */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 }}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft size={24} color={Colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 20, color: '#000000' }}>{t('emergency.title')}</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, marginTop: 1 }}>{t('emergency.subtitle')}</Text>
        </View>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

        {/* ── SOS Hero ── */}
        <View style={{ alignItems: 'center', paddingVertical: 20 }}>
          <Animated.View style={{
            width: rs(270), height: rs(270), borderRadius: rs(135),
            backgroundColor: 'rgba(220,38,38,0.05)',
            alignItems: 'center', justifyContent: 'center',
            transform: [{ scale: pulse }],
          }}>
            <View style={{ width: rs(215), height: rs(215), borderRadius: rs(108), backgroundColor: 'rgba(220,38,38,0.08)', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: rs(172), height: rs(172), borderRadius: rs(86), backgroundColor: 'rgba(220,38,38,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                <TouchableOpacity onPress={triggerSos} activeOpacity={0.88}>
                  <LinearGradient
                    colors={['#FF7575', '#DC2626']}
                    start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }}
                    style={{
                      width: rs(148), height: rs(148), borderRadius: rs(74),
                      alignItems: 'center', justifyContent: 'center',
                      shadowColor: '#DC2626', shadowOffset: { width: 0, height: 8 },
                      shadowOpacity: 0.45, shadowRadius: 20, elevation: 14,
                    }}
                  >
                    <Text style={{ fontFamily: Fonts.black, fontSize: 38, color: '#FFFFFF', letterSpacing: 3 }}>SOS</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>

          <Text style={{ fontFamily: Fonts.black, fontSize: 22, color: '#000000', textAlign: 'center', marginTop: 20, marginBottom: 8 }}>
            {t('emergency.sos_label')}
          </Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted, textAlign: 'center', lineHeight: 22, paddingHorizontal: 36 }}>
            سيتم إرسال تنبيه فوري إلى جهات الاتصال الخاصة بك{'\n'}مع موقعك الحالي
          </Text>
        </View>

        {/* ── Live location pill ── */}
        <View style={{ alignItems: 'center', marginBottom: 20 }}>
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 7,
            backgroundColor: locStatus === 'ok' ? '#DCFCE7' : locStatus === 'denied' ? '#FEE2E2' : '#F3F4F6',
            borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7,
          }}>
            {locStatus === 'fetching'
              ? <ActivityIndicator size="small" color={Colors.textMuted} />
              : <Navigation size={13} color={locStatus === 'ok' ? '#16A34A' : locStatus === 'denied' ? '#DC2626' : Colors.textMuted} strokeWidth={2} />}
            <Text style={{
              fontFamily: Fonts.semiBold, fontSize: 12,
              color: locStatus === 'ok' ? '#16A34A' : locStatus === 'denied' ? '#DC2626' : Colors.textMuted,
            }}>{locLabel}</Text>
            {locStatus === 'ok' && location && (
              <TouchableOpacity onPress={() => Linking.openURL(mapsLink(location.lat, location.lng))}>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 11, color: Colors.primary }}>عرض</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── Info card ── */}
        <Card style={{ marginBottom: 14 }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: '#000000', textAlign: 'center', marginBottom: 20 }}>سيتم مشاركة المعلومات التالية</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {INFO_ITEMS.map(({ Icon, label, sub }) => (
              <View key={label} style={{ alignItems: 'center', flex: 1 }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                  <Icon size={22} color={Colors.primary} strokeWidth={1.8} />
                </View>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 12, color: '#000000', textAlign: 'center' }}>{label}</Text>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: Colors.textMuted, textAlign: 'center', marginTop: 2, lineHeight: 16 }}>{sub}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* ── Emergency contacts card ── */}
        <Card style={{ marginBottom: 14, padding: 0, overflow: 'hidden' }}>
          {/* Card header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: contacts.length > 0 || loading ? 1 : 0, borderBottomColor: '#F3F4F6' }}>
            <TouchableOpacity onPress={() => { setEditingContact(null); setShowModal(true); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.bgMint, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 }}>
              <Plus size={14} color={Colors.primary} strokeWidth={2.5} />
              <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.primary }}>إضافة</Text>
            </TouchableOpacity>
            <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: '#000' }}>{t('emergency.contacts_title')}</Text>
          </View>

          {loading ? (
            <ActivityIndicator color={Colors.primary} style={{ paddingVertical: 30 }} />
          ) : contacts.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24, gap: 10 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' }}>
                <User size={28} color="#D1D5DB" strokeWidth={1.5} />
              </View>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#374151' }}>لا توجد جهات اتصال طارئة</Text>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: 'center', lineHeight: 20 }}>
                أضف أشخاصاً موثوقين ليصلهم نداء الاستغاثة فوراً
              </Text>
            </View>
          ) : (
            contacts.map(({ id, name, relation, phone, is_primary, user_id }, i) => {
              const initials = name.trim().split(' ').filter(Boolean).map((w:string) => w[0]).slice(0, 2).join('');
              const matchedCountry = COUNTRIES.find(c => phone?.startsWith(c.code));
              const flag = matchedCountry?.flag ?? '';
              // Cycle avatar tint colors
              const tints = [Colors.primary, '#8B5CF6', '#F97316', '#EC4899', '#0EA5E9'];
              const tint  = tints[i % tints.length];

              return (
                <View key={id} style={{ borderTopWidth: i > 0 ? 1 : 0, borderTopColor: '#F9FAFB' }}>
                  {/* Contact row */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, gap: 12 }}>
                    {/* Avatar */}
                    <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: tint + '18', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: tint + '35' }}>
                      <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: tint }}>{initials || '؟'}</Text>
                    </View>

                    {/* Info */}
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {is_primary && (
                          <View style={{ backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontFamily: Fonts.bold, fontSize: 10, color: '#D97706' }}>رئيسي</Text>
                          </View>
                        )}
                        <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: '#000' }}>{name}</Text>
                      </View>
                      {relation ? <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted, marginTop: 1 }}>{relation}</Text> : null}
                      {phone ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: '#4B5563' }}>{phone}</Text>
                          {flag ? <Text style={{ fontSize: 13 }}>{flag}</Text> : null}
                        </View>
                      ) : null}
                    </View>

                    {/* Quick call */}
                    <TouchableOpacity onPress={() => callContact(phone)}
                      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4 }}>
                      <Phone size={16} color="#fff" strokeWidth={2} fill="#fff" />
                    </TouchableOpacity>
                  </View>

                  {/* Action strip */}
                  <View style={{ flexDirection: 'row', marginHorizontal: 18, marginBottom: 14, gap: 8 }}>
                    {/* Edit */}
                    <TouchableOpacity
                      onPress={() => { setEditingContact({ id, name, relation, phone, is_primary, user_id }); setShowModal(true); }}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 12, backgroundColor: '#F3F4F6' }}>
                      <Text style={{ fontSize: 13 }}>✏️</Text>
                      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#374151' }}>تعديل</Text>
                    </TouchableOpacity>

                    {/* WhatsApp */}
                    <TouchableOpacity
                      onPress={() => waContact({ id, name, relation, phone, is_primary, user_id })}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 12, backgroundColor: '#DCFCE7' }}>
                      <Send size={13} color="#16A34A" strokeWidth={2} />
                      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#16A34A' }}>واتساب</Text>
                    </TouchableOpacity>

                    {/* Delete */}
                    <TouchableOpacity
                      onPress={() => handleDelete(id, name)}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 12, backgroundColor: '#FEE2E2' }}>
                      <Trash2 size={13} color="#DC2626" strokeWidth={2} />
                      <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#DC2626' }}>حذف</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </Card>

        {/* ── Quick call card ── */}
        <Card style={{ marginBottom: 14 }}>
          <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: '#000000', textAlign: 'right', marginBottom: 14 }}>
            أرقام الطوارئ
          </Text>
          {[
            { label: 'إسعاف',          number: '14',   color: '#DC2626' },
            { label: 'حماية مدنية',    number: '1021', color: '#F97316' },
            { label: 'شرطة',            number: '17',   color: '#2563EB' },
            { label: 'درك وطني',        number: '1055', color: '#7C3AED' },
          ].map(({ label, number, color }) => (
            <TouchableOpacity key={number} onPress={() => Linking.openURL(`tel:${number}`)}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color + '18', alignItems: 'center', justifyContent: 'center' }}>
                  <Phone size={16} color={color} strokeWidth={2} />
                </View>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color }}>{number}</Text>
              </View>
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: 14, color: '#374151' }}>{label}</Text>
            </TouchableOpacity>
          ))}
        </Card>

        {/* ── Safety card ── */}
        <View style={{ marginHorizontal: 20, backgroundColor: Colors.bgMint, borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(56,199,181,0.2)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Shield size={26} color={Colors.primary} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 15, color: '#000000', textAlign: 'right' }}>أمانك هو أولويتنا</Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: 'right', marginTop: 3, lineHeight: 20 }}>
              لا تقلق، سيتم إرسال المساعدة في أسرع وقت ممكن
            </Text>
          </View>
        </View>

      </ScrollView>

      {/* ── Modals ── */}
      <AddModal
        visible={showModal}
        onClose={() => { setShowModal(false); setEditingContact(null); }}
        onSave={handleSaveContact}
        initial={editingContact}
      />

      <SosCountdownModal
        visible={showCountdown}
        onConfirm={confirmSos}
        onCancel={() => setShowCountdown(false)}
      />

      <SosSentModal
        visible={showSent}
        sentCount={sentCount}
        onClose={() => setShowSent(false)}
      />

    </SafeAreaView>
  );
}

function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View style={[{
      marginHorizontal: 20, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07,
      shadowRadius: 10, elevation: 4, borderWidth: 1, borderColor: '#F3F4F6',
    }, style]}>
      {children}
    </View>
  );
}