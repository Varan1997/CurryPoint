/**
 * Script to:
 * 1. Create an OPEN booking schedule
 * 2. Create orders for all 30 test customers (without payment - for testing)
 * Usage: node createOpenScheduleAndOrders.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Customer = require('../src/models/Customer');
const Order = require('../src/models/Order');
const MenuItem = require('../src/models/MenuItem');
const BookingSchedule = require('../src/models/BookingSchedule');
const BusinessUnit = require('../src/models/BusinessUnit');
const { ROLES, ORDER_STATUS, SCHEDULE_STATUS } = require('../src/config/constants');

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/raghu';

async function connectDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log('✓ MongoDB connected');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

async function createTestOrdersWithSchedule() {
  try {
    // Get the first test customer's business unit
    const testCustomer = await Customer.findOne({
      mobile: '9000000',
    }).populate('registeredBU userId');

    if (!testCustomer) {
      console.error('✗ Test customers not found. Run createTestCustomers.js first.');
      process.exit(1);
    }

    const businessUnit = testCustomer.registeredBU;
    const admin = await User.findOne({ role: ROLES.ADMIN });

    if (!admin) {
      console.error('✗ Admin user not found.');
      process.exit(1);
    }

    // Create OPEN schedule for today
    const today = new Date();
    const dateString = today.toISOString().split('T')[0];

    // Set times
    const startTime = new Date(today);
    startTime.setHours(10, 0, 0); // 10:00 AM

    const closeTime = new Date(today);
    closeTime.setHours(14, 0, 0); // 2:00 PM

    const operationTime = new Date(today);
    operationTime.setHours(9, 0, 0); // 9:00 AM

    console.log(`\n📅 Creating OPEN schedule for ${dateString}...`);

    const schedule = await BookingSchedule.create({
      date: dateString,
      startTime,
      closeTime,
      operationTime,
      businessUnit: businessUnit._id,
      status: SCHEDULE_STATUS.OPEN,
      hasOpenedOnce: true,
      createdBy: admin._id,
    });

    console.log(`✓ Schedule created: ${schedule._id}`);
    console.log(`  Start: ${startTime.toLocaleTimeString()}`);
    console.log(`  Close: ${closeTime.toLocaleTimeString()}\n`);

    // Get all test customers (phone numbers 9000000-9000029)
    const customers = await Customer.find({
      mobile: { $regex: '^90000[0-2][0-9]' },
    }).populate('userId registeredBU');

    console.log(`📦 Found ${customers.length} test customers\n`);

    // Get menu items
    const menuItems = await MenuItem.find({ isAvailable: true });
    if (menuItems.length === 0) {
      console.error('✗ No menu items available. Please create menu items first.');
      process.exit(1);
    }

    console.log(`🍽️  Found ${menuItems.length} menu items`);
    console.log(`🏢 Business Unit: ${businessUnit.name}\n`);

    const createdOrders = [];
    let orderCount = 0;

    // Create orders for each customer
    for (const customer of customers) {
      // Random number of orders per customer (1-3)
      const numOrders = Math.floor(Math.random() * 3) + 1;

      for (let orderNum = 0; orderNum < numOrders; orderNum++) {
        try {
          // Select 1-4 random menu items
          const numItems = Math.floor(Math.random() * 4) + 1;
          const selectedItems = [];
          let foodSubtotal = 0;

          for (let i = 0; i < numItems; i++) {
            const randomItem = menuItems[Math.floor(Math.random() * menuItems.length)];
            const quantity = Math.floor(Math.random() * 3) + 1;
            const itemTotal = randomItem.sellingPrice * quantity;
            foodSubtotal += itemTotal;

            selectedItems.push({
              menuItem: randomItem._id,
              name: randomItem.name,
              quantity,
              price: randomItem.sellingPrice,
              isVeg: randomItem.isVeg,
            });
          }

          // Create order (without payment - for testing)
          const order = await Order.create({
            customerId: customer._id,
            businessUnit: businessUnit._id,
            schedule: schedule._id,
            items: selectedItems,
            deliveryLocation: customer.registeredLocation,
            foodSubtotal,
            deliveryCharge: 0,
            totalAmount: foodSubtotal,
            status: ORDER_STATUS.CONFIRMED,
            paymentId: null, // No payment yet - for testing
          });

          createdOrders.push({
            orderId: order._id,
            customerName: customer.name,
            customerPhone: customer.mobile,
            items: selectedItems.length,
            amount: foodSubtotal,
            status: order.status,
          });

          orderCount++;
        } catch (err) {
          console.error(`  ✗ Failed to create order for ${customer.name}: ${err.message}`);
        }
      }
    }

    console.log(`✅ Successfully created ${orderCount} test orders\n`);

    console.log('Orders Summary:');
    console.log('═'.repeat(100));

    let totalAmount = 0;
    let displayCount = 0;
    createdOrders.forEach((order, idx) => {
      if (displayCount < 10) {
        console.log(`${idx + 1}. ${order.customerName} (${order.customerPhone})`);
        console.log(`   Order ID: ${order.orderId}`);
        console.log(`   Items: ${order.items}`);
        console.log(`   Amount: ₹${order.amount}`);
        console.log(`   Status: ${order.status}`);
        console.log('');
        displayCount++;
      }
      totalAmount += order.amount;
    });

    if (createdOrders.length > 10) {
      console.log(`... and ${createdOrders.length - 10} more orders\n`);
    }

    console.log('═'.repeat(100));
    console.log(`\n📊 Statistics:`);
    console.log(`   Total Orders Created: ${orderCount}`);
    console.log(`   Total Revenue: ₹${totalAmount}`);
    console.log(`   Average Order Value: ₹${(totalAmount / orderCount).toFixed(2)}`);
    console.log(`   Orders per Customer: ${(orderCount / customers.length).toFixed(1)}`);
    console.log(`   Schedule ID: ${schedule._id}\n`);

    console.log('📱 Next Steps:');
    console.log('1. Open Admin Dashboard: http://localhost:5173');
    console.log('2. Navigate to Orders section');
    console.log('3. All orders created with CONFIRMED status');
    console.log('4. Ready for delivery assignment to partners\n');

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  createTestOrdersWithSchedule();
});
