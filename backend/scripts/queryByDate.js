/**
 * Query schedules by date and BU without specific ID
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const query = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const today = new Date().toISOString().split('T')[0];
    const buId = '6b2163427d42767fdf3e9cbd';
    
    console.log(`\nQuerying: date=${today}, businessUnit=${buId}\n`);
    
    const schedules = await BookingSchedule.find({
      date: today,
      businessUnit: buId,
    }).lean().exec();
    
    console.log(`Found ${schedules.length} schedules:\n`);
    
    schedules.forEach((s, idx) => {
      console.log(`${idx + 1}. _id: ${s._id}`);
      console.log(`   Start: ${new Date(s.startTime).toISOString()}`);
      console.log(`   Close: ${new Date(s.closeTime).toISOString()}`);
      console.log(`   Status: ${s.status}`);
      console.log('');
    });
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error(err);
    process.exit(1);
  }
};

query();
