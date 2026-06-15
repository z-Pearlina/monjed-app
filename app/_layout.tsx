import '../global.css';
import { Stack }         from 'expo-router';
import { StatusBar }     from 'expo-status-bar';
import { useFonts }      from 'expo-font';
import {
  Cairo_400Regular, Cairo_600SemiBold,
  Cairo_700Bold, Cairo_900Black,
} from '@expo-google-fonts/cairo';
import {
  Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold,
} from '@expo-google-fonts/tajawal';
import { useEffect }      from 'react';
import { Platform }        from 'react-native';
import * as SplashScreen  from 'expo-splash-screen';
import * as ScreenCapture from 'expo-screen-capture';
import * as NavigationBar from 'expo-navigation-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { AuthProvider }   from '@/hooks/useAuth';
import { I18nProvider }   from '@/hooks/useI18n';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Cairo_400Regular, Cairo_600SemiBold,
    Cairo_700Bold, Cairo_900Black,
    Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold,
  });

  useEffect(() => {
    ScreenCapture.allowScreenCaptureAsync();
  }, []);

  /* Hide Android navigation bar */
  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setVisibilityAsync('hidden');
      NavigationBar.setBehaviorAsync('overlay-swipe');
    }
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <KeyboardProvider>
      <I18nProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }} />
        </AuthProvider>
      </I18nProvider>
    </KeyboardProvider>
  );
}