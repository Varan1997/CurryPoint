# Admin Booking Schedule Management

## 🎯 What This Does

Admin can now **control when customers can place orders** by creating and managing booking schedules.

---

## 📍 Where to Access

**Admin Dashboard URL**: `http://localhost:3000` (or your admin URL)

**Navigation**: Sidebar → **Schedules**

---

## 🚀 How to Use

### Step 1: Create a Booking Schedule

**Click**: "New Schedule" button (top right)

**Fill in:**

1. **Business Unit** (required)
   - Select which restaurant/food point this schedule is for
   - Only enabled businesses shown

2. **Date** (required)
   - Date when this schedule applies
   - Defaults to today

3. **Opens at** (required)
   - What time customers can start placing orders
   - Example: `10:00` (10 AM)

4. **Closes at** (required)
   - What time customers stop placing orders
   - Example: `22:00` (10 PM)

5. **Operation Time** (required)
   - When to send notification to customers about availability
   - Typically 1 hour before opening
   - Example: `09:00` (9 AM)

**Click**: "Create Schedule"

---

### Step 2: Publish the Schedule to OPEN

After creating, the schedule appears in the table with status **"⚪ Draft"**.

**To start accepting orders**, click the **"Open"** button on that schedule.

**What happens**:
- Status changes to **"🟢 OPEN"**
- Customers can NOW place orders
- Orders allowed between Opens and Closes times
- Toast message: "🟢 Schedule OPENED - Orders now being accepted"

---

### Step 3: Close the Schedule (if needed)

If you want to stop accepting orders, click the **"Close"** button.

**What happens**:
- Status changes to **"🔴 Closed"**
- No NEW orders accepted
- Existing orders continue to be processed
- Toast message: "🔴 Schedule CLOSED - No new orders accepted"

---

## 📊 Dashboard Sections

### Quick Stats (Top)
- **🟢 Open Now**: Active schedules (currently accepting orders)
- **⚪ Draft**: Not yet opened
- **📅 Total**: All schedules

### Table View
Shows all schedules with:
- **Date**: When schedule applies (📅 Today, 📅 Tomorrow, etc.)
- **Business Unit**: Which restaurant
- **Booking Window**: Opens and closes times
- **Operation Time**: Notification time
- **Status**: Draft / Open / Closed
- **Actions**: Open / Close buttons

### Filter
If multiple business units exist, filter by unit to see specific schedules.

---

## 🎨 Status Meanings

| Status | Icon | Meaning | Customer Can Order? |
|--------|------|---------|---------------------|
| Draft | ⚪ | Not yet published | ❌ No |
| OPEN | 🟢 | Actively accepting orders | ✅ Yes |
| Closed | 🔴 | No longer accepting orders | ❌ No |

---

## 📅 Example Scenarios

### Scenario 1: Daily Lunch Service

```
Create Schedule:
  Business Unit: Test Restaurant
  Date: Today
  Opens at: 10:00
  Closes at: 14:00 (2 PM)
  Operation Time: 09:00

Click "Open"
  ↓
Status: 🟢 OPEN
Customers can order from 10 AM to 2 PM
```

### Scenario 2: Dinner Service

```
Create Schedule:
  Business Unit: Test Restaurant
  Date: Today
  Opens at: 17:00 (5 PM)
  Closes at: 23:00 (11 PM)
  Operation Time: 16:00 (4 PM)

Click "Open"
  ↓
Status: 🟢 OPEN
Customers can order from 5 PM to 11 PM
```

### Scenario 3: Tomorrow's Service

```
Create Schedule:
  Business Unit: Test Restaurant
  Date: Tomorrow
  Opens at: 10:00
  Closes at: 22:00
  Operation Time: 09:00

(Don't click "Open" yet - will open it tomorrow manually)
  ↓
Status: ⚪ DRAFT
Tomorrow when ready, click "Open"
```

---

## ⚠️ Important Notes

### Once Schedule is OPEN:
- Times cannot be changed
- Must create new schedule for different times
- Already opened customers can continue to order until "Closes at" time

### Draft Schedules:
- Can create multiple drafts for future dates
- Open each when ready

### Location/GPS Validation:
- Customer must still be in service area
- Booking window + service area = customer can order

---

## 🧪 Test Example

**Local Testing Setup**:

1. **Admin Dashboard**: http://localhost:3000
2. **Go to**: Schedules
3. **Click**: "New Schedule"
4. **Fill:**
   - Business Unit: Test Restaurant
   - Date: (auto-filled with today)
   - Opens: 10:00
   - Closes: 23:00
   - Operation: 09:00
5. **Click**: "Create Schedule"
6. **Then**: Click "Open" button on created schedule

**Result**: 
- Status changes to 🟢 OPEN
- Customer app now allows ordering

7. **Later, to stop orders**: Click "Close" button
- Status changes to 🔴 Closed
- No new orders accepted

---

## 🔄 Multi-Restaurant Setup

If you have multiple restaurants:

1. Create separate schedules for each
2. Each has its own opening/closing times
3. Use Filter to see schedules for specific restaurant
4. Customers order from whichever is OPEN in their area

---

## 🛠️ Technical Details

### API Endpoints Used:
- `POST /schedules` - Create schedule (DRAFT)
- `PUT /schedules/{id}/publish` - Publish (change to OPEN)
- `PUT /schedules/{id}/close` - Close (change to CLOSED)
- `GET /schedules` - List all schedules

### Database:
- Each schedule has: date, startTime, closeTime, operationTime, businessUnit, status
- Status: draft → open → closed
- Once opened, startTime/closeTime are locked (cannot edit)

### Customer Validation:
When customer tries to order:
1. Check if booking schedule exists for their BU
2. Check if current time is between Opens and Closes
3. If not, show: "No active booking window for this area"

---

## ✅ Success Checklist

- [ ] Admin can access Schedules page
- [ ] Can create a new schedule
- [ ] Can see created schedule in table (Draft status)
- [ ] Can click "Open" to change status to 🟢 OPEN
- [ ] Customer app now shows orders available
- [ ] Can click "Close" to change status to 🔴 Closed
- [ ] Customer app shows "No active booking window" error when closed

---

## 🚀 You're Ready!

Admin booking management is now **fully functional**! 

**Next steps**:
1. Open admin dashboard
2. Navigate to Schedules
3. Create a schedule for your business
4. Open it
5. Test on customer app - orders should now work! ✅

---

**Questions?** Check the info box on the Schedules page for quick help.
