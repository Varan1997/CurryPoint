# OTP Testing - Quick Start Guide

## 🚀 Quick Test (5 Minutes)

### 1. Backend Running? ✅
```bash
cd backend
npm run dev
```
Expected output:
```
Server running on port 5000 in development mode
MongoDB connected: 127.0.0.1
```

### 2. Frontend Running? ✅
```bash
cd customer-app
npm start
```
Expected output:
```
Metro: exp://10.69.135.23:8082
Web: http://localhost:8082
```

### 3. Access App
- **Mobile**: Scan QR code with Expo Go
- **Web**: Open `http://localhost:8082` in browser

---

## 📱 Test Scenarios

### Test 1: Send OTP
**Step 1**: Enter mobile number
```
Mobile: 9876543210
```

**Step 2**: Click "Send OTP"

**Step 3**: Check terminal for OTP
```
Backend Terminal Output:
[DEV] OTP for 9876543210: 123456
```

✅ **Expected**: OTP printed to backend console

---

### Test 2: Verify OTP (New User)
**Input**:
- Mobile: `9876543210`
- OTP: `123456` (from terminal)
- Name: `John Doe` (required for new users)
- Location: Allow GPS access

**Expected Result**:
```
Success! 
✓ Account created
✓ Location verified
✓ Logged in
✓ Redirected to Main App
```

**If Outside Service Area**:
```
Service Not Available
"Service not available in this area"
✓ Redirect to location verification screen
```

---

### Test 3: Verify OTP (Existing User)
**Input**:
- Mobile: `9876543210` (same as before)
- OTP: `654321` (new OTP)
- Location: Allow GPS access

**Expected Result**:
```
Success!
✓ Logged in
✓ Redirected to Main App
```

---

### Test 4: Resend OTP
**Step 1**: After 60 seconds, button changes
```
"Resend OTP in 59s" → "Resend OTP in 0s" → "Resend OTP"
```

**Step 2**: Click "Resend OTP"

**Step 3**: New OTP generated
```
Backend Terminal Output:
[DEV] OTP for 9876543210: 654321
```

✅ **Expected**: New OTP printed

---

### Test 5: Invalid OTP
**Input**:
- Mobile: `9876543210`
- OTP: `000000` (wrong)

**Expected Error**:
```
❌ Invalid OTP
```

✅ **Expected**: Error message displayed, button disabled

---

### Test 6: Expired OTP
**Step 1**: Send OTP but wait 5+ minutes
```
[DEV] OTP for 9876543210: 123456 (expires in 5 min)
```

**Step 2**: Enter OTP after 5 minutes

**Expected Error**:
```
❌ OTP expired
```

✅ **Expected**: User prompted to resend

---

### Test 7: Too Many Attempts
**Step 1**: Enter wrong OTP 5 times
```
Attempt 1: 000000 ❌
Attempt 2: 111111 ❌
Attempt 3: 222222 ❌
Attempt 4: 333333 ❌
Attempt 5: 444444 ❌
Attempt 6: 123456 (correct)
```

**Expected Error on 6th attempt**:
```
❌ Too many attempts
```

✅ **Expected**: User blocked, must resend OTP

---

## 🔍 Debug Checklist

### Backend Issues
- [ ] Backend running on port 5000?
  ```bash
  netstat -ano | findstr :5000
  ```
- [ ] MongoDB connected?
  ```
  MongoDB connected: 127.0.0.1
  ```
- [ ] OTP printed to console?
  ```
  [DEV] OTP for XXXXXXXXXXXX: XXXXXX
  ```

### Frontend Issues
- [ ] Frontend running on port 8082?
  ```bash
  netstat -ano | findstr :8082
  ```
- [ ] Can you see OTP input screen?
- [ ] Is location permission requested?
- [ ] Can you see service area check?

### Network Issues
- [ ] Backend and frontend on same machine?
- [ ] Firewall blocking ports 5000/8082?
- [ ] Try accessing backend from frontend:
  ```
  curl http://localhost:5000/auth/customer/send-otp
  ```

---

## 🧪 Manual API Testing

### Test OTP Sending
```bash
curl -X POST http://localhost:5000/auth/customer/send-otp \
  -H "Content-Type: application/json" \
  -d '{"mobile":"9876543210"}'
```

**Success Response**:
```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": {}
}
```

---

### Test OTP Verification
```bash
curl -X POST http://localhost:5000/auth/customer/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "mobile":"9876543210",
    "otp":"123456",
    "name":"John Doe",
    "latitude":17.3850,
    "longitude":78.4867
  }'
```

**Success Response**:
```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "customer": {...},
    "isNewUser": true,
    "isEligible": true
  }
}
```

**Outside Service Area Response**:
```json
{
  "success": true,
  "message": "Service not available in this area",
  "data": {
    "isEligible": false,
    "isNewUser": true,
    "businessUnit": null
  }
}
```

---

## 📊 Expected Test Results

| Test Case | Input | Expected Output | Status |
|-----------|-------|-----------------|--------|
| Send OTP | Mobile 9876543210 | OTP in console | ✅ |
| Valid OTP | Correct OTP | Login success | ✅ |
| Invalid OTP | Wrong OTP | Error message | ✅ |
| Expired OTP | OTP >5 min | "OTP expired" | ✅ |
| Too many attempts | Wrong x5 | "Too many attempts" | ✅ |
| New user registration | Mobile + Name + Location | Account created | ✅ |
| Existing user login | Mobile + Location | Logged in | ✅ |
| Outside service area | GPS out of area | "Service unavailable" | ✅ |
| Resend OTP | After 60s | New OTP generated | ✅ |

---

## 🎯 Success Criteria

✅ All tests passed when:
1. OTP sent successfully
2. OTP verified with correct code
3. Invalid OTP shows error
4. Expired OTP shows error
5. Too many attempts blocked
6. New user registration works
7. Existing user login works
8. Service area verification works
9. Resend OTP works
10. All error messages display correctly

---

## 📞 Troubleshooting

### "OTP not found or expired"
- Check OTP expiration (5 minutes)
- Resend OTP
- Try new OTP immediately

### "Invalid OTP"
- Copy OTP exactly from console
- No extra spaces
- Case sensitive

### "Service not available in this area"
- Current location outside service area
- Move to service area
- Check service area coordinates
- Contact admin to expand service area

### "Location permission denied"
- Allow location access when prompted
- Check phone settings for app permissions
- Restart app if permission was denied

### Backend not responding
- Check port 5000 is open
- Restart backend server
- Check MongoDB connection
- Review backend console for errors

---

## 🚀 Next: Advanced Testing

Once basic OTP flow works, test:
1. Token refresh after expiration
2. Multiple concurrent OTP requests (rate limiting)
3. Session persistence after logout/login
4. Invalid tokens handling
5. Logout functionality

---

## 📝 Notes

- OTP in development mode is **printed to backend console**
- OTP expires after **5 minutes**
- Maximum **5 verification attempts** per OTP
- Each new OTP sent creates a new record
- Tokens stored securely in device storage
- Location required for all users (security feature)

