# 2Factor.in OTP - Quick Start (5 min setup)

## TL;DR

**Dev Mode** (console OTP):
```env
TWOFACTOR_API_KEY=XXXX-XXXX-XXXX-XXXX-XXXX
```
OTP prints to console. Test locally without SMS.

**Production Mode** (real SMS):
```env
TWOFACTOR_API_KEY=your_actual_api_key_from_2factor_in
```
OTP sent via SMS. Need 2Factor.in account + funds.

---

## 1. Setup 2Factor.in Account (2 min)

```
1. Go to https://2factor.in → Sign Up
2. Email verification
3. Add payment method (₹500 minimum)
4. Go to Account → API Settings → Copy API Key
5. Go to SMS → My Templates → Create template:
   - Name: OTP1
   - Text: "Your OTP is #OTP#. Valid 5 min."
   - Type: OTP
   - Wait for approval (instant usually)
```

---

## 2. Update Backend Config (1 min)

**File**: `backend/.env`

```env
TWOFACTOR_API_KEY=your_api_key_from_2factor_in
TWOFACTOR_TEMPLATE=OTP1
OTP_EXPIRES_MINUTES=5
```

---

## 3. Start Backend (30 sec)

```powershell
cd backend
npm run dev
```

Expected output:
```
✓ Connected to MongoDB
✓ Server running on port 5000
```

---

## 4. Test OTP Send

### Option A: cURL (command line)

```bash
curl -X POST http://localhost:5000/api/auth/customer/send-otp \
  -H "Content-Type: application/json" \
  -d '{"mobile":"9876543210"}'
```

Response:
```json
{
  "status": "success",
  "data": {},
  "message": "OTP sent successfully"
}
```

Backend console shows (if real SMS mode):
```
Provider: 2factor | SessionId: abc123xyz
```

### Option B: Postman

1. **New Request** → POST
2. **URL**: `http://localhost:5000/api/auth/customer/send-otp`
3. **Headers**: `Content-Type: application/json`
4. **Body** (JSON):
   ```json
   {
     "mobile": "9876543210"
   }
   ```
5. **Send** → Check response

### Option C: Mobile App

1. Start mobile app: `npm start` in `customer-app/`
2. Enter mobile: `9876543210`
3. Tap **"Send OTP"**
4. Check backend console for OTP

---

## 5. Verify OTP & Login

```bash
curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "mobile": "9876543210",
    "otp": "123456",
    "name": "John Doe",
    "latitude": 17.3850,
    "longitude": 78.4867
  }'
```

**Success Response**:
```json
{
  "status": "success",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "customer": {
      "_id": "507f1f77bcf86cd799439011",
      "mobile": "9876543210",
      "name": "John Doe",
      "isEligible": true
    },
    "isNewUser": true,
    "isEligible": true
  },
  "message": "Registration successful"
}
```

---

## 6. Troubleshoot (If Stuck)

| Problem | Solution |
|---------|----------|
| **"OTP not sent"** | Check 2Factor.in dashboard—template approved? API key correct? |
| **"Invalid OTP"** | Check backend console for actual OTP sent; ensure exact match |
| **"Service not available"** | GPS location not in configured service area; check latitude/longitude |
| **"Too many attempts"** | Rate limit: wait 1 min before resending |
| **"API key error"** | Restart backend after updating `.env` file |

---

## 7. Test Scenarios

### Scenario 1: New User Registration
```bash
# Send OTP
curl -X POST http://localhost:5000/api/auth/customer/send-otp \
  -d '{"mobile":"9876543210"}'

# Verify & Register
curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
  -d '{
    "mobile":"9876543210",
    "otp":"XXXXX",
    "name":"New Customer",
    "latitude":17.3850,
    "longitude":78.4867
  }'

# Response: isNewUser=true, tokens issued
```

### Scenario 2: Existing User Login
```bash
# Send OTP (same mobile)
curl -X POST http://localhost:5000/api/auth/customer/send-otp \
  -d '{"mobile":"9876543210"}'

# Verify & Login
curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
  -d '{
    "mobile":"9876543210",
    "otp":"XXXXX",
    "latitude":17.3850,
    "longitude":78.4867
  }'

# Response: isNewUser=false, tokens issued
```

### Scenario 3: User Outside Service Area
```bash
# Send OTP
curl -X POST http://localhost:5000/api/auth/customer/send-otp \
  -d '{"mobile":"9999999999"}'

# Verify with invalid GPS
curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
  -d '{
    "mobile":"9999999999",
    "otp":"XXXXX",
    "name":"Out of Area",
    "latitude":0.0,
    "longitude":0.0
  }'

# Response: isEligible=false (service not available in this area)
```

---

## 8. Rate Limits

- **5 OTPs per minute** per mobile number
- **5 verify attempts** per OTP
- Backend resets on restart (in-memory store)

For production, migrate to database-backed OTP store (see `rateLimiter.js` comments).

---

## 9. Switching Between Dev & Production

### Dev Mode (Print to Console)
```env
TWOFACTOR_API_KEY=XXXX-XXXX-XXXX-XXXX-XXXX
```
Restart backend → OTP prints to console

### Production Mode (Real SMS)
```env
TWOFACTOR_API_KEY=abc12def34ghi56jkl78mnop
```
Restart backend → OTP sent via SMS

---

## 10. What Gets Stored?

### In Memory (Backend)
```
{
  "9876543210": {
    "otp": "123456",
    "expiresAt": 1702562400000,
    "attempts": 0,
    "provider": "2factor",
    "sessionId": "2f-session-id"
  }
}
```
- Clears on server restart
- Use MongoDB for production persistence

### In Database (MongoDB)
- **User**: mobile, role, refreshTokens, isActive
- **Customer**: name, mobile, isEligible, registeredLocation, registeredBU
- **ServiceArea**: type, center, radiusMeters, polygon

---

## API Reference

### POST `/api/auth/customer/send-otp`
Sends OTP via SMS or console (dev).

**Request**:
```json
{
  "mobile": "9876543210"
}
```

**Response** (200):
```json
{
  "status": "success",
  "data": {},
  "message": "OTP sent successfully"
}
```

---

### POST `/api/auth/customer/verify-otp`
Verifies OTP, creates/logs in user, returns JWT tokens.

**Request**:
```json
{
  "mobile": "9876543210",
  "otp": "123456",
  "name": "John Doe",
  "pinCode": "500001",
  "latitude": 17.3850,
  "longitude": 78.4867
}
```

**Response** (200):
```json
{
  "status": "success",
  "data": {
    "accessToken": "jwt-token",
    "refreshToken": "jwt-token",
    "customer": { ... },
    "isNewUser": true,
    "isEligible": true,
    "businessUnit": "bu-id"
  },
  "message": "Registration successful"
}
```

**Errors**:
- 400: OTP invalid/expired/too many attempts
- 400: Service not available in this area
- 400: Mobile/OTP/location missing
- 500: Provider error (SMS provider down)

---

## Next: Mobile Testing

Once backend works:

```powershell
cd customer-app
npm start
# Scan QR with Expo Go or visit http://localhost:8082
# Tap "Login" → Enter 9876543210 → Verify OTP
```

---

## Deployment Checklist

Before production:
- [ ] 2Factor.in account with ₹500+ balance
- [ ] API key in `.env` (NOT committed to git)
- [ ] Template approved in 2Factor.in dashboard
- [ ] Service areas configured in MongoDB
- [ ] GPS coordinates tested on real device
- [ ] Rate limiting enabled in backend
- [ ] Error logging set up
- [ ] SMS logs monitored in 2Factor.in dashboard

Done! You're ready for production OTP authentication. 🎉
