import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getItem, setItem, deleteItem } from '../../utils/storage';
import { authAPI, serviceAreaAPI } from '../../services/api';
import { STORAGE_KEYS } from '../../constants';
import * as Location from 'expo-location';

export const sendOTP = createAsyncThunk('auth/sendOTP', async (mobile, { rejectWithValue }) => {
  try {
    const res = await authAPI.sendOTP(mobile);
    const data = res.data?.data || {};
    return { mobile, ...data };
  } catch (err) {
    const msg = err.response?.data?.message
      || (err.request ? 'Cannot reach server. Check backend is running and API URL is correct.' : err.message)
      || 'Failed to send OTP';
    return rejectWithValue(msg);
  }
});

export const verifyOTPAndRegister = createAsyncThunk(
  'auth/verifyOTP',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await authAPI.verifyOTP(payload);
      const data = res.data?.data || {};
      const { accessToken, refreshToken, customer, isEligible, isNewUser, businessUnit } = data;

      // Outside-area users get no session. Clear any stale session from earlier attempts.
      if (!accessToken) {
        await deleteItem(STORAGE_KEYS.ACCESS_TOKEN);
        await deleteItem(STORAGE_KEYS.REFRESH_TOKEN);
        await deleteItem(STORAGE_KEYS.CUSTOMER_DATA);
        return { accessToken: null, customer: null, isEligible: !!isEligible, isNewUser: !!isNewUser, businessUnit: businessUnit || null, message: res.data?.message };
      }

      await setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      if (refreshToken) await setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      if (customer) await setItem(STORAGE_KEYS.CUSTOMER_DATA, JSON.stringify(customer));
      return { accessToken, customer, isEligible: !!isEligible, isNewUser: !!isNewUser, businessUnit: businessUnit || null, message: res.data?.message };
    } catch (err) {
      const msg = err.response?.data?.message
        || (err.request ? 'Cannot reach server. Check backend is running and API URL is correct.' : err.message)
        || 'OTP verification failed';
      return rejectWithValue(msg);
    }
  }
);

export const checkLocationEligibility = createAsyncThunk(
  'auth/checkLocation',
  async (_, { rejectWithValue }) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return rejectWithValue('Location permission denied');
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const res = await serviceAreaAPI.checkEligibility(loc.coords.latitude, loc.coords.longitude);
      return { ...res.data.data, coords: loc.coords };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Location check failed');
    }
  }
);

export const restoreSession = createAsyncThunk('auth/restore', async (_, { rejectWithValue }) => {
  try {
    const token    = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const raw      = await getItem(STORAGE_KEYS.CUSTOMER_DATA);
    const customer = raw ? JSON.parse(raw) : null;
    return { token, customer };
  } catch {
    return rejectWithValue('No session');
  }
});

export const logoutCustomer = createAsyncThunk('auth/logout', async (_, { getState }) => {
  try {
    const rt = await getItem(STORAGE_KEYS.REFRESH_TOKEN);
    if (rt) await authAPI.logout(rt);
  } catch {}
  await deleteItem(STORAGE_KEYS.ACCESS_TOKEN);
  await deleteItem(STORAGE_KEYS.REFRESH_TOKEN);
  await deleteItem(STORAGE_KEYS.CUSTOMER_DATA);
});

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    token:        null,
    customer:     null,
    mobile:       null,
    loading:      false,
    error:        null,
    otpSent:      false,
    otpMeta:      null,
    sessionReady: false,
  },
  reducers: {
    clearError:   (state) => { state.error = null; },
    clearOTPSent: (state) => { state.otpSent = false; state.otpMeta = null; },
    clearSession: (state) => {
      state.token = null; state.customer = null; state.mobile = null;
      state.otpSent = false; state.otpMeta = null; state.error = null;
    },
    setCustomer: (state, action) => { state.customer = action.payload; },
    updateFCMToken: (state, action) => {
      if (state.customer) state.customer.fcmToken = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // sendOTP
      .addCase(sendOTP.pending,   (state) => { state.loading = true; state.error = null; })
      .addCase(sendOTP.fulfilled, (state, action) => { 
        state.loading = false; 
        state.otpSent = true; 
        state.mobile = action.payload?.mobile || action.payload; 
        state.otpMeta = typeof action.payload === 'object' ? action.payload : null;
      })
      .addCase(sendOTP.rejected,  (state, action) => { state.loading = false; state.error = action.payload; })
      // verifyOTP
      .addCase(verifyOTPAndRegister.pending,   (state) => { state.loading = true; state.error = null; })
      .addCase(verifyOTPAndRegister.fulfilled, (state, action) => {
        state.loading  = false;
        state.token    = action.payload.accessToken;
        state.customer = action.payload.customer;
      })
      .addCase(verifyOTPAndRegister.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      // restoreSession
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.token        = action.payload.token;
        state.customer     = action.payload.customer;
        state.sessionReady = true;
      })
      .addCase(restoreSession.rejected, (state) => { state.sessionReady = true; })
      // logout
      .addCase(logoutCustomer.fulfilled, (state) => {
        state.token = null; state.customer = null; state.otpSent = false;
      });
  },
});

export const { clearError, clearOTPSent, clearSession, setCustomer, updateFCMToken } = authSlice.actions;
export default authSlice.reducer;





