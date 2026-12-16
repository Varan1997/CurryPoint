/**
 * Create Doolapalli business unit and schedules with different statuses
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
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const admin = await User.findOne({ email: 'admin@test.com' });
    
    // Create Doolapalli BU if not exists
    let bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    if (!bu) {
      bu = await BusinessUnit.create({
        name: 'Doolapalli',
        location: { address: 'Doolapalli', city: 'Hyderabad', coordinates: [78.4644, 17.5472] },
        cuisineTypes: ['Indian'],
        isEnabled: true,
      });
      console.log('✅ Created Doolapalli BU');
    } else {
      console.log('✅ Doolapalli BU already exists');
    }
    
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    // 1. DRAFT - starts in 2 hours
    const draft_start = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const draft_close = new Date(draft_start.getTime() + 1 * 60 * 60 * 1000);
    
    await BookingSchedule.create({
      date: today,
      startTime: draft_start,
      closeTime: draft_close,
      operationTime: new Date(draft_start.getTime() - 60 * 60 * 1000),
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.DRAFT,
      createdBy: admin._id,
    });
    console.log('✅ Created DRAFT schedule (opens in 2 hours)');
    
    // 2. OPEN - currently open (started 1 hour ago, ends in 1 hour)
    const open_start = new Date(now.getTime() - 60 * 60 * 1000);
    const open_close = new Date(now.getTime() + 60 * 60 * 1000);
    
    await BookingSchedule.create({
      date: today,
      startTime: open_start,
      closeTime: open_close,
      operationTime: new Date(open_start.getTime() - 60 * 60 * 1000),
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.OPEN,
      createdBy: admin._id,
    });
    console.log('✅ Created OPEN schedule (open now)');
    
    // 3. CLOSED - already closed (closed 1 hour ago)
    const closed_start = new Date(now.getTime() - 3 * 60 * 60 * 1000);
    const closed_close = new Date(now.getTime() - 60 * 60 * 1000);
    
    await BookingSchedule.create({
      date: today,
      startTime: closed_start,
      closeTime: closed_close,
      operationTime: new Date(closed_start.getTime() - 60 * 60 * 1000),
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.CLOSED,
      createdBy: admin._id,
    });
    console.log('✅ Created CLOSED schedule (closed 1 hour ago)');
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ DOOLAPALLI SCHEDULES CREATED!');
    console.log('='.repeat(60));
    console.log('Business Unit ID: ' + bu._id);
    console.log('\nSchedules:');
    console.log('1. DRAFT - Opens in 2 hours');
    console.log('2. OPEN - Currently accepting orders');
    console.log('3. CLOSED - Ended 1 hour ago');
    console.log('='.repeat(60) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

create();
