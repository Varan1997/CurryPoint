/**
 * Hard delete ALL schedules
 */
require('dotenv').config();
const mongoose = require('mongoose');

const hardDelete = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const collection = mongoose.connection.collection('bookingschedules');
    const result = await collection.deleteMany({});
    
    console.log(`\n✅ DELETED ${result.deletedCount} schedules\n`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

hardDelete();
