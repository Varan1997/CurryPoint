/**
 * Script to regenerate OTPs for all partners who can't verify
 * Stores OTPs in the backend's OTP store so verification works
 */

require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/User');
require('../src/models/DeliveryPartner');
const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const { storeOTP } = require('../src/utils/otpUtils');
const { ROLES } = require('../src/config/constants');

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

// Generate OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

async function regenerateOTPs() {
  try {
    console.log('🔑 Regenerating OTPs for all inactive partners...\n');

    // Find all inactive partner users
    const inactivePartners = await User.find({
      role: ROLES.PARTNER,
      isActive: false,
    });

    console.log(`Found ${inactivePartners.length} inactive partners\n`);

    const results = [];

    for (const user of inactivePartners) {
      try {
        // Check if partner profile exists
        const partner = await DeliveryPartner.findOne({ userId: user._id });
        if (!partner) {
          console.log(`⚠️  ${user.mobile} - No partner profile found`);
          continue;
        }

        // Generate new OTP
        const otp = generateOTP();

        // Store OTP in backend's OTP store
        await storeOTP(user.mobile, otp);

        results.push({
          name: partner.name,
          phone: user.mobile,
          otp: otp,
        });

        console.log(`✅ ${partner.name} (${user.mobile})`);
        console.log(`   OTP: ${otp}`);
      } catch (err) {
        console.error(`✗ Error processing ${user.mobile}:`, err.message);
      }
    }

    console.log('\n═══════════════════════════════════');
    console.log('🔑 OTP LIST - Ready to Verify');
    console.log('═══════════════════════════════════\n');

    results.forEach((r, idx) => {
      console.log(`${idx + 1}. ${r.name}`);
      console.log(`   📱 Phone: ${r.phone}`);
      console.log(`   🔐 OTP: ${r.otp}\n`);
    });

    console.log('✅ All OTPs regenerated and stored!\n');
    console.log('📱 Partners can now verify with these OTPs\n');
  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  regenerateOTPs();
});
