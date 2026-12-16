/**
 * Delete all schedules and create a fresh one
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

const cleanup = async () => {
  try {
    console.log('🔄 Connecting to Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Delete ALL schedules
    const deleted = await BookingSchedule.deleteMany({});
    console.log(`✅ Deleted ${deleted.deletedCount} old schedules\n`);
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    const bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    
    if (!bu) {
      console.error('❌ Doolapalli BU not found');
      process.exit(1);
    }
    
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    // Create FRESH schedule: NOW to 5.5 hours from now
    const startTime = new Date(now);
    const closeTime = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const operationTime = new Date(now.getTime() - 60 * 60 * 1000);
    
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
    
    console.log('✅ FRESH SCHEDULE CREATED:');
    console.log('═'.repeat(70));
    console.log('Start:', startStr, 'IST');
    console.log('Start UTC:', startTime.toISOString());
    console.log('Close:', closeStr, 'IST');
    console.log('Close UTC:', closeTime.toISOString());
    console.log('Status: OPEN ✅');
    console.log('═'.repeat(70) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

cleanup();
