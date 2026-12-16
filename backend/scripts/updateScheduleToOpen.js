/**
 * Update a specific closed schedule to OPEN with current times (5.5 hours duration)
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');
const { SCHEDULE_STATUS } = require('../src/config/constants');

const updateSchedule = async () => {
  try {
    console.log('🔄 Connecting to Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // The old schedule ID from customer app response
    const scheduleId = '6b216fbaf458b98be94523c9';
    
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // New times: NOW to 5.5 hours from now
    const startTime = new Date(now);
    const closeTime = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const operationTime = new Date(now.getTime() - 60 * 60 * 1000);
    
    const schedule = await BookingSchedule.findByIdAndUpdate(
      scheduleId,
      {
        date: today,
        startTime,
        closeTime,
        operationTime,
        status: SCHEDULE_STATUS.OPEN,
        hasOpenedOnce: true,
      },
      { new: true }
    ).populate('businessUnit');
    
    if (!schedule) {
      console.error('❌ Schedule not found with ID:', scheduleId);
      process.exit(1);
    }
    
    const startStr = startTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const closeStr = closeTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    
    console.log('\n✅ SCHEDULE UPDATED!');
    console.log('='.repeat(60));
    console.log(`Schedule ID: ${scheduleId}`);
    console.log(`Current Time: ${now.toLocaleTimeString('en-IN')}`);
    console.log(`Start Time: ${startStr}`);
    console.log(`Close Time: ${closeStr}`);
    console.log(`Status: ${schedule.status.toUpperCase()} ✅`);
    console.log(`Duration: 5.5 hours`);
    console.log(`Date: ${today}`);
    console.log('='.repeat(60));
    console.log(`\n🛒 When customer app refreshes, it will see OPEN status!\n`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

updateSchedule();
