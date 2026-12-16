/**
 * Check what times are actually stored in MongoDB
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const check = async () => {
  try {
    console.log('🔄 Connecting to Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const today = new Date().toISOString().split('T')[0];
    console.log('\nLooking for schedules with date:', today);
    
    const schedules = await BookingSchedule.find({ date: today });
    
    if (schedules.length === 0) {
      console.log('❌ No schedules found for today');
      process.exit(1);
    }
    
    schedules.forEach((schedule, idx) => {
      console.log(`\n📌 Schedule ${idx + 1}:`);
      console.log('  _id:', schedule._id);
      console.log('  date:', schedule.date);
      console.log('  startTime (stored):', schedule.startTime);
      console.log('  startTime (ISO):', schedule.startTime.toISOString());
      console.log('  startTime (IST):', schedule.startTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
      console.log('  ');
      console.log('  closeTime (stored):', schedule.closeTime);
      console.log('  closeTime (ISO):', schedule.closeTime.toISOString());
      console.log('  closeTime (IST):', schedule.closeTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
      console.log('  status:', schedule.status);
    });
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

check();
