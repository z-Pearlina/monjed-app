import React, { useEffect, useRef } from 'react';
import { View, Text, Image, Animated, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import WaveBottom from '@/components/ui/WaveBottom';
import { rs } from '@/utils/responsive';

export default function SplashScreen() {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    // Fade in and slide up animation
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 900,
        useNativeDriver: true,
      }),
    ]).start();

    // Navigate after 2.5 seconds
    const timer = setTimeout(() => {
      router.replace('/(auth)/login');
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      {/* Center content */}
      <View style={styles.contentContainer}>
        <Animated.View
          style={[
            styles.animatedBox,
            {
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Logo - Adjusted size to minimize transparent padding */}
          <Image
            source={require('../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />

          {/* App name - Negative marginTop pulls the text closer to the logo */}
          <Text style={styles.appName}>
            صحتي
          </Text>

          {/* Tagline */}
          <Text style={styles.tagline}>
            رعايتك • صحتك • أولويتنا
          </Text>
        </Animated.View>
      </View>

      {/* Wave at bottom */}
      <WaveBottom />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedBox: {
    alignItems: 'center',
    width: '100%',
    marginBottom: rs(120),
  },
  logo: {
    width: rs(380),
    height: rs(380),
  },
  appName: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 45,
    color: '#1accc8',
    marginTop: rs(-100),
    textAlign: 'center',
  },
  tagline: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 15,
    color: '#6B7280',
    marginTop: 4,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
});