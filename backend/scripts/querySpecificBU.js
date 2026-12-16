/**
 * Query specifically for Doolapalli schedule today
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const query = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const businessUnitId = '6b2163427d42767fdf3e9cbd';
    const today = new Date().toISOString().split('T')[0];
    
    console.log(`\nQuerying for:`);
    console.log(`  date: ${today}`);
    console.log(`  businessUnit: ${businessUnitId}\n`);
    
    const schedule = await BookingSchedule.findOne({
      date: today,
      businessUnit: businessUnitId,
    });
    
    if (!schedule) {
      console.log('❌ No schedule found!');
      process.exit(1);
    }
    
    console.log('✅ FOUND SCHEDULE:');
    console.log('═'.repeat(70));
    console.log('_id:', schedule._id);
    console.log('Start UTC:', schedule.startTime.toISOString());
    console.log('Start IST:', schedule.startTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    console.log('Close UTC:', schedule.closeTime.toISOString());
    console.log('Close IST:', schedule.closeTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    console.log('Status:', schedule.status);
    console.log('═'.repeat(70));
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error(err);
    process.exit(1);
  }
};

query();
