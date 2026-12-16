/**
 * Direct MongoDB query without Mongoose
 */
require('dotenv').config();
const { MongoClient } = require('mongodb');

const check = async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  
  try {
    await client.connect();
    const db = client.db('raghu_delivery');
    const collection = db.collection('bookingschedules');
    
    const schedules = await collection.find({}).toArray();
    
    console.log(`\n📋 Total schedules: ${schedules.length}\n`);
    
    schedules.forEach((s, idx) => {
      console.log(`${idx + 1}. _id: ${s._id}`);
      console.log(`   date: ${s.date}`);
      console.log(`   BU: ${s.businessUnit}`);
      console.log(`   Start: ${s.startTime}`);
      console.log(`   Close: ${s.closeTime}`);
      console.log(`   Status: ${s.status}`);
      console.log('');
    });
    
    await client.close();
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

check();
