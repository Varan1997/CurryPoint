require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const Wallet = require('../src/models/Wallet');
const { ROLES } = require('../src/config/constants');

async function deleteAllPartners() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Find all partners
    const partners = await DeliveryPartner.find();
    console.log(`Found ${partners.length} partner(s) to delete`);

    // Delete wallets associated with partners
    for (const partner of partners) {
      await Wallet.deleteMany({ partnerId: partner._id });
      console.log(`✓ Deleted wallet for ${partner.name}`);
    }

    // Delete delivery partners
    const deletedPartners = await DeliveryPartner.deleteMany({});
    console.log(`✓ Deleted ${deletedPartners.deletedCount} delivery partner(s)`);

    // Delete user accounts with PARTNER role
    const deletedUsers = await User.deleteMany({ role: ROLES.PARTNER });
    console.log(`✓ Deleted ${deletedUsers.deletedCount} partner user account(s)`);

    console.log('✅ All partners removed successfully');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

deleteAllPartners();
