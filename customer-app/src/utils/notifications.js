import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Curry4U Updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#5F3CAD',
      sound: 'default',
      enableVibrate: true,
      showBadge: true,
    });
  } catch {}
}

export async function sendLoginNotification(customerName) {
  if (Platform.OS === 'web') return;
  try {
    await ensureChannel();
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      finalStatus = req.status;
    }
    if (finalStatus !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Login successful 🎉',
        body: 'Welcome' + (customerName ? ', ' + customerName : '') + '! Your Curry4U order is just a few taps away.',
        sound: 'default',
        ...(Platform.OS === 'android'
          ? { priority: Notifications.AndroidNotificationPriority.HIGH }
          : {}),
      },
      trigger: Platform.OS === 'android' ? { channelId: 'default' } : null,
    });
  } catch (e) {
    console.log('[CustomerNotif] Login notification skipped:', e?.message || e);
  }
}
