/**
 * Create a schedule that is OPEN right now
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
    let bu = await BusinessUnit.findOne({ name: 'Test Restaurant' });
    
    if (!bu) {
      bu = await BusinessUnit.create({
        name: 'Test Restaurant',
        location: { address: '123 Main St', city: 'Test City', coordinates: [78.4867, 17.3850] },
        cuisineTypes: ['Indian'],
        isEnabled: true,
      });
    }
    
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // Create OPEN schedule that covers current time
    // Start: 1 hour ago
    // End: 2 hours from now
    const startTime = new Date(now.getTime() - 60 * 60 * 1000);
    const closeTime = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const operationTime = new Date(startTime.getTime() - 60 * 60 * 1000);
    
    const schedule = await BookingSchedule.create({
      date: today,
      startTime,
      closeTime,
      operationTime,
      businessUnit: bu._id,
      status: SCHEDULE_STATUS.OPEN,
      createdBy: admin._id,
    });
    
    const startStr = startTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const closeStr = closeTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const nowStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    
    console.log('\n✅ OPEN SCHEDULE CREATED!');
    console.log('='.repeat(60));
    console.log('Current Time:', nowStr);
    console.log('Start Time:', startStr, '(1 hour ago)');
    console.log('Close Time:', closeStr, '(2 hours from now)');
    console.log('Status: OPEN ✅');
    console.log('='.repeat(60));
    console.log('\n🛒 Customers should be able to order NOW!\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

create();
