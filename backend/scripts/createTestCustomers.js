/**
 * Script to create 30 test customers with different phone numbers in a specific service area
 * Usage: node createTestCustomers.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

// Import all models to register schemas
const User = require('../src/models/User');
const Customer = require('../src/models/Customer');
const ServiceArea = require('../src/models/ServiceArea');
const BusinessUnit = require('../src/models/BusinessUnit');
const { ROLES } = require('../src/config/constants');

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/raghu';

async function connectDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log('✓ MongoDB connected');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

async function createTestCustomers() {
  try {
    // Get first enabled service area
    const serviceArea = await ServiceArea.findOne({ isEnabled: true }).populate('businessUnit');
    
    if (!serviceArea) {
      console.error('✗ No enabled service area found. Please create one first.');
      process.exit(1);
    }

    if (!serviceArea.businessUnit) {
      console.error('✗ Service area has no business unit.');
      process.exit(1);
    }

    console.log(`\n📍 Service Area: ${serviceArea._id}`);
    console.log(`🏢 Business Unit: ${serviceArea.businessUnit.name}`);
    console.log(`📌 Type: ${serviceArea.type}`);

    // Extract coordinates based on service area type
    let coordinates;
    if (serviceArea.type === 'radius' && serviceArea.center?.coordinates) {
      coordinates = serviceArea.center.coordinates;
    } else if (serviceArea.type === 'polygon' && serviceArea.polygon?.length > 0) {
      // Use first polygon point as center
      coordinates = [serviceArea.polygon[0].lng, serviceArea.polygon[0].lat];
    } else if (serviceArea.type === 'hostel_list') {
      // Default coordinates for hostel list areas (Hyderabad example)
      coordinates = [78.4744, 17.3850];
    } else {
      console.error('✗ Could not extract coordinates from service area');
      process.exit(1);
    }

    console.log(`📍 Coordinates: [${coordinates[0]}, ${coordinates[1]}]`);

    // Generate 30 test customers
    const createdCustomers = [];
    const basePhone = 9000000; // Starting phone number: 9000000XXX

    for (let i = 0; i < 30; i++) {
      const mobile = `${basePhone + i}`;
      const name = `Test Customer ${i + 1}`;
      
      try {
        // Check if user already exists
        let user = await User.findOne({ mobile, role: ROLES.CUSTOMER });
        
        if (!user) {
          // Create new user
          user = await User.create({
            role: ROLES.CUSTOMER,
            mobile,
            isActive: true,
          });
        }

        // Check if customer profile exists
        let customer = await Customer.findOne({ mobile });

        if (!customer) {
          // Create new customer
          customer = await Customer.create({
            userId: user._id,
            name,
            mobile,
            pinCode: '500000',
            registeredLocation: {
              type: 'Point',
              coordinates, // [longitude, latitude]
            },
            registeredBU: serviceArea.businessUnit._id,
            isEligible: true,
          });
        }

        createdCustomers.push({
          id: customer._id,
          name,
          mobile,
          isEligible: customer.isEligible,
        });

        console.log(`  ✓ ${i + 1}. ${name} (${mobile})`);
      } catch (err) {
        console.error(`  ✗ Failed to create customer ${i + 1}: ${err.message}`);
      }
    }

    console.log(`\n✅ Successfully created ${createdCustomers.length} test customers\n`);
    console.log('Test Customer Details:');
    console.log('═'.repeat(70));
    createdCustomers.forEach((customer, idx) => {
      console.log(`${idx + 1}. ${customer.name}`);
      console.log(`   Mobile: ${customer.mobile}`);
      console.log(`   ID: ${customer.id}`);
      console.log(`   Eligible: ${customer.isEligible ? 'Yes' : 'No'}`);
      console.log('');
    });

    console.log('═'.repeat(70));
    console.log('\n📱 To test in customer app:');
    console.log('1. Open customer app (http://localhost:8084)');
    console.log('2. Enter any of the mobile numbers above');
    console.log('3. Enter OTP (check backend console for OTP in dev)');
    console.log('4. App will auto-fill name and location');
    console.log('5. Tap "Register" to complete registration\n');

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  createTestCustomers();
});
