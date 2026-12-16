/**
 * Create schedule with correct IST times (stored properly in UTC)
 * This converts IST time to UTC before storing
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
    console.log('🔄 Connecting to Atlas...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Delete all old schedules
    await BookingSchedule.deleteMany({});
    console.log('✅ Deleted all old schedules\n');
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    
    let bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    if (!bu) {
      console.error('❌ Doolapalli BU not found');
      process.exit(1);
    }
    
    const today = new Date().toISOString().split('T')[0];
    
    // Get current IST time
    const nowIST = new Date();
    const utcOffset = nowIST.getTimezoneOffset() * 60000; // Get local offset
    const istOffset = 5.5 * 60 * 60000; // IST is UTC+5:30
    
    // Current time in IST
    const currentIST = new Date(nowIST.getTime() + utcOffset + istOffset);
    
    console.log('Current Time (IST):', currentIST.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    console.log('Current Time (UTC):', nowIST.toISOString());
    
    // Create times in IST, then convert to UTC for storage
    // Start: NOW (IST) → convert to UTC for DB
    // Close: NOW + 5.5 hours (IST) → convert to UTC for DB
    
    const startIST = currentIST; // Now in IST
    const closeIST = new Date(currentIST.getTime() + 5.5 * 60 * 60 * 1000); // 5.5 hours from now (IST)
    const operationIST = new Date(startIST.getTime() - 60 * 60 * 1000); // 1 hour before start (IST)
    
    // Convert IST times to UTC for storage
    const startTimeUTC = new Date(startIST.getTime() - utcOffset - istOffset);
    const closeTimeUTC = new Date(closeIST.getTime() - utcOffset - istOffset);
    const operationTimeUTC = new Date(operationIST.getTime() - utcOffset - istOffset);
    
    const schedule = await BookingSchedule.create({
      date: today,
      startTime: startTimeUTC,
      closeTime: closeTimeUTC,
      operationTime: operationTimeUTC,
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.OPEN,
      hasOpenedOnce: true,
      createdBy: admin._id,
    });
    
    // Verify by displaying times
    console.log('\n✅ SCHEDULE CREATED WITH CORRECT TIMEZONE!');
    console.log('='.repeat(70));
    console.log('IST Times (What users see):');
    console.log(`  Start:  ${startIST.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    console.log(`  Close:  ${closeIST.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    console.log('\nUTC Times (Stored in DB):');
    console.log(`  Start:  ${startTimeUTC.toISOString()}`);
    console.log(`  Close:  ${closeTimeUTC.toISOString()}`);
    console.log('\n' + '='.repeat(70));
    console.log('Status: OPEN ✅');
    console.log('Duration: 5.5 hours');
    console.log('='.repeat(70) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error(err);
    process.exit(1);
  }
};

create();
