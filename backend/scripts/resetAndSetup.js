/**
 * Reset test data - Delete old and create new with correct times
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

const reset = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Delete all old schedules
    console.log('🗑️  Deleting old schedules...');
    await BookingSchedule.deleteMany({});
    
    // Get admin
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
    
    // Get BU
    let bu = await BusinessUnit.findOne({ name: 'Test Restaurant' });
    if (!bu) {
      bu = await BusinessUnit.create({
        name: 'Test Restaurant',
        location: { address: '123 Main St', city: 'Test City', coordinates: [78.4867, 17.3850] },
        cuisineTypes: ['Indian'],
        isEnabled: true,
      });
    }
    
    // Get SA
    let area = await ServiceArea.findOne({ businessUnit: bu._id });
    if (!area) {
      area = await ServiceArea.create({
        type: 'radius',
        center: { type: 'Point', coordinates: [78.4867, 17.3850] },
        radiusMeters: 10000,
        businessUnit: bu._id,
        isEnabled: true,
      });
    }
    
    // Create menu items if not exist
    const items = [
      { name: 'Egg', isVeg: false, sellingPrice: 40 },
      { name: 'Chicken', isVeg: false, sellingPrice: 55 },
      { name: 'Paneer', isVeg: true, sellingPrice: 50 },
    ];
    
    for (const item of items) {
      const existing = await MenuItem.findOne({ name: item.name, businessUnit: bu._id });
      if (!existing) {
        await MenuItem.create({
          name: item.name,
          businessUnit: bu._id,
          isVeg: item.isVeg,
          sellingPrice: item.sellingPrice,
          costPrice: item.sellingPrice / 2,
          isAvailable: true,
          category: 'Main Course',
        });
      }
    }
    
    // Create NEW schedule: 8 PM - 11 PM TODAY, OPEN status
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    const startTime = new Date();
    startTime.setHours(20, 0, 0, 0); // 8 PM
    
    const closeTime = new Date();
    closeTime.setHours(23, 0, 0, 0); // 11 PM
    
    const operationTime = new Date();
    operationTime.setHours(19, 0, 0, 0); // 7 PM
    
    const schedule = await BookingSchedule.create({
      date: today,
      startTime,
      closeTime,
      operationTime,
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.OPEN,
      createdBy: admin._id,
    });
    
    console.log('\n✅ RESET COMPLETE!');
    console.log('='.repeat(50));
    console.log('Current Time:', now.toLocaleTimeString('en-IN'));
    console.log('Schedule: 8:00 PM - 11:00 PM (OPEN)');
    console.log('Status:', SCHEDULE_STATUS.OPEN);
    console.log('='.repeat(50) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

reset();
