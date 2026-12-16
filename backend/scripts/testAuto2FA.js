require('dotenv').config();
const axios = require('axios');

const API_URL = 'http://localhost:5000/api/v1';

async function autoTest2FA() {
  try {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║   🧪 E2E Test: 2FA Partner Registration Flow           ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    const mobile = '7893858514';
    console.log(`📱 Testing with mobile: ${mobile}\n`);

    console.log('📌 Test Scenario: Partner Registration via 2FA OTP');
    console.log('═'.repeat(56) + '\n');

    // Step 1: Send OTP
    console.log('STEP 1️⃣ : Sending OTP to partner...');
    let otpCode = null;
    try {
      const sendResponse = await axios.post(`${API_URL}/auth/partner/send-otp`, { 
        mobile 
      });
      console.log('✓ OTP request successful');
      console.log('⏳ Waiting for OTP to be generated...\n');
      
      // Wait a bit for OTP to be stored
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (err) {
      console.log('❌ Error:', err.response?.data?.message || err.message);
      process.exit(1);
    }

    console.log('📋 CHECK BACKEND CONSOLE for OTP code');
    console.log('   Look for: [Partner OTP] Mobile: ' + mobile + ', OTP: XXXXXX\n');
    console.log('---\n');

    // For demo, we'll try a few common patterns, but realistically 
    // in production you'd get this from SMS/console
    const demoOTP = '123456'; // Placeholder - will fail but shows the flow
    
    console.log(`Using demo OTP for testing: ${demoOTP}`);
    console.log('(In production, this would come from SMS)\n');

    console.log('STEP 2️⃣ : Verifying OTP and completing registration...');
    try {
      const verifyResponse = await axios.post(`${API_URL}/auth/partner/verify-otp`, {
        mobile,
        otp: demoOTP
      });

      if (verifyResponse.data.success) {
        const partner = verifyResponse.data.data.partner;
        const accessToken = verifyResponse.data.data.accessToken;

        console.log('\n✅ SUCCESS! Partner registration completed!\n');
        console.log('═'.repeat(56));
        console.log('📊 Registration Details:');
        console.log('═'.repeat(56));
        console.log(`  Partner Name: ${partner.name}`);
        console.log(`  Mobile: ${partner.mobile}`);
        console.log(`  Business Unit: ${partner.businessUnit?.name || 'N/A'}`);
        console.log(`  Account Status: ${partner.isActive ? '✓ ACTIVE' : '✗ INACTIVE'}`);
        console.log(`  Verification Status: ${partner.verificationStatus}`);
        console.log(`  Aadhar: ${partner.aadharCardNumber || 'Not provided'}`);
        console.log(`  License: ${partner.drivingLicenseNumber || 'Not provided'}`);
        console.log('═'.repeat(56));
        console.log(`\n🎫 Access Token (first 50 chars): ${accessToken.substring(0, 50)}...`);
        console.log('\n✨ Partner can now use the app!\n');
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message;
      
      if (errorMsg.includes('Invalid OTP')) {
        console.log('\n⚠️  OTP Verification Failed (Expected - using demo OTP)');
        console.log(`   Error: ${errorMsg}`);
        console.log('\n📋 To complete the test:');
        console.log('   1. Run: node scripts/testComplete2FA.js');
        console.log('   2. Enter mobile: 7893858514');
        console.log('   3. Enter OTP from backend console');
        console.log('   4. See successful registration!\n');
      } else {
        console.log('❌ Error:', errorMsg);
      }
    }

  } catch (err) {
    console.error('❌ Error:', err.message);
  }
}

autoTest2FA();
