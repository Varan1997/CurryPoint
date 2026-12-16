require('dotenv').config();
const axios = require('axios');

const API_URL = 'http://localhost:5000/api/v1';

async function verifyOTPDirect() {
  try {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║   ✅ Verifying OTP: 965391                             ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    const mobile = '7893858514';
    const otp = '965391';

    console.log(`📱 Mobile: ${mobile}`);
    console.log(`🔐 OTP: 370474\n`);
    console.log('═'.repeat(56) + '\n');

    console.log('Sending OTP verification request...\n');

    const verifyResponse = await axios.post(`${API_URL}/auth/partner/verify-otp`, {
      mobile,
      otp: '370474'
    });

    if (verifyResponse.data.success) {
      const partner = verifyResponse.data.data.partner;
      const accessToken = verifyResponse.data.data.accessToken;
      const refreshToken = verifyResponse.data.data.refreshToken;

      console.log('═'.repeat(56));
      console.log('✅ ✅ ✅ OTP VERIFICATION SUCCESSFUL! ✅ ✅ ✅');
      console.log('═'.repeat(56));
      console.log('\n📊 Partner Registration Details:');
      console.log('═'.repeat(56));
      console.log(`  Name: ${partner.name}`);
      console.log(`  Mobile: ${partner.mobile}`);
      console.log(`  Business Unit: ${partner.businessUnit?.name}`);
      console.log(`  Aadhar: ${partner.aadharCardNumber}`);
      console.log(`  Driving License: ${partner.drivingLicenseNumber}`);
      console.log('═'.repeat(56));
      console.log('\n🔑 Account Status:');
      console.log('═'.repeat(56));
      console.log(`  Is Active: ${partner.isActive ? '✓ YES (ACTIVE)' : '✗ NO'}`);
      console.log(`  Verification Status: ${partner.verificationStatus}`);
      console.log('═'.repeat(56));
      console.log('\n🎫 Session Tokens:');
      console.log('═'.repeat(56));
      console.log(`  Access Token: ${accessToken.substring(0, 40)}...`);
      console.log(`  Refresh Token: ${refreshToken.substring(0, 40)}...`);
      console.log('═'.repeat(56));
      console.log('\n✨ ✨ ✨ 2FA REGISTRATION COMPLETE ✨ ✨ ✨\n');
      console.log('🎉 Partner can now:\n');
      console.log('  ✓ Login to the partner app');
      console.log('  ✓ View assigned deliveries');
      console.log('  ✓ Update delivery status');
      console.log('  ✓ Access wallet and payments');
      console.log('  ✓ View earnings and reports\n');
    }
  } catch (err) {
    console.error('❌ Error:', err.response?.data?.message || err.message);
    if (err.response?.data) {
      console.error('Full response:', err.response.data);
    }
  }
}

verifyOTPDirect();
