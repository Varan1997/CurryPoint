import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform, AppState } from 'react-native';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from './src/store';
import { setSessionExpiredHandler } from './src/services/api';
import { clearSession, updateFCMToken } from './src/store/slices/authSlice';
import { customerAPI } from './src/services/api';
import AppNavigator from './src/navigation';
import NotificationBridge from './src/components/common/NotificationBridge';
import { PopupHost } from './src/components/common/Popup';
import * as Notifications from 'expo-notifications';

const GestureHandlerRootView = Platform.web ? (props) => props.children : require('react-native-gesture-handler').GestureHandlerRootView;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
    ...(Platform.OS === 'android' ? { priority: Notifications.AndroidNotificationPriority.HIGH } : {}),
  }),
});

// Android 13+ shows the POST_NOTIFICATIONS prompt ONLY after a channel exists.
// So the channel must be created before asking for permission or fetching a token.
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
      return;
    }
  } catch (err) {
    console.log('[Notifications] Setup error:', err?.message || err);
  }
}

// Edge-to-edge: navigation bar transparent, app draws behind system bars.
// edgeToEdgeEnabled in app.json handles this at build time for APKs.
// This runtime call keeps it consistent on older OS versions.
async function ensureFullScreen() {
  if (Platform.OS !== 'android') return;
  try {
    const NavigationBar = require('expo-navigation-bar');
    await NavigationBar.setPositionAsync('absolute');
    await NavigationBar.setBackgroundColorAsync('#00000000');
    await NavigationBar.setBorderColorAsync('#00000000');
    await NavigationBar.setVisibilityAsync('visible');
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

const EXPO_PROJECT_ID = '372f0596-baca-47cc-8c75-581f9dd4b4e5';

function PushTokenBridge() {
  const token = useSelector((s) => s.auth?.token);
  const dispatch = useDispatch();
  const registeredToken = React.useRef(null);

  useEffect(() => {
    if (Platform.OS === 'web' || !token) {
      registeredToken.current = null;
      return undefined;
    }
    let active = true;
    let timers = [];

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
          projectId: EXPO_PROJECT_ID,
        });
        const data = pushToken?.data;
        if (!active || !data || data === registeredToken.current) return;

        await customerAPI.updatePushToken({ fcmToken: data });
        registeredToken.current = data;
        dispatch(updateFCMToken(data));
        console.log('[PushToken] Registered customer device');
      } catch (err) {
        console.log('[PushToken] Could not register:', err?.message || err);
        // Retry a few times (network/FCM init can lag right after launch).
        if (active && attempt < 3) {
          const delay = 1500 * (attempt + 1);
          timers.push(setTimeout(() => register(attempt + 1), delay));
        }
      }
    };

    register();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') register();
    });
    const tokenSub = Notifications.addPushTokenListener?.((newToken) => {
      if (newToken?.data && newToken.data !== registeredToken.current) {
        register();
      }
    });

    return () => {
      active = false;
      sub?.remove?.();
      tokenSub?.remove?.();
      timers.forEach(clearTimeout);
    };
  }, [token, dispatch]);

  return null;
}

export default function App() {
  useEffect(() => {
    ensureNotificationSoundSetup();
    ensureFullScreen();
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000' }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <SessionExpiryBridge />
          <PushTokenBridge />
          <NotificationBridge />
          <PopupHost />
          <StatusBar style="dark" translucent backgroundColor="transparent" />
          <AppNavigator />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
