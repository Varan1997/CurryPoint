/**
 * Find Doolapalli schedule and change to OPEN if it exists
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');

const BookingSchedule = mongoose.model('BookingSchedule');
const BusinessUnit = mongoose.model('BusinessUnit');
const { SCHEDULE_STATUS } = require('../src/config/constants');

const update = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    
    if (!bu) {
      console.log('❌ Doolapalli BU not found');
      process.exit(1);
    }
    
    const today = new Date().toISOString().split('T')[0];
    let schedule = await BookingSchedule.findOne({ date: today, businessUnit: bu._id });
    
    if (!schedule) {
      console.log('No schedule for Doolapalli today, creating one...');
      
      const User = require('../src/models/User');
      const admin = await User.findOne({ email: 'admin@test.com' });
      
      const now = new Date();
      const startTime = new Date(now.getTime() - 60 * 60 * 1000);
      const closeTime = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      const operationTime = new Date(startTime.getTime() - 60 * 60 * 1000);
      
      schedule = await BookingSchedule.create({
        date: today,
        startTime,
        closeTime,
        operationTime,
        businessUnit: bu._id,
        status: SCHEDULE_STATUS.OPEN,
        createdBy: admin._id,
      });
      
      console.log('✅ Created OPEN schedule for Doolapalli');
    } else {
      schedule.status = SCHEDULE_STATUS.OPEN;
      await schedule.save();
      console.log('✅ Updated Doolapalli schedule to OPEN');
    }
    
    console.log('\n' + '='.repeat(60));
    const startStr = new Date(schedule.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const closeStr = new Date(schedule.closeTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    console.log('Doolapalli Schedule: ' + startStr + ' - ' + closeStr);
    console.log('Status: OPEN ✅');
    console.log('='.repeat(60) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

update();
