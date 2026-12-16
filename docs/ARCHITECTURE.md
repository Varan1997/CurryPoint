# Dinner Delivery App — Architecture Document

## 1. System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                             │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────┐ │
│  │ Customer App │  │  Partner App │  │   Admin Dashboard     │ │
│  │ React Native │  │ React Native │  │       React           │ │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬────────────┘ │
└─────────┼─────────────────┼─────────────────────┼─────────────┘
          │                 │                       │
          ▼                 ▼                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                        BACKEND LAYER                            │
│              Node.js + Express.js REST API                      │
│              Socket.IO (real-time signaling)                    │
│              JWT Auth + Role-Based Access Control               │
└───────────────────────────┬─────────────────────────────────────┘
                            │
          ┌─────────────────┼─────────────────┐
          ▼                 ▼                 ▼
   ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐
   │ MongoDB     │  │   Firebase   │  │  Razorpay/      │
   │ Atlas       │  │   FCM/APNs   │  │  Cashfree       │
   └─────────────┘  └──────────────┘  └─────────────────┘
          │
   ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐
   │ Google Maps │  │  WebRTC +    │  │  Google AdMob   │
   │ Platform    │  │  TURN Server │  │                 │
   └─────────────┘  └──────────────┘  └─────────────────┘
```

---

## 2. Applications

### 2.1 Customer App (React Native — Android + iOS)
- OTP registration and mobile verification
- GPS location capture and service eligibility check
- Daily menu browsing
- Cart management
- Online payment (Razorpay/Cashfree)
- Order tracking and history
- In-app incoming voice calls (WebRTC)
- Push notifications (FCM / APNs)
- AdMob banner ads

### 2.2 Delivery Partner App (React Native — Android + iOS)
- Admin-created account login
- Availability confirmation (1 hour before operation)
- View and claim delivery groups (own BU only)
- Food Point navigation (Google Maps)
- Route-sorted delivery list
- In-app outgoing voice calls (WebRTC)
- Delivery photo capture + GPS proof
- Return request submission
- Wallet and earnings history

### 2.3 Admin Dashboard (React — Web)
- Full operational control
- BU, Service Area, Food Point management
- Partner account management
- Daily menu and booking schedule management
- Order, group, delivery, return monitoring
- Payment and wallet oversight
- Expense entry
- Reports: orders, revenue, expenses, P&L
- AdMob reporting
- Audit and security logs

---

## 3. Backend Architecture

### 3.1 Core Stack
- **Runtime:** Node.js (LTS)
- **Framework:** Express.js
- **Database:** MongoDB Atlas (via Mongoose)
- **Real-time:** Socket.IO
- **Auth:** JWT (access + refresh tokens)
- **Job Scheduling:** node-cron (booking open/close, grouping trigger, wallet credit)
- **File Storage:** AWS S3 or Cloudinary (delivery photos, return photos, menu images)
- **Push Notifications:** Firebase Admin SDK (FCM) + APNs
- **Voice Calling:** WebRTC (signaling via Socket.IO, media via TURN)
- **Maps:** Google Maps Platform (Directions API, Distance Matrix API, Geocoding API)
- **Payments:** Razorpay or Cashfree SDK

### 3.2 API Design
- RESTful JSON API
- Base URL: `/api/v1/`
- Role-based middleware on every protected route
- HTTPS only in staging and production
- Rate limiting on all public endpoints
- Input validation using Joi or express-validator

### 3.3 Background Jobs (node-cron)
| Job | Trigger |
|-----|---------|
| Open booking | At schedule start time |
| Close booking | At schedule close time |
| Trigger grouping | Immediately after booking closes |
| Send availability notification | 1 hour before operation |
| Credit wallet earnings | Daily at configured morning time |

---

## 4. Database Schema (MongoDB Collections)

### Users
```json
{
  "_id": "ObjectId",
  "role": "customer | partner | admin | foodpoint_staff",
  "mobile": "string (indexed, unique for customers)",
  "email": "string (optional)",
  "passwordHash": "string",
  "isActive": "boolean",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### Customers
```json
{
  "_id": "ObjectId",
  "userId": "ObjectId → Users",
  "name": "string",
  "mobile": "string",
  "registeredLocation": {
    "type": "Point",
    "coordinates": [lng, lat]
  },
  "registeredBU": "ObjectId → BusinessUnits",
  "isEligible": "boolean",
  "fcmToken": "string",
  "apnsToken": "string",
  "createdAt": "Date"
}
```

### DeliveryPartners
```json
{
  "_id": "ObjectId",
  "userId": "ObjectId → Users",
  "name": "string",
  "mobile": "string",
  "businessUnit": "ObjectId → BusinessUnits",
  "isActive": "boolean",
  "activeGroupId": "ObjectId → DeliveryGroups | null",
  "fcmToken": "string",
  "apnsToken": "string",
  "createdAt": "Date"
}
```

### BusinessUnits
```json
{
  "_id": "ObjectId",
  "name": "string",
  "description": "string",
  "isEnabled": "boolean",
  "createdAt": "Date"
}
```

### ServiceAreas
```json
{
  "_id": "ObjectId",
  "businessUnit": "ObjectId → BusinessUnits",
  "type": "radius | polygon | hostel_list",
  "center": { "type": "Point", "coordinates": [lng, lat] },
  "radiusMeters": "number",
  "polygon": [{ "lat": "number", "lng": "number" }],
  "eligibleHostels": ["string"],
  "isEnabled": "boolean"
}
```

### FoodPoints
```json
{
  "_id": "ObjectId",
  "name": "string",
  "businessUnit": "ObjectId → BusinessUnits",
  "location": { "type": "Point", "coordinates": [lng, lat] },
  "address": "string",
  "isEnabled": "boolean",
  "staffIds": ["ObjectId → Users"]
}
```

### Menus
```json
{
  "_id": "ObjectId",
  "date": "Date (YYYY-MM-DD)",
  "businessUnit": "ObjectId → BusinessUnits",
  "isPublished": "boolean",
  "items": ["ObjectId → MenuItems"],
  "createdBy": "ObjectId → Users"
}
```

### MenuItems
```json
{
  "_id": "ObjectId",
  "name": "string",
  "category": "string",
  "imageUrl": "string",
  "description": "string",
  "sellingPrice": "number",
  "portionSize": "string",
  "isVeg": "boolean",
  "isAvailable": "boolean"
}
```

### BookingSchedules
```json
{
  "_id": "ObjectId",
  "date": "Date",
  "startTime": "Date",
  "closeTime": "Date",
  "businessUnit": "ObjectId → BusinessUnits",
  "status": "draft | published | open | closed",
  "createdBy": "ObjectId → Users",
  "operationTime": "Date (1hr before = availability notification)"
}
```

### Orders
```json
{
  "_id": "ObjectId",
  "customerId": "ObjectId → Customers",
  "businessUnit": "ObjectId → BusinessUnits",
  "schedule": "ObjectId → BookingSchedules",
  "items": [{ "menuItem": "ObjectId", "quantity": "number", "price": "number" }],
  "deliveryLocation": { "type": "Point", "coordinates": [lng, lat] },
  "foodSubtotal": "number",
  "deliveryCharge": 7,
  "totalAmount": "number",
  "status": "pending_payment | confirmed | grouped | out_for_delivery | delivered | returned",
  "paymentId": "ObjectId → Payments",
  "groupId": "ObjectId → DeliveryGroups | null",
  "createdAt": "Date"
}
```

### Payments
```json
{
  "_id": "ObjectId",
  "orderId": "ObjectId → Orders",
  "customerId": "ObjectId → Customers",
  "gatewayProvider": "razorpay | cashfree",
  "gatewayOrderId": "string (indexed)",
  "gatewayPaymentId": "string",
  "amount": "number",
  "status": "pending | success | failed",
  "gatewayFee": "number",
  "verifiedAt": "Date",
  "createdAt": "Date"
}
```

### DeliveryGroups
```json
{
  "_id": "ObjectId",
  "businessUnit": "ObjectId → BusinessUnits",
  "schedule": "ObjectId → BookingSchedules",
  "foodPoint": "ObjectId → FoodPoints",
  "orderIds": ["ObjectId → Orders"],
  "orderCount": "number",
  "status": "available | claimed | completed | returned | returned_available | returned_claimed | returned_completed",
  "claimedBy": "ObjectId → DeliveryPartners | null",
  "claimedAt": "Date | null",
  "isReturnedGroup": "boolean",
  "parentGroupId": "ObjectId → DeliveryGroups | null",
  "routeInfo": "object",
  "createdAt": "Date"
}
```

### Deliveries
```json
{
  "_id": "ObjectId",
  "orderId": "ObjectId → Orders",
  "partnerId": "ObjectId → DeliveryPartners",
  "groupId": "ObjectId → DeliveryGroups",
  "status": "pending | delivered | returned",
  "deliveredAt": "Date",
  "proofPhotoUrl": "string",
  "gpsLat": "number",
  "gpsLng": "number",
  "createdAt": "Date"
}
```

### ReturnConfirmations
```json
{
  "_id": "ObjectId",
  "groupId": "ObjectId → DeliveryGroups",
  "returnedOrderIds": ["ObjectId → Orders"],
  "confirmedBy": "ObjectId → Users (FoodPoint staff)",
  "foodPoint": "ObjectId → FoodPoints",
  "photoUrl": "string",
  "confirmedAt": "Date"
}
```

### PartnerAvailability
```json
{
  "_id": "ObjectId",
  "partnerId": "ObjectId → DeliveryPartners",
  "schedule": "ObjectId → BookingSchedules",
  "response": "yes | no | no_response",
  "respondedAt": "Date"
}
```

### Wallets
```json
{
  "_id": "ObjectId",
  "partnerId": "ObjectId → DeliveryPartners",
  "balance": "number",
  "updatedAt": "Date"
}
```

### WalletTransactions
```json
{
  "_id": "ObjectId",
  "walletId": "ObjectId → Wallets",
  "partnerId": "ObjectId → DeliveryPartners",
  "orderId": "ObjectId → Orders",
  "amount": 7,
  "type": "credit",
  "description": "string",
  "createdAt": "Date"
}
```

### Notifications
```json
{
  "_id": "ObjectId",
  "recipientId": "ObjectId",
  "recipientRole": "customer | partner",
  "type": "string",
  "title": "string",
  "body": "string",
  "data": "object",
  "isRead": "boolean",
  "sentAt": "Date"
}
```

### CallSessions
```json
{
  "_id": "ObjectId",
  "partnerId": "ObjectId → DeliveryPartners",
  "customerId": "ObjectId → Customers",
  "orderId": "ObjectId → Orders",
  "status": "initiated | active | ended",
  "startedAt": "Date",
  "endedAt": "Date"
}
```

### Expenses
```json
{
  "_id": "ObjectId",
  "date": "Date",
  "category": "ingredients | gas | electricity | packaging | labour | partner_payouts | hosting | maps | turn | payment_fees | other",
  "description": "string",
  "amount": "number",
  "enteredBy": "ObjectId → Users (Admin)",
  "createdAt": "Date"
}
```

### AuditLogs
```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "role": "string",
  "action": "string",
  "resource": "string",
  "resourceId": "ObjectId",
  "ipAddress": "string",
  "userAgent": "string",
  "createdAt": "Date"
}
```

---

## 5. API Contract Summary

### Auth
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/auth/customer/send-otp | Public |
| POST | /api/v1/auth/customer/verify-otp | Public |
| POST | /api/v1/auth/partner/login | Public |
| POST | /api/v1/auth/admin/login | Public |
| POST | /api/v1/auth/refresh | Authenticated |
| POST | /api/v1/auth/logout | Authenticated |

### Business Units
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /api/v1/business-units | Admin |
| POST | /api/v1/business-units | Admin |
| PUT | /api/v1/business-units/:id | Admin |
| PATCH | /api/v1/business-units/:id/toggle | Admin |

### Service Areas
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/service-areas | Admin |
| GET | /api/v1/service-areas | Admin |
| PUT | /api/v1/service-areas/:id | Admin |
| POST | /api/v1/service-areas/check-eligibility | Customer |

### Food Points
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/food-points | Admin |
| GET | /api/v1/food-points | Admin |
| PUT | /api/v1/food-points/:id | Admin |

### Menus
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/menus | Admin |
| PUT | /api/v1/menus/:id | Admin |
| POST | /api/v1/menus/:id/publish | Admin |
| GET | /api/v1/menus/today | Customer |

### Booking Schedules
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/schedules | Admin |
| GET | /api/v1/schedules | Admin |
| GET | /api/v1/schedules/active | Customer/Partner |

### Orders
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/orders | Customer |
| GET | /api/v1/orders/my | Customer |
| GET | /api/v1/orders/:id | Customer/Admin |
| GET | /api/v1/orders | Admin |

### Payments
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/payments/create | Customer |
| POST | /api/v1/payments/verify | Customer |
| POST | /api/v1/payments/webhook | Gateway (verified) |
| GET | /api/v1/payments | Admin |

### Delivery Groups
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /api/v1/groups/available | Partner |
| POST | /api/v1/groups/:id/claim | Partner |
| GET | /api/v1/groups/:id | Partner |

### Deliveries
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/deliveries/:orderId/deliver | Partner |
| POST | /api/v1/deliveries/return-request | Partner |
| POST | /api/v1/deliveries/return-confirm | FoodPoint Staff |

### Calling
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/calls/initiate | Partner |
| POST | /api/v1/calls/:id/end | Partner/Customer |

### Partners
| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/v1/partners | Admin |
| GET | /api/v1/partners | Admin |
| PUT | /api/v1/partners/:id | Admin |
| PATCH | /api/v1/partners/:id/deactivate | Admin |
| POST | /api/v1/partners/availability | Partner |
| GET | /api/v1/partners/wallet | Partner |

### Admin Reports
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /api/v1/reports/orders | Admin |
| GET | /api/v1/reports/revenue | Admin |
| GET | /api/v1/reports/expenses | Admin |
| GET | /api/v1/reports/partners | Admin |
| GET | /api/v1/reports/payments | Admin |
| GET | /api/v1/reports/profit-loss | Admin |
| POST | /api/v1/expenses | Admin |

---

## 6. Screen List

### Customer App (16 screens)
1. Splash
2. Onboarding
3. Registration / OTP Login
4. Location Permission + GPS Verification
5. Home
6. Daily Menu
7. Food Item Details
8. Cart
9. Checkout
10. Payment (Gateway WebView/SDK)
11. Payment Result
12. Order Confirmation
13. Order Tracking
14. Incoming Call
15. Notifications
16. Order History / Details

### Partner App (19 screens)
1. Splash / Login
2. Availability Confirmation
3. Dashboard
4. Available Groups
5. Group Details
6. Claim Confirmation
7. Food Point Details / Navigation
8. Pickup Information
9. Delivery Map
10. Route-Sorted Order List
11. Order Details
12. Calling Screen
13. Delivery Photo Capture
14. Delivered Confirmation
15. Remaining Orders
16. Return Request
17. Return Confirmation
18. Available Returned Groups
19. Wallet and Earnings History

### Admin Dashboard (21 screens)
1. Login
2. Dashboard Overview
3. Business Units
4. Service Areas
5. Food Points
6. Staff Management
7. Partner Management
8. Customer Management
9. Daily Menu Management
10. Booking Schedules
11. Orders Monitor
12. Grouping Monitor
13. Delivery Groups
14. Returns
15. Payments
16. Wallets
17. Expenses
18. AdMob Reports
19. Business Reports
20. Profit / Loss
21. Security and Audit Logs

---

## 7. Implementation Phases

| Phase | What Gets Built |
|-------|----------------|
| 1 | Repo setup, environments, CI, ESLint, folder structure |
| 2 | MongoDB models, DB connection, env config |
| 3 | Auth: OTP login (customer), JWT login (partner/admin), RBAC middleware |
| 4 | Business Units, Service Areas, GPS eligibility, Food Points |
| 5 | Admin menu management, booking schedule management |
| 6 | Customer menu view, cart, payment integration |
| 7 | Order lifecycle, payment reconciliation, webhooks |
| 8 | Partner accounts, availability confirmation, notifications |
| 9 | Automatic BU/location grouping engine |
| 10 | Atomic group claiming |
| 11 | Food Point pickup workflow |
| 12 | Maps, route list, GPS integration |
| 13 | In-app calling (WebRTC + Socket.IO signaling) |
| 14 | Delivery photo/GPS proof |
| 15 | Return confirmation + whole-group reassignment |
| 16 | Partner earnings and wallet |
| 17 | Mandatory customer notifications |
| 18 | Admin reports, expenses, profit/loss |
| 19 | AdMob integration |
| 20 | UI polish, accessibility, animations |
| 21 | Security, payment, concurrency, load testing |
| 22 | Pilot deployment (limited KPHB area) |
| 23 | Production rollout and monitoring |

---

## 8. Open Decisions (Must Clarify Before Final Implementation)

1. **Food Point allocation** — nearest, service-zone mapping, or Admin-configured?
2. **Delivery photo** — recipient face required, or handover/package photo acceptable?
3. **Recipient unavailable** — what status/procedure when customer cannot be reached?
4. **Partner delay policy** — measurable rule before Admin review or deactivation?
5. **Wallet payout** — bank withdrawal method not yet decided.
6. **Schedule edits before opening** — can Admin edit/delete before start time?
7. **Returned food handling** — redeliver as-is, inspect, or discard under food safety rules?
8. **Customer notification channels** — push only, or SMS fallback for critical events?
9. **Payment provider** — Razorpay or Cashfree? (needs merchant onboarding)
10. **Food Point staff login** — dedicated lightweight app or restricted section of Partner/Admin app?

---

## 9. Test Plan (Critical Business Rules)

| # | Rule | Test Type |
|---|------|-----------|
| 1 | Only verified payment confirms order | Integration |
| 2 | Booking open/close is time-enforced by backend | Integration |
| 3 | Orders separated by BU before grouping | Unit |
| 4 | Atomic group claim — only one Partner wins | Concurrency |
| 5 | Partner cannot hold two active groups | Integration |
| 6 | Delivery proof required before marking delivered | Integration |
| 7 | Returned group published only after Food Point confirmation | Integration |
| 8 | Returned group claimed as whole only | Integration |
| 9 | ₹7 credit only to completing Partner, no duplicates | Integration |
| 10 | Customer phone number never exposed to Partner | Security |
| 11 | Deactivated Partner session revoked immediately | Security |
| 12 | No cancellation endpoint exists | Security |
| 13 | Cross-BU group access blocked | Security |
| 14 | Payment webhook signature verified | Security |
| 15 | Duplicate wallet credit prevented | Integration |
