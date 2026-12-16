/**
 * Debug: Check actual times in MongoDB vs API response
 */
require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BookingSchedule');
require('../src/models/BusinessUnit');

const BookingSchedule = mongoose.model('BookingSchedule');
const api = require('axios');

const debug = async () => {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const businessUnitId = '6b2163427d42767fdf3e9cbd';
    const today = new Date().toISOString().split('T')[0];
    
    // Get from MongoDB directly
    const schedule = await BookingSchedule.findOne({
      date: today,
      businessUnit: businessUnitId,
    });
    
    if (!schedule) {
      console.log('❌ No schedule found for today');
      process.exit(1);
    }
    
    console.log('\n📦 FROM MONGODB:');
    console.log('═'.repeat(70));
    console.log('startTime (raw):', schedule.startTime);
    console.log('startTime (ISO):', schedule.startTime.toISOString());
    console.log('startTime (UTC):', schedule.startTime.toUTCString());
    console.log('startTime (IST):', schedule.startTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    console.log('');
    console.log('closeTime (raw):', schedule.closeTime);
    console.log('closeTime (ISO):', schedule.closeTime.toISOString());
    console.log('closeTime (UTC):', schedule.closeTime.toUTCString());
    console.log('closeTime (IST):', schedule.closeTime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    
    // Get from API
    console.log('\n\n📡 FROM API RESPONSE:');
    console.log('═'.repeat(70));
    
    const baseUrl = 'http://localhost:5000/api/v1';
    try {
      const res = await api.get(`${baseUrl}/schedules/today?businessUnit=${businessUnitId}`, {
        headers: { 'Cache-Control': 'no-cache' },
      });
      
      const apiSchedule = res.data.data;
      console.log('startTime:', apiSchedule.startTime);
      console.log('closeTime:', apiSchedule.closeTime);
      
      const apiStart = new Date(apiSchedule.startTime);
      const apiClose = new Date(apiSchedule.closeTime);
      
      console.log('');
      console.log('startTime (IST):', apiStart.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
      console.log('closeTime (IST):', apiClose.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    } catch (err) {
      console.error('❌ API call failed:', err.message);
    }
    
    console.log('\n' + '═'.repeat(70));
    console.log('If times differ, check MongoDB storage vs Mongoose serialization');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

debug();
