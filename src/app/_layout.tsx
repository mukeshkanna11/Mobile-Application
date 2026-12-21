import '@/global.css';

import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { MD3DarkTheme, MD3LightTheme, PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import FloatingNavigationHub from '@/components/navigation/FloatingNavigationHub';
import RtsAssistant from '@/components/ui/RtsAssistant';
import SupportChatWidget from '@/components/ui/SupportChatWidget';
import { initAppTheme, useAppTheme } from '@/hooks/use-app-theme';

SplashScreen.preventAutoHideAsync();

const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#4f46e5',
    secondary: '#9333ea',
  },
};
const paperDarkTheme = {
  ...MD3DarkTheme,   
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#818cf8',
    secondary: '#c084fc',
  },
};

export default function RootLayout() {
  // Preload the icon fonts the app uses (Feather via @expo/vector-icons and
  // MaterialCommunityIcons via react-native-paper). This awaits/handles the
  // load instead of letting an icon trigger a lazy, uncaught web font load —a
  // which was surfacing as the fontfaceobserver "12000ms timeout" error.
  const [fontsReady, fontError] = useFonts({
    ...Feather.font,
    ...MaterialCommunityIcons.font,
  });

  // Restore the saved Light / Dark / System preference before the first screen paints
  const [themeReady, setThemeReady] = useState(false);
  useEffect(() => {
    initAppTheme().finally(() => setThemeReady(true));
  }, []);
  const { isDark, screenBg } = useAppTheme();

  useEffect(() => { 
    if ((fontsReady || fontError) && themeReady) SplashScreen.hideAsync();
  }, [fontsReady, fontError, themeReady]);

  // Don't block forever if a web font stalls: proceed on load OR error.
  if ((!fontsReady && !fontError) || !themeReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={isDark ? paperDarkTheme : paperTheme}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: screenBg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="client/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="automations/[module]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="automation/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="client/new" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen
            name="client/edit/[id]"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="lead/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="lead/new" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen
            name="lead/edit/[id]"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="product/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="product/new" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen
            name="product/edit/[id]"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="user/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="user/new" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen
            name="user/edit/[id]"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="salesforce/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen
            name="salesforce/dashboard"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="salesforce/activities"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="administration/index"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="administration/audit-logs"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="invoice/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="invoice/create" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
          {/* Global floating support chat (web ChatSupportWidget); hidden on login. */}
          <SupportChatWidget />
          {/* RTS AI Assistant (rule-based /rts/command, no Claude) — floats above the Help Desk button */}
          <RtsAssistant />
          <FloatingNavigationHub />
          <Toast />
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
  