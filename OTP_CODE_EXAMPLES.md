# OTP Implementation - Code Examples & Reference

## 🔧 Backend Code Examples

### 1. OTP Utils (`src/utils/otpUtils.js`)

```javascript
// Generate 6-digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Store OTP with 5-minute expiration
const storeOTP = (mobile, otp, meta = {}) => {
  const key = normalizeMobile(mobile); // Remove non-digits, last 10
  const expiresAt = Date.now() + (5 * 60 * 1000); // 5 minutes
  otpStore.set(key, { otp, expiresAt, attempts: 0, ...meta });
};

// Verify OTP
const verifyOTP = async (mobile, otp) => {
  const key = normalizeMobile(mobile);
  const record = otpStore.get(key);

  // Check if exists
  if (!record) return { valid: false, reason: 'OTP not found or expired' };

  // Check expiration
  if (Date.now() > record.expiresAt) {
    otpStore.delete(key);
    return { valid: false, reason: 'OTP expired' };
  }

  // Check attempts
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(key);
    return { valid: false, reason: 'Too many attempts' };
  }

  // Check OTP match
  if (record.otp !== String(otp)) {
    return { valid: false, reason: 'Invalid OTP' };
  }

  // Success
  otpStore.delete(key);
  return { valid: true };
};

// Send OTP
const sendOTP = async (mobile, otp) => {
  if (process.env.TWOFACTOR_API_KEY && process.env.TWOFACTOR_API_KEY !== 'XXXX') {
    // Production: Send via SMS API
    const url = `https://2factor.in/API/V1/${apiKey}/SMS/+91${key}/AUTOGEN/${template}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data?.Status !== 'Success') throw new Error(data?.Details);
    storeOTP(mobile, otp, { provider: '2factor', sessionId: data.Details });
    return { provider: '2factor' };
  } else {
    // Development: Print to console
    console.log(`[DEV] OTP for ${normalizeMobile(mobile)}: ${otp}`);
    storeOTP(mobile, otp, { provider: 'local' });
    return { provider: 'local' };
  }
};
```

### 2. Auth Controller (`src/controllers/authController.js`)

```javascript
// Send OTP endpoint
exports.sendOTP = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return error(res, 'Mobile number is required', 400);

    const otp = generateOTP();
    await sendOTP(mobile, otp);

    return success(res, {}, 'OTP sent successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// Verify OTP & Register endpoint
exports.verifyOTPAndRegister = async (req, res) => {
  try {
    const { mobile, otp, name, pinCode, latitude, longitude } = req.body;

    // 1. Verify OTP
    const result = verifyOTP(mobile, otp);
    if (!result.valid) return error(res, result.reason, 400);

    // 2. Check/create user
    let user = await User.findOne({ mobile, role: ROLES.CUSTOMER });
    let customer = await Customer.findOne({ mobile });
    let isNewUser = false;

    if (!user) {
      // New user: validate inputs
      if (!name || name.trim().length < 2) {
        return error(res, 'Name is required for new registration', 400);
      }
      const lat = parseFloat(latitude);
      const lng = parseFloat(longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return error(res, 'Current location is required', 400);
      }

      // 3. Check service area
      const areas = await ServiceArea.find({ isEnabled: true }).populate('businessUnit');
      let matchedBU = null;
      for (const area of areas) {
        if (area.type === 'radius' && isPointInRadius(lat, lng, ...)) {
          matchedBU = area.businessUnit;
          break;
        } else if (area.type === 'polygon' && isPointInPolygon(lat, lng, ...)) {
          matchedBU = area.businessUnit;
          break;
        }
      }

      if (!matchedBU) {
        return success(res, {
          isEligible: false,
          isNewUser: true,
          businessUnit: null,
        }, 'Service not available in this area', 200);
      }

      // 4. Create user
      user = await User.create({
        role: ROLES.CUSTOMER,
        mobile,
        isActive: true
      });

      customer = await Customer.create({
        userId: user._id,
        name: name.trim(),
        mobile,
        pinCode,
        registeredLocation: { type: 'Point', coordinates: [lng, lat] },
        registeredBU: matchedBU._id,
        isEligible: true,
      });

      // 5. Create wallet
      await Wallet.create({
        userId: user._id,
        balance: 0,
        currency: 'INR'
      });

      isNewUser = true;
    }

    // 6. Generate tokens
    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id, role: user.role });

    // 7. Save refresh token
    user.refreshTokens.push({ token: refreshToken });
    if (user.refreshTokens.length > 5) user.refreshTokens = user.refreshTokens.slice(-5);
    await user.save();

    // 8. Return response
    return success(res, {
      accessToken,
      refreshToken,
      customer,
      isNewUser,
      isEligible: !!customer?.isEligible,
      businessUnit: customer?.registeredBU || null,
    }, isNewUser ? 'Registration successful' : 'Login successful');

  } catch (err) {
    return error(res, err.message, 500);
  }
};
```

### 3. Auth Routes (`src/routes/authRoutes.js`)

```javascript
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { otpLimiter } = require('../middleware/rateLimiter');

// Rate limited: 5 requests per minute
router.post('/customer/send-otp', otpLimiter, authController.sendOTP);
router.post('/customer/verify-otp', otpLimiter, authController.verifyOTPAndRegister);

module.exports = router;
```

---

## 📱 Frontend Code Examples

### 1. Redux Auth Slice (`src/store/slices/authSlice.js`)

```javascript
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as SecureStore from 'expo-secure-store';
import { authAPI } from '../../services/api';
import { STORAGE_KEYS } from '../../constants';

// Thunk: Send OTP
export const sendOTP = createAsyncThunk('auth/sendOTP', async (mobile, { rejectWithValue }) => {
  try {
    await authAPI.sendOTP(mobile);
    return mobile;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to send OTP');
  }
});

// Thunk: Verify OTP & Register
export const verifyOTPAndRegister = createAsyncThunk(
  'auth/verifyOTP',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await authAPI.verifyOTP(payload);
      const data = res.data?.data || {};
      const { accessToken, refreshToken, customer, isEligible, isNewUser, businessUnit } = data;

      if (!accessToken) {
        return { 
          accessToken: null, 
          customer: null, 
          isEligible: !!isEligible, 
          isNewUser: !!isNewUser, 
          businessUnit: businessUnit || null,
          message: res.data?.message 
        };
      }

      // Store tokens securely
      await SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      if (refreshToken) await SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      if (customer) await SecureStore.setItemAsync(STORAGE_KEYS.CUSTOMER_DATA, JSON.stringify(customer));

      return { accessToken, customer, isEligible: !!isEligible, isNewUser: !!isNewUser, businessUnit: businessUnit || null };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'OTP verification failed');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    token: null,
    customer: null,
    mobile: null,
    loading: false,
    error: null,
    otpSent: false,
    sessionReady: false,
  },
  reducers: {
    clearError: (state) => { state.error = null; },
    clearOTPSent: (state) => { state.otpSent = false; },
  },
  extraReducers: (builder) => {
    builder
      // sendOTP
      .addCase(sendOTP.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(sendOTP.fulfilled, (state, action) => {
        state.loading = false;
        state.otpSent = true;
        state.mobile = action.payload;
      })
      .addCase(sendOTP.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // verifyOTPAndRegister
      .addCase(verifyOTPAndRegister.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyOTPAndRegister.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.accessToken;
        state.customer = action.payload.customer;
      })
      .addCase(verifyOTPAndRegister.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, clearOTPSent } = authSlice.actions;
export default authSlice.reducer;
```

### 2. OTP Screen Component (`src/screens/auth/OTPScreen.jsx`)

```javascript
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { verifyOTPAndRegister, sendOTP, clearError } from '../../store/slices/authSlice';
import * as Location from 'expo-location';
import { COLORS, SIZES, RADIUS } from '../../constants/theme';
import Button from '../../components/common/Button';

const OTP_LENGTH = 6;
const nativeDriver = Platform.OS !== 'web';

export default function OTPScreen({ navigation, route }) {
  const { mobile } = route.params;
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [timer, setTimer] = useState(60);
  const [locationLoading, setLocationLoading] = useState(false);
  const insets = useSafeAreaInsets();
  const inputRef = useRef(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const interval = setInterval(() => setTimer((t) => (t > 0 ? t - 1 : 0)), 1000);
    return () => clearInterval(interval);
  }, []);

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: nativeDriver }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: nativeDriver }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: nativeDriver }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: nativeDriver }),
    ]).start();
  };

  const handleVerify = async () => {
    if (otp.length < OTP_LENGTH) {
      shake();
      return;
    }

    dispatch(clearError());
    setLocationLoading(true);

    try {
      // Request location permission
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationLoading(false);
        alert('Location permission is required');
        return;
      }

      // Get current location
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = loc.coords;

      setLocationLoading(false);

      // Dispatch verification
      const payload = { mobile, otp, name: name || undefined, latitude, longitude };
      const result = await dispatch(verifyOTPAndRegister(payload));

      if (result.meta.requestStatus === 'fulfilled') {
        const data = result.payload || {};
        if (data.accessToken && data.customer?.isEligible) {
          navigation.replace('MainTabs');
        } else {
          navigation.replace('LocationVerification', {
            reason: data.message || 'Service not available in this area',
            coords: { latitude, longitude },
          });
        }
      } else {
        shake();
      }
    } catch (e) {
      setLocationLoading(false);
      alert('Could not get your location. Please enable GPS.');
    }
  };

  const resend = async () => {
    if (timer > 0) return;
    setTimer(60);
    setOtp('');
    await dispatch(sendOTP(mobile));
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 24 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Verify OTP</Text>
        <Text style={styles.subtitle}>Sent to +91 {mobile}</Text>
      </View>

      <View style={styles.body}>
        {/* Name field */}
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Your Name <Text style={styles.optional}>(if new user)</Text></Text>
          <TextInput
            style={styles.nameInput}
            placeholder="Enter your full name"
            value={name}
            onChangeText={setName}
            placeholderTextColor={COLORS.textLight}
          />
        </View>

        {/* OTP input */}
        <Text style={styles.label}>Enter OTP</Text>
        <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
          <TouchableOpacity onPress={() => inputRef.current?.focus()} activeOpacity={1}>
            <View style={styles.otpRow}>
              {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.otpBox,
                    otp.length === i && styles.otpBoxActive,
                    otp[i] && styles.otpBoxFilled,
                  ]}
                >
                  <Text style={styles.otpDigit}>{otp[i] || ''}</Text>
                </View>
              ))}
            </View>
          </TouchableOpacity>
          <TextInput
            ref={inputRef}
            value={otp}
            onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, OTP_LENGTH))}
            keyboardType="number-pad"
            maxLength={OTP_LENGTH}
            style={styles.hiddenInput}
            autoFocus
          />
        </Animated.View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Resend button */}
        <TouchableOpacity onPress={resend} disabled={timer > 0} style={styles.resend}>
          <Text style={[styles.resendText, timer > 0 && styles.resendDisabled]}>
            {timer > 0 ? `Resend OTP in ${timer}s` : 'Resend OTP'}
          </Text>
        </TouchableOpacity>

        {/* Verify button */}
        <Button
          title={locationLoading ? 'Getting Location…' : 'Verify & Continue'}
          onPress={handleVerify}
          loading={loading || locationLoading}
          disabled={otp.length < OTP_LENGTH}
          size="full"
          style={{ marginTop: 24 }}
        />

        <Text style={styles.note}>
          📍 We'll check your location to confirm service availability.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: { paddingHorizontal: 24, paddingBottom: 32, backgroundColor: COLORS.secondary },
  backBtn: { marginBottom: 16 },
  backText: { color: 'rgba(255,255,255,0.7)', fontSize: SIZES.base },
  title: { fontSize: SIZES.xxxl, fontWeight: '800', color: COLORS.white, marginBottom: 6 },
  subtitle: { fontSize: SIZES.base, color: 'rgba(255,255,255,0.65)' },
  body: { flex: 1, padding: 24 },
  fieldWrap: { marginBottom: 24 },
  label: { fontSize: SIZES.sm, fontWeight: '600', color: COLORS.textMid, marginBottom: 8 },
  optional: { fontWeight: '400', color: COLORS.textLight },
  nameInput: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.lg, padding: 14, fontSize: SIZES.base },
  otpRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  otpBox: { flex: 1, height: 56, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.lg, alignItems: 'center', justifyContent: 'center' },
  otpBoxActive: { borderColor: COLORS.primary, backgroundColor: '#fff7ed' },
  otpBoxFilled: { borderColor: COLORS.primary },
  otpDigit: { fontSize: SIZES.xl, fontWeight: '700', color: COLORS.text },
  hiddenInput: { position: 'absolute', opacity: 0 },
  error: { marginTop: 10, fontSize: SIZES.sm, color: COLORS.error, textAlign: 'center' },
  resend: { alignSelf: 'center', marginTop: 16 },
  resendText: { fontSize: SIZES.base, fontWeight: '600', color: COLORS.primary },
  resendDisabled: { color: COLORS.textLight },
  note: { marginTop: 24, fontSize: SIZES.sm, color: COLORS.textLight, textAlign: 'center' },
});
```

### 3. API Service (`src/services/api.js`)

```javascript
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL, STORAGE_KEYS } from '../constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Auto-attach token to requests
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
        if (!refresh) throw new Error('No refresh token');

        const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken: refresh });
        const { accessToken, refreshToken: newRefresh } = res.data.data;

        await SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
        await SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, newRefresh);

        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        await SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
        await SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  sendOTP: (mobile) => api.post('/auth/customer/send-otp', { mobile }),
  verifyOTP: (data) => api.post('/auth/customer/verify-otp', data),
  logout: (rt) => api.post('/auth/logout', { refreshToken: rt }),
};
```

---

## 🧪 Curl Testing Examples

### Send OTP
```bash
curl -X POST http://localhost:5000/auth/customer/send-otp \
  -H "Content-Type: application/json" \
  -d '{"mobile":"9876543210"}'
```

### Verify OTP
```bash
curl -X POST http://localhost:5000/auth/customer/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "mobile":"9876543210",
    "otp":"123456",
    "name":"John Doe",
    "latitude":17.3850,
    "longitude":78.4867
  }'
```

---

## 🔄 Usage in Components

### In Login Screen
```javascript
const handleSendOTP = async () => {
  dispatch(sendOTP(mobile))
    .then(result => {
      if (result.meta.requestStatus === 'fulfilled') {
        navigation.navigate('OTPVerification', { mobile });
      }
    });
};
```

### In OTP Screen
```javascript
const handleVerifyOTP = async () => {
  const loc = await Location.getCurrentPositionAsync();
  const payload = {
    mobile,
    otp,
    name,
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
  };
  
  dispatch(verifyOTPAndRegister(payload));
};
```

---

## 📊 Data Models

### User Model
```javascript
{
  _id: ObjectId,
  role: "CUSTOMER", // or "PARTNER", "ADMIN"
  mobile: "9876543210",
  email: "user@example.com",
  password: "hashed_password", // For partner/admin
  isActive: true,
  refreshTokens: [
    { token: "jwt_token", createdAt: Date }
  ],
  createdAt: Date,
  updatedAt: Date
}
```

### Customer Model
```javascript
{
  _id: ObjectId,
  userId: ObjectId,
  name: "John Doe",
  mobile: "9876543210",
  pinCode: "500001",
  registeredLocation: {
    type: "Point",
    coordinates: [78.4867, 17.3850]
  },
  registeredBU: ObjectId, // Business Unit
  isEligible: true,
  createdAt: Date,
  updatedAt: Date
}
```

---

## ✅ Verification Checklist

Before deploying to production:

- [ ] Backend OTP endpoints working
- [ ] Frontend OTP screen displays correctly
- [ ] Tokens stored securely
- [ ] Location permission requested
- [ ] Service area validation works
- [ ] Error messages display correctly
- [ ] Resend OTP works (after 60s)
- [ ] Token refresh works
- [ ] Session persistence works
- [ ] Rate limiting enforced
- [ ] HTTPS configured
- [ ] Database connection stable
- [ ] Logs monitored
- [ ] Error tracking enabled

