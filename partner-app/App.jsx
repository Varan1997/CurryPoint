import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Platform } from 'react-native';
import { Provider, useSelector } from 'react-redux';
import { store } from './src/store';
import AppNavigator from './src/navigation';
import { partnerAPI } from './src/services/api';
import NotificationBridge from './src/components/common/NotificationBridge';
import { PopupHost } from './src/components/common/Popup';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
    ...(Platform.OS === 'android' ? { priority: Notifications.AndroidNotificationPriority.HIGH } : {}),
  }),
});

// Android 13+ shows the POST_NOTIFICATIONS prompt ONLY after a channel exists.
async function ensureNotificationChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Curry4U Updates',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#5F3CAD',
    sound: 'default',
    enableVibrate: true,
    showBadge: true,
  });
}

async function ensureNotificationSoundSetup() {
  if (Platform.OS === 'web') return;
  try {
    await ensureNotificationChannel();
    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') {
      console.log('[Notifications] Permission not granted:', status);
    }
  } catch (err) {
    console.log('[Notifications] Setup error:', err?.message || err);
  }
}

// True edge-to-edge on Android: draw app content behind the system bars,
// with a transparent nav bar so no colored strip/gap appears at the bottom.
async function ensureFullScreen() {
  if (Platform.OS !== 'android') return;
  try {
    const NavigationBar = require('expo-navigation-bar');
    await NavigationBar.setPositionAsync('absolute');
    await NavigationBar.setBackgroundColorAsync('#00000000');
    await NavigationBar.setBorderColorAsync('#00000000');
    await NavigationBar.setButtonStyleAsync('dark');
    await NavigationBar.setVisibilityAsync('visible');
  } catch {}
}



function PushTokenBridge() {
  const token = useSelector((s) => s.auth?.token);

  useEffect(() => {
    if (Platform.OS === 'web' || !token) return;
    let active = true;
    const timers = [];

    const register = async (attempt = 0) => {
      if (!active) return;
      try {
        await ensureNotificationSoundSetup();
        let { status, canAskAgain } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
          const req = await Notifications.requestPermissionsAsync();
          status = req.status;
          canAskAgain = req.canAskAgain;
        }
        if (status !== 'granted') {
          console.log('[PushToken] Permission denied:', status, 'canAskAgain:', canAskAgain);
          return;
        }
        const pushToken = await Notifications.getExpoPushTokenAsync({
          projectId: 'e3912c62-fe6c-4031-ae98-960b12520e16',
        });
        const data = pushToken?.data;
        if (active && data) {
          await partnerAPI.updateFcmToken(data);
          console.log('[PushToken] Registered partner device');
        }
      } catch (err) {
        console.log('[PushToken] Could not register:', err?.message || err);
        if (active && attempt < 3) timers.push(setTimeout(() => register(attempt + 1), 1500 * (attempt + 1)));
      }
    };

    register();
    const sub = require('react-native').AppState.addEventListener('change', (state) => {
      if (state === 'active') register();
    });
    return () => {
      active = false;
      sub?.remove?.();
      timers.forEach(clearTimeout);
    };
  }, [token]);

  return null;
}

export default function App() {
  useEffect(() => { ensureNotificationSoundSetup(); ensureFullScreen(); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000' }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <StatusBar style="dark" translucent backgroundColor="transparent" />
          <PushTokenBridge />
          <NotificationBridge />
          <PopupHost />
          <AppNavigator />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
