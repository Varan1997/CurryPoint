/**
 * Complete setup: Create BusinessUnit, ServiceArea, Menu, and OPEN Schedule
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');
require('../src/models/MenuItem');
require('../src/models/User');
require('../src/models/ServiceArea');

const BookingSchedule = mongoose.model('BookingSchedule');
const BusinessUnit = mongoose.model('BusinessUnit');
const MenuItem = mongoose.model('MenuItem');
const User = mongoose.model('User');
const ServiceArea = mongoose.model('ServiceArea');
const { SCHEDULE_STATUS } = require('../src/config/constants');

const setup = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Delete all old schedules
    await BookingSchedule.deleteMany({});
    
    // Create/Get Admin
    let admin = await User.findOne({ email: 'admin@test.com' });
    if (!admin) {
      admin = await User.create({
        email: 'admin@test.com',
        mobile: '9999999999',
        passwordHash: 'Admin@123',
        role: 'admin',
        isActive: true,
      });
    }
    
    // Create/Get BusinessUnit
    let bu = await BusinessUnit.findOne({ name: 'Main Restaurant' });
    if (!bu) {
      bu = await BusinessUnit.create({
        name: 'Main Restaurant',
        location: { address: 'Hyderabad', city: 'Hyderabad', coordinates: [78.4867, 17.3850] },
        cuisineTypes: ['Indian'],
        isEnabled: true,
      });
      console.log('✅ Created BusinessUnit');
    }
    
    // Create/Get ServiceArea
    let area = await ServiceArea.findOne({ businessUnit: bu._id });
    if (!area) {
      area = await ServiceArea.create({
        type: 'radius',
        center: { type: 'Point', coordinates: [78.4867, 17.3850] },
        radiusMeters: 15000,
        businessUnit: bu._id,
        isEnabled: true,
      });
      console.log('✅ Created ServiceArea');
    }
    
    // Create Menu Items
    const items = [
      { name: 'Biryani', price: 250, isVeg: false },
      { name: 'Paneer Butter Masala', price: 220, isVeg: true },
      { name: 'Dal Rice', price: 150, isVeg: true },
      { name: 'Chicken Curry', price: 240, isVeg: false },
    ];
    
    for (const item of items) {
      const existing = await MenuItem.findOne({ name: item.name, businessUnit: bu._id });
      if (!existing) {
        await MenuItem.create({
          name: item.name,
          businessUnit: bu._id,
          isVeg: item.isVeg,
          sellingPrice: item.price,
          costPrice: item.price / 2,
          isAvailable: true,
          category: 'Main Course',
        });
      }
    }
    console.log('✅ Created Menu Items');
    
    // Create OPEN Schedule
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    const startTime = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour ago
    const closeTime = new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2 hours from now
    const operationTime = new Date(startTime.getTime() - 60 * 60 * 1000);
    
    const schedule = await BookingSchedule.create({
      date: today,
      startTime,
      closeTime,
      operationTime,
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.OPEN,
      createdBy: admin._id,
    });
    console.log('✅ Created OPEN Schedule');
    
    const startStr = startTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const closeStr = closeTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const nowStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ COMPLETE SETUP DONE!');
    console.log('='.repeat(60));
    console.log('Business Unit: Main Restaurant');
    console.log('Current Time:', nowStr);
    console.log('Booking Window:', startStr + ' - ' + closeStr);
    console.log('Status: OPEN ✅');
    console.log('='.repeat(60));
    console.log('\n🛒 Ready! Customers can order now!\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

setup();
