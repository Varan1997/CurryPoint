/**
 * Drop entire collection and recreate fresh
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

const reset = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // DROP the collection completely
    console.log('\n🗑️  Dropping collection...');
    await BookingSchedule.collection.drop().catch(() => console.log('  (already empty)'));
    
    // Create unique indexes
    await BookingSchedule.collection.createIndex({ date: 1, businessUnit: 1 }, { unique: true });
    
    console.log('✅ Collection dropped and recreated\n');
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    const bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    
    if (!bu) {
      console.error('❌ Doolapalli BU not found');
      process.exit(1);
    }
    
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    // Create FRESH schedule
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
    
    console.log('✅ FRESH SCHEDULE CREATED:');
    console.log(`   ID: ${schedule._id}`);
    console.log(`   Start: ${startTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
    console.log(`   Close: ${closeTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
    console.log(`   UTC: ${startTime.toISOString()} to ${closeTime.toISOString()}`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

reset();
