require('dotenv').config();
const axios = require('axios');
const readline = require('readline');

const API_URL = 'http://localhost:5000/api/v1';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => {
    rl.question(query, resolve);
  });
}

async function testComplete2FA() {
  try {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║   🧪 E2E Test: 2FA Partner Registration Flow           ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    const mobile = await question('📱 Enter partner mobile number (10 digits): ');
    
    if (!mobile || mobile.length !== 10) {
      console.log('❌ Invalid mobile number');
      rl.close();
      return;
    }

    console.log('\n📌 Test Scenario: Partner Registration via 2FA OTP');
    console.log('═'.repeat(56) + '\n');

    // Step 1: Send OTP
    console.log('STEP 1️⃣ : Sending OTP to partner...');
    try {
      const sendResponse = await axios.post(`${API_URL}/auth/partner/send-otp`, { 
        mobile 
      });
      console.log('✓ OTP request successful');
      console.log('⏳ Please wait...\n');
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (err) {
      console.log('❌ Error:', err.response?.data?.message || err.message);
      rl.close();
      return;
    }

    // Step 2: Get OTP from user
    console.log('📋 CHECK BACKEND CONSOLE for OTP code');
    console.log('   Look for: [Partner OTP] Mobile: ' + mobile + ', OTP: XXXXXX\n');
    
    const otp = await question('🔐 Enter the 6-digit OTP from console: ');
    
    if (!otp || otp.length !== 6) {
      console.log('❌ Invalid OTP');
      rl.close();
      return;
    }

    console.log('\n---\n');

    // Step 3: Verify OTP
    console.log('STEP 2️⃣ : Verifying OTP and completing registration...');
    try {
      const verifyResponse = await axios.post(`${API_URL}/auth/partner/verify-otp`, {
        mobile,
        otp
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
      console.log('❌ OTP Verification Failed!');
      console.log('Error:', err.response?.data?.message || err.message);
      console.log('Response:', err.response?.data);
    }

    rl.close();
  } catch (err) {
    console.error('❌ Error:', err.message);
    rl.close();
  }
}

testComplete2FA();
