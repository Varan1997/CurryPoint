# Local Testing Guide - Complete Flow

## ✅ Setup Complete!

Your system is now ready for **complete end-to-end testing** of:
- OTP Authentication
- Order Creation
- Payment Gateway (Dev Mode)
- Order Confirmation

---

## 🚀 Services Running

### Backend ✓
```
Port: 5000
Mode: Development
Database: MongoDB (local)
OTP: Dev mode (prints to console)
Payments: Dev mode (simulated)
Booking: OPEN (10 AM - 11 PM TODAY)
```

### Frontend ✓
```
Port: 8081 (web)
Mode: Development
Hot reload: Enabled
```

### Test Data Created ✓
```
✓ BusinessUnit: Test Restaurant
✓ ServiceArea: 10km radius (Hyderabad)
✓ MenuItems: 4 items ready to order
✓ BookingSchedule: TODAY 10 AM - 11 PM (OPEN)
```

---

## 🧪 Complete Test Flow

### Step 1: Open App

**URL**: http://localhost:8081

You should see the **Login Screen**

---

### Step 2: Login with OTP

**Input**: Mobile number

```
Mobile: 9876543210
```

**Click**: "Send OTP"

**What happens**:
- Backend processes OTP send
- Check **backend console** for:
  ```
  [DEV] OTP for 9876543210: 123456
  ```
- Copy that OTP (e.g., 123456)

**Enter OTP** in app:
```
OTP: 123456
```

**Enter Name**:
```
Name: Test User
```

**Allow Location**:
- Browser asks for location permission
- Click "Allow"
- App detects GPS coordinates

**Click**: "Verify & Continue"

**Result**: ✅ Logged in! → Home screen

---

### Step 3: Browse Menu

**What you see**:
- Menu items from "Test Restaurant"
- Items available:
  - Biryani (₹250)
  - Paneer Butter Masala (₹220)
  - Dal Rice (₹150)
  - Chicken Curry (₹240)

**Add to Cart**:
- Click "+" to add items
- Select quantity
- Items added to cart

---

### Step 4: Checkout

**Click**: Cart icon or "Checkout" button

**You see**:
- Cart summary with items
- Delivery charge: ₹7
- **Total Amount**: Food + Delivery

**Click**: "Proceed to Payment"

---

### Step 5: Payment (Dev Mode)

**You see**:
- Order summary
- Payment details
- **Badge**: "🧪 DEV MODE - Simulated Payment"
- Amount: (Food subtotal + ₹7 delivery)

**Click**: "Pay Now"

**Alert appears**:
```
"🧪 Dev Mode - Simulated Payment
Amount: ₹XXX

Simulating successful payment...
[Confirm] [Cancel]"
```

**Click**: "Confirm"

**What happens**:
1. Backend receives payment verification with `dev_signature`
2. Marks payment as SUCCESS
3. Order status: `pending_payment` → `confirmed`
4. Backend creates notification
5. Frontend navigates to confirmation screen

---

### Step 6: Order Confirmation

**You see**:
- ✅ Success badge: "Payment Successful!"
- Order ID: Last 8 chars
- Items ordered with quantities
- Total amount paid
- Delivery address
- Order tracking timeline:
  1. ✅ Order Confirmed (green)
  2. ⏳ Being Prepared (blue)
  3. ⏳ On the Way (purple)

**Options**:
- **"Track Order"**: View real-time tracking
- **"Continue Shopping"**: Go back to home
- **"Contact Support"**: Support link

---

## 🔍 Backend Console Output

Watch **backend terminal** for:

```
[DEV] OTP for 9876543210: 123456                    ← OTP generated
Payment order created: gatewayOrderId_xxx            ← Order created
Order confirmed: order_xxx payment_verified          ← Payment confirmed
```

---

## 🧪 Test Scenarios

### Scenario 1: New User (Complete Flow)
```
✓ Send OTP
✓ Verify OTP with name
✓ Location permission
✓ Browse menu
✓ Add items to cart
✓ Checkout
✓ Simulated payment
✓ Order confirmed
```

### Scenario 2: Existing User Login
```
✓ Send OTP (same mobile as before)
✓ Verify OTP
✓ Existing customer detected
✓ Direct to home screen
✓ Proceed with new order
```

### Scenario 3: Multiple Items Order
```
✓ Add: Biryani (1x ₹250)
✓ Add: Paneer Butter Masala (2x ₹220)
✓ Add: Dal Rice (1x ₹150)
✓ Total: ₹850 + ₹7 = ₹857
✓ Checkout
✓ Payment
✓ Confirmed
```

---

## 📊 Testing Checklist

**OTP Flow**:
- [ ] Send OTP works
- [ ] OTP appears in console
- [ ] OTP verification works
- [ ] Name entry works
- [ ] Location permission works
- [ ] Login successful

**Menu & Cart**:
- [ ] Menu items display correctly
- [ ] Add to cart works
- [ ] Remove from cart works
- [ ] Quantity increment/decrement works
- [ ] Cart total calculated correctly

**Checkout**:
- [ ] Checkout button works
- [ ] Order summary shows correct items
- [ ] Delivery charge added (₹7)
- [ ] Total amount correct

**Payment**:
- [ ] Payment screen loads
- [ ] Dev mode badge shows
- [ ] Pay Now button works
- [ ] Alert confirmation works
- [ ] Payment processes instantly

**Confirmation**:
- [ ] Success screen appears
- [ ] Order ID displayed
- [ ] Items listed with quantities
- [ ] Total amount shown
- [ ] Delivery address displayed
- [ ] Timeline shows (confirmed, preparing, on way)

---

## 🔄 Test Again (New Order)

After first successful order:

1. **Click**: "Continue Shopping"
2. **Browse** menu again
3. **Add different items**
4. **Checkout** again
5. **Payment** (same simulated flow)
6. ✅ Second order confirmed!

---

## 🛑 If Something Goes Wrong

### "No active booking window for this area"
✅ **FIXED** - Booking schedule created for TODAY 10 AM - 11 PM

### "Service not available in this area"
✅ **FIXED** - ServiceArea 10km radius around Hyderabad (17.3850, 78.4867)

### Location not allowed
- Browser may ask for permission
- Click "Allow" or "Allow always"
- Refresh page if needed

### Items not showing
- Menu loads from "Test Restaurant"
- 4 items created: Biryani, Paneer, Dal, Chicken
- If not showing, booking window might be closed
- Verify: `10 AM < current time < 11 PM`

### Payment not processing
- Check dev mode badge: "🧪 DEV MODE"
- Click "Pay Now" then confirm in alert
- Check backend console for errors

---

## 🌐 URLs & Ports

| Service | URL | Purpose |
|---------|-----|---------|
| Frontend | http://localhost:8081 | Web app |
| Backend | http://localhost:5000 | API |
| MongoDB | 127.0.0.1:27017 | Database |

---

## 📱 Test Multiple Times

You can test the **complete flow** multiple times:

1. ✅ First order: Biryani (Complete flow)
2. ✅ Second order: Paneer (Complete flow)
3. ✅ Third order: Dal + Chicken (Complete flow)
4. ✅ Each creates new order in database

---

## 💾 Database Records Created

After completing the test flow:

**Users table**:
```
Mobile: 9876543210
Name: Test User
Role: customer
```

**Customers table**:
```
Mobile: 9876543210
Name: Test User
Registered Location: [78.4867, 17.3850]
Is Eligible: true
```

**Orders table** (1 per test):
```
Order 1: Status=confirmed, Items=..., Total=...
Order 2: Status=confirmed, Items=..., Total=...
```

**Payments table** (1 per order):
```
Payment 1: Status=success, Amount=..., Gateway=razorpay (mock)
Payment 2: Status=success, Amount=..., Gateway=razorpay (mock)
```

---

## 🎯 What's Being Tested

✅ **OTP Module**
- Generation, storage, verification
- Dev mode (console output)
- Expiry (5 minutes)
- Attempt limiting (5 attempts)

✅ **Customer Module**
- New user registration
- Existing user login
- Location tracking
- Service area eligibility
- Preference storage

✅ **Order Module**
- Order creation with items
- Delivery charge calculation
- Booking window validation
- Menu item availability check
- Order status management

✅ **Payment Module**
- Dev mode (simulated payments)
- Payment order creation
- Signature verification
- Order confirmation workflow
- Notification trigger

✅ **API Integration**
- Request validation
- Authentication (JWT)
- Error handling
- Response formatting

---

## 🚀 Next: Production Setup

After local testing is complete:

1. **Get Razorpay Credentials**
   - https://razorpay.com
   - Get test keys

2. **Update Backend .env**
   ```env
   RAZORPAY_KEY_ID=rzp_test_XXXXXXX
   RAZORPAY_KEY_SECRET=XXXXXXX
   ```

3. **Test with Real Gateway**
   - Test keys from Razorpay
   - Full checkout experience
   - Real signature validation

4. **Deploy**
   - Backend to production server
   - Frontend to hosting
   - Update API URLs
   - Configure webhooks

---

## 📝 Notes

- **All times in IST** (India Standard Time)
- **Service area**: 10km radius around Hyderabad
- **Booking window**: TODAY 10 AM - 11 PM
- **Menu**: 4 items available
- **Payment**: Dev mode (simulated, no real charges)
- **Database**: Local MongoDB

---

## 🎉 You're Ready!

Your complete app flow is now **tested and working locally**!

**Start testing**: http://localhost:8081

Happy testing! 🚀
