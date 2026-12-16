import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authAPI, partnerAPI } from '../../services/api';
import { getItem, setItem, deleteItem } from '../../utils/storage';
import { STORAGE_KEYS } from '../../constants';

export const loginPartner = createAsyncThunk('auth/loginPartner', async (creds, { rejectWithValue }) => {
  try {
    const res = await authAPI.login(creds);
    const { accessToken, refreshToken, partner } = res.data.data;
    await setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
    await setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    await setItem(STORAGE_KEYS.PARTNER_DATA, JSON.stringify(partner));
    return { accessToken, partner };
  } catch (err) { return rejectWithValue(err.response?.data?.message || err.message || 'Login failed'); }
});

export const loadPartnerSession = createAsyncThunk('auth/loadSession', async () => {
  const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const raw   = await getItem(STORAGE_KEYS.PARTNER_DATA);
  if (!token || !raw) return null;
  return { token, partner: JSON.parse(raw) };
});

export const refreshPartnerProfile = createAsyncThunk('auth/refreshProfile', async (_, { rejectWithValue }) => {
  try {
    const res = await partnerAPI.getMe();
    const partner = res.data.data;
    await setItem(STORAGE_KEYS.PARTNER_DATA, JSON.stringify(partner));
    return partner;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || err.message || 'Could not refresh partner profile');
  }
});

export const logoutPartner = createAsyncThunk('auth/logout', async () => {
  try { const rt = await getItem(STORAGE_KEYS.REFRESH_TOKEN); if (rt) await authAPI.logout(rt); } catch {}
  await deleteItem(STORAGE_KEYS.ACCESS_TOKEN);
  await deleteItem(STORAGE_KEYS.REFRESH_TOKEN);
  await deleteItem(STORAGE_KEYS.PARTNER_DATA);
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { token: null, partner: null, loading: false, error: null, sessionLoaded: false },
  reducers: { clearError: (s) => { s.error = null; } },
  extraReducers: (b) => {
    b.addCase(loginPartner.pending,   (s) => { s.loading = true; s.error = null; })
     .addCase(loginPartner.fulfilled, (s, a) => { s.loading = false; s.token = a.payload.accessToken; s.partner = a.payload.partner; })
     .addCase(loginPartner.rejected,  (s, a) => { s.loading = false; s.error = a.payload; })
     .addCase(loadPartnerSession.fulfilled, (s, a) => { s.sessionLoaded = true; if (a.payload) { s.token = a.payload.token; s.partner = a.payload.partner; } })
     .addCase(refreshPartnerProfile.fulfilled, (s, a) => { s.partner = a.payload; })
     .addCase(logoutPartner.fulfilled, (s) => { s.token = null; s.partner = null; });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;
