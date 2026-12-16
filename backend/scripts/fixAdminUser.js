/**
 * Fix admin user - delete old one with wrong password field and create new one
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

const fix = async () => {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected\n');

    // Delete old admin if exists
    const existing = await User.findOne({ email: 'admin@test.com' });
    if (existing) {
      console.log('🗑️  Deleting old admin user...');
      await User.deleteOne({ _id: existing._id });
      console.log('✅ Deleted\n');
    }

    // Create new admin with correct passwordHash field
    console.log('📝 Creating new admin user...');
    const admin = await User.create({
      email: 'admin@test.com',
      mobile: '9999999999',
      passwordHash: 'Admin@123',
      role: 'admin',
      isActive: true,
    });
    console.log('✅ Admin created:', admin._id);
    console.log('\n✅ ADMIN LOGIN CREDENTIALS:');
    console.log('   Email: admin@test.com');
    console.log('   Password: Admin@123');

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

fix();
