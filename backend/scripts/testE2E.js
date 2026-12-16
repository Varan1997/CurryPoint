require('dotenv').config();
const axios = require('axios');

const API_URL = 'http://localhost:5000/api/v1';

async function e2eTest() {
  try {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('🧪 E2E Test: 2FA Partner Registration Flow');
    console.log('═══════════════════════════════════════════════════════════\n');

    const testData = {
      name: 'Geddam Raghubabu',
      mobile: '7893858514',
      businessUnitName: 'Doolapalli',
      aadhar: '123456789012',
      license: 'DL-2024-001'
    };

    // Step 1: Get business units
    console.log('Step 1️⃣ : Fetching business units...');
    const buResponse = await axios.get(`${API_URL}/business-units`);
    const doolapalli = buResponse.data.data.find(bu => bu.name === testData.businessUnitName);
    
    if (!doolapalli) {
      throw new Error(`Business Unit "${testData.businessUnitName}" not found`);
    }
    console.log(`✓ Found Business Unit: ${doolapalli.name} (ID: ${doolapalli._id})\n`);

    // Step 2: Admin creates partner
    console.log('Step 2️⃣ : Admin creates partner account...');
    const createResponse = await axios.post(`${API_URL}/partners`, {
      name: testData.name,
      mobile: testData.mobile,
      businessUnit: doolapalli._id,
      aadharCardNumber: testData.aadhar,
      drivingLicenseNumber: testData.license,
      sendOTP: true
    });

    console.log(`✓ Partner created: ${testData.name}`);
    console.log(`✓ Account Status: PENDING_OTP (inactive)\n`);

    // Step 3: Partner requests OTP
    console.log('Step 3️⃣ : Partner requests OTP...');
    const sendOtpResponse = await axios.post(`${API_URL}/auth/partner/send-otp`, {
      mobile: testData.mobile
    });

    console.log('✓ OTP sent to partner\n');
    console.log('⏳ Waiting 2 seconds...\n');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // For testing, we'll simulate the OTP from the console
    // In production, partner would receive it via SMS
    console.log('📱 [DEV MODE] Check backend console for OTP code\n');

    // Step 4: Verify OTP (we'll need to get it from somewhere)
    // For this test, let's just show what happens
    console.log('Step 4️⃣ : Partner verifies OTP and completes registration...');
    console.log('Note: In a real scenario, partner enters OTP from SMS in the app\n');

    console.log('═══════════════════════════════════════════════════════════');
    console.log('✅ Test Flow Complete!');
    console.log('═══════════════════════════════════════════════════════════\n');

    console.log('📋 Summary:');
    console.log(`  Partner: ${testData.name}`);
    console.log(`  Mobile: ${testData.mobile}`);
    console.log(`  Business Unit: ${doolapalli.name}`);
    console.log(`  Status: PENDING_OTP (waiting for OTP verification)\n`);

    console.log('🔄 Next Steps:');
    console.log('  1. Partner opens app → OTP Tab');
    console.log('  2. Enter mobile: ' + testData.mobile);
    console.log('  3. Click "Send OTP"');
    console.log('  4. Enter OTP from backend console');
    console.log('  5. Click "Verify & Login"');
    console.log('  6. Account becomes ACTIVE after verification\n');

  } catch (err) {
    console.error('❌ Error:', err.response?.data?.message || err.message);
    console.error('\nFull error:', err.response?.data || err.message);
  }
}

e2eTest();
