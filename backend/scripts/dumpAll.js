/**
 * Dump ALL schedules from MongoDB
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const dump = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const schedules = await BookingSchedule.find().lean().exec();
    
    console.log(`\n📋 TOTAL SCHEDULES: ${schedules.length}\n`);
    
    schedules.forEach((s, idx) => {
      console.log(`${idx + 1}. _id: ${s._id}`);
      console.log(`   date: ${s.date}`);
      console.log(`   businessUnit: ${s.businessUnit}`);
      console.log(`   Start: ${s.startTime}`);
      console.log(`   Close: ${s.closeTime}`);
      console.log('');
    });
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

dump();
