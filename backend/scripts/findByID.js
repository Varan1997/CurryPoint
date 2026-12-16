/**
 * Find schedule by specific ID that API is returning
 */
require('dotenv').config();
const mongoose = require('mongoose');
const ObjectId = require('mongoose').Types.ObjectId;
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const find = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // The ID that the API was returning
    const idStr = '6b216fbaf458b98be94523c9';
    
    console.log(`\nSearching for ID: ${idStr}\n`);
    
    const schedule = await BookingSchedule.findById(idStr);
    
    if (schedule) {
      console.log('✅ FOUND:');
      console.log('Start:', schedule.startTime.toISOString());
      console.log('Close:', schedule.closeTime.toISOString());
    } else {
      console.log('❌ NOT FOUND');
    }
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

find();
