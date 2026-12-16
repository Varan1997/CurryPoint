const crypto = require('crypto');

// In-memory OTP store for development / fallback.
const otpStore = new Map();

const normalizeMobile = (mobile) => String(mobile || '').replace(/\D/g, '').slice(-10);
const to91 = (mobile) => `91${normalizeMobile(mobile)}`;

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit
};

const storeOTP = (mobile, otp, meta = {}) => {
  const key = normalizeMobile(mobile);
  const expiresAt = Date.now() + (parseInt(process.env.OTP_EXPIRES_MINUTES) || 5) * 60 * 1000;
  otpStore.set(key, { otp, expiresAt, attempts: 0, ...meta });
};

const verifyLocalOTP = (mobile, otp) => {
  const key = normalizeMobile(mobile);
  const record = otpStore.get(key);
  if (!record) return { valid: false, reason: 'OTP not found or expired' };
  if (Date.now() > record.expiresAt) {
    otpStore.delete(key);
    return { valid: false, reason: 'OTP expired' };
  }
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(key);
    return { valid: false, reason: 'Too many attempts' };
  }
  if (record.otp !== String(otp)) {
    return { valid: false, reason: 'Invalid OTP' };
  }
  otpStore.delete(key);
  return { valid: true };
};

const has2Factor = () => !!process.env.TWOFACTOR_API_KEY && process.env.TWOFACTOR_API_KEY !== 'XXXX-XXXX-XXXX-XXXX-XXXX';

const sendOTP = async (mobile, otp) => {
  const key = normalizeMobile(mobile);
  if (has2Factor()) {
    const apiKey = process.env.TWOFACTOR_API_KEY;
    const template = process.env.TWOFACTOR_TEMPLATE || 'OTP1';
    const url = `https://2factor.in/API/V1/${apiKey}/SMS/+91${key}/AUTOGEN/${encodeURIComponent(template)}`;
    const res = await fetch(url);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.Status !== 'Success') {
      throw new Error(data?.Details || 'Failed to send OTP');
    }
    // Store session/details for optional session-based verify; VERIFY3 by mobile also works.
    storeOTP(mobile, otp || '2FACTOR', { provider: '2factor', sessionId: data.Details || null });
    return { provider: '2factor', sessionId: data.Details || null };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('SMS provider not configured');
  }
  console.log(`[DEV] OTP for ${key}: ${otp}`);
  storeOTP(mobile, otp, { provider: 'local' });
  return { provider: 'local' };
};

const verifyOTP = async (mobile, otp) => {
  const key = normalizeMobile(mobile);
  const record = otpStore.get(key);

  if (has2Factor()) {
    // Prefer 2factor verification. User-provided flow: /SMS/VERIFY3/<mobile91>/<otp>
    try {
      const apiKey = process.env.TWOFACTOR_API_KEY;
      const url = `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY3/${to91(mobile)}/${encodeURIComponent(String(otp))}`;
      const res = await fetch(url);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.Status === 'Success') {
        otpStore.delete(key);
        return { valid: true };
      }
      // Fallback: session verify if AUTOGEN session exists
      if (record?.sessionId) {
        const url2 = `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY/${encodeURIComponent(record.sessionId)}/${encodeURIComponent(String(otp))}`;
        const res2 = await fetch(url2);
        const data2 = await res2.json().catch(() => ({}));
        if (res2.ok && data2?.Status === 'Success') {
          otpStore.delete(key);
          return { valid: true };
        }
      }
      return { valid: false, reason: data?.Details || 'Invalid OTP' };
    } catch (e) {
      return { valid: false, reason: 'OTP verification failed' };
    }
  }

  return verifyLocalOTP(mobile, otp);
};

module.exports = { generateOTP, storeOTP, verifyOTP, sendOTP };
