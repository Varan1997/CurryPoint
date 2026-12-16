require('dotenv').config();
const axios = require('axios');

const API_URL = 'http://localhost:5000/api/v1';

async function testOTPRegistration() {
  try {
    console.log('🧪 Testing OTP Registration Flow\n');
    
    const mobile = '7893858514';
    
    // Step 1: Request OTP
    console.log('Step 1: Request OTP for partner...');
    const sendResponse = await axios.post(`${API_URL}/auth/partner/send-otp`, { mobile });
    console.log('✓ OTP sent successfully');
    
    // Extract OTP from backend logs (in real scenario, partner would receive via SMS)
    // For testing, we need to get the OTP that was just generated
    console.log('⏳ Waiting for OTP to be generated...\n');
    
    // In development, check backend console for OTP
    // For this test, we'll prompt the user
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    rl.question('📱 Enter the OTP from backend console: ', async (otp) => {
      rl.close();
      
      console.log('\nStep 2: Verify OTP and complete registration...');
      try {
        const verifyResponse = await axios.post(`${API_URL}/auth/partner/verify-otp`, { 
          mobile, 
          otp 
        });
        
        if (verifyResponse.data.success) {
          console.log('✅ Registration completed successfully!');
          console.log('\nResponse data:');
          console.log('- Access Token:', verifyResponse.data.data.accessToken.substring(0, 20) + '...');
          console.log('- Partner Name:', verifyResponse.data.data.partner.name);
          console.log('- Partner Status:', verifyResponse.data.data.partner.isActive ? 'ACTIVE' : 'INACTIVE');
          console.log('- Verification Status:', verifyResponse.data.data.partner.verificationStatus);
          console.log('- Message:', verifyResponse.data.data.message);
          process.exit(0);
        }
      } catch (err) {
        console.error('❌ Error:', err.response?.data?.message || err.message);
        process.exit(1);
      }
    });
  } catch (err) {
    console.error('❌ Error:', err.response?.data?.message || err.message);
    process.exit(1);
  }
}

testOTPRegistration();
