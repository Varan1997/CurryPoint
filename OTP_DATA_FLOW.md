# OTP Data Flow - Complete Architecture

## 🔄 Complete OTP Authentication Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     USER INTERFACE (Expo)                        │
│                      Mobile/Web App                              │
└─────────────────────────────────────────────────────────────────┘
                              ↕ HTTP/REST API
┌─────────────────────────────────────────────────────────────────┐
│                    EXPRESS BACKEND (Node.js)                     │
│                       Port 5000                                   │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  AUTH ROUTES                                               │  │
│  │  POST /auth/customer/send-otp                              │  │
│  │  POST /auth/customer/verify-otp                            │  │
│  │  POST /auth/refresh                                        │  │
│  │  POST /auth/logout                                         │  │
│  └────────────────────────────────────────────────────────────┘  │
│                              ↕                                     │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  AUTH CONTROLLER (authController.js)                       │  │
│  │  • sendOTP()                                               │  │
│  │  • verifyOTPAndRegister()                                  │  │
│  │  • refreshToken()                                          │  │
│  │  • logout()                                                │  │
│  └────────────────────────────────────────────────────────────┘  │
│                              ↕                                     │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  OTP UTILITIES (otpUtils.js)                               │  │
│  │  • generateOTP() → 6-digit random                          │  │
│  │  • storeOTP() → In-memory Map (5 min expiration)          │  │
│  │  • sendOTP() → Console (dev) or SMS (prod)               │  │
│  │  • verifyOTP() → Validate & compare                       │  │
│  └────────────────────────────────────────────────────────────┘  │
│                              ↕                                     │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  DATABASE (MongoDB)                                        │  │
│  │  • User collection                                         │  │
│  │  • Customer collection                                     │  │
│  │  • ServiceArea collection                                  │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📡 API Request/Response Flow

### 1️⃣ SEND OTP REQUEST

```
┌─ CLIENT (Expo App) ─────────────────────────────────────────┐
│                                                              │
│  User enters mobile: 9876543210                             │
│  Clicks "Send OTP"                                          │
│                                                              │
│  Redux Action: sendOTP(mobile)                              │
│  ↓                                                           │
│  POST /auth/customer/send-otp                               │
│  Content-Type: application/json                             │
│  {                                                          │
│    "mobile": "9876543210"                                   │
│  }                                                          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
                           ↓
         (Rate Limited: 5 req/min per IP)
                           ↓
┌─ BACKEND (Express) ────────────────────────────────────────┐
│                                                             │
│  authController.sendOTP()                                  │
│  ├─ Extract mobile from request                            │
│  ├─ Call generateOTP()                                     │
│  │  └─ Generate: 123456                                    │
│  ├─ Call sendOTP(mobile, otp)                              │
│  │  ├─ Check if 2Factor configured                         │
│  │  ├─ If NOT: Print to console (DEV MODE)                 │
│  │  │  [DEV] OTP for 9876543210: 123456                    │
│  │  └─ If YES: Send via SMS API (PROD MODE)                │
│  ├─ Call storeOTP(mobile, otp)                             │
│  │  └─ Store in memory: {                                  │
│  │       "9876543210": {                                   │
│  │         otp: "123456",                                  │
│  │         expiresAt: Date.now() + 5min,                   │
│  │         attempts: 0                                     │
│  │       }                                                 │
│  │     }                                                   │
│  └─ Return success response                                │
│                                                             │
└────────────────────────────────────────────────────────────┘
                           ↓
                   RESPONSE 200 OK
                           ↓
┌─ CLIENT (Expo App) ────────────────────────────────────────┐
│                                                             │
│  Response:                                                 │
│  {                                                         │
│    "success": true,                                        │
│    "message": "OTP sent successfully",                     │
│    "data": {}                                              │
│  }                                                         │
│                                                             │
│  State Update:                                             │
│  ├─ otpSent = true                                         │
│  ├─ mobile = "9876543210"                                  │
│  ├─ Show OTP input screen                                  │
│  └─ Start 60-second countdown timer                        │
│                                                             │
└────────────────────────────────────────────────────────────┘
```

---

### 2️⃣ VERIFY OTP REQUEST

```
┌─ CLIENT (Expo App) ────────────────────────────────────────┐
│                                                             │
│  User enters:                                              │
│  ├─ Mobile: 9876543210                                     │
│  ├─ OTP: 123456 (from backend console)                     │
│  ├─ Name: John Doe (new users only)                        │
│  ├─ Location: Request GPS access                           │
│  │  └─ getCurrentPositionAsync()                           │
│  │     Latitude: 17.3850, Longitude: 78.4867               │
│  └─ Clicks "Verify & Continue"                             │
│                                                             │
│  Redux Action: verifyOTPAndRegister({                       │
│    mobile: "9876543210",                                    │
│    otp: "123456",                                          │
│    name: "John Doe",                                       │
│    latitude: 17.3850,                                      │
│    longitude: 78.4867                                      │
│  })                                                        │
│                                                             │
│  POST /auth/customer/verify-otp                            │
│  Content-Type: application/json                            │
│  {                                                         │
│    "mobile": "9876543210",                                 │
│    "otp": "123456",                                        │
│    "name": "John Doe",                                     │
│    "latitude": 17.3850,                                    │
│    "longitude": 78.4867                                    │
│  }                                                         │
│                                                             │
└────────────────────────────────────────────────────────────┘
                           ↓
         (Rate Limited: 5 req/min per IP)
                           ↓
┌─ BACKEND (Express) ────────────────────────────────────────┐
│                                                             │
│  authController.verifyOTPAndRegister()                     │
│                                                             │
│  STEP 1: Validate OTP                                      │
│  ├─ Call verifyOTP("9876543210", "123456")                 │
│  ├─ Check in-memory store:                                 │
│  │  ├─ Found? YES                                          │
│  │  ├─ Expired? NO (within 5 min)                          │
│  │  ├─ Attempts < 5? YES                                   │
│  │  ├─ OTP matches? YES                                    │
│  │  └─ Delete from store & return { valid: true }          │
│  │                                                          │
│  │  (If errors: return { valid: false, reason: "..." })    │
│  │                                                          │
│  └─ Validation passed ✓                                    │
│                                                             │
│  STEP 2: Check existing user                               │
│  ├─ Query User: { mobile: "9876543210" }                   │
│  ├─ Query Customer: { mobile: "9876543210" }               │
│  ├─ If exists:                                             │
│  │  └─ isNewUser = false                                   │
│  └─ If not exists:                                         │
│     └─ isNewUser = true                                    │
│                                                             │
│  STEP 3: Check service area eligibility                    │
│  ├─ Coordinates: (17.3850, 78.4867)                        │
│  ├─ Query ServiceArea.find({ isEnabled: true })            │
│  ├─ For each area:                                         │
│  │  ├─ If type = "radius":                                 │
│  │  │  └─ isPointInRadius(lat, lng, centerLat, centerLng)  │
│  │  ├─ If type = "polygon":                                │
│  │  │  └─ isPointInPolygon(lat, lng, coordinates)          │
│  │  └─ If matched: Get businessUnit                        │
│  └─ Result: matchedBU or null                              │
│                                                             │
│  STEP 4: Create user (if new)                              │
│  ├─ If not exists:                                         │
│  │  ├─ Create User:                                        │
│  │  │  {                                                   │
│  │  │    role: "CUSTOMER",                                 │
│  │  │    mobile: "9876543210",                             │
│  │  │    isActive: true                                    │
│  │  │  }                                                   │
│  │  ├─ Create Customer:                                    │
│  │  │  {                                                   │
│  │  │    userId: user._id,                                 │
│  │  │    name: "John Doe",                                 │
│  │  │    mobile: "9876543210",                             │
│  │  │    registeredLocation: {                             │
│  │  │      type: "Point",                                  │
│  │  │      coordinates: [78.4867, 17.3850]                 │
│  │  │    },                                                │
│  │  │    registeredBU: matchedBU._id,                      │
│  │  │    isEligible: !!matchedBU                           │
│  │  │  }                                                   │
│  │  └─ Create Wallet for rewards                           │
│  └─ Else: Use existing customer                            │
│                                                             │
│  STEP 5: Generate tokens                                   │
│  ├─ accessToken = JWT {                                    │
│  │    userId: user._id,                                    │
│  │    role: "CUSTOMER",                                    │
│  │    exp: now + 1hour                                     │
│  │  }                                                      │
│  ├─ refreshToken = JWT {                                   │
│  │    userId: user._id,                                    │
│  │    role: "CUSTOMER",                                    │
│  │    exp: now + 7days                                     │
│  │  }                                                      │
│  ├─ Save refreshToken in User.refreshTokens                │
│  │  (Keep only last 5)                                     │
│  └─ Tokens ready                                           │
│                                                             │
│  STEP 6: Return response                                   │
│  └─ If eligible:                                           │
│     {                                                      │
│       "success": true,                                     │
│       "message": "Registration successful",                │
│       "data": {                                            │
│         "accessToken": "eyJhbGc...",                        │
│         "refreshToken": "eyJhbGc...",                       │
│         "customer": {...},                                 │
│         "isNewUser": true,                                 │
│         "isEligible": true,                                │
│         "businessUnit": {...}                              │
│       }                                                    │
│     }                                                      │
│     Else:                                                  │
│     {                                                      │
│       "success": true,                                     │
│       "message": "Service not available",                  │
│       "data": {                                            │
│         "accessToken": null,                               │
│         "isEligible": false,                               │
│         "isNewUser": true                                  │
│       }                                                    │
│     }                                                      │
│                                                             │
└────────────────────────────────────────────────────────────┘
                           ↓
                   RESPONSE 200 OK
                           ↓
┌─ CLIENT (Expo App) ────────────────────────────────────────┐
│                                                             │
│  Response Processing:                                      │
│  ├─ If accessToken received:                               │
│  │  ├─ Store in Secure Storage:                            │
│  │  │  ├─ ACCESS_TOKEN                                     │
│  │  │  ├─ REFRESH_TOKEN                                    │
│  │  │  └─ CUSTOMER_DATA                                    │
│  │  ├─ Update Redux state:                                 │
│  │  │  ├─ token = accessToken                              │
│  │  │  ├─ customer = customer object                       │
│  │  │  └─ isEligible = true                                │
│  │  └─ Navigate to: MainTabs (Home screen)                 │
│  │                                                          │
│  └─ If no accessToken (outside service area):              │
│     ├─ Show LocationVerification screen                    │
│     ├─ Message: "Service not available"                    │
│     └─ Allow user to pick service area                     │
│                                                             │
└────────────────────────────────────────────────────────────┘
```

---

## 🔐 Token Storage & Security

```
┌─ SECURE STORAGE (Device Local) ────────────────────────────┐
│                                                              │
│  expo-secure-store (Platform specific):                     │
│  ├─ iOS: Keychain                                           │
│  ├─ Android: Keystore                                       │
│  └─ Web: LocalStorage (encrypted)                           │
│                                                              │
│  STORED KEYS:                                               │
│  ├─ ACCESS_TOKEN: "eyJhbGc..."                              │
│  ├─ REFRESH_TOKEN: "eyJhbGc..."                             │
│  └─ CUSTOMER_DATA: "{ id: ..., name: ... }"                 │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## 🔄 Request Authorization Flow

```
AFTER LOGIN:
├─ accessToken stored securely
└─ Every API request includes:
   
   Header: Authorization: Bearer <accessToken>
   
   Interceptor Flow:
   ├─ axios.interceptors.request.use()
   │  └─ Get token from SecureStore
   │     └─ Add to Authorization header
   │
   └─ axios.interceptors.response.use()
      ├─ If 401 error:
      │  ├─ Token expired
      │  └─ Call /auth/refresh
      │     ├─ Send refreshToken
      │     ├─ Get new accessToken
      │     ├─ Update SecureStore
      │     └─ Retry original request
      │
      └─ If 401 & refresh fails:
         ├─ Clear tokens
         ├─ Redirect to Login
         └─ User needs to re-enter OTP
```

---

## 📊 OTP State Machine

```
START
  ↓
[IDLE] ← Initial state
  ↓
  User enters mobile number
  ↓
[REQUESTING OTP] ← Loading
  ↓ (Rate Limited: 5/min)
[OTP_SENT] ← Success
  ↓
[TIMER_STARTED] ← 60-second countdown
  ├─ Timer > 0 → Disable resend button
  └─ Timer = 0 → Enable resend button
  ↓
  User enters 6-digit OTP
  ↓
[VERIFYING_OTP] ← Loading
  ↓
  ┌─ Requesting location...
  │  ├─ Allowed? → Continue
  │  └─ Denied? → Error, can't proceed
  │
  └─ Verify OTP + Location
     ├─ Valid OTP + In service area
     │  └─ [LOGGED_IN] → Navigate to home
     │
     ├─ Valid OTP + Outside service area
     │  └─ [LOCATION_VERIFICATION] → Ask for service area
     │
     └─ Invalid OTP
        └─ [ERROR] → Show error, stay on OTP screen
           └─ User can retry (up to 5 times)
           └─ Or resend after 60s
```

---

## 🛡️ Error Scenarios

```
ERROR HANDLING:

┌─ OTP Sending Errors
│  ├─ Rate Limited (>5/min) → HTTP 429
│  ├─ Invalid Mobile → HTTP 400
│  ├─ SMS Provider Down → HTTP 500
│  └─ Network Error → Client side catch
│
├─ OTP Verification Errors
│  ├─ OTP not found → "OTP expired"
│  ├─ OTP mismatch → "Invalid OTP"
│  ├─ OTP expired (>5min) → "OTP expired"
│  ├─ Too many attempts (>5) → "Too many attempts"
│  ├─ No location access → "Location permission denied"
│  ├─ Outside service area → "Service not available"
│  └─ Database error → HTTP 500
│
└─ Token Errors
   ├─ Expired token → Refresh automatically
   ├─ Invalid token → Logout & redirect to login
   ├─ Refresh token expired → Logout & redirect to login
   └─ No token → Redirect to login (not authenticated)
```

---

## 📱 Redux State After Login

```javascript
state = {
  auth: {
    token: "eyJhbGc...",              // JWT access token
    customer: {                        // Logged-in customer
      _id: "507f1f77bcf86cd799439011",
      userId: "507f1f77bcf86cd799439012",
      name: "John Doe",
      mobile: "9876543210",
      pinCode: "500001",
      registeredLocation: {
        type: "Point",
        coordinates: [78.4867, 17.3850]
      },
      registeredBU: "507f1f77bcf86cd799439013",
      isEligible: true,
      createdAt: "2024-12-15T...",
      updatedAt: "2024-12-15T..."
    },
    mobile: "9876543210",
    loading: false,
    error: null,
    otpSent: false,
    sessionReady: true
  }
}
```

---

## 🚀 Complete User Journey

```
STEP 1: App Launch
├─ App checks SecureStore for existing token
├─ If found → Restore session → Go to home
└─ If not found → Go to login

STEP 2: Enter Mobile
├─ User inputs: 9876543210
├─ Validation: 10-digit number
└─ Click "Send OTP"

STEP 3: OTP Sent
├─ Backend generates 6-digit OTP
├─ Printed to console (dev) or sent via SMS (prod)
├─ OTP stored with 5-minute expiration
├─ 60-second countdown starts
└─ User sees OTP input screen

STEP 4: Enter OTP
├─ User enters: 123456
├─ For new users: Also enter name
├─ Click "Verify & Continue"

STEP 5: Location Verification
├─ Request GPS permission
├─ Get current coordinates
├─ Check service area eligibility

STEP 6: Account Creation (if new)
├─ Create User in database
├─ Create Customer in database
├─ Create Wallet for rewards
└─ Set isEligible = true/false

STEP 7: Token Generation
├─ Generate accessToken (1 hour validity)
├─ Generate refreshToken (7 days validity)
├─ Save refreshToken in database
└─ Store both in SecureStore

STEP 8: Navigate to Home
├─ If eligible: Go to MainTabs (home)
├─ If not eligible: Go to LocationVerification
└─ Update Redux state with tokens & customer data

STEP 9: Authenticated Requests
├─ All requests include: Authorization: Bearer <token>
├─ Token automatically refreshed on expiration
└─ User stays logged in for 7 days (refresh token)

STEP 10: Logout
├─ Clear tokens from SecureStore
├─ Remove refresh token from database
├─ Redirect to login screen
└─ Back to STEP 1
```

---

## 🎯 Key Points

✅ **OTP Generation**: 6-digit random number
✅ **OTP Expiration**: 5 minutes
✅ **Max Attempts**: 5 wrong attempts, then blocked
✅ **Rate Limiting**: 5 OTP requests per minute per IP
✅ **Storage**: In-memory Map (can extend to Redis)
✅ **Token Expiry**: Access 1 hour, Refresh 7 days
✅ **Location**: Required for all users
✅ **Service Area**: Radius-based or Polygon-based
✅ **New Users**: Name required during first registration
✅ **Existing Users**: Can login with just mobile + OTP

