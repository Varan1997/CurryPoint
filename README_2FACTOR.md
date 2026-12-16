# 🔐 2Factor.in OTP Integration - Complete Implementation

## Welcome! 👋

Your Dinner Delivery app now has **complete OTP authentication with 2Factor.in SMS integration**. This README guides you through what's included and how to get started.

---

## 📦 What You Have

### ✅ Fully Implemented System

**Backend (Express.js + Node.js)**
- OTP generation (6-digit, 5-min expiry)
- OTP send via 2Factor.in SMS or console (dev)
- OTP verify with 2Factor.in API
- GPS service area validation
- JWT token generation
- Rate limiting (5 OTPs/min)
- Secure token storage

**Frontend (React Native Expo)**
- OTP input screen (6 digit boxes)
- 60-sec countdown + resend
- Location permission handling
- Secure token storage (Keychain/Keystore)
- Error handling & feedback

**Database (MongoDB)**
- User management
- Customer profiles
- Service areas (radius/polygon)
- Eligibility tracking

---

## 📚 Documentation Guide

### For Quick Setup (5 min)
👉 **Start here**: [`2FACTOR_QUICK_START.md`](./2FACTOR_QUICK_START.md)
- 3-step setup
- Test commands
- Common issues

### For Step-by-Step Setup (15 min)
👉 **Read this**: [`2FACTOR_INTEGRATION.md`](./2FACTOR_INTEGRATION.md)
- 2Factor.in account creation
- Configuration walkthrough
- Testing procedures
- Troubleshooting

### For Technical Details (30 min)
👉 **Deep dive**: [`2FACTOR_ARCHITECTURE.md`](./2FACTOR_ARCHITECTURE.md)
- System architecture
- Complete data flow (send → verify)
- OTP lifecycle
- Security considerations
- Configuration options

### For Production Deployment (20 min)
👉 **Deploy with**: [`2FACTOR_DEPLOYMENT.md`](./2FACTOR_DEPLOYMENT.md)
- Pre-deployment checklist
- 3-step deployment
- Monitoring & analytics
- Cost estimation
- Troubleshooting

### For Implementation Summary (10 min)
👉 **Overview**: [`2FACTOR_DELIVERY_SUMMARY.md`](./2FACTOR_DELIVERY_SUMMARY.md)
- What's included
- Key features
- Quick start
- Next steps

---

## 🚀 Quick Start (3 Steps)

### Step 1: Create 2Factor.in Account (5 min)

1. Go to https://2factor.in
2. Sign up with email
3. Add payment method (₹500+)
4. Create OTP template named `OTP1`
5. Copy API Key from dashboard

### Step 2: Configure Backend (1 min)

**Edit**: `backend/.env`

```env
TWOFACTOR_API_KEY=your_api_key_from_2factor_in
TWOFACTOR_TEMPLATE=OTP1
NODE_ENV=production
```

Replace `your_api_key_from_2factor_in` with your actual API key.

### Step 3: Run Backend (1 min)

```powershell
cd backend
npm install
npm run dev
```

**That's it!** Your OTP system is ready.

---

## 🧪 Testing

### Option 1: Automated Testing (Recommended)

```powershell
./TEST_2FACTOR_OTP.ps1
```

Menu-driven tool with options:
- Full test (send → verify)
- Send OTP only
- Verify OTP only
- Automated test scenarios

### Option 2: Manual Testing

**Send OTP**:
```bash
curl -X POST http://localhost:5000/api/auth/customer/send-otp \
  -H "Content-Type: application/json" \
  -d '{"mobile":"9876543210"}'
```

**Check Console**:
```
[DEV] OTP for 9876543210: 123456
```

**Verify OTP**:
```bash
curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "mobile":"9876543210",
    "otp":"123456",
    "name":"Test User",
    "latitude":17.3850,
    "longitude":78.4867
  }'
```

**Success Response**:
```json
{
  "accessToken": "jwt...",
  "refreshToken": "jwt...",
  "customer": { "name": "Test User", ... },
  "isNewUser": true,
  "isEligible": true
}
```

---

## 🎯 Development Modes

### Mode 1: Development (Console OTP)

```env
TWOFACTOR_API_KEY=XXXX-XXXX-XXXX-XXXX-XXXX
```

**Behavior**:
- OTP printed to console
- No SMS sent
- Fast local testing
- Perfect for development

### Mode 2: Production (Real SMS)

```env
TWOFACTOR_API_KEY=abc12def34ghi56jkl78mnop
```

**Behavior**:
- Real SMS sent to customer
- Uses 2Factor.in API
- Costs ₹0.50-1 per SMS
- For staging & production

---

## 📊 Key Endpoints

### Send OTP

```http
POST /api/auth/customer/send-otp
Content-Type: application/json

{
  "mobile": "9876543210"
}
```

**Response**: `{ "status": "success", "message": "OTP sent successfully" }`

### Verify OTP & Login/Register

```http
POST /api/auth/customer/verify-otp
Content-Type: application/json

{
  "mobile": "9876543210",
  "otp": "123456",
  "name": "John Doe",
  "latitude": 17.3850,
  "longitude": 78.4867
}
```

**Response**:
```json
{
  "accessToken": "jwt_token",
  "refreshToken": "jwt_token",
  "customer": { ... },
  "isNewUser": true,
  "isEligible": true
}
```

---

## 💰 Cost

### 2Factor.in Pricing

| Item | Cost |
|------|------|
| OTP SMS | ₹0.50-1 per SMS |
| Setup fee | ₹0 |
| Minimum initial deposit | ₹500 |
| Monthly minimum | ₹0 (pay per OTP) |

### Monthly Estimates

- **1,000 users**: ~₹1,000-2,000
- **10,000 users**: ~₹10,000-20,000
- **100,000 users**: ~₹100,000-200,000

Volume discounts available after ₹5,000/month.

---

## 🔒 Security Features

✓ **Rate Limiting**: 5 OTPs per minute  
✓ **Attempt Limiting**: 5 verify attempts per OTP  
✓ **Token Rotation**: Auto-refresh invalidates old tokens  
✓ **Secure Storage**: Tokens in Keychain/Keystore  
✓ **GPS Validation**: Service area check required  
✓ **HTTPS Only**: Enforced in production  
✓ **CORS Protected**: Whitelist allowed origins  

---

## 🛠️ Configuration

### Environment Variables

```env
# 2Factor.in
TWOFACTOR_API_KEY=your_api_key
TWOFACTOR_TEMPLATE=OTP1
OTP_EXPIRES_MINUTES=5

# Server
NODE_ENV=production
PORT=5000

# JWT Tokens
JWT_ACCESS_SECRET=change_to_long_random_string
JWT_REFRESH_SECRET=change_to_another_long_string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Database
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/dinner-delivery

# Frontend
ALLOWED_ORIGINS=http://localhost:8082
```

---

## 📁 File Structure

```
backend/
├── src/
│   ├── utils/
│   │   └── otpUtils.js ..................... OTP logic
│   ├── controllers/
│   │   └── authController.js .............. API handlers
│   ├── routes/
│   │   └── authRoutes.js .................. Routes
│   └── middleware/
│       └── rateLimiter.js ................. Rate limiting
└── .env .................................... Configuration

customer-app/
└── src/
    ├── screens/auth/
    │   └── OTPScreen.jsx .................. UI
    ├── store/slices/
    │   └── authSlice.js ................... State management
    └── services/
        └── api.js ......................... API client
```

---

## 🚨 Troubleshooting

### "OTP not sending"

| Check | Solution |
|-------|----------|
| API key | Verify exact key from 2Factor.in dashboard |
| Template | Confirm "OTP1" template is approved |
| Balance | Ensure ₹500+ in 2Factor.in account |
| Network | Test connectivity to 2factor.in |

### "SMS not received"

| Check | Solution |
|-------|----------|
| Mobile format | Use 10-digit format (no +91) |
| Junk folder | Check spam folder for SMS |
| Rate limit | Wait 1 minute before resending |
| Telecom issue | Try different device/carrier |

### "Verification fails"

| Check | Solution |
|-------|----------|
| OTP match | Ensure exact OTP entered |
| GPS location | Must be in configured service area |
| Timing | OTP expires after 5 minutes |
| Attempts | > 5 wrong attempts = new OTP needed |

---

## ✅ Deployment Checklist

Before production:

- [ ] 2Factor.in account created & funded
- [ ] API key added to `backend/.env`
- [ ] `.env` NOT committed to git
- [ ] Service areas configured in MongoDB
- [ ] Tested on real device (OTP → SMS → verify)
- [ ] Rate limiting works
- [ ] Error handling tested
- [ ] GPS validation works
- [ ] Monitoring set up

---

## 📞 Support & Resources

### Documentation
- 📄 `2FACTOR_QUICK_START.md` - Quick reference
- 📄 `2FACTOR_INTEGRATION.md` - Setup guide
- 📄 `2FACTOR_ARCHITECTURE.md` - Technical details
- 📄 `2FACTOR_DEPLOYMENT.md` - Deployment guide
- 🧪 `TEST_2FACTOR_OTP.ps1` - Testing tool

### External Resources
- **2Factor.in**: https://2factor.in
- **Support Email**: support@2factor.in
- **Phone**: +91-124-471-8888
- **Dashboard**: https://www.2factor.in/admin/
- **API Docs**: https://www.2factor.in/api/

---

## 🎓 Learning Path

1. **New to OTP?** → Read `2FACTOR_QUICK_START.md`
2. **Setting up?** → Follow `2FACTOR_INTEGRATION.md`
3. **Understanding system?** → Study `2FACTOR_ARCHITECTURE.md`
4. **Going to production?** → Check `2FACTOR_DEPLOYMENT.md`
5. **Testing?** → Run `TEST_2FACTOR_OTP.ps1`

---

## ✨ What's Next?

### Immediate (This Week)
- [ ] Create 2Factor.in account
- [ ] Update `.env` with API key
- [ ] Run backend & test with script
- [ ] Deploy to staging

### Short Term (This Month)
- [ ] Monitor OTP send/verify success rates
- [ ] Gather user feedback
- [ ] Fine-tune OTP template wording
- [ ] Optimize rate limiting if needed

### Long Term (Future)
- [ ] Migrate OTP store to MongoDB (high volume)
- [ ] Add email OTP fallback
- [ ] Implement 2FA for sensitive operations
- [ ] Analytics dashboard for OTP trends

---

## 🎯 Success Criteria

Your OTP system is working when:

✓ User can send OTP → SMS received in < 10 sec  
✓ User can verify OTP → JWT tokens issued  
✓ New users can register with location  
✓ Existing users can login with OTP  
✓ Users outside service area get error  
✓ Rate limiting prevents spam  
✓ Errors are handled gracefully  
✓ System works on mobile & web  

---

## 📈 Key Metrics

Track these after deployment:

- **OTP send success rate**: Target > 99%
- **OTP delivery time**: Target < 10 sec
- **Verify success rate**: Target > 95%
- **Failed attempts**: Monitor for attacks
- **New user registration**: Daily trend
- **Churn rate**: Users completing flow

---

## 🎉 You're All Set!

Your Dinner Delivery app now has:

✅ OTP authentication  
✅ 2Factor.in SMS integration  
✅ GPS service area validation  
✅ Secure JWT tokens  
✅ Rate limiting & security  
✅ Comprehensive documentation  
✅ Automated testing  
✅ Ready for production  

---

## 📝 Quick Reference

### Send OTP
```bash
curl -X POST http://localhost:5000/api/auth/customer/send-otp \
  -d '{"mobile":"9876543210"}'
```

### Verify & Login
```bash
curl -X POST http://localhost:5000/api/auth/customer/verify-otp \
  -d '{"mobile":"9876543210","otp":"123456","name":"User","latitude":17.3850,"longitude":78.4867}'
```

### Test
```bash
./TEST_2FACTOR_OTP.ps1
```

### Deploy
```bash
cd backend && npm install && npm run dev
```

---

## 🚀 Ready to Launch?

1. **Setup 2Factor.in** (5 min)
2. **Configure `.env`** (1 min)
3. **Run backend** (1 min)
4. **Test with script** (5 min)
5. **Go live!** 🎊

**Let's authenticate your first customer!**

---

**Last Updated**: December 15, 2024  
**Version**: 1.0 (Production Ready)  
**Status**: ✅ Complete

---

**Questions?** Check the documentation or reach out to your development team.
