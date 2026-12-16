/**
 * Create a fresh OPEN schedule for Doolapalli that lasts 2 hours
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');
require('../src/models/User');

const BookingSchedule = mongoose.model('BookingSchedule');
const BusinessUnit = mongoose.model('BusinessUnit');
const User = mongoose.model('User');
const { SCHEDULE_STATUS } = require('../src/config/constants');

const create = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Delete all old schedules first
    await BookingSchedule.deleteMany({});
    console.log('✅ Deleted all old schedules');
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    
    // Get or create Doolapalli BU
    let bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    if (!bu) {
      bu = await BusinessUnit.create({
        name: 'Doolapalli',
        location: { address: 'Doolapalli', city: 'Hyderabad', coordinates: [78.4644, 17.5472] },
        cuisineTypes: ['Indian'],
        isEnabled: true,
      });
    }
    
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    // Create OPEN schedule: 1 hour ago to 2 hours from now (total 3 hours open)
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
    
    const startStr = startTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const closeStr = closeTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const nowStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    
    console.log('\n✅ FRESH DOOLAPALLI SCHEDULE CREATED!');
    console.log('='.repeat(60));
    console.log('Current Time:', nowStr);
    console.log('Start Time:', startStr);
    console.log('Close Time:', closeStr);
    console.log('Status: OPEN ✅');
    console.log('Duration: 3 hours');
    console.log('='.repeat(60));
    console.log('\n🛒 Customers can order NOW!\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

create();
