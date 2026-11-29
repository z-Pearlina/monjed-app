import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '@/constants/colors';

export default function WaveBottom() {
  const { width } = useWindowDimensions();
  const svgH = Math.round((width / 390) * 220);

  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
      <Svg
        width={width}
        height={svgH}
        viewBox="0 0 390 220"
        preserveAspectRatio="none"
      >
        <Path
          d="M0,90 C80,50 200,130 390,70 L390,220 L0,220 Z"
          fill={Colors.primarySoft}
          opacity={0.25}
        />
        <Path
          d="M0,120 C100,80 250,155 390,105 L390,220 L0,220 Z"
          fill={Colors.teal}
          opacity={0.3}
        />
        <Path
          d="M0,155 C120,130 270,175 390,148 L390,220 L0,220 Z"
          fill={Colors.primarySoft}
          opacity={0.55}
        />
        <Path
          d="M0,190 L390,180 L390,220 L0,220 Z"
          fill={Colors.bgMint}
          opacity={1}
        />
      </Svg>
    </View>
  );
}