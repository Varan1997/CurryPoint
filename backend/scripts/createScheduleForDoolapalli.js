/**
 * Create OPEN schedule for Doolapalli business unit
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
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    const bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    
    if (!bu) {
      console.error('❌ Doolapalli business unit not found');
      process.exit(1);
    }
    
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // Create OPEN schedule that covers current time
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
    
    console.log('\n✅ OPEN SCHEDULE CREATED FOR DOOLAPALLI!');
    console.log('='.repeat(60));
    console.log('Business Unit: Doolapalli');
    console.log('Current Time:', nowStr);
    console.log('Start Time:', startStr, '(1 hour ago)');
    console.log('Close Time:', closeStr, '(2 hours from now)');
    console.log('Status: OPEN ✅');
    console.log('='.repeat(60));
    console.log('\n🛒 Customers registered to Doolapalli can now order!\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

create();
