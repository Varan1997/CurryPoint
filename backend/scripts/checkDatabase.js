require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const { ROLES } = require('../src/config/constants');

async function checkDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    // Check partner users
    const partnerUsers = await User.find({ role: ROLES.PARTNER });
    console.log(`Partner Users: ${partnerUsers.length}`);
    partnerUsers.forEach(u => {
      console.log(`  - Mobile: ${u.mobile}, Active: ${u.isActive}, OTP Stored: ${!!u.otpCode}`);
    });

    console.log();

    // Check delivery partners
    const partners = await DeliveryPartner.find().populate('userId');
    console.log(`Delivery Partners: ${partners.length}`);
    partners.forEach(p => {
      console.log(`  - Name: ${p.name}, Mobile: ${p.mobile}, Status: ${p.verificationStatus}, Active: ${p.isActive}`);
    });

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

checkDatabase();
