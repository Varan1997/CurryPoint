import { createSlice } from '@reduxjs/toolkit';

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],           // { menuItem, name, price, isVeg, quantity }
    businessUnit: null,
    scheduleId: null,
    useRegisteredLocation: true,
    currentCoords: null,
  },
  reducers: {
    addToCart: (state, action) => {
      const { menuItem, name, price, isVeg } = action.payload;
      const existing = state.items.find((i) => i.menuItem === menuItem);
      if (existing) {
        existing.quantity += 1;
      } else {
        state.items.push({ menuItem, name, price, isVeg, quantity: 1 });
      }
    },
    removeFromCart: (state, action) => {
      const existing = state.items.find((i) => i.menuItem === action.payload);
      if (existing) {
        if (existing.quantity > 1) existing.quantity -= 1;
        else state.items = state.items.filter((i) => i.menuItem !== action.payload);
      }
    },
    deleteFromCart: (state, action) => {
      state.items = state.items.filter((i) => i.menuItem !== action.payload);
    },
    clearCart: (state) => {
      state.items = [];
      state.businessUnit = null;
      state.scheduleId = null;
    },
    setOrderContext: (state, action) => {
      const { businessUnit, scheduleId, useRegisteredLocation, currentCoords } = action.payload;
      state.businessUnit           = businessUnit;
      state.scheduleId             = scheduleId;
      state.useRegisteredLocation  = useRegisteredLocation;
      state.currentCoords          = currentCoords || null;
    },
  },
});

// Selectors
export const selectCartTotal   = (state) => state.cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
export const selectCartCount   = (state) => state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const selectDeliveryFee = () => 0;

export const { addToCart, removeFromCart, deleteFromCart, clearCart, setOrderContext } = cartSlice.actions;
export default cartSlice.reducer;
