require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const BusinessUnit = require('../src/models/BusinessUnit');
const Wallet = require('../src/models/Wallet');
const { ROLES } = require('../src/config/constants');

async function createTestPartner() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    // Find Doolapalli business unit
    const bu = await BusinessUnit.findOne({ name: 'Doolapalli' });
    if (!bu) {
      console.error('❌ Business Unit "Doolapalli" not found');
      process.exit(1);
    }

    console.log('Creating test partner...\n');

    // Create user
    const user = await User.create({
      role: ROLES.PARTNER,
      mobile: '7893858514',
      passwordHash: 'pending_otp_verification',
      isActive: false,
    });

    // Create delivery partner
    const partner = await DeliveryPartner.create({
      userId: user._id,
      name: 'Geddam Raghubabu',
      mobile: '7893858514',
      businessUnit: bu._id,
      aadharCardNumber: '123456789012',
      drivingLicenseNumber: 'DL-2024-001',
      verificationStatus: 'pending_otp',
      isActive: false,
    });

    // Create wallet
    await Wallet.create({ partnerId: partner._id });

    console.log('✅ Test partner created successfully!\n');
    console.log('═'.repeat(56));
    console.log('Partner Details:');
    console.log('═'.repeat(56));
    console.log(`Name: ${partner.name}`);
    console.log(`Mobile: ${partner.mobile}`);
    console.log(`Business Unit: ${bu.name}`);
    console.log(`Status: PENDING_OTP (inactive)`);
    console.log(`Aadhar: ${partner.aadharCardNumber}`);
    console.log(`License: ${partner.drivingLicenseNumber}`);
    console.log('═'.repeat(56));
    console.log('\n✨ Now test OTP verification by running:');
    console.log('   node scripts/testComplete2FA.js\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

createTestPartner();
