require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../src/models/User');
const { ROLES } = require('../src/config/constants');

async function cleanupPartnerUsers() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Find all partner users
    const partnerUsers = await User.find({ role: ROLES.PARTNER });
    console.log(`Found ${partnerUsers.length} partner user(s)`);

    // Delete all partner users
    const result = await User.deleteMany({ role: ROLES.PARTNER });
    console.log(`✓ Deleted ${result.deletedCount} partner user account(s)`);

    console.log('✅ Cleanup complete');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

cleanupPartnerUsers();
