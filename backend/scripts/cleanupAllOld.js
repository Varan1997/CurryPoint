/**
 * Delete all CLOSED schedules to clean up dashboard
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');

const BookingSchedule = mongoose.model('BookingSchedule');
const { SCHEDULE_STATUS } = require('../src/config/constants');

const cleanup = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Delete all CLOSED schedules
    const result = await BookingSchedule.deleteMany({ status: SCHEDULE_STATUS.CLOSED });
    
    console.log('\n✅ CLEANUP COMPLETE!');
    console.log('='.repeat(60));
    console.log(`Deleted: ${result.deletedCount} CLOSED schedules`);
    
    // Show remaining
    const remaining = await BookingSchedule.find().populate('businessUnit');
    console.log(`\nRemaining: ${remaining.length} schedules\n`);
    
    remaining.forEach((s) => {
      const start = new Date(s.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const close = new Date(s.closeTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      console.log(`${s.businessUnit?.name}: ${start} - ${close} (${s.status.toUpperCase()})`);
    });
    
    console.log('='.repeat(60) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

cleanup();
