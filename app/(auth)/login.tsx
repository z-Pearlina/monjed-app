import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator,
} from 'react-native';
import { Image }        from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage     from '@react-native-async-storage/async-storage';
import Svg, { Path }    from 'react-native-svg';
import {
  Eye, EyeOff, Mail, Lock, ArrowLeft, Check,
} from 'lucide-react-native';
import { router }       from 'expo-router';
import { useAuth }      from '@/hooks/useAuth';
import { useI18n }      from '@/hooks/useI18n';
import { Colors }       from '@/constants/colors';
import { Fonts }        from '@/constants/fonts';
import { rs, hp, wp }   from '@/utils/responsive';

const REMEMBER_KEY = '@sahti_remember_email';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { t, isRTL, lang } = useI18n();
  const brandName = lang === 'ar' ? 'منجد' : 'Monjed';

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);

  /* ── Load remembered email on mount ── */
  useEffect(() => {
    AsyncStorage.getItem(REMEMBER_KEY).then(saved => {
      if (saved) { setEmail(saved); setRemember(true); }
    });
  }, []);

  /* ── Supabase login ── */
  const handleLogin = async () => {
    if (!email.trim())    { Alert.alert('', t('auth.err_email_required')); return; }
    if (!password.trim()) { Alert.alert('', t('auth.err_pass_required'));  return; }

    setLoading(true);
    const error = await signIn(email.trim().toLowerCase(), password);
    setLoading(false);

    if (error) {
      if (error.includes('Invalid login credentials'))
        Alert.alert(t('auth.err_title'), t('auth.err_invalid'));
      else if (error.includes('Email not confirmed'))
        Alert.alert(t('auth.warn_title'), t('auth.err_not_confirmed'));
      else
        Alert.alert(t('auth.err_title'), error);
      return;
    }

    /* ── Persist or clear remembered email ── */
    if (remember) await AsyncStorage.setItem(REMEMBER_KEY, email.trim().toLowerCase());
    else          await AsyncStorage.removeItem(REMEMBER_KEY);

    router.replace('/(patient)/(tabs)' as any);
  };

  const ta = isRTL ? 'right' : 'left';

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bgMint }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>

            {/* ── Mint hero ── */}
            <View style={{ backgroundColor: Colors.bgMint, paddingLeft: wp(7), paddingRight: 0, paddingTop: 8, paddingBottom: 0, flexDirection: 'row', alignItems: 'flex-end', minHeight: hp(24), overflow: 'hidden' }}>
              <View style={{ flex: 1, paddingBottom: 32 }}>
                <Text style={{ fontFamily: Fonts.black, fontSize: 22, textAlign: ta, marginTop: 0, lineHeight: 34 }}>
                  <Text style={{ color: Colors.textDark }}>{t('auth.hero_title')} </Text>
                  <Text style={{ color: Colors.primary }}>{brandName}</Text>
                </Text>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: ta, marginTop: 6, lineHeight: 22 }}>
                  {t('auth.hero_sub_login')}
                </Text>
              </View>
              <Image source={require('@/assets/robot3.png')} style={{ width: rs(200), height: rs(195), marginRight: rs(-8) }} contentFit="cover" contentPosition="right" />
            </View>

            {/* ── White form card ── */}
            <View style={{ flex: 1, backgroundColor: Colors.white, borderTopLeftRadius: 40, borderTopRightRadius: 40, paddingHorizontal: wp(7), paddingTop: 32, paddingBottom: 80, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 10 }}>
              <Text style={{ fontFamily: Fonts.black, fontSize: 24, color: '#000000', textAlign: 'center', marginBottom: 6 }}>
                {t('auth.login_title')}
              </Text>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: 'center', marginBottom: 28 }}>
                {t('auth.login_sub')}
              </Text>

              <FieldLabel label={t('auth.email')} ta={ta} />
              <InputBox>
                {!isRTL && <Mail size={18} color={Colors.primary} strokeWidth={1.8} />}
                <TextInput value={email} onChangeText={setEmail} placeholder="example@email.com" placeholderTextColor={Colors.textMuted} keyboardType="email-address" autoCapitalize="none" textAlign={ta} style={[txStyle, { flex: 1 }]} />
                {isRTL && <Mail size={18} color={Colors.primary} strokeWidth={1.8} />}
              </InputBox>

              {/* Password — with eye toggle */}
              <FieldLabel label={t('auth.password')} ta={ta} />
              <InputBox>
                {!isRTL && <Lock size={18} color={Colors.primary} strokeWidth={1.8} />}
                <TextInput value={password} onChangeText={setPassword} placeholder={t('auth.password_ph')} placeholderTextColor={Colors.textMuted} secureTextEntry={!showPass} textAlign={ta} style={[txStyle, { flex: 1 }]} />
                {isRTL && <Lock size={18} color={Colors.primary} strokeWidth={1.8} />}
                <TouchableOpacity onPress={() => setShowPass(p => !p)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  {showPass ? <EyeOff size={18} color={Colors.textMuted} strokeWidth={1.8} /> : <Eye size={18} color={Colors.textMuted} strokeWidth={1.8} />}
                </TouchableOpacity>
              </InputBox>

              {/* Remember + Forgot */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
                <TouchableOpacity onPress={() => Alert.alert('', t('common.soon'))}>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.primary }}>{t('auth.forgot_pass')}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setRemember(r => !r)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} activeOpacity={0.7}>
                  <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDark }}>{t('auth.remember_me')}</Text>
                  <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: remember ? Colors.primary : '#D1D5DB', backgroundColor: remember ? Colors.primary : Colors.white, alignItems: 'center', justifyContent: 'center' }}>
                    {remember && <Check size={12} color={Colors.white} strokeWidth={3} />}
                  </View>
                </TouchableOpacity>
              </View>

              {/* Login button */}
              <TouchableOpacity onPress={handleLogin} disabled={loading}
                style={{ backgroundColor: Colors.primary, borderRadius: 16, height: rs(56), justifyContent: 'center', alignItems: 'center', marginBottom: 28, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6, opacity: loading ? 0.7 : 1 }}
                activeOpacity={0.85}>
                {loading ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 48 }}>
                    <View style={{ position: 'absolute', left: 20 }}>
                      <ArrowLeft size={20} color={Colors.white} strokeWidth={2.5} />
                    </View>
                    <Text style={{ fontFamily: Fonts.bold, fontSize: 16, color: Colors.white, letterSpacing: 0.5, textAlign: 'center' }}>
                      {t('auth.login_btn')}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Signup link */}
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
                <TouchableOpacity onPress={() => router.push('/(auth)/signup')}>
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.primary }}>{t('auth.signup_link')}</Text>
                </TouchableOpacity>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted }}>{t('auth.no_account')}</Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Wave */}
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }} pointerEvents="none">
        <Svg width="100%" height={130} viewBox="0 0 390 130" preserveAspectRatio="none">
          <Path d="M0,60 Q97,25 195,55 Q292,85 390,45 L390,130 L0,130 Z" fill="rgba(123,227,212,0.28)" />
          <Path d="M0,75 Q97,40 195,70 Q292,100 390,60 L390,130 L0,130 Z" fill="rgba(56,199,181,0.35)" />
          <Path d="M0,95 Q97,72 195,88 Q292,104 390,80 L390,130 L0,130 Z" fill="#7BE3D4" opacity={0.6} />
          <Path d="M0,112 L390,105 L390,130 L0,130 Z" fill="#E8F7F4" />
        </Svg>
      </View>
    </View>
  );
}

function FieldLabel({ label, ta }: { label: string; ta: 'left' | 'right' }) {
  return <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#000000', textAlign: ta, marginBottom: 8 }}>{label}</Text>;
}
function InputBox({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgLight, borderRadius: 14, paddingHorizontal: 14, height: rs(54), marginBottom: 18, borderWidth: 1, borderColor: Colors.cardBorder, gap: 10 }}>
      {children}
    </View>
  );
}
const txStyle = { flex: 1, fontFamily: Fonts.regular, fontSize: 14, color: '#000000' } as const;