import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { orderAPI, paymentAPI } from '../../services/api';

export const placeOrder = createAsyncThunk('order/place', async (payload, { rejectWithValue }) => {
  try {
    const res = await orderAPI.create(payload);
    return res.data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Order failed');
  }
});

export const fetchMyOrders = createAsyncThunk('order/fetchMy', async (_, { rejectWithValue }) => {
  try {
    const res = await orderAPI.myOrders();
    return res.data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to load orders');
  }
});

export const fetchOrder = createAsyncThunk('order/fetch', async (id, { rejectWithValue }) => {
  try {
    const res = await orderAPI.get(id);
    return res.data.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to load order');
  }
});

const orderSlice = createSlice({
  name: 'order',
  initialState: {
    currentOrder: null,
    orders:       [],
    loading:      false,
    error:        null,
  },
  reducers: {
    clearCurrentOrder: (state) => { state.currentOrder = null; },
    clearError:        (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(placeOrder.pending,   (state) => { state.loading = true; state.error = null; })
      .addCase(placeOrder.fulfilled, (state, action) => { state.loading = false; state.currentOrder = action.payload.order; })
      .addCase(placeOrder.rejected,  (state, action) => { state.loading = false; state.error = action.payload; })
      .addCase(fetchMyOrders.fulfilled, (state, action) => { state.orders = action.payload; })
      .addCase(fetchOrder.fulfilled,    (state, action) => { state.currentOrder = action.payload; });
  },
});

export const { clearCurrentOrder, clearError } = orderSlice.actions;
export default orderSlice.reducer;
