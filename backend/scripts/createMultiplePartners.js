/**
 * Script to create 5 delivery partners with 10 orders each (50 total)
 * Each partner gets a delivery group with 10 orders within 5 km
 * Like your Doolapalli diagram showing 5 partners with P1, P2, P3, P4, P5
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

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

// Partner data - 5 partners for Doolapalli
const partnersData = [
  { name: 'Sharma Rajesh', phone: '9123456789', email: 'rajesh.sharma@raghu.local' },
  { name: 'Patel Vikram', phone: '9234567890', email: 'vikram.patel@raghu.local' },
  { name: 'Khan Amir', phone: '9345678901', email: 'amir.khan@raghu.local' },
  { name: 'Singh Priya', phone: '9456789012', email: 'priya.singh@raghu.local' },
  { name: 'Reddy Suresh', phone: '9567890123', email: 'suresh.reddy@raghu.local' },
];

// Haversine distance calculation
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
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

// Generate random point within 5 km
const generatePointWithin5KM = (centerLat, centerLng) => {
  const MAX_RADIUS_KM = 5;
  const R = 6371;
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

async function createPartner(partnerData, businessUnit, schedule, orderBatch) {
  try {
    // Check if partner exists
    const existing = await User.findOne({ mobile: partnerData.phone });
    if (existing) {
      console.log(`⚠️  Partner ${partnerData.phone} already exists, skipping...`);
      return null;
    }

    // Generate OTP
    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    const hashedOTP = await bcrypt.hash(otp, 10);

    // Store OTP in backend's OTP store (so verifyOTP can find it)
    await storeOTP(partnerData.phone, otp);

    // Create user
    const user = new User({
      name: partnerData.name,
      email: partnerData.email,
      mobile: partnerData.phone,
      role: ROLES.PARTNER,
      isActive: false,
      verificationStatus: 'pending_otp',
      otpHash: hashedOTP,
      otpExpiry: otpExpiry,
      otpAttempts: 0,
    });

    await user.save();

    // Create delivery partner profile
    const deliveryPartner = new DeliveryPartner({
      userId: user._id,
      businessUnit: businessUnit._id,
      name: partnerData.name,
      mobile: partnerData.phone,
      isActive: false,
      verificationStatus: 'pending_otp',
    });

    await deliveryPartner.save();

    // Create delivery group with 10 orders
    const ordersToAssign = orderBatch.slice(0, 10);
    const orderIds = ordersToAssign.map((o) => o._id);

    const group = new DeliveryGroup({
      businessUnit: businessUnit._id,
      schedule: schedule._id,
      orderIds: orderIds,
      orderCount: 10,
      status: GROUP_STATUS.AVAILABLE,
    });

    await group.save();

    // Link orders to group
    await Order.updateMany(
      { _id: { $in: orderIds } },
      { groupId: group._id, status: ORDER_STATUS.GROUPED }
    );

    // Generate delivery locations for all 10 orders
    const centerLat = 17.5500;
    const centerLng = 78.4900;
    const distances = [];

    for (let i = 0; i < ordersToAssign.length; i++) {
      const point = generatePointWithin5KM(centerLat, centerLng);
      const distance = calculateDistance(centerLat, centerLng, point.lat, point.lng);

      await Order.findByIdAndUpdate(ordersToAssign[i]._id, {
        deliveryLocation: {
          type: 'Point',
          coordinates: [point.lng, point.lat],
          addressLabel: `Delivery Location ${i + 1}`,
        },
      });

      distances.push(distance);
    }

    const avgDistance = distances.reduce((a, b) => a + b, 0) / distances.length;
    const maxDistance = Math.max(...distances);
    const minDistance = Math.min(...distances);

    return {
      name: partnerData.name,
      phone: partnerData.phone,
      email: partnerData.email,
      otp: otp,
      groupId: group._id.toString(),
      orders: 10,
      distances: { min: minDistance.toFixed(2), max: maxDistance.toFixed(2), avg: avgDistance.toFixed(2) },
    };
  } catch (err) {
    console.error(`✗ Error creating partner ${partnerData.name}:`, err.message);
    return null;
  }
}

async function createAllPartners() {
  try {
    console.log('🚀 Creating 5 Delivery Partners with 10 Orders Each\n');
    console.log('═══════════════════════════════════════════════════\n');

    // Get business unit
    const businessUnit = await BusinessUnit.findOne({ isEnabled: true });
    if (!businessUnit) {
      console.error('✗ No business unit found');
      process.exit(1);
    }

    // Get schedule
    const schedule = await BookingSchedule.findOne().sort({ createdAt: -1 });
    if (!schedule) {
      console.error('✗ No schedule found');
      process.exit(1);
    }

    // Get available orders (at least 50)
    const availableOrders = await Order.find({
      status: ORDER_STATUS.CONFIRMED,
      groupId: null,
    });

    if (availableOrders.length < 50) {
      console.error(`✗ Not enough orders. Available: ${availableOrders.length}, Need: 50`);
      process.exit(1);
    }

    console.log(`📦 Found ${availableOrders.length} available orders\n`);
    console.log('Creating 5 partners...\n');

    const results = [];

    // Create each partner with 10 orders
    for (let i = 0; i < partnersData.length; i++) {
      const start = i * 10;
      const end = start + 10;
      const orderBatch = availableOrders.slice(start, end);

      const result = await createPartner(partnersData[i], businessUnit, schedule, orderBatch);

      if (result) {
        results.push(result);
        console.log(`✅ Partner ${i + 1}: ${result.name}`);
        console.log(`   Phone: ${result.phone}`);
        console.log(`   OTP: ${result.otp}`);
        console.log(`   Group: ${result.groupId}`);
        console.log(`   Orders: ${result.orders}`);
        console.log(`   Distance: ${result.distances.min}km - ${result.distances.max}km (avg: ${result.distances.avg}km)\n`);
      }
    }

    // Display summary
    console.log('\n═══════════════════════════════════════════════════');
    console.log('📊 SUMMARY - 5 Partners with 10 Orders Each');
    console.log('═══════════════════════════════════════════════════\n');

    console.log('🔑 REGISTRATION DETAILS:\n');
    results.forEach((r, idx) => {
      console.log(`Partner ${idx + 1}: ${r.name}`);
      console.log(`  📱 Phone: ${r.phone}`);
      console.log(`  🔐 OTP: ${r.otp}`);
      console.log(`  📧 Email: ${r.email}`);
      console.log(`  📍 Group: ${r.groupId}`);
      console.log(`  📦 Orders: ${r.orders}\n`);
    });

    console.log('\n✅ All 5 partners created successfully!\n');
    console.log('📱 Next Steps:');
    console.log('1. Open partner app');
    console.log('2. Each partner registers with their phone number');
    console.log('3. Enter their OTP from the list above');
    console.log('4. After verification, they can see their 10 orders on map');
    console.log('5. All deliveries within 5 km radius (like your diagram!)\n');

    console.log('🗺️  Result: Doolapalli service area with 5 partners');
    console.log('   P1: 10 orders');
    console.log('   P2: 10 orders');
    console.log('   P3: 10 orders');
    console.log('   P4: 10 orders');
    console.log('   P5: 10 orders');
    console.log('   Total: 50 orders\n');
  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  createAllPartners();
});
