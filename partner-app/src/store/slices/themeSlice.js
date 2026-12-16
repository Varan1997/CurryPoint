import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getItem } from '../../utils/storage';
import { STORAGE_KEYS } from '../../constants';

export const loadThemeMode = createAsyncThunk('theme/load', async () => {
  const mode = await getItem(STORAGE_KEYS.THEME_MODE);
  return mode === 'light' ? 'light' : 'dark';
});

const initialState = {
  mode: 'dark', // 'dark' | 'light'
  hydrated: false,
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    toggleTheme: (state) => {
      state.mode = state.mode === 'dark' ? 'light' : 'dark';
    },
    setThemeMode: (state, action) => {
      state.mode = action.payload === 'light' ? 'light' : 'dark';
    },
  },
  extraReducers: (b) => {
    b.addCase(loadThemeMode.fulfilled, (state, action) => {
      state.mode = action.payload;
      state.hydrated = true;
    });
    b.addCase(loadThemeMode.rejected, (state) => {
      state.hydrated = true;
    });
  },
});

export const { toggleTheme, setThemeMode } = themeSlice.actions;
export default themeSlice.reducer;
