# Payment Gateway - Quick Reference

## 🚀 Start Testing Now (Dev Mode)

**Everything works out of the box - no setup needed!**

### Step 1: Backend Running?

```powershell
cd backend
npm run dev
```

Expected: `✓ Server running on port 5000`

### Step 2: Frontend Running?

```powershell
cd customer-app
npm start
```

Expected: `Expo server ready at http://localhost:8082`

### Step 3: Test Flow

1. Open: http://localhost:8082
2. Login with OTP (mobile: 9876543210)
3. Add items to cart
4. Go to checkout
5. Click "Pay Now"
6. See payment screen with order summary
7. Click "Pay Now" button
8. Confirm in alert (dev mode)
9. ✅ Order confirmed!

---

## 📁 Files Added

```
customer-app/
├── src/screens/Payment/
│   ├── PaymentScreen.jsx ..................... Payment UI + Razorpay integration
│   └── OrderConfirmationScreen.jsx ........... Post-payment confirmation
└── src/store/slices/
    └── paymentSlice.js ....................... Redux state management
```

---

## 🎯 Payment Flow

```
User adds items → Checkout button
    ↓
Navigate to PaymentScreen ({ orderId, orderData })
    ↓
useEffect: Fetch payment order from backend
    ↓
Backend returns: gatewayOrderId, amount, razorpayKeyId
    ↓
Frontend checks: mock mode or production?
    ↓
├─ MOCK (Dev): Show "🧪 DEV MODE" badge
│  User clicks "Pay Now"
│  User confirms in alert
│  POST /verify with dev_signature
│  ✅ Order confirmed
│
└─ PRODUCTION: Show "🔒 Secure Razorpay" badge
   User clicks "Pay Now"
   Razorpay checkout opens
   User enters payment details
   Razorpay validates payment
   POST /verify with real signature
   ✅ Order confirmed
```

---

## 🧪 Dev Mode Test (No Credentials Needed)

**Current Setup** (default):
```env
# backend/.env
RAZORPAY_KEY_ID=XXXX_XXXX_XXXX_XXXX_XXXX
RAZORPAY_KEY_SECRET=XXXX_XXXX_XXXX_XXXX_XXXX
NODE_ENV=development
```

**What you see**:
- Backend returns `mock: true`
- Payment screen shows: "🧪 DEV MODE - Simulated Payment"
- User clicks "Pay Now"
- Alert appears: "Confirm simulated payment?"
- User confirms
- Backend receives `gatewaySignature: 'dev_signature'`
- ✅ Treated as successful payment

**Use this for**: Local testing, demos, development

---

## 🧮 Test Mode (Razorpay Test Keys)

**Setup** (optional for testing):

1. Create account: https://razorpay.com
2. Get test keys from: Dashboard → Settings → API Keys
3. Update `backend/.env`:

```env
RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXXX
RAZORPAY_KEY_SECRET=XXXXXXXXXXXXXXX
NODE_ENV=development
```

4. Restart backend

**What you see**:
- Payment screen shows: "🔒 Secure Razorpay Gateway"
- User clicks "Pay Now"
- Razorpay checkout modal opens
- Use test card: 4111 1111 1111 1111
- Expiry: Any future date, CVV: Any 3 digits
- OTP: 1111
- ✅ Real Razorpay integration tested

**Use this for**: Integration testing with real gateway

---

## 💰 Production Mode (Live Keys)

**Setup**:

1. Activate Live Mode in Razorpay Dashboard
2. Get live keys: Dashboard → Settings → API Keys
3. Update `backend/.env`:

```env
RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXXXX
RAZORPAY_KEY_SECRET=XXXXXXXXXXXXXXX
RAZORPAY_WEBHOOK_SECRET=XXXXXXXXXXXXXXX
NODE_ENV=production
```

4. Configure Webhook:
   - Dashboard → Settings → Webhooks
   - URL: `https://your-domain.com/api/v1/payments/webhook`
   - Events: `payment.captured`, `payment.failed`

5. Deploy backend to live server

**What you see**:
- Real Razorpay checkout
- Real card payments processed
- Real money charged
- Webhooks validate payments

**Use this for**: Production deployment

---

## 🔄 Switching Between Modes

### Dev Mode → Test Mode

```env
# Change this:
RAZORPAY_KEY_ID=XXXX_XXXX_XXXX_XXXX_XXXX

# To this:
RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXXX
```

Restart backend: `Ctrl+C` then `npm run dev`

### Test Mode → Production Mode

```env
# Change this:
RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXXX

# To this:
RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXXXX
NODE_ENV=production
```

Restart backend and redeploy

---

## ✅ Integration Checklist

- [x] Backend payment controller implemented
- [x] Frontend PaymentScreen created
- [x] Order confirmation screen created
- [x] Redux payment slice created
- [x] Dev mode working (no setup needed)
- [x] Test mode ready (just add credentials)
- [x] Production ready (get live keys)

---

## 📊 Endpoints

### Create Payment Order

```http
POST /api/v1/payments/create
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "orderId": "ORDER_ID"
}
```

**Response**:
```json
{
  "gatewayOrderId": "order_xxx",
  "amount": 299.99,
  "amountPaise": 29999,
  "currency": "INR",
  "paymentId": "PAYMENT_ID",
  "razorpayKeyId": "rzp_test_xxx",
  "mock": false,
  "customer": {
    "name": "John Doe",
    "mobile": "9876543210"
  }
}
```

### Verify Payment

```http
POST /api/v1/payments/verify
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "gatewayOrderId": "order_xxx",
  "gatewayPaymentId": "pay_xxx",
  "gatewaySignature": "signature_xxx",
  "orderId": "ORDER_ID"
}
```

**Response**:
```json
{
  "status": "success",
  "data": {
    "payment": { ... },
    "order": { ... }
  },
  "message": "Payment verified and order confirmed"
}
```

---

## 🧪 Test Card Numbers

| Card | Number | Exp | CVV | OTP |
|------|--------|-----|-----|-----|
| Visa | 4111 1111 1111 1111 | Any | Any | 1111 |
| Mastercard | 5555 5555 5555 4444 | Any | Any | 1111 |
| Amex | 3782 822463 10005 | Any | Any | 1111 |

---

## 🛠️ Development Commands

```powershell
# Backend
cd backend
npm run dev              # Start with nodemon (auto-reload)
npm start               # Start production mode

# Frontend
cd customer-app
npm start               # Start Expo
npm run web             # Web only
npm run android         # Android only
npm run ios             # iOS only
```

---

## 📱 Testing Checklist

- [ ] Dev mode: Simulated payment works
- [ ] Test mode: Real Razorpay integration works
- [ ] Payment screen shows correct order total
- [ ] Confirmation screen appears after payment
- [ ] Order status changes to "confirmed"
- [ ] User can track order
- [ ] Payment history saved in database
- [ ] Error handling works (payment failure)

---

## 🆘 If Something Goes Wrong

### Payment button not responding

**Check**: Backend is running (`npm run dev`)

### "Order not found" error

**Check**: 
- Order exists in database
- Correct orderId passed to PaymentScreen
- User is logged in

### Razorpay modal not opening (web)

**Check**:
- RAZORPAY_KEY_ID in backend/.env is set
- Key starts with `rzp_test_` or `rzp_live_`
- Not using placeholder `XXXX_XXXX`

### Payment marked as failed but shouldn't

**Check**:
- Backend webhook secret is correct
- If dev mode: check `gatewaySignature` is `dev_signature`
- If production: check signature validation logic

---

## 🚀 Next Steps

1. ✅ Test in dev mode locally (payment-screen-integration DONE)
2. Add payment to your cart/checkout flow
3. Test with Razorpay test keys (optional)
4. Deploy backend with live keys
5. Go live! 🎉

---

## 📚 Resources

- **Backend Implementation**: `backend/src/controllers/paymentController.js`
- **Frontend Implementation**: `customer-app/src/screens/Payment/PaymentScreen.jsx`
- **Redux State**: `customer-app/src/store/slices/paymentSlice.js`
- **Full Setup Guide**: `PAYMENT_GATEWAY_SETUP.md`

---

**You're all set!** Payment gateway is ready to process orders. 💳
