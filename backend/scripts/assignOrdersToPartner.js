/**
 * Script to:
 * 1. Find partner by phone number
 * 2. Create a delivery group with 18 orders
 * 3. Claim the group for the partner
 * Usage: node assignOrdersToPartner.js <phone> <order_count>
 * Example: node assignOrdersToPartner.js 7893858514 18
 */

require('dotenv').config();
const mongoose = require('mongoose');
// Import all models first
require('../src/models/BusinessUnit');
require('../src/models/BookingSchedule');
require('../src/models/Customer');
const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const Order = require('../src/models/Order');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const Delivery = require('../src/models/Delivery');
const BookingSchedule = require('../src/models/BookingSchedule');
const { ROLES, GROUP_STATUS, ORDER_STATUS } = require('../src/config/constants');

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

async function assignOrdersToPartner() {
  try {
    // Get phone and order count from command line
    const partnerPhone = process.argv[2];
    const orderCount = parseInt(process.argv[3]) || 18;

    if (!partnerPhone) {
      console.error('✗ Please provide partner phone number');
      console.error('Usage: node assignOrdersToPartner.js <phone> <order_count>');
      process.exit(1);
    }

    console.log(`\n📱 Finding partner: ${partnerPhone}`);

    // Find partner user
    const partnerUser = await User.findOne({ mobile: partnerPhone, role: ROLES.PARTNER });
    if (!partnerUser) {
      console.error(`✗ Partner not found with phone: ${partnerPhone}`);
      process.exit(1);
    }

    // Find delivery partner profile
    const partner = await DeliveryPartner.findOne({ userId: partnerUser._id }).populate(
      'businessUnit'
    );
    if (!partner) {
      console.error(`✗ Delivery partner profile not found`);
      process.exit(1);
    }

    console.log(`✓ Partner found: ${partner.name}`);
    console.log(`  Business Unit: ${partner.businessUnit?.name}\n`);

    // Get available orders (CONFIRMED status, not yet grouped)
    const availableOrders = await Order.find({
      status: ORDER_STATUS.CONFIRMED,
      groupId: null, // Not yet assigned to a group
      businessUnit: partner.businessUnit._id,
    })
      .limit(orderCount)
      .populate('customerId');

    if (availableOrders.length === 0) {
      console.error(`✗ No available orders found`);
      process.exit(1);
    }

    console.log(`📦 Found ${availableOrders.length} available orders`);
    console.log(`📊 Assigning ${Math.min(orderCount, availableOrders.length)} orders...\n`);

    // Get the latest schedule
    const schedule = await BookingSchedule.findOne({
      businessUnit: partner.businessUnit._id,
    }).sort({ createdAt: -1 });

    if (!schedule) {
      console.error(`✗ No schedule found for business unit`);
      process.exit(1);
    }

    // Create delivery group with AVAILABLE status so partner can see and claim it
    const ordersToAssign = availableOrders.slice(0, orderCount);
    const orderIds = ordersToAssign.map((o) => o._id);

    console.log(`🗂️  Creating delivery group with ${ordersToAssign.length} orders...\n`);

    const group = await DeliveryGroup.create({
      businessUnit: partner.businessUnit._id,
      schedule: schedule._id,
      foodPoint: null,
      orderIds,
      orderCount: ordersToAssign.length,
      status: GROUP_STATUS.AVAILABLE, // AVAILABLE so partner can see it
      claimedBy: null, // Not claimed yet - partner will claim
      claimedAt: null,
    });

    console.log(`✓ Delivery group created: ${group._id}`);
    console.log(`  Status: AVAILABLE`);
    console.log(`  Ready to be claimed by: ${partner.name}`);
    console.log(`  Orders: ${ordersToAssign.length}\n`);

    // Update all orders with groupId but keep them CONFIRMED (not GROUPED yet)
    // Orders move to GROUPED when partner claims the group
    await Order.updateMany(
      { _id: { $in: orderIds } },
      { groupId: group._id, status: ORDER_STATUS.CONFIRMED }
    );

    // Create delivery records for each order
    const deliveries = [];
    for (const order of ordersToAssign) {
      const delivery = await Delivery.create({
        orderId: order._id,
        partnerId: partner._id,
        groupId: group._id,
        status: 'pending',
      });
      deliveries.push(delivery);
    }

    console.log(`✓ Created ${deliveries.length} delivery records\n`);

    // Print order details
    console.log('Orders in Group:');
    console.log('═'.repeat(100));

    ordersToAssign.forEach((order, idx) => {
      console.log(`${idx + 1}. Order: ${order._id}`);
      console.log(`   Customer: ${order.customerId?.name || 'N/A'}`);
      console.log(`   Amount: ₹${order.totalAmount}`);
      console.log(`   Items: ${order.items.length}`);
      console.log('');
    });

    console.log('═'.repeat(100));
    console.log(`\n📊 Summary:`);
    console.log(`   Group ID: ${group._id}`);
    console.log(`   Partner: ${partner.name} (${partnerPhone})`);
    console.log(`   Total Orders: ${ordersToAssign.length}`);
    console.log(`   Total Amount: ₹${ordersToAssign.reduce((sum, o) => sum + o.totalAmount, 0)}`);
    console.log(`   Group Status: CLAIMED`);
    console.log(`   Claimed At: ${group.claimedAt}\n`);

    console.log(`📊 Summary:`);
    console.log(`   Group ID: ${group._id}`);
    console.log(`   Partner: ${partner.name} (${partnerPhone})`);
    console.log(`   Total Orders: ${ordersToAssign.length}`);
    console.log(`   Total Amount: ₹${ordersToAssign.reduce((sum, o) => sum + o.totalAmount, 0)}`);
    console.log(`   Group Status: AVAILABLE (Ready to Claim)`);
    console.log(`   Claimed At: Not yet claimed\n`);

    console.log('📱 Next Steps:');
    console.log('1. Partner opens Partner App');
    console.log('2. Partner navigates to "Available Groups"');
    console.log('3. Partner sees this group with 18 orders');
    console.log('4. Partner taps "Claim Group" to accept delivery');
    console.log('5. Orders move to delivery status automatically\n');

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  assignOrdersToPartner();
});
