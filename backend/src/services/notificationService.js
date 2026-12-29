const Notification = require('../models/Notification');

/**
 * Send a push notification to a customer.
 * Stores the notification in DB and sends via FCM/APNs.
 */
const sendToCustomer = async (customer, type, { title, body, data = {} }) => {
  try {
    // Save notification to DB for history
    await Notification.create({
      recipientId: customer._id,
      recipientRole: 'customer',
      type,
      title,
      body,
      data,
    });

    // Send push notification
    if (customer.fcmToken) {
      await sendFCM(customer.fcmToken, { title, body, data });
    }
  } catch (err) {
    console.error('[NotificationService] sendToCustomer failed:', err.message);
  }
};

/**
 * Send a push notification to a delivery partner.
 */
const sendToPartner = async (partner, type, { title, body, data = {} }) => {
  try {
    await Notification.create({
      recipientId: partner._id,
      recipientRole: 'partner',
      type,
      title,
      body,
      data,
    });

    if (partner.fcmToken) {
      await sendFCM(partner.fcmToken, { title, body, data });
    }
  } catch (err) {
    console.error('[NotificationService] sendToPartner failed:', err.message);
  }
};

/**
 * Send FCM push notification via Firebase Admin SDK.
 * Falls back gracefully in development if Firebase is not configured.
 */
const sendFCM = async (token, { title, body, data = {} }) => {
  // Expo Go uses ExponentPushToken[...] â€” send via Expo Push API (works without Firebase keys)
  if (String(token).startsWith('ExponentPushToken[')) {
    return sendExpoPush(token, { title, body, data });
  }

  if (process.env.NODE_ENV === 'development' && !process.env.FIREBASE_PROJECT_ID) {
    console.log(`[DEV FCM] To: ${token} | ${title}: ${body}`);
    return;
  }
  try {
    const admin = require('firebase-admin');
    await admin.messaging().send({
      token,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    });
  } catch (err) {
    console.error('[FCM] Send failed:', err.message);
  }
};

const sendExpoPush = async (token, { title, body, data = {} }) => {
  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{
        to: token,
        title,
        body,
        sound: 'default',
        priority: 'high',
        channelId: 'default',
        data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
      }]),
    });
    const result = await res.json();
    if (result.errors) {
      console.error('[Expo Push] Failed:', JSON.stringify(result.errors));
    }
    const receipt = Array.isArray(result.data) ? result.data[0] : null;
    if (receipt?.status === 'error') {
      console.error('[Expo Push] Receipt error:', receipt.message, receipt.details?.error || '');
      // Stale token: clear it so the app re-registers on next open.
      if (receipt.details?.error === 'DeviceNotRegistered') {
        const Customer = require('../models/Customer');
        const DeliveryPartner = require('../models/DeliveryPartner');
        await Promise.allSettled([
          Customer.updateMany({ fcmToken: token }, { $set: { fcmToken: null } }),
          DeliveryPartner.updateMany({ fcmToken: token }, { $set: { fcmToken: null } }),
        ]);
      }
    } else if (receipt?.status === 'ok' || !result.errors) {
      console.log(`[Expo Push] Sent: ${title}`);
    }
  } catch (err) {
    console.error('[Expo Push] Send failed:', err.message);
  }
};

/**
 * Broadcast a notification to all customers.
 * Stores per-customer notification and attempts push delivery.
 */
const broadcastToCustomers = async ({ title, body, data = {}, type = 'ADMIN_BROADCAST' }) => {
  const Customer = require('../models/Customer');
  const customers = await Customer.find({}, '_id fcmToken apnsToken');
  let count = 0;
  for (const customer of customers) {
    try {
      await sendToCustomer(customer, type, { title, body, data });
      count += 1;
    } catch (err) {
      console.error('[NotificationService] broadcast customer failed:', err.message);
    }
  }
  return { total: customers.length, sent: count };
};

module.exports = { sendToCustomer, sendToPartner, broadcastToCustomers };

