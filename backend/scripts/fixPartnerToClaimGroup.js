/**
 * Script to properly set up partner and group for claiming
 * - Clear partner's activeGroupId
 * - Ensure group is AVAILABLE status
 * - Ensure group has no claimedBy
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
    console.log('✓ MongoDB connected\n');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

async function fixPartnerAndGroup() {
  try {
    const partnerPhone = process.argv[2] || '7893858514';
    const groupId = process.argv[3];

    console.log(`Fixing partner: ${partnerPhone}`);
    if (groupId) console.log(`Fixing group: ${groupId}\n`);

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

    // Clear partner's activeGroupId
    if (partner.activeGroupId) {
      console.log(`Clearing partner's activeGroupId...\n`);
      await DeliveryPartner.findByIdAndUpdate(partner._id, { activeGroupId: null });
    }

    // If group ID provided, ensure it's AVAILABLE
    if (groupId) {
      const group = await DeliveryGroup.findById(groupId);
      if (!group) {
        console.error(`✗ Group not found: ${groupId}`);
        process.exit(1);
      }

      console.log(`✓ Group found: ${groupId}`);
      console.log(`  Current status: ${group.status}`);
      console.log(`  Current claimedBy: ${group.claimedBy || 'None'}`);
      console.log(`  Current claimedAt: ${group.claimedAt || 'None'}\n`);

      // Reset group if needed
      if (group.status !== GROUP_STATUS.AVAILABLE || group.claimedBy) {
        console.log(`Resetting group to AVAILABLE status...\n`);
        await DeliveryGroup.findByIdAndUpdate(groupId, {
          status: GROUP_STATUS.AVAILABLE,
          claimedBy: null,
          claimedAt: null,
        });
      }
    } else {
      // Use the latest AVAILABLE group
      const availableGroup = await DeliveryGroup.findOne({
        businessUnit: partner.businessUnit,
        status: GROUP_STATUS.AVAILABLE,
      }).sort({ createdAt: -1 });

      if (availableGroup) {
        console.log(`✓ Using latest available group: ${availableGroup._id}`);
        console.log(`  Orders: ${availableGroup.orderCount}\n`);
      } else {
        console.log(`✗ No available groups found for this business unit\n`);
      }
    }

    console.log(`✅ Partner and group are now ready!\n`);
    console.log(`Next step:`);
    console.log(`1. Partner opens Partner App`);
    console.log(`2. Navigate to "Available Groups"`);
    console.log(`3. Tap "Claim Group"`);
    console.log(`4. Should succeed without 409 error\n`);

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  fixPartnerAndGroup();
});
