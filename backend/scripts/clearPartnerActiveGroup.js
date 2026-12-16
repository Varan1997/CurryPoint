/**
 * Script to clear partner's active group so they can claim new ones
 */

require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/User');
require('../src/models/DeliveryPartner');
require('../src/models/DeliveryGroup');
const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const { ROLES, GROUP_STATUS } = require('../src/config/constants');

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/raghu';

async function connectDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log('✓ MongoDB connected');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

async function clearActiveGroup() {
  try {
    const partnerPhone = process.argv[2] || '7893858514';

    console.log(`\n🔄 Clearing active group for partner: ${partnerPhone}\n`);

    // Find partner
    const user = await User.findOne({ mobile: partnerPhone, role: ROLES.PARTNER });
    if (!user) {
      console.error(`✗ Partner not found with phone: ${partnerPhone}`);
      process.exit(1);
    }

    const partner = await DeliveryPartner.findOne({ userId: user._id });
    if (!partner) {
      console.error(`✗ Delivery partner profile not found`);
      process.exit(1);
    }

    console.log(`✓ Partner found: ${partner.name}`);
    console.log(`  Current activeGroupId: ${partner.activeGroupId || 'None'}\n`);

    if (partner.activeGroupId) {
      // Get the group info first
      const group = await DeliveryGroup.findById(partner.activeGroupId);
      console.log(`📋 Current active group:`);
      console.log(`   Group ID: ${partner.activeGroupId}`);
      console.log(`   Status: ${group?.status || 'Unknown'}`);
      console.log(`   Orders: ${group?.orderCount || 'Unknown'}\n`);

      // If group is CLAIMED, reset it to AVAILABLE
      if (group && group.status === GROUP_STATUS.CLAIMED) {
        await DeliveryGroup.findByIdAndUpdate(partner.activeGroupId, {
          status: GROUP_STATUS.AVAILABLE,
          claimedBy: null,
          claimedAt: null,
        });
        console.log(`✓ Group status reset to AVAILABLE\n`);
      }

      // Clear partner's activeGroupId
      await DeliveryPartner.findByIdAndUpdate(partner._id, { activeGroupId: null });
      console.log(`✓ Cleared partner's activeGroupId\n`);
    } else {
      console.log(`✓ Partner has no active group\n`);
    }

    console.log(`✅ Partner is now ready to claim new groups!\n`);

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  clearActiveGroup();
});
