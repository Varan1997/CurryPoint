import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { paymentAPI } from '../../services/api';

// Async Thunks
export const createPaymentOrder = createAsyncThunk(
  'payment/createOrder',
  async (orderId, { rejectWithValue }) => {
    try {
      const response = await paymentAPI.createOrder({ orderId });
      return response.data?.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create payment order');
    }
  }
);

export const verifyPayment = createAsyncThunk(
  'payment/verify',
  async (paymentData, { rejectWithValue }) => {
    try {
      const response = await paymentAPI.verify(paymentData);
      return response.data?.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Payment verification failed');
    }
  }
);

const initialState = {
  paymentOrder: null,
  verifiedPayment: null,
  loading: false,
  error: null,
  success: false,
};

const paymentSlice = createSlice({
  name: 'payment',
  initialState,
  reducers: {
    clearPaymentState: (state) => {
      state.paymentOrder = null;
      state.verifiedPayment = null;
      state.error = null;
      state.success = false;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Create Payment Order
    builder.addCase(createPaymentOrder.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(createPaymentOrder.fulfilled, (state, action) => {
      state.loading = false;
      state.paymentOrder = action.payload;
      state.error = null;
    });
    builder.addCase(createPaymentOrder.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });

    // Verify Payment
    builder.addCase(verifyPayment.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(verifyPayment.fulfilled, (state, action) => {
      state.loading = false;
      state.verifiedPayment = action.payload;
      state.success = true;
      state.error = null;
    });
    builder.addCase(verifyPayment.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
      state.success = false;
    });
  },
});

export const { clearPaymentState, clearError } = paymentSlice.actions;
export default paymentSlice.reducer;
