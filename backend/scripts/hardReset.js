require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const Wallet = require('../src/models/Wallet');
const { ROLES } = require('../src/config/constants');

async function hardReset() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Delete all partner users by role
    const userResult = await User.deleteMany({ role: ROLES.PARTNER });
    console.log(`✓ Deleted ${userResult.deletedCount} partner user(s)`);

    // Delete all delivery partners
    const partnerResult = await DeliveryPartner.deleteMany({});
    console.log(`✓ Deleted ${partnerResult.deletedCount} delivery partner(s)`);

    // Delete all wallets
    const walletResult = await Wallet.deleteMany({});
    console.log(`✓ Deleted ${walletResult.deletedCount} wallet(s)`);

    console.log('✅ Hard reset complete - all partners, users, and wallets removed');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

hardReset();
