/**
 * Script to create a second delivery partner with 2FA
 * Assigns 15-20 orders to them in a new delivery group
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

// Import all models
require('../src/models/User');
require('../src/models/DeliveryPartner');
require('../src/models/BusinessUnit');
require('../src/models/Order');
require('../src/models/DeliveryGroup');
require('../src/models/BookingSchedule');

const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const BusinessUnit = require('../src/models/BusinessUnit');
const Order = require('../src/models/Order');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const BookingSchedule = require('../src/models/BookingSchedule');
const { ROLES, ORDER_STATUS, GROUP_STATUS } = require('../src/config/constants');
const { storeOTP } = require('../src/utils/otpUtils');

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/raghu';

async function connectDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log('✓ MongoDB connected\n');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

// Generate OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

async function createPartner() {
  try {
    console.log('🔑 Creating New Delivery Partner with 2FA...\n');

    // Partner details
    const partnerPhone = '9123456789';
    const partnerEmail = 'rajesh.sharma@raghu.local';
    const partnerName = 'Sharma Rajesh';

    // Check if partner already exists
    const existingUser = await User.findOne({
      $or: [{ mobile: partnerPhone }, { email: partnerEmail }],
    });

    if (existingUser) {
      console.error(`✗ Partner already exists with phone or email`);
      process.exit(1);
    }

    // Get business unit
    const businessUnit = await BusinessUnit.findOne({ isEnabled: true });
    if (!businessUnit) {
      console.error('✗ No business unit found');
      process.exit(1);
    }

    console.log(`📍 Business Unit: ${businessUnit.name}\n`);

    // Generate OTP for 2FA
    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Hash OTP for storage
    const hashedOTP = await bcrypt.hash(otp, 10);

    // Store OTP in backend's OTP store
    await storeOTP(partnerPhone, otp);

    // Create user account
    const user = new User({
      name: partnerName,
      email: partnerEmail,
      mobile: partnerPhone,
      role: ROLES.PARTNER,
      isActive: false,
      verificationStatus: 'pending_otp',
      otpHash: hashedOTP,
      otpExpiry: otpExpiry,
      otpAttempts: 0,
    });

    await user.save();
    console.log(`✅ User created: ${user._id}`);
    console.log(`   Name: ${partnerName}`);
    console.log(`   Phone: ${partnerPhone}`);
    console.log(`   Email: ${partnerEmail}`);
    console.log(`   Status: INACTIVE (pending OTP verification)\n`);

    // Create delivery partner profile
    const deliveryPartner = new DeliveryPartner({
      userId: user._id,
      businessUnit: businessUnit._id,
      name: partnerName,
      mobile: partnerPhone,
      isVerified: false,
      isActive: false,
      verificationStatus: 'pending_otp',
    });

    await deliveryPartner.save();
    console.log(`✅ Delivery Partner Profile created: ${deliveryPartner._id}\n`);

    // Get available orders (at least 15)
    const availableOrders = await Order.find({
      status: ORDER_STATUS.CONFIRMED,
      groupId: null,
    }).limit(20);

    if (availableOrders.length < 15) {
      console.error(`✗ Not enough available orders. Found: ${availableOrders.length}`);
      process.exit(1);
    }

    const orderCount = Math.min(18, availableOrders.length);
    const ordersToAssign = availableOrders.slice(0, orderCount);
    const orderIds = ordersToAssign.map((o) => o._id);

    console.log(`📦 Found ${availableOrders.length} available orders`);
    console.log(`📊 Assigning ${orderCount} orders to partner...\n`);

    // Get the latest schedule (use any available schedule)
    const schedule = await BookingSchedule.findOne().sort({ createdAt: -1 });

    if (!schedule) {
      console.error(`✗ No schedule found`);
      process.exit(1);
    }

    // Create delivery group
    const group = new DeliveryGroup({
      businessUnit: businessUnit._id,
      schedule: schedule._id,
      orderIds: orderIds,
      orderCount: orderCount,
      status: GROUP_STATUS.AVAILABLE,
    });

    await group.save();
    console.log(`✅ Delivery Group created: ${group._id}`);
    console.log(`   Orders: ${orderCount}`);
    console.log(`   Status: AVAILABLE (ready to claim)\n`);

    // Update orders to link them to the group
    await Order.updateMany(
      { _id: { $in: orderIds } },
      { groupId: group._id, status: ORDER_STATUS.GROUPED }
    );

    console.log(`✅ Orders linked to group\n`);

    // Generate random delivery locations within 5 km
    console.log(`🎯 Generating random delivery locations within 5 km...\n`);

    const centerLat = 17.5500;
    const centerLng = 78.4900;
    const R = 6371; // Earth's radius in km

    const generatePointWithin5KM = () => {
      const MAX_RADIUS_KM = 5;
      const distance = Math.random() * MAX_RADIUS_KM;
      const bearing = Math.random() * 360;

      const lat1 = (centerLat * Math.PI) / 180;
      const lon1 = (centerLng * Math.PI) / 180;
      const brng = (bearing * Math.PI) / 180;
      const d = distance / R;

      const lat2 = Math.asin(
        Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng)
      );
      const lon2 =
        lon1 +
        Math.atan2(
          Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
          Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
        );

      return {
        lat: (lat2 * 180) / Math.PI,
        lng: (lon2 * 180) / Math.PI,
      };
    };

    const calculateDistance = (lat1, lon1, lat2, lon2) => {
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };

    const distances = [];
    for (let i = 0; i < orderCount; i++) {
      const point = generatePointWithin5KM();
      const distance = calculateDistance(centerLat, centerLng, point.lat, point.lng);

      await Order.findByIdAndUpdate(ordersToAssign[i]._id, {
        deliveryLocation: {
          type: 'Point',
          coordinates: [point.lng, point.lat],
          addressLabel: `Delivery Location ${i + 1}`,
        },
      });

      distances.push(distance);
      console.log(
        `  Order ${i + 1}: [${point.lng.toFixed(4)}, ${point.lat.toFixed(4)}] - ${distance.toFixed(2)} km`
      );
    }

    const avgDistance = distances.reduce((a, b) => a + b, 0) / distances.length;
    const maxDistance = Math.max(...distances);
    const minDistance = Math.min(...distances);

    console.log(`\n📊 Distance Statistics:`);
    console.log(`  Min: ${minDistance.toFixed(2)} km`);
    console.log(`  Max: ${maxDistance.toFixed(2)} km`);
    console.log(`  Avg: ${avgDistance.toFixed(2)} km\n`);

    // Display 2FA details
    console.log('🔐 2FA REGISTRATION DETAILS:');
    console.log('═══════════════════════════════════');
    console.log(`📱 Phone: ${partnerPhone}`);
    console.log(`📧 Email: ${partnerEmail}`);
    console.log(`👤 Name: ${partnerName}`);
    console.log(`\n🔑 OTP for verification: ${otp}`);
    console.log(`⏱️  OTP valid for: 10 minutes`);
    console.log(`\n📍 Delivery Group: ${group._id}`);
    console.log(`📦 Orders Assigned: ${orderCount}`);
    console.log(`\n🚀 Partner Status: READY TO REGISTER IN APP`);
    console.log('═══════════════════════════════════\n');

    console.log('✅ Partner created successfully!');
    console.log('\n📱 Next Steps:');
    console.log('1. Open partner app');
    console.log(`2. Enter phone: ${partnerPhone}`);
    console.log(`3. Enter OTP: ${otp}`);
    console.log('4. Complete registration');
    console.log('5. Login to see delivery group\n');
  } catch (err) {
    console.error('✗ Error:', err.message);
    console.error(err);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  createPartner();
});
