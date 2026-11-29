import React from 'react';
import { View, Text, TouchableOpacity, Dimensions } from 'react-native';
import { Home, AlignJustify, Search } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Defs, LinearGradient, Stop, Circle as SvgCircle } from 'react-native-svg';
import { router } from 'expo-router';
import { Colors } from '@/constants/colors';
import { Fonts }  from '@/constants/fonts';
import { useI18n } from '@/hooks/useI18n';
import { rs } from '@/utils/responsive';

const { width: W } = Dimensions.get('window');
const BAR_H   = rs(72);
const NOTCH_R = rs(42);
const CX      = W / 2;
const BTN_SZ  = rs(64);

type Props = {
  state:        { index: number };
  navigation:   { navigate: (name: string) => void };
  onMenuPress?: () => void;
};

export default function CustomTabBar({ state, navigation, onMenuPress }: Props) {
  const insets = useSafeAreaInsets();
  const { t }  = useI18n();
  const pad    = Math.max(insets.bottom, 0);
  const totalH = BAR_H + pad;
  const isHome = state.index === 0;

  const path = [
    `M 24,0`,
    `Q 0,0 0,24`,
    `V ${totalH}`,
    `H ${W}`,
    `V 24`,
    `Q ${W},0 ${W - 24},0`,
    `H ${CX + NOTCH_R}`,
    `A ${NOTCH_R},${NOTCH_R} 0 0 1 ${CX - NOTCH_R},0`,
    `H 24 Z`,
  ].join(' ');

  return (
    <View style={{
      height: totalH,
      shadowColor: Colors.teal, shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.12, shadowRadius: 12, elevation: 20,
      backgroundColor: 'transparent',
    }}>
      {/* Notched white bar */}
      <Svg style={{ position: 'absolute', top: 0, left: 0 }} width={W} height={totalH} viewBox={`0 0 ${W} ${totalH}`}>
        <Path d={path} fill={Colors.white} />
      </Svg>

      {/* ── CENTER SEARCH BUTTON (replaces SOS) ── */}
      <TouchableOpacity
        onPress={() => router.push('/(patient)/map')}
        activeOpacity={0.85}
        style={{
          position: 'absolute',
          top: -(BTN_SZ / 2),
          left: CX - BTN_SZ / 2,
          width: BTN_SZ, height: BTN_SZ,
          borderRadius: BTN_SZ / 2,
          alignItems: 'center', justifyContent: 'center',
          shadowColor: Colors.teal,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.4, shadowRadius: 14,
          elevation: 12,
          overflow: 'hidden',
        }}
      >
        {/* Teal gradient background */}
        <Svg style={{ position: 'absolute', top: 0, left: 0 }} width={BTN_SZ} height={BTN_SZ}>
          <Defs>
            <LinearGradient id="searchGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={Colors.tealBright} />
              <Stop offset="1" stopColor={Colors.tealDark} />
            </LinearGradient>
          </Defs>
          <SvgCircle cx={BTN_SZ / 2} cy={BTN_SZ / 2} r={BTN_SZ / 2} fill="url(#searchGrad)" />
        </Svg>
        <Search size={26} color={Colors.white} strokeWidth={2.5} />
      </TouchableOpacity>

      {/* Nav items */}
      <View style={{
        position: 'absolute', bottom: pad,
        left: 0, right: 0, height: BAR_H,
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'space-between', paddingHorizontal: 44,
      }}>
        {/* Home */}
        <TouchableOpacity onPress={() => navigation.navigate('index')} style={{ alignItems: 'center', gap: 4 }} activeOpacity={0.7}>
          <Home size={24} color={isHome ? Colors.primary : Colors.textMuted} strokeWidth={2} fill={isHome ? Colors.primary : 'none'} />
          <Text style={{ fontFamily: isHome ? Fonts.semiBold : Fonts.regular, fontSize: 12, color: isHome ? Colors.primary : Colors.textMuted }}>
            {t('nav.home')}
          </Text>
        </TouchableOpacity>

        {/* Spacer for center notch */}
        <View style={{ width: NOTCH_R * 2 + 8 }} />

        {/* Menu */}
        <TouchableOpacity onPress={() => onMenuPress?.()} style={{ alignItems: 'center', gap: 4 }} activeOpacity={0.7}>
          <AlignJustify size={24} color={Colors.textMuted} strokeWidth={1.8} />
          <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted }}>{t('nav.settings')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}