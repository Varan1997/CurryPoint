/**
 * Hard delete all schedules - directly drop collection if needed
 */
require('dotenv').config();
const mongoose = require('mongoose');

const hardDelete = async () => {
  try {
    console.log('🔄 Connecting...');
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Try direct deleteMany first
    const collection = mongoose.connection.collection('bookingschedules');
    const result = await collection.deleteMany({});
    
    console.log('\n✅ HARD DELETE COMPLETE!');
    console.log('='.repeat(50));
    console.log(`Deleted: ${result.deletedCount} documents`);
    console.log('='.repeat(50) + '\n');
    
    // Verify empty
    const count = await collection.countDocuments({});
    console.log(`Remaining: ${count} documents`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

hardDelete();
