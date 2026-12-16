require('dotenv').config();
const mongoose = require('mongoose');
// Import all models
require('../src/models/BusinessUnit');
require('../src/models/BookingSchedule');
const BookingSchedule = require('../src/models/BookingSchedule');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const schedules = await BookingSchedule.find().populate('businessUnit').limit(5);
    console.log('Available Schedules:');
    schedules.forEach((s, i) => {
      console.log(`${i + 1}. ${s.name} - Status: ${s.status} - BU: ${s.businessUnit?.name || 'N/A'}`);
    });
    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
