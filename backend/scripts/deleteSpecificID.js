/**
 * Delete the specific old ID
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');

const BookingSchedule = mongoose.model('BookingSchedule');

const del = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const id = '6b216fbaf458b98be94523c9';
    
    console.log(`\nDeleting ID: ${id}\n`);
    
    const result = await BookingSchedule.deleteOne({ _id: id });
    
    console.log(`Deleted: ${result.deletedCount} document`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

del();
