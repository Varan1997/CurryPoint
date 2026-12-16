/**
 * Delete all schedules
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const deleteAll = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const result = await BookingSchedule.deleteMany({});
    
    console.log('\n✅ ALL SCHEDULES DELETED!');
    console.log('='.repeat(50));
    console.log(`Deleted: ${result.deletedCount} schedules`);
    console.log('='.repeat(50) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

deleteAll();
