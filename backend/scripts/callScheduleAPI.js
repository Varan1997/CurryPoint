const axios = require('axios');

const checkAPI = async () => {
  try {
    const url = 'http://localhost:5000/api/v1/schedules/today?businessUnit=6b2163427d42767fdf3e9cbd';
    const response = await axios.get(url, {
      headers: { 'Cache-Control': 'no-cache' },
    });
    
    const schedule = response.data.data;
    console.log('\n📡 API RESPONSE:');
    console.log('═'.repeat(70));
    console.log('startTime:', schedule.startTime);
    console.log('closeTime:', schedule.closeTime);
    console.log('status:', schedule.status);
    
    const start = new Date(schedule.startTime);
    const close = new Date(schedule.closeTime);
    
    console.log('\nParsed as Date:');
    console.log('startTime (UTC):', start.toISOString());
    console.log('startTime (IST):', start.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    console.log('');
    console.log('closeTime (UTC):', close.toISOString());
    console.log('closeTime (IST):', close.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

checkAPI();
