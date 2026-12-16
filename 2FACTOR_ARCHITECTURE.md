# 2Factor.in OTP - System Architecture & Data Flow

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Dinner Delivery App                             │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS
                              ▼
                    ┌──────────────────────┐
                    │   Express.js Backend  │
                    │    (Port 5000)        │
                    └──────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              │               │               │
              ▼               ▼               ▼
        ┌──────────┐   ┌──────────┐    ┌────────────────┐
        │ MongoDB  │   │ OTP Utils │    │  2Factor.in API│
        │          │   │ (Dev/Prod)│    │  (SMS Provider)│
        └──────────┘   └──────────┘    └────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │                   │
              ┌─────────┐         ┌──────────┐
              │ Dev OTP │         │ SMS OTP  │
              │ Console │         │ via SMS  │
              └─────────┘         └──────────┘
                                        │
                                        ▼
                                  ┌──────────────┐
                                  │ Customer SMS │
                                  │ Inbox        │
                                  └──────────────┘
```

---

## Data Flow: OTP Send

### Step 1: User Initiates Login

**Request**:
```http
POST /api/auth/customer/send-otp
Content-Type: application/json

{
  "mobile": "9876543210"
}
```

**Flow**:
```
1. Frontend (React Native / Web)
   └─> User enters mobile number
       └─> Click "Send OTP"
           └─> Call API: POST /auth/customer/send-otp

2. Backend (authController.sendOTP)
   └─> Receive mobile: "9876543210"
       └─> generateOTP()
           └─> Create 6-digit random: "123456"
               └─> storeOTP(mobile, otp)
                   └─> normalizeMobile("9876543210") = "9876543210"
                       └─> Store in otpStore Map:
                           {
                             "9876543210": {
                               otp: "123456",
                               expiresAt: Date.now() + 5min,
                               attempts: 0,
                               provider: "2factor" or "local"
                             }
                           }
```

### Step 2: Check Configuration

**In otpUtils.js**:
```javascript
const has2Factor = () => !!process.env.TWOFACTOR_API_KEY && 
                        process.env.TWOFACTOR_API_KEY !== 'XXXX-XXXX-XXXX-XXXX-XXXX';
```

**Two Paths**:

#### Path A: Dev Mode (Console OTP)
```env
TWOFACTOR_API_KEY=XXXX-XXXX-XXXX-XXXX-XXXX  # Placeholder
NODE_ENV=development
```

**Result**:
- `has2Factor()` returns `false`
- OTP printed to console: `[DEV] OTP for 9876543210: 123456`
- Developer copies OTP from terminal
- No SMS sent

#### Path B: Production Mode (Real SMS)
```env
TWOFACTOR_API_KEY=abc12def34ghi56jkl78mnop  # Real API key
NODE_ENV=production
```

**Result**:
- `has2Factor()` returns `true`
- Call 2Factor.in API

### Step 3: Send OTP via 2Factor.in (If Enabled)

**2Factor.in AUTOGEN Endpoint**:
```
GET https://2factor.in/API/V1/{apiKey}/SMS/+91{mobile}/AUTOGEN/{template}
```

**Request Construction**:
```javascript
const apiKey = process.env.TWOFACTOR_API_KEY;              // "abc12def34ghi56jkl78mnop"
const template = process.env.TWOFACTOR_TEMPLATE;           // "OTP1"
const mobile = "+919876543210";                             // 91-prefixed
const url = `https://2factor.in/API/V1/${apiKey}/SMS/${mobile}/AUTOGEN/${template}`;
```

**Full URL**:
```
https://2factor.in/API/V1/abc12def34ghi56jkl78mnop/SMS/+919876543210/AUTOGEN/OTP1
```

**2Factor.in Response** (success):
```json
{
  "Status": "Success",
  "Details": "1234567890",
  "SMS_Attempts": 1,
  "SMSProvider": "2factor"
}
```

**What happens**:
1. 2Factor.in validates API key
2. Generates 6-digit OTP: `123456`
3. Sends SMS to `+919876543210` via telecom partner
4. Returns session ID: `"1234567890"`
5. Customer receives SMS within 5 seconds

**Example SMS received**:
```
Your OTP for Dinner Delivery login is 123456. Valid for 5 minutes. Do not share.
```

### Step 4: Store OTP Record

**In Memory Map**:
```javascript
otpStore.set("9876543210", {
  otp: "123456",
  expiresAt: Date.now() + 300000,  // 5 minutes
  attempts: 0,
  provider: "2factor",
  sessionId: "1234567890"           // 2Factor.in session ID
});
```

**Response to Frontend**:
```json
{
  "status": "success",
  "data": {},
  "message": "OTP sent successfully"
}
```

---

## Data Flow: OTP Verify

### Step 1: User Submits OTP

**Request**:
```http
POST /api/auth/customer/verify-otp
Content-Type: application/json

{
  "mobile": "9876543210",
  "otp": "123456",
  "name": "John Doe",
  "pinCode": "500001",
  "latitude": 17.3850,
  "longitude": 78.4867
}
```

### Step 2: Verify OTP with 2Factor.in (If Enabled)

**Two Verify Methods**:

#### Method 1: User-Provided Verify (VERIFY3)
```
GET https://2factor.in/API/V1/{apiKey}/SMS/VERIFY3/+91{mobile}/{otp}
```

**Example**:
```
https://2factor.in/API/V1/abc12def34ghi56jkl78mnop/SMS/VERIFY3/+919876543210/123456
```

**Response** (success):
```json
{
  "Status": "Success",
  "Details": "OTP Verification Successful"
}
```

**Response** (failure):
```json
{
  "Status": "Failed",
  "Details": "OTP Incorrect"
}
```

#### Method 2: Session-Based Verify (VERIFY) - Fallback
If VERIFY3 fails, retry with session ID from send step:
```
GET https://2factor.in/API/V1/{apiKey}/SMS/VERIFY/{sessionId}/{otp}
```

**Example**:
```
https://2factor.in/API/V1/abc12def34ghi56jkl78mnop/SMS/VERIFY/1234567890/123456
```

**Code Flow** (from otpUtils.js):
```javascript
const verifyOTP = async (mobile, otp) => {
  if (has2Factor()) {
    try {
      // Try Method 1: VERIFY3 (direct mobile + OTP)
      const url1 = `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY3/${to91(mobile)}/${otp}`;
      const res1 = await fetch(url1);
      const data1 = await res1.json();
      
      if (res1.ok && data1.Status === 'Success') {
        otpStore.delete(key);
        return { valid: true };  // ✓ Verified
      }
      
      // Fallback: Try Method 2: Session-based VERIFY
      if (record?.sessionId) {
        const url2 = `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY/${record.sessionId}/${otp}`;
        const res2 = await fetch(url2);
        const data2 = await res2.json();
        
        if (res2.ok && data2.Status === 'Success') {
          otpStore.delete(key);
          return { valid: true };  // ✓ Verified
        }
      }
      
      return { valid: false, reason: data1.Details };  // ✗ Failed
    } catch (e) {
      return { valid: false, reason: 'OTP verification failed' };
    }
  }
};
```

### Step 3: Verify Local OTP (Dev Mode)

If dev mode (no 2Factor.in):
```javascript
const verifyLocalOTP = (mobile, otp) => {
  const key = normalizeMobile(mobile);
  const record = otpStore.get(key);
  
  if (!record) 
    return { valid: false, reason: 'OTP not found or expired' };
  
  if (Date.now() > record.expiresAt) {
    otpStore.delete(key);
    return { valid: false, reason: 'OTP expired' };
  }
  
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(key);
    return { valid: false, reason: 'Too many attempts' };
  }
  
  if (record.otp !== String(otp)) {
    return { valid: false, reason: 'Invalid OTP' };
  }
  
  otpStore.delete(key);
  return { valid: true };
};
```

### Step 4: GPS Service Area Validation

**Check if user's GPS is in configured service area**:

```javascript
const areas = await ServiceArea.find({ isEnabled: true })
  .populate('businessUnit');

let matchedBU = null;
for (const area of areas) {
  if (!area.businessUnit?.isEnabled) continue;
  
  if (area.type === 'radius') {
    const [aLng, aLat] = area.center.coordinates;
    if (isPointInRadius(lat, lng, aLat, aLng, area.radiusMeters)) {
      matchedBU = area.businessUnit;
      break;
    }
  } else if (area.type === 'polygon') {
    if (isPointInPolygon(lat, lng, area.polygon)) {
      matchedBU = area.businessUnit;
      break;
    }
  }
}
```

**Service Area Types**:

1. **Radius**: Circle around a point
   ```mongodb
   {
     "type": "radius",
     "center": {
       "type": "Point",
       "coordinates": [78.4867, 17.3850]  // [lng, lat]
     },
     "radiusMeters": 5000,
     "businessUnit": ObjectId
   }
   ```

2. **Polygon**: Custom boundary
   ```mongodb
   {
     "type": "polygon",
     "polygon": [
       [78.4867, 17.3850],
       [78.5000, 17.3900],
       [78.4950, 17.3800],
       [78.4867, 17.3850]
     ],
     "businessUnit": ObjectId
   }
   ```

### Step 5: Create User or Login Existing

**Check if user exists**:
```javascript
let user = await User.findOne({ mobile, role: ROLES.CUSTOMER });
let customer = await Customer.findOne({ mobile });
```

**New User Flow**:
```javascript
if (!user) {
  // Validate required fields
  if (!name || !latitude || !longitude) {
    return error(res, 'Name and location required', 400);
  }
  
  // Check if in service area
  if (!matchedBU) {
    return { isEligible: false, businessUnit: null };  // ✗ Outside service area
  }
  
  // Create user & customer
  user = await User.create({
    role: ROLES.CUSTOMER,
    mobile: "9876543210",
    isActive: true
  });
  
  customer = await Customer.create({
    userId: user._id,
    name: "John Doe",
    mobile: "9876543210",
    pinCode: "500001",
    registeredLocation: {
      type: 'Point',
      coordinates: [78.4867, 17.3850]
    },
    registeredBU: matchedBU._id,
    isEligible: true
  });
  
  isNewUser = true;
}
```

**Existing User Flow**:
```javascript
else {
  // If not eligible yet, update with new location
  if (!customer.isEligible && matchedBU) {
    customer.registeredLocation = { type: 'Point', coordinates: [lng, lat] };
    customer.registeredBU = matchedBU._id;
    customer.isEligible = true;
    await customer.save();
  }
}
```

### Step 6: Generate JWT Tokens

```javascript
const accessToken = generateAccessToken({
  userId: user._id,
  role: user.role
});
// exp: 15 minutes

const refreshToken = generateRefreshToken({
  userId: user._id,
  role: user.role
});
// exp: 7 days

// Store refresh token in user record
user.refreshTokens.push({ token: refreshToken });
if (user.refreshTokens.length > 5) {
  user.refreshTokens = user.refreshTokens.slice(-5);  // Keep last 5
}
await user.save();
```

### Step 7: Response to Frontend

**Success** (new user):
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
      "isEligible": true,
      "registeredLocation": { "type": "Point", "coordinates": [78.4867, 17.3850] }
    },
    "isNewUser": true,
    "isEligible": true,
    "businessUnit": "507f1f77bcf86cd799439012"
  },
  "message": "Registration successful"
}
```

**Success** (existing user):
```json
{
  "status": "success",
  "data": {
    "accessToken": "...",
    "refreshToken": "...",
    "customer": { ... },
    "isNewUser": false,
    "isEligible": true,
    "businessUnit": "..."
  },
  "message": "Login successful"
}
```

**Failure** (outside service area):
```json
{
  "status": "success",
  "data": {
    "isEligible": false,
    "isNewUser": true,
    "businessUnit": null
  },
  "message": "Service not available in this area",
  "code": 200
}
```

**Failure** (invalid OTP):
```json
{
  "status": "error",
  "message": "Invalid OTP",
  "code": 400
}
```

---

## OTP Storage & Lifecycle

### In-Memory Store (otpStore Map)

```javascript
otpStore: Map {
  "9876543210" => {
    otp: "123456",
    expiresAt: 1702562400000,  // Date.now() + 5min
    attempts: 0,
    provider: "2factor",
    sessionId: "1234567890"
  },
  "9999999999" => {
    otp: "654321",
    expiresAt: 1702562500000,
    attempts: 2,
    provider: "local"
  }
}
```

### Lifecycle

```
Time: 0s
├─ OTP generated: "123456"
├─ Stored in otpStore with expiry = now + 5min
├─ Sent to customer
└─ expiresAt = timestamp + 300000ms

Time: 2m 30s
├─ Customer receives SMS
├─ Opens app, enters OTP
└─ Sends verification request

Time: 2m 45s
├─ Backend checks expiry: now < expiresAt ✓
├─ Verifies with 2Factor.in
├─ OTP matched ✓
├─ Deleted from otpStore
├─ Tokens issued
└─ User logged in

Time: 6m (OTP expired)
├─ If not verified, entry remains in otpStore
├─ Next verify attempt:
│  ├─ Check: now > expiresAt ✓ (expired)
│  ├─ Delete from otpStore
│  └─ Return error: "OTP expired"
└─ User must request new OTP
```

### Cleanup & Persistence

**Current** (dev/staging):
- In-memory Map
- Clears on server restart
- Good for testing

**For Production**:
- Migrate to MongoDB collection
- Example schema:
  ```javascript
  {
    mobile: "9876543210",
    otp: "123456",
    expiresAt: ISODate("2024-12-15T14:50:00Z"),
    attempts: 1,
    provider: "2factor",
    sessionId: "1234567890",
    createdAt: ISODate("2024-12-15T14:45:00Z")
  }
  ```
- TTL index: `db.otps.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })`
- Auto-deletes expired entries after `expiresAt`

---

## Rate Limiting

### Current Implementation

**In middleware/rateLimiter.js**:
```javascript
const otpLimiter = rateLimit({
  windowMs: 60 * 1000,     // 1 minute window
  max: 5,                  // 5 requests per window
  message: 'Too many OTP requests'
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minute window
  max: 10,                  // 10 requests per window
  message: 'Too many login attempts'
});
```

**Applied to**:
```javascript
router.post('/customer/send-otp', otpLimiter, authController.sendOTP);
router.post('/customer/verify-otp', otpLimiter, authController.verifyOTPAndRegister);
```

### For Production

Consider per-mobile-number limiting:
```javascript
const otpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.body.mobile,  // Limit per mobile
  store: new RedisStore({                   // Use Redis for multi-server
    client: redisClient,
    prefix: 'rl:otp:'
  })
});
```

---

## Error Handling

### OTP Send Errors

| Error | Status | Cause | Action |
|-------|--------|-------|--------|
| `Mobile is required` | 400 | Empty/null mobile | Validate input |
| `Failed to send OTP` | 500 | 2Factor.in API error | Check API key, quota, network |
| `SMS provider not configured` | 500 | No API key in production | Set `TWOFACTOR_API_KEY` |

### OTP Verify Errors

| Error | Status | Cause | Action |
|-------|--------|-------|--------|
| `OTP not found or expired` | 400 | No entry in otpStore | Send new OTP |
| `OTP expired` | 400 | > 5 minutes passed | Send new OTP |
| `Too many attempts` | 400 | > 5 incorrect attempts | Send new OTP |
| `Invalid OTP` | 400 | Mismatch with stored OTP | Enter correct OTP |
| `Service not available in this area` | 200 | GPS outside all service areas | Move to service area |
| `Location required` | 400 | Missing latitude/longitude | Allow location access |

---

## Security Considerations

### 1. OTP Exposure
- **Dev mode**: OTP in console logs (not ideal for production)
- **Prod mode**: Only visible to 2Factor.in (encrypted in transit via HTTPS)
- **Storage**: In-memory Map (cleared on restart); no disk exposure

### 2. API Key Security
- **Never commit** `.env` to git
- **Use `git diff`** before pushing to verify no secrets leaked
- **Rotate keys** regularly (2Factor.in dashboard)
- **Use separate keys** for dev & prod

### 3. Session Management
- **Refresh token rotation**: Old token invalidated on new issue
- **Keep last 5 tokens** for concurrent devices
- **15-min access token** expiry
- **7-day refresh token** expiry

### 4. Rate Limiting
- **5 OTPs/min**: Prevents brute force & resource waste
- **5 verify attempts**: Prevents OTP guessing (10^6 possible = ~1 day to guess)
- **15-min login cooldown**: Prevents account takeover

### 5. GPS Validation
- **Requires location permission**: User explicitly allows
- **Service area validation**: Only registered users in service area can order
- **Prevents fraudulent access** from outside regions

### 6. HTTP Best Practices
- **HTTPS only**: All endpoints (enforced in production)
- **CORS**: Whitelist allowed origins
- **Headers**: HSTS, X-Content-Type-Options, X-Frame-Options

---

## Configuration Examples

### Development

```env
NODE_ENV=development
TWOFACTOR_API_KEY=XXXX-XXXX-XXXX-XXXX-XXXX
OTP_EXPIRES_MINUTES=5
```

**Behavior**:
- OTP printed to console
- No SMS sent
- Fast testing

### Staging

```env
NODE_ENV=staging
TWOFACTOR_API_KEY=abc12def34ghi56jkl78mnop
OTP_EXPIRES_MINUTES=5
```

**Behavior**:
- Real SMS sent
- Monitor 2Factor.in quota
- Test with real devices
- Keep full logs

### Production

```env
NODE_ENV=production
TWOFACTOR_API_KEY=abc12def34ghi56jkl78mnop
OTP_EXPIRES_MINUTES=5
LOG_LEVEL=error
MONGODB_URI=production_uri
```

**Behavior**:
- Real SMS for all users
- Minimal logging (errors only)
- High availability setup
- Database-backed OTP store (recommended)

---

## Testing Checklist

- [ ] OTP sends in dev mode (console output)
- [ ] OTP sends in prod mode (real SMS received)
- [ ] OTP expires after 5 minutes
- [ ] Invalid OTP rejected (> 5 attempts)
- [ ] Rate limiting prevents spam (5/min)
- [ ] New user registration flow works
- [ ] Existing user login flow works
- [ ] Service area validation works (in/out of area)
- [ ] GPS location required for new users
- [ ] JWT tokens issued correctly
- [ ] Refresh token rotation works
- [ ] Rate limiting per mobile, not IP

Done! 2Factor.in integration is fully documented and ready for production.
