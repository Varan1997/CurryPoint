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
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.Status !== 'Success') {
        throw new Error(data?.Details || 'Failed to send OTP via 2Factor');
      }
      // Store with sessionId for verification
      storeOTP(mobile, otp, { provider: '2factor', sessionId: data.Details || null });
      return { provider: '2factor', sessionId: data.Details || null };
    } catch (err) {
      console.error('[2Factor Send Error]', err.message);
      // Fallback to local OTP on 2Factor failure
      console.log(`[OTP Fallback] For mobile ${key}: ${otp}`);
      storeOTP(mobile, otp, { provider: 'local' });
      return { provider: 'local' };
    }
  }

  // Fallback: Use local OTP for development/testing (no SMS provider configured)
  console.log(`[OTP] For mobile ${key}: ${otp}`);
  storeOTP(mobile, otp, { provider: 'local' });
  return { provider: 'local' };
};

const verifyOTP = async (mobile, otp) => {
  const key = normalizeMobile(mobile);
  const record = otpStore.get(key);

  // If stored locally (either fallback or dev mode), use local verification
  if (record?.provider === 'local' || !has2Factor()) {
    return verifyLocalOTP(mobile, otp);
  }

  if (has2Factor()) {
    try {
      const apiKey = process.env.TWOFACTOR_API_KEY;
      
      // Try VERIFY3 endpoint first (direct OTP verification)
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
      const url = `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY3/${to91(mobile)}/${encodeURIComponent(String(otp))}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json().catch(() => ({}));
      
      if (res.ok && data?.Status === 'Success') {
        otpStore.delete(key);
        return { valid: true };
      }

      // If VERIFY3 fails, try session-based verification if sessionId exists
      if (record?.sessionId) {
        const url2 = `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY/${encodeURIComponent(record.sessionId)}/${encodeURIComponent(String(otp))}`;
        const res2 = await fetch(url2, { signal: controller.signal });
        const data2 = await res2.json().catch(() => ({}));
        
        if (res2.ok && data2?.Status === 'Success') {
          otpStore.delete(key);
          return { valid: true };
        }
      }

      // If all else fails, fall back to local verification
      return verifyLocalOTP(mobile, otp);
    } catch (err) {
      console.error('[2Factor Verify Error]', err.message);
      // On 2Factor error, fallback to local verification
      return verifyLocalOTP(mobile, otp);
    }
  }

  return verifyLocalOTP(mobile, otp);
};

module.exports = { generateOTP, storeOTP, verifyOTP, sendOTP };
