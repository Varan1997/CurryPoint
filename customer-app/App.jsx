import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform } from 'react-native';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from './src/store';
import { setSessionExpiredHandler } from './src/services/api';
import { clearSession, updateFCMToken } from './src/store/slices/authSlice';
import { customerAPI } from './src/services/api';
import AppNavigator from './src/navigation';
import NotificationBridge from './src/components/common/NotificationBridge';
import * as Notifications from 'expo-notifications';

const GestureHandlerRootView = Platform.web ? (props) => props.children : require('react-native-gesture-handler').GestureHandlerRootView;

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

function SessionExpiryBridge() {
  const dispatch = useDispatch();
  useEffect(() => {
    setSessionExpiredHandler(() => dispatch(clearSession()));
    return () => setSessionExpiredHandler(null);
  }, [dispatch]);
  return null;
}

function PushTokenBridge() {
  const token = useSelector((s) => s.auth?.token);
  const dispatch = useDispatch();

  useEffect(() => {
    if (Platform.OS === 'web' || !token) return;
    (async () => {
      try {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') return;
        let pushToken;
        try {
          pushToken = await Notifications.getExpoPushTokenAsync({
            projectId: '372f0596-baca-47cc-8c75-581f9dd4b4e5',
          });
        } catch {
          pushToken = await Notifications.getExpoPushTokenAsync({
            experienceId: '@anonymous/dinner-delivery-customer',
          });
        }
        if (pushToken?.data) {
          await customerAPI.updatePushToken({ fcmToken: pushToken.data });
          dispatch(updateFCMToken(pushToken.data));
          console.log('[PushToken] Registered customer device');
        }
      } catch (err) {
        console.log('[PushToken] Could not register:', err?.message || err);
      }
    })();
  }, [token, dispatch]);

  return null;
}

function ThemedStatusBar() {
  const mode = useSelector((s) => s.theme?.mode || 'light');
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} translucent backgroundColor="transparent" />;
}

export default function App() {
  useEffect(() => { ensureNotificationSoundSetup(); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <SessionExpiryBridge />
          <PushTokenBridge />
          <NotificationBridge />
          <ThemedStatusBar />
          <AppNavigator />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
