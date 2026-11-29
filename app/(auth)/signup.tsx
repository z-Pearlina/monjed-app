import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator,
} from 'react-native';
import { Image }        from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path }    from 'react-native-svg';
import {
  Eye, EyeOff, Mail, Lock, User, AtSign, ArrowLeft, Check,
} from 'lucide-react-native';
import { router }       from 'expo-router';
import { useAuth }      from '@/hooks/useAuth';
import { useI18n }      from '@/hooks/useI18n';
import { Colors }       from '@/constants/colors';
import { Fonts }        from '@/constants/fonts';
import { rs, hp, wp }   from '@/utils/responsive';

export default function SignupScreen() {
  const { signUp }   = useAuth();
  const { t, isRTL, lang } = useI18n();
  const brandName = lang === 'ar' ? 'منجد' : 'Monjed';

  const [fullName,    setFullName]    = useState('');
  const [username,    setUsername]    = useState('');
  const [email,       setEmail]       = useState('');
  const [password,    setPassword]    = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [agreed,      setAgreed]      = useState(false);
  const [showPass,    setShowPass]    = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);

  /* ── Supabase signup ── */
  const handleSignup = async () => {
    if (!agreed)                  { Alert.alert(brandName, t('auth.err_terms')); return; }
    if (!fullName.trim())         { Alert.alert(t('auth.warn_title'), t('auth.err_name_required')); return; }
    if (!email.trim())            { Alert.alert(t('auth.warn_title'), t('auth.err_email_required')); return; }
    if (password.length < 6)      { Alert.alert(t('auth.warn_title'), t('auth.err_pass_short')); return; }
    if (password !== confirmPass) { Alert.alert(t('auth.err_title'), t('auth.err_pass_mismatch')); return; }

    const parts     = fullName.trim().split(' ');
    const firstName = parts[0];
    const lastName  = parts.slice(1).join(' ') || parts[0];

    setLoading(true);
    const error = await signUp(email.trim().toLowerCase(), password, firstName, lastName, '');
    setLoading(false);

    if (error) {
      if (error.includes('already registered'))
        Alert.alert(t('auth.warn_title'), t('auth.err_email_taken'));
      else
        Alert.alert(t('auth.err_title'), error);
      return;
    }

    Alert.alert(
      t('auth.signup_success_title'),
      t('auth.signup_success_body'),
      [{ text: t('auth.ok'), onPress: () => router.replace('/(auth)/login') }]
    );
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
                  {t('auth.hero_sub_signup')}
                </Text>
              </View>
              <Image source={require('@/assets/robot3.png')} style={{ width: rs(200), height: rs(195), marginRight: rs(-8) }} contentFit="cover" contentPosition="right" />
            </View>

            {/* ── White form card ── */}
            <View style={{ flex: 1, backgroundColor: Colors.white, borderTopLeftRadius: 40, borderTopRightRadius: 40, paddingHorizontal: wp(6), paddingTop: 30, paddingBottom: 130, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 10 }}>

              <Text style={{ fontFamily: Fonts.black, fontSize: 22, color: '#000000', textAlign: 'center', marginBottom: 6 }}>{t('auth.signup_title')}</Text>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: 'center', marginBottom: 24 }}>{t('auth.signup_sub')}</Text>

              {/* Two-column: username + full name */}
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 2 }}>
                <View style={{ flex: 1 }}>
                  <FieldLabel label={t('auth.username')} ta={ta} />
                  <SmallInputBox>
                    {!isRTL && <AtSign size={16} color={Colors.textMuted} strokeWidth={1.8} />}
                    <TextInput value={username} onChangeText={setUsername} placeholder="username" placeholderTextColor={Colors.textMuted} textAlign={ta} style={[txStyle, { flex: 1 }]} />
                    {isRTL && <AtSign size={16} color={Colors.textMuted} strokeWidth={1.8} />}
                  </SmallInputBox>
                </View>
                <View style={{ flex: 1 }}>
                  <FieldLabel label={t('auth.full_name')} ta={ta} />
                  <SmallInputBox>
                    {!isRTL && <User size={16} color={Colors.textMuted} strokeWidth={1.8} />}
                    <TextInput value={fullName} onChangeText={setFullName} placeholder="Ahmed" placeholderTextColor={Colors.textMuted} textAlign={ta} style={[txStyle, { flex: 1 }]} />
                    {isRTL && <User size={16} color={Colors.textMuted} strokeWidth={1.8} />}
                  </SmallInputBox>
                </View>
              </View>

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

              {/* Confirm password — with eye toggle */}
              <FieldLabel label={t('auth.confirm_pass')} ta={ta} />
              <InputBox>
                {!isRTL && <Lock size={18} color={Colors.primary} strokeWidth={1.8} />}
                <TextInput value={confirmPass} onChangeText={setConfirmPass} placeholder={t('auth.confirm_pass_ph')} placeholderTextColor={Colors.textMuted} secureTextEntry={!showConfirm} textAlign={ta} style={[txStyle, { flex: 1 }]} />
                {isRTL && <Lock size={18} color={Colors.primary} strokeWidth={1.8} />}
                <TouchableOpacity onPress={() => setShowConfirm(p => !p)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  {showConfirm ? <EyeOff size={18} color={Colors.textMuted} strokeWidth={1.8} /> : <Eye size={18} color={Colors.textMuted} strokeWidth={1.8} />}
                </TouchableOpacity>
              </InputBox>

              {/* Terms */}
              <TouchableOpacity onPress={() => setAgreed(a => !a)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 24 }} activeOpacity={0.7}>
                <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: agreed ? Colors.primary : '#D1D5DB', backgroundColor: agreed ? Colors.primary : Colors.white, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {agreed && <Check size={12} color={Colors.white} strokeWidth={3} />}
                </View>
                <Text style={{ flex: 1, fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: ta, lineHeight: 20 }}>
                  {t('auth.agree_terms')}{' '}
                  <Text style={{ fontFamily: Fonts.bold, color: Colors.primary }}>{t('auth.terms_link')}</Text>
                </Text>
              </TouchableOpacity>

              {/* Signup button */}
              <TouchableOpacity onPress={handleSignup} disabled={loading}
                style={{ backgroundColor: Colors.primary, borderRadius: 16, height: rs(56), justifyContent: 'center', alignItems: 'center', marginBottom: 24, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6, opacity: loading ? 0.7 : 1 }}
                activeOpacity={0.85}>
                {loading ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ position: 'absolute', left: 20 }}>
                      <ArrowLeft size={20} color={Colors.white} strokeWidth={2.5} />
                    </View>
                    <Text style={{ fontFamily: Fonts.bold, fontSize: 16, color: Colors.white, letterSpacing: 0.5 }}>{t('auth.signup_btn')}</Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
                <TouchableOpacity onPress={() => router.back()}>
                  <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.primary }}>{t('auth.login_link')}</Text>
                </TouchableOpacity>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted }}>{t('auth.has_account')}</Text>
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
        <Image source={require('@/assets/logo.png')} style={{ position: 'absolute', bottom: 10, alignSelf: 'center', width: 36, height: 36, opacity: 0.65 }} contentFit="contain" />
      </View>
    </View>
  );
}

function FieldLabel({ label, ta }: { label: string; ta: 'left' | 'right' }) {
  return <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: '#000000', textAlign: ta, marginBottom: 8 }}>{label}</Text>;
}
function InputBox({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgLight, borderRadius: 14, paddingHorizontal: 14, height: rs(54), marginBottom: 18, borderWidth: 1, borderColor: Colors.cardBorder, gap: 10 }}>{children}</View>;
}
function SmallInputBox({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgLight, borderRadius: 14, paddingHorizontal: 12, height: rs(50), marginBottom: 18, borderWidth: 1, borderColor: Colors.cardBorder, gap: 8 }}>{children}</View>;
}
const txStyle = { flex: 1, fontFamily: Fonts.regular, fontSize: 13, color: '#000000' } as const;