/**
 * List ALL schedules raw from MongoDB
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const list = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const schedules = await BookingSchedule.find().sort({ createdAt: -1 });
    
    console.log(`\n📋 Total schedules: ${schedules.length}\n`);
    
    schedules.forEach((s, idx) => {
      console.log(`${idx + 1}. ID: ${s._id}`);
      console.log(`   Date: ${s.date}`);
      console.log(`   BU: ${s.businessUnit}`);
      console.log(`   Start: ${s.startTime.toISOString()}`);
      console.log(`   Close: ${s.closeTime.toISOString()}`);
      console.log(`   Status: ${s.status}`);
      console.log('');
    });
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

list();
