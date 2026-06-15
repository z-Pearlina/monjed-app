import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Animated, PanResponder, Dimensions, Linking,
  View, Text, Modal, TouchableOpacity, Alert, Platform,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Circle as SvgCircle } from 'react-native-svg';
import { Phone, X, AlertTriangle, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useAuth } from '@/hooks/useAuth';
import { getEmergencyContacts, type EmergencyContact } from '@/services/supabase';
import { Colors } from '@/constants/colors';
import { Fonts }  from '@/constants/fonts';

import { rs } from '@/utils/responsive';

const { width: SW, height: SH } = Dimensions.get('window');
const SIZE     = rs(58);
const EDGE_PAD = rs(10);

/* ── helpers (duplicated here so FloatingSOS is self-contained) ── */
function nowLabel() {
  const d = new Date();
  return d.toLocaleDateString('ar-DZ', { weekday:'long', year:'numeric', month:'long', day:'numeric' })
    + '  ' + d.toLocaleTimeString('ar-DZ', { hour:'2-digit', minute:'2-digit' });
}
function mapsLink(lat: number, lng: number) { return `https://maps.google.com/?q=${lat},${lng}`; }
function buildMsg(name: string, lat: number|null, lng: number|null) {
  const loc = lat && lng ? `\nالموقع: ${mapsLink(lat, lng)}` : '\n(الموقع غير متاح)';
  return `🆘 نداء استغاثة من ${name}\n${nowLabel()}${loc}\nيرجى التواصل فوراً!`;
}

/* ── Mini countdown shown inline inside the button ring ── */
function QuickCountdown({ visible, onConfirm, onCancel }: {
  visible: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const [count, setCount] = useState(3);
  const scaleA = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval>|null>(null);

  useEffect(() => {
    if (!visible) { setCount(3); return; }
    setCount(3);

    timerRef.current = setInterval(() => {
      Animated.sequence([
        Animated.timing(scaleA, { toValue: 1.2, duration: 150, useNativeDriver: true }),
        Animated.timing(scaleA, { toValue: 1,   duration: 150, useNativeDriver: true }),
      ]).start();
      setCount(prev => {
        if (prev <= 1) { clearInterval(timerRef.current!); onConfirm(); return 0; }
        return prev - 1;
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        <View style={{ backgroundColor: Colors.white, borderRadius: 28, padding: 28, alignItems: 'center', width: '100%' }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.dangerLight, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
            <AlertTriangle size={26} color={Colors.sosDark} strokeWidth={2} />
          </View>
          <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: '#000', textAlign: 'center', marginBottom: 6 }}>إرسال نداء الاستغاثة</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: 'center', lineHeight: 20, marginBottom: 22 }}>
            سيتم إرسال رسالة طارئة مع موقعك لجهات الاتصال
          </Text>
          <Animated.View style={{
            width: rs(80), height: rs(80), borderRadius: rs(40), backgroundColor: Colors.sosDark,
            alignItems: 'center', justifyContent: 'center', marginBottom: 20,
            shadowColor: Colors.sosDark, shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.4, shadowRadius: 10, elevation: 8,
            transform: [{ scale: scaleA }],
          }}>
            <Text style={{ fontFamily: Fonts.black, fontSize: 36, color: Colors.white }}>{count}</Text>
          </Animated.View>
          <TouchableOpacity onPress={onCancel}
            style={{ width: '100%', paddingVertical: 14, borderRadius: 14, borderWidth: 2, borderColor: '#E5E7EB', alignItems: 'center' }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: Colors.textMuted }}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/* ── Sent confirmation ── */
function SentBadge({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const scaleA = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) Animated.spring(scaleA, { toValue: 1, useNativeDriver: true, tension: 80, friction: 8 }).start();
    else scaleA.setValue(0);
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        <View style={{ backgroundColor: Colors.white, borderRadius: 28, padding: 28, alignItems: 'center', width: '100%' }}>
          <Animated.View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: Colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 18, transform: [{ scale: scaleA }] }}>
            <Check size={32} color={Colors.white} strokeWidth={3} />
          </Animated.View>
          <Text style={{ fontFamily: Fonts.black, fontSize: 18, color: '#000', textAlign: 'center', marginBottom: 8 }}>تم إرسال نداء الاستغاثة</Text>
          <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, textAlign: 'center', lineHeight: 20, marginBottom: 24 }}>
            تم الاتصال بالطوارئ وإرسال رسالة لجهات اتصالك الطارئة
          </Text>
          <TouchableOpacity onPress={onClose}
            style={{ width: '100%', paddingVertical: 14, borderRadius: 14, backgroundColor: Colors.primary, alignItems: 'center' }}>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 15, color: Colors.white }}>حسناً</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/* ════════════════════════════════════
   FLOATING SOS BUTTON
════════════════════════════════════ */
export default function FloatingSOS() {
  const insets   = useSafeAreaInsets();
  const { user } = useAuth();

  const pan      = useRef(new Animated.ValueXY({ x: SW - SIZE - EDGE_PAD, y: SH - SIZE - 170 })).current;
  const pulse    = useRef(new Animated.Value(1)).current;
  const pulseOp  = useRef(new Animated.Value(0.45)).current;

  const wasDragged      = useRef(false);
  const longPressTimer  = useRef<ReturnType<typeof setTimeout>|null>(null);

  const [showCountdown, setShowCountdown] = useState(false);
  const [showSent,      setShowSent]      = useState(false);
  const [location,      setLocation]      = useState<{ lat: number; lng: number }|null>(null);

  /* ── Fetch location once ── */
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch {}
    })();
  }, []);

  /* ── Pulse animation ── */
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulse,   { toValue: 1.3, duration: 1100, useNativeDriver: true }),
          Animated.timing(pulseOp, { toValue: 0,   duration: 1100, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(pulse,   { toValue: 1,    duration: 0, useNativeDriver: true }),
          Animated.timing(pulseOp, { toValue: 0.45, duration: 0, useNativeDriver: true }),
        ]),
      ])
    ).start();
  }, []);

  /* ── Snap to edge ── */
  const snapToEdge = (x: number, y: number) => {
    const snapX  = x + SIZE / 2 < SW / 2 ? EDGE_PAD : SW - SIZE - EDGE_PAD;
    const clampY = Math.min(Math.max(y, insets.top + EDGE_PAD), SH - SIZE - insets.bottom - rs(90));
    Animated.spring(pan, { toValue: { x: snapX, y: clampY }, tension: 80, friction: 9, useNativeDriver: false }).start();
  };

  /* ── Send SOS (called from countdown confirm) ── */
  const sendSos = useCallback(async () => {
    setShowCountdown(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    const name = user?.user_metadata?.name ?? user?.email ?? 'مستخدم';
    const msg  = buildMsg(name, location?.lat ?? null, location?.lng ?? null);

    // Get contacts fresh
    let contacts: EmergencyContact[] = [];
    if (user) {
      try { contacts = await getEmergencyContacts(user.id); } catch {}
    }

    if (contacts.length > 0) {
      const phones = contacts.map(c => c.phone).filter(Boolean);
      const encoded = encodeURIComponent(msg);
      const separator = Platform.OS === 'ios' ? ',' : ';';
      const smsUrl = Platform.OS === 'ios'
        ? `sms:${phones.join(separator)}&body=${encoded}`
        : `sms:${phones.join(separator)}?body=${encoded}`;

      const canSms = await Linking.canOpenURL(`sms:${phones[0]}`);
      if (canSms) {
        await Linking.openURL(smsUrl);
      } else {
        // WhatsApp fallback for first contact
        const url = `whatsapp://send?phone=${phones[0]}&text=${encoded}`;
        if (await Linking.canOpenURL(url)) Linking.openURL(url);
      }
    }

    // Always try emergency call
    const callUrl = 'tel:1548';
    if (await Linking.canOpenURL(callUrl)) Linking.openURL(callUrl);

    setShowSent(true);
  }, [user, location]);

  /* ── PanResponder ── */
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,

      onPanResponderGrant: () => {
        wasDragged.current = false;
        pan.setOffset({ x: (pan.x as any)._value, y: (pan.y as any)._value });
        pan.setValue({ x: 0, y: 0 });

        // Long press (500ms) → direct SOS countdown
        longPressTimer.current = setTimeout(async () => {
          wasDragged.current = true; // prevent tap nav
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          setShowCountdown(true);
        }, 600);
      },

      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4) {
          wasDragged.current = true;
          if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
        }
        Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false })(_, g);
      },

      onPanResponderRelease: (_, g) => {
        if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
        pan.flattenOffset();
        const finalX = (pan.x as any)._value;
        const finalY = (pan.y as any)._value;
        snapToEdge(finalX, finalY);

        if (!wasDragged.current) {
          router.push('/(patient)/emergency');
        }
      },
    })
  ).current;

  return (
    <>
      <Animated.View
        {...panResponder.panHandlers}
        style={{ position: 'absolute', left: pan.x, top: pan.y, width: SIZE, height: SIZE, zIndex: 9999 }}
      >
        <Animated.View pointerEvents="none" style={{
          position: 'absolute', width: SIZE + 16, height: SIZE + 16,
          borderRadius: (SIZE + 16) / 2, backgroundColor: Colors.sos,
          opacity: pulseOp, transform: [{ scale: pulse }], left: -8, top: -8,
        }} />

        <Animated.View style={{
          width: SIZE, height: SIZE, borderRadius: SIZE / 2,
          alignItems: 'center', justifyContent: 'center',
          shadowColor: Colors.sos, shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.5, shadowRadius: 14, elevation: 14, overflow: 'hidden',
        }}>
          <Svg style={{ position: 'absolute', top: 0, left: 0 }} width={SIZE} height={SIZE}>
            <Defs>
              <LinearGradient id="sosGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={Colors.sosGradient[0]} />
                <Stop offset="1" stopColor={Colors.sosGradient[1]} />
              </LinearGradient>
            </Defs>
            <SvgCircle cx={SIZE/2} cy={SIZE/2} r={SIZE/2} fill="url(#sosGrad)" />
          </Svg>
          <Phone size={24} color={Colors.white} strokeWidth={2.5} />
        </Animated.View>
      </Animated.View>

      <QuickCountdown
        visible={showCountdown}
        onConfirm={sendSos}
        onCancel={() => setShowCountdown(false)}
      />

      <SentBadge
        visible={showSent}
        onClose={() => setShowSent(false)}
      />
    </>
  );
}