# 2Factor.in OTP Integration Guide

## Overview

The Dinner Delivery app has **2Factor.in SMS provider integration built-in**. This guide walks you through enabling it for production OTP delivery.

## What is 2Factor.in?

2Factor.in is an India-based SMS provider for OTP delivery. It's reliable, cost-effective (₹0.50-1 per SMS), and handles high volumes. Perfect for delivery apps serving Indian customers.

---

## Step 1: Create 2Factor.in Account

### Register
1. Visit [2factor.in](https://2factor.in)
2. Click **"Sign Up"** → Enter email, password, company name
3. Verify email and login

### Complete Profile
1. Go to **"My Account"** → **"Company Details"**
2. Add business info, phone, address
3. Agree to terms and save

### Add Payment Method
1. Navigate to **"Billing"** → **"Add Money"**
2. Use credit/debit card or netbanking (minimum ₹500)
3. Balance is credited instantly

---

## Step 2: Get API Key & Create Template

### Get API Key
1. After login, go to **"My Account"** → **"API Settings"** (or **"Developers"**)
2. Copy your **API Key** (looks like: `12345ab67c8d9e0f1g2h3i4j5k6l7m8n`)
3. Keep this safe—don't share it

### Create OTP Template
1. Go to **"SMS"** → **"My Templates"** (or **"Manage Templates"**)
2. Click **"Add New Template"**
3. Fill in:
   - **Template Name**: `OTP1`
   - **Template Text**: `Your OTP for Dinner Delivery login is #OTP#. Valid for 5 minutes. Do not share.`
   - **Template Type**: Select **"OTP"**
4. Click **"Save"** and wait for approval (usually instant or within 1 hour)

### Verify Sender ID
1. Go to **"SMS"** → **"Sender IDs"** (or **"Approve Sender ID"**)
2. Add a **Sender ID** like `DINNER` or `DINMEAL` (max 6 chars, alphanumeric)
3. 2Factor.in will show this in SMS "From" field (varies by telecom; often shows as "DINMEAL" or "2FACTOR")

---

## Step 3: Configure Backend

### Add Credentials to `.env`

Edit `backend/.env`:

```env
# ─── OTP with 2Factor.in ──────────────────────────────────────────
OTP_EXPIRES_MINUTES=5
TWOFACTOR_API_KEY=12345ab67c8d9e0f1g2h3i4j5k6l7m8n
TWOFACTOR_TEMPLATE=OTP1
```

**Replace** `12345ab67c8d9e0f1g2h3i4j5k6l7m8n` with your actual API key.

### How It Works

The backend automatically switches between **dev mode** and **SMS mode**:

- **Dev Mode** (default): `TWOFACTOR_API_KEY=XXXX-XXXX-XXXX-XXXX-XXXX`
  - OTP printed to console
  - No SMS sent
  - Use for testing locally

- **SMS Mode** (production): `TWOFACTOR_API_KEY=<your_real_key>`
  - OTP sent via SMS to customer
  - Console logs contain transaction ID

---

## Step 4: Test OTP Flow

### Test in Development (Console OTP)

1. **Start Backend**
   ```powershell
   cd backend
   npm run dev
   ```

2. **Send OTP**
   ```bash
   curl -X POST http://localhost:5000/api/auth/customer/send-otp \
     -H "Content-Type: application/json" \
     -d '{"mobile":"9876543210"}'
   ```

3. **Check Console** for:
   ```
   [DEV] OTP for 9876543210: 123456
   ```

4. **Verify OTP**
   ```bash
   curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
     -H "Content-Type: application/json" \
     -d '{"mobile":"9876543210","otp":"123456","name":"John Doe","latitude":17.3850,"longitude":78.4867}'
   ```

### Test in Production (Real SMS)

1. **Update `.env`** with real API key (keep other configs)

2. **Restart Backend**
   ```powershell
   cd backend
   npm run dev
   # or: npm run start (for production)
   ```

3. **Send OTP**
   ```bash
   curl -X POST http://localhost:5000/api/auth/customer/send-otp \
     -H "Content-Type: application/json" \
     -d '{"mobile":"9876543210"}'
   ```

4. **Check Backend Console** for transaction details:
   ```
   Provider: 2factor
   SessionId: <2factor-session-id>
   ```

5. **Customer Receives SMS** in ~5 seconds (rarely delayed):
   ```
   Your OTP for Dinner Delivery login is 123456. Valid for 5 minutes. Do not share.
   ```

6. **Verify OTP**
   ```bash
   curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
     -H "Content-Type: application/json" \
     -d '{"mobile":"9876543210","otp":"123456","name":"John Doe","latitude":17.3850,"longitude":78.4867}'
   ```

   Response:
   ```json
   {
     "status": "success",
     "data": {
       "accessToken": "eyJhbGc...",
       "refreshToken": "eyJhbGc...",
       "customer": { "name": "John Doe", "mobile": "9876543210", ... },
       "isNewUser": true,
       "isEligible": true
     },
     "message": "Registration successful"
   }
   ```

---

## Step 5: Mobile App Integration

The React Native frontend **already handles 2Factor.in**. No changes needed.

### Flow (Automatic)
1. User enters mobile → Hits `POST /api/auth/customer/send-otp`
2. OTP sent via 2Factor.in
3. User enters OTP in app
4. App calls `POST /api/auth/customer/verify-otp`
5. Backend verifies OTP with 2Factor.in API
6. User logged in with JWT tokens

### No Frontend Changes Required

The `OTPScreen.jsx` and `authSlice.js` handle both dev and production modes automatically.

---

## Troubleshooting

### "SMS not received?"

| Issue | Solution |
|-------|----------|
| **OTP timeout (>10s)** | Check API key in 2factor.in dashboard—quota depleted? |
| **Wrong mobile format** | Use 10-digit format; backend converts to 91-prefix |
| **Template not approved** | Wait 1-2 hours or contact 2factor.in support |
| **Sender ID not showing** | Different telecom shows different sender; normal behavior |

### "API Error: Details = 'Invalid API Key'"

- Verify API key in `.env` matches 2factor.in dashboard
- Restart backend after changing `.env`
- API key must be exact (no spaces)

### "Session-based verify failed; fallback to VERIFY3"

- 2Factor.in has two verify modes:
  1. **Session-based** (`/VERIFY/<sessionId>/<otp>`): Used when AUTOGEN sends OTP
  2. **User-provided** (`/VERIFY3/<mobile91>/<otp>`): Direct mobile + OTP
- Code tries session first; if fails, retries with mobile. Both should work.

### "Rate limit: Too many OTP requests"

- Backend rate limits: **5 OTP per minute per mobile**
- Stored in memory; resets on server restart
- For DB-backed limiting, see `middleware/rateLimiter.js`

### "OTP works in dev console; fails in mobile app"

- Check **location permission**: OTP verify requires GPS (service area validation)
- Allow location access on phone
- Ensure device is in a configured service area

### "2Factor.in shows balance, but SMS not sending"

- Verify template is **approved** (status: green checkmark)
- Check **Sender ID** is approved
- In 2factor.in dashboard, go to **"SMS Logs"** to debug

---

## Production Checklist

Before deploying to production:

- [ ] 2Factor.in account created & verified
- [ ] Payment method added & balance > ₹500
- [ ] API key copied to backend `.env`
- [ ] OTP template created & approved
- [ ] Sender ID approved
- [ ] Rate limiting configured in backend
- [ ] Tested on real device (send & receive SMS)
- [ ] Service areas configured in MongoDB
- [ ] GPS coordinates verified in test mobile
- [ ] Error logging enabled (see logs if OTP fails)
- [ ] Backup OTP method planned (email fallback optional)

---

## Cost Estimation

- **OTP SMS**: ₹0.50–1 per SMS (varies by volume)
- **Minimum balance**: ₹500
- **500 OTPs**: ~₹250–500
- **1000 OTPs**: ~₹500–1000

No setup fees. Pay-as-you-go model.

---

## Alternative Providers

If 2Factor.in doesn't work for your region:

| Provider | Region | Cost | Integration |
|----------|--------|------|-------------|
| **Twilio** | Global | $0.03 | Need to add `twilio` npm package |
| **AWS SNS** | Global | ₹0.50-2 | Need AWS credentials |
| **Exotel** | India | ₹0.50-1 | Similar to 2Factor.in |
| **MSG91** | India | ₹0.40-1 | Alternative SMS gateway |

To add another provider, update `otpUtils.js`:
1. Add `if (hasProvider()) { }` block
2. Call provider API
3. Store OTP locally as fallback
4. Test with `.env` flag

---

## Support

- **2Factor.in Support**: [support@2factor.in](mailto:support@2factor.in) | +91-124-471-8888
- **Dashboard**: https://www.2factor.in/admin/
- **API Docs**: https://www.2factor.in/api/

---

## Code Reference

### Backend Files Modified

**File**: `backend/src/utils/otpUtils.js`
- `has2Factor()`: Checks if API key is set
- `sendOTP()`: Routes to 2Factor.in or console (dev)
- `verifyOTP()`: Verifies with 2Factor.in API

**File**: `backend/.env`
- `TWOFACTOR_API_KEY`: Your 2Factor.in API key
- `TWOFACTOR_TEMPLATE`: Template name (default: `OTP1`)

**Endpoints**:
- `POST /api/auth/customer/send-otp`: Trigger OTP send
- `POST /api/auth/customer/verify-otp`: Verify OTP & register/login

### Mobile Files (No Changes)

**File**: `customer-app/src/screens/auth/OTPScreen.jsx`
- Sends mobile to backend
- Displays OTP input boxes
- 60-sec countdown + resend

**File**: `customer-app/src/store/slices/authSlice.js`
- Redux thunks for send/verify
- Handles both dev & production responses

---

## Next Steps

1. **Sign up** on 2Factor.in
2. **Add funds** to account (₹500 min)
3. **Copy API key** to `backend/.env`
4. **Create OTP template** (wait for approval)
5. **Test** send & verify flow
6. **Deploy** to production with SMS enabled

You're now ready for real customer OTP authentication!
