import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Platform } from 'react-native';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from './src/store';
import AppNavigator from './src/navigation';
import { partnerAPI } from './src/services/api';
import { setItem } from './src/utils/storage';
import { STORAGE_KEYS } from './src/constants';
import { loadThemeMode } from './src/store/slices/themeSlice';
import NotificationBridge from './src/components/common/NotificationBridge';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
  }),
});

async function ensureNotificationSoundSetup() {
  if (Platform.OS === 'web') return;
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#DC2626',
        sound: 'default',
        enableVibrate: true,
        showBadge: true,
      });
    }
  } catch {}
}

function PushTokenBridge() {
  const token = useSelector((s) => s.auth?.token);

  useEffect(() => {
    if (Platform.OS === 'web' || !token) return;
    (async () => {
      try {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') return;
        const pushToken = await Notifications.getExpoPushTokenAsync({
          // Local Expo Go build has no EAS projectId. Use the legacy experience ID
          // so Expo does not attempt a remote EAS update request.
          experienceId: '@anonymous/dinner-delivery-partner',
        });
        if (pushToken?.data) {
          await partnerAPI.updateFcmToken(pushToken.data);
          console.log('[PushToken] Registered partner device');
        }
      } catch (err) {
        console.log('[PushToken] Could not register:', err?.message || err);
      }
    })();
  }, [token]);

  return null;
}

function ThemeBridge() {
  const dispatch = useDispatch();
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  const hydrated = useSelector((s) => s.theme?.hydrated);

  useEffect(() => {
    dispatch(loadThemeMode());
  }, [dispatch]);

  useEffect(() => {
    if (hydrated) setItem(STORAGE_KEYS.THEME_MODE, mode);
  }, [mode, hydrated]);

  return null;
}

function ThemedStatusBar() {
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  return (
    <StatusBar
      style={mode === 'dark' ? 'light' : 'dark'}
      translucent
      backgroundColor="transparent"
    />
  );
}

export default function App() {
  useEffect(() => { ensureNotificationSoundSetup(); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <PushTokenBridge />
          <NotificationBridge />
          <ThemeBridge />
          <ThemedStatusBar />
          <AppNavigator />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
