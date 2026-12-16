/**
 * Debug: Check Doolapalli BU and find schedules
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');

const BookingSchedule = mongoose.model('BookingSchedule');
const BusinessUnit = mongoose.model('BusinessUnit');

const debug = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // List all business units
    const allBUs = await BusinessUnit.find();
    console.log('\n📋 All Business Units:');
    console.log('='.repeat(60));
    allBUs.forEach((bu, i) => {
      console.log(`${i + 1}. ${bu.name} (ID: ${bu._id})`);
    });
    
    // Find Doolapalli
    const bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    if (!bu) {
      console.log('\n❌ Doolapalli not found in BU list');
      process.exit(1);
    }
    
    console.log('\n✅ Found Doolapalli: ' + bu._id);
    
    // Find schedules for Doolapalli
    const schedules = await BookingSchedule.find({ businessUnit: bu._id });
    console.log('\n📅 Schedules for Doolapalli:');
    console.log('='.repeat(60));
    
    if (schedules.length === 0) {
      console.log('❌ No schedules found for Doolapalli');
    } else {
      schedules.forEach((s, i) => {
        const start = new Date(s.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const close = new Date(s.closeTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        console.log(`${i + 1}. ${start} - ${close} (${s.status.toUpperCase()})`);
      });
    }
    
    console.log('='.repeat(60) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

debug();
