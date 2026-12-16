/**
 * Clean up old test schedules - keep only today's active one
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');

const BookingSchedule = mongoose.model('BookingSchedule');

const cleanup = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const today = new Date().toISOString().split('T')[0];
    
    // Delete all schedules except today's
    console.log('\n🗑️  Deleting old schedules...');
    const result = await BookingSchedule.deleteMany({
      date: { $ne: today }
    });
    console.log(`✅ Deleted ${result.deletedCount} old schedules\n`);
    
    // Show remaining
    const remaining = await BookingSchedule.find().populate('businessUnit');
    console.log('📋 Remaining schedules:');
    console.log('='.repeat(60));
    remaining.forEach((s) => {
      const start = new Date(s.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const close = new Date(s.closeTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      console.log(`${s.businessUnit?.name || 'Unknown'}: ${start} - ${close} (${s.status.toUpperCase()})`);
    });
    console.log('='.repeat(60) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

cleanup();
