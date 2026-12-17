import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform } from 'react-native';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from './src/store';
import { setSessionExpiredHandler } from './src/services/api';
import { clearSession } from './src/store/slices/authSlice';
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

function SessionExpiryBridge() {
  const dispatch = useDispatch();
  useEffect(() => {
    setSessionExpiredHandler(() => dispatch(clearSession()));
    return () => setSessionExpiredHandler(null);
  }, [dispatch]);
  return null;
}

function ThemedStatusBar() {
  const mode = useSelector((s) => s.theme?.mode || 'light');
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} translucent backgroundColor="transparent" />;
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <SessionExpiryBridge />
          <NotificationBridge />
          <ThemedStatusBar />
          <AppNavigator />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
