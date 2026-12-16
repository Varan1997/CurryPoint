/**
 * Script to create orders for all 30 test customers
 * Each customer gets 1-3 random orders with random menu items
 * Usage: node createTestOrders.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Customer = require('../src/models/Customer');
const Order = require('../src/models/Order');
const MenuItem = require('../src/models/MenuItem');
const BookingSchedule = require('../src/models/BookingSchedule');
const BusinessUnit = require('../src/models/BusinessUnit');
const Payment = require('../src/models/Payment');
const { ROLES, ORDER_STATUS, PAYMENT_STATUS } = require('../src/config/constants');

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

async function createTestOrders() {
  try {
    // Get all test customers (phone numbers 9000000-9000029)
    const customers = await Customer.find({
      mobile: { $regex: '^900000' },
    }).populate('userId registeredBU');

    console.log(`\n📦 Found ${customers.length} test customers\n`);

    // Get menu items
    const menuItems = await MenuItem.find({ isAvailable: true });
    if (menuItems.length === 0) {
      console.error('✗ No menu items available. Please create menu items first.');
      process.exit(1);
    }

    // Get active booking schedule
    const schedule = await BookingSchedule.findOne({
      status: { $in: ['open', 'published'] },
    }).populate('businessUnit');

    if (!schedule) {
      console.error('✗ No active booking schedule found. Please create a schedule first.');
      process.exit(1);
    }

    console.log(`📅 Using Schedule: ${schedule._id}`);
    console.log(`🏢 Business Unit: ${schedule.businessUnit?.name || 'Unknown'}\n`);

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

          // Create payment
          const payment = await Payment.create({
            customerId: customer._id,
            amount: foodSubtotal,
            status: PAYMENT_STATUS.SUCCESS, // Auto-mark as successful for testing
            transactionId: `TEST-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            paymentMethod: ['card', 'wallet', 'upi'][Math.floor(Math.random() * 3)],
          });

          // Create order
          const order = await Order.create({
            customerId: customer._id,
            businessUnit: customer.registeredBU._id,
            schedule: schedule._id,
            items: selectedItems,
            deliveryLocation: customer.registeredLocation,
            foodSubtotal,
            deliveryCharge: 0,
            totalAmount: foodSubtotal,
            status: ORDER_STATUS.CONFIRMED, // Auto-confirm for testing
            paymentId: payment._id,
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
    createdOrders.forEach((order, idx) => {
      console.log(`${idx + 1}. ${order.customerName} (${order.customerPhone})`);
      console.log(`   Order ID: ${order.orderId}`);
      console.log(`   Items: ${order.items}`);
      console.log(`   Amount: ₹${order.amount}`);
      console.log(`   Status: ${order.status}`);
      console.log('');
      totalAmount += order.amount;
    });

    console.log('═'.repeat(100));
    console.log(`\n📊 Statistics:`);
    console.log(`   Total Orders Created: ${orderCount}`);
    console.log(`   Total Revenue: ₹${totalAmount}`);
    console.log(`   Average Order Value: ₹${(totalAmount / orderCount).toFixed(2)}`);
    console.log(`   Orders per Customer: ${(orderCount / customers.length).toFixed(1)}\n`);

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
  createTestOrders();
});
