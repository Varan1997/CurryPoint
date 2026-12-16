/**
 * Fresh API call without any caching
 */
const http = require('http');

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/v1/schedules/today?businessUnit=6b2163427d42767fdf3e9cbd',
  method: 'GET',
  headers: {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    const json = JSON.parse(data);
    const schedule = json.data;
    
    console.log('\n📡 API RESPONSE:');
    console.log('═'.repeat(70));
    console.log('startTime:', schedule.startTime);
    console.log('closeTime:', schedule.closeTime);
    console.log('status:', schedule.status);
    
    const start = new Date(schedule.startTime);
    const close = new Date(schedule.closeTime);
    
    console.log('\nParsed:');
    console.log('startTime (IST):', start.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    console.log('closeTime (IST):', close.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));
    
    process.exit(0);
  });
});

req.on('error', (error) => {
  console.error('❌ Error:', error.message);
  process.exit(1);
});

req.end();
