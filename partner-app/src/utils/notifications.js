import * as Notifications from 'expo-notifications';

// Mirrors the customer app's post-login local notification.
export async function sendLoginNotification(partnerName) {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      finalStatus = req.status;
    }
    if (finalStatus !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Login successful',
        body: 'Welcome' + (partnerName ? ', ' + partnerName : '') + '! You are logged in to Curry4U Delivery.',
        sound: true,
      },
      trigger: null,
    });
  } catch (e) {
    console.log('Login notification skipped:', e?.message || e);
  }
}
