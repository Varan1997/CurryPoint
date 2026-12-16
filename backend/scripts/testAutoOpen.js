/**
 * Test auto-open: Create a DRAFT schedule with start time 2 minutes from now
 * The scheduler should auto-open it after 2 minutes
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

const test = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    const bu = await BusinessUnit.findOne({ name: 'Test Restaurant' });
    
    if (!admin || !bu) {
      console.error('❌ Admin or BusinessUnit not found');
      process.exit(1);
    }
    
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // Create DRAFT schedule with start time = 2 minutes from now
    const startTime = new Date(now.getTime() + 2 * 60 * 1000); // 2 min from now
    const closeTime = new Date(startTime.getTime() + 3 * 60 * 1000); // 3 min duration
    const operationTime = new Date(startTime.getTime() - 60 * 1000); // 1 min before
    
    const schedule = await BookingSchedule.create({
      date: today,
      startTime,
      closeTime,
      operationTime,
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.DRAFT,
      createdBy: admin._id,
    });
    
    console.log('\n✅ TEST SCHEDULE CREATED!');
    console.log('='.repeat(60));
    console.log('Current Time:', now.toLocaleTimeString('en-IN'));
    console.log('Start Time:', startTime.toLocaleTimeString('en-IN'), '(2 minutes from now)');
    console.log('Close Time:', closeTime.toLocaleTimeString('en-IN'));
    console.log('Status: DRAFT');
    console.log('='.repeat(60));
    console.log('\n⏱️  Wait 2 minutes... scheduler will auto-open it!');
    console.log('After 2 min, status will change: DRAFT → OPEN\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

test();
