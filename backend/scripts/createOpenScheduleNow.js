/**
 * Create OPEN schedule for NOW with 3-hour window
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
    
    // Delete all old schedules
    await BookingSchedule.deleteMany({});
    console.log('✅ Deleted all old schedules');
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    
    // Get Doolapalli BU
    let bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    if (!bu) {
      console.error('❌ Doolapalli business unit not found');
      process.exit(1);
    }
    
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    // Create OPEN schedule: NOW to 5.5 hours from now
    const startTime = new Date(now); // Start NOW
    const closeTime = new Date(now.getTime() + 5.5 * 60 * 60 * 1000); // Close in 5.5 hours
    const operationTime = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour before start
    
    const schedule = await BookingSchedule.create({
      date: today,
      startTime,
      closeTime,
      operationTime,
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.OPEN,
      hasOpenedOnce: true,
      createdBy: admin._id,
    });
    
    const startStr = startTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const closeStr = closeTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    
    console.log('\n✅ FRESH SCHEDULE CREATED!');
    console.log('='.repeat(60));
    console.log(`Current Time: ${now.toLocaleTimeString('en-IN')}`);
    console.log(`Start Time: ${startStr}`);
    console.log(`Close Time: ${closeStr}`);
    console.log(`Status: OPEN ✅`);
    console.log(`Duration: 5.5 hours`);
    console.log('='.repeat(60) + '\n');
    console.log(`Schedule ID: ${schedule._id}`);
    console.log(`\n🛒 Customers can order NOW!\n`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

create();
