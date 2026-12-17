/**
 * Quick Setup Script - Create test data for local testing
 * This creates BusinessUnit, ServiceArea, Menu, and BookingSchedule
 * 
 * Usage: node scripts/setupTestData.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

const BusinessUnit = require('../src/models/BusinessUnit');
const ServiceArea = require('../src/models/ServiceArea');
const MenuItem = require('../src/models/MenuItem');
const BookingSchedule = require('../src/models/BookingSchedule');
const User = require('../src/models/User');
const { SCHEDULE_STATUS } = require('../src/config/constants');

const setup = async () => {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // 1. Create Admin User for createdBy
    console.log('📝 Creating Admin User...');
    let admin = await User.findOne({ email: 'admin@test.com' });
    if (!admin) {
      admin = await User.create({
        email: 'admin@test.com',
        mobile: '9999999999',
        passwordHash: 'Admin@123',
        role: 'admin',
        isActive: true,
      });
      console.log('✅ Admin created:', admin._id);
    } else {
      console.log('✅ Admin already exists:', admin._id);
    }

    // 2. Create BusinessUnit
    console.log('\n📝 Creating BusinessUnit...');
    let bu = await BusinessUnit.findOne({ name: 'Test Restaurant' });
    if (!bu) {
      // Get Hyderabad coordinates
      const hyderabadLat = 17.3850;
      const hyderabadLng = 78.4867;
      
      bu = await BusinessUnit.create({
        name: 'Test Restaurant',
        description: 'Test restaurant for local development',
        pincode: '500001',
        area: 'Hyderabad',
        subArea: 'Gandhi Nagar',
        district: 'Ranga Reddy',
        state: 'Telangana',
        lat: hyderabadLat,
        lng: hyderabadLng,
        location: {
          address: '123 Main St, Test City',
          city: 'Test City',
          coordinates: [hyderabadLng, hyderabadLat],
        },
        cuisineTypes: ['Indian', 'North Indian'],
        isEnabled: true,
        operatingHours: {
          monday: { open: '10:00', close: '22:00' },
          tuesday: { open: '10:00', close: '22:00' },
          wednesday: { open: '10:00', close: '22:00' },
          thursday: { open: '10:00', close: '22:00' },
          friday: { open: '10:00', close: '23:00' },
          saturday: { open: '11:00', close: '23:00' },
          sunday: { open: '11:00', close: '21:00' },
        },
      });
      console.log('✅ BusinessUnit created:', bu._id);
    } else {
      // Update existing BU to add lat/lng if missing
      const updateData = {};
      if (bu.lat == null || bu.lng == null) {
        updateData.lat = 17.3850;
        updateData.lng = 78.4867;
      }
      if (Object.keys(updateData).length > 0) {
        await BusinessUnit.findByIdAndUpdate(bu._id, updateData);
        console.log('✅ BusinessUnit updated with lat/lng');
      } else {
        console.log('✅ BusinessUnit already exists with lat/lng:', bu._id);
      }
    }

    // 3. Create ServiceArea (Radius)
    console.log('\n📝 Creating ServiceArea...');
    let area = await ServiceArea.findOne({ businessUnit: bu._id });
    if (!area) {
      area = await ServiceArea.create({
        type: 'radius',
        center: {
          type: 'Point',
          coordinates: [78.4867, 17.3850], // Hyderabad center
        },
        radiusMeters: 10000, // 10 km radius
        businessUnit: bu._id,
        isEnabled: true,
      });
      console.log('✅ ServiceArea created:', area._id);
    } else {
      // Update existing ServiceArea to add lat/lng if missing
      if (!area.lat || !area.lng) {
        await ServiceArea.findByIdAndUpdate(area._id, {
          lat: 17.3850,
          lng: 78.4867,
        });
        console.log('✅ ServiceArea updated with lat/lng');
      }
      console.log('✅ ServiceArea already exists:', area._id);
    }

    // 4. Create MenuItems
    console.log('\n📝 Creating MenuItems...');
    const menuItems = [
      {
        name: 'Biryani',
        description: 'Fragrant rice with meat',
        category: 'Main Course',
        isVeg: false,
        costPrice: 100,
        sellingPrice: 250,
        isAvailable: true,
        businessUnit: bu._id,
      },
      {
        name: 'Paneer Butter Masala',
        description: 'Cottage cheese in creamy tomato sauce',
        category: 'Main Course',
        isVeg: true,
        costPrice: 80,
        sellingPrice: 220,
        isAvailable: true,
        businessUnit: bu._id,
      },
      {
        name: 'Dal Rice',
        description: 'Lentils with steamed rice',
        category: 'Main Course',
        isVeg: true,
        costPrice: 60,
        sellingPrice: 150,
        isAvailable: true,
        businessUnit: bu._id,
      },
      {
        name: 'Chicken Curry',
        description: 'Spiced chicken in coconut gravy',
        category: 'Main Course',
        isVeg: false,
        costPrice: 90,
        sellingPrice: 240,
        isAvailable: true,
        businessUnit: bu._id,
      },
    ];

    const createdItems = [];
    for (const item of menuItems) {
      let existing = await MenuItem.findOne({ name: item.name, businessUnit: bu._id });
      if (!existing) {
        existing = await MenuItem.create(item);
        console.log(`  ✅ ${item.name}`);
      } else {
        console.log(`  ℹ️  ${item.name} (already exists)`);
      }
      createdItems.push(existing._id);
    }

    // 5. Create BookingSchedule (TODAY, 8 PM - 11 PM, OPEN)
    console.log('\n📝 Creating BookingSchedule...');
    
    const now = new Date();
    const today = now.toISOString().split('T')[0]; // YYYY-MM-DD

    // Set times: 8 PM to 11 PM
    const startTime = new Date();
    startTime.setHours(20, 0, 0, 0); // 8 PM

    const closeTime = new Date();
    closeTime.setHours(23, 0, 0, 0); // 11 PM

    const operationTime = new Date();
    operationTime.setHours(19, 0, 0, 0); // 7 PM - 1 hour before opening

    let schedule = await BookingSchedule.findOne({
      date: today,
      businessUnit: bu._id,
    });

    if (!schedule) {
      schedule = await BookingSchedule.create({
        date: today,
        startTime,
        closeTime,
        operationTime,
        businessUnit: bu._id,
        status: SCHEDULE_STATUS.OPEN,
        createdBy: admin._id,
      });
      console.log('✅ BookingSchedule created (TODAY, 8 PM - 11 PM)');
      console.log('   Status:', SCHEDULE_STATUS.OPEN);
    } else {
      if (schedule.status !== SCHEDULE_STATUS.OPEN) {
        schedule.status = SCHEDULE_STATUS.OPEN;
        schedule.startTime = startTime;
        schedule.closeTime = closeTime;
        schedule.operationTime = operationTime;
        await schedule.save();
        console.log('✅ BookingSchedule updated to 8 PM - 11 PM (OPEN)');
      } else {
        console.log('✅ BookingSchedule already exists (OPEN)');
      }
    }

    console.log('\n' + '='.repeat(50));
    console.log('✅ SETUP COMPLETE!');
    console.log('='.repeat(50));
    console.log('\n📊 Created/Updated:');
    console.log(`   • BusinessUnit: ${bu.name}`);
    console.log(`   • ServiceArea: 10km radius from Hyderabad`);
    console.log(`   • MenuItems: ${createdItems.length} items`);
    console.log(`   • BookingSchedule: TODAY 8:00 PM - 11:00 PM`);
    console.log('\n🧪 Ready for testing!');
    console.log('\n⏰ Current Time: ' + new Date().toLocaleTimeString('en-IN'));
    console.log('📍 Test Location: Hyderabad (17.3850, 78.4867)');

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

setup();
