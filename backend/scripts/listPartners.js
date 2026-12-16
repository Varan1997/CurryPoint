require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BusinessUnit');
require('../src/models/User');
require('../src/models/DeliveryPartner');
const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const { ROLES } = require('../src/config/constants');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const partners = await DeliveryPartner.find().populate('userId businessUnit');
    console.log(`\nFound ${partners.length} partners:\n`);
    partners.forEach((p, i) => {
      console.log(`${i + 1}. ${p.name}`);
      console.log(`   Phone: ${p.userId?.mobile || 'N/A'}`);
      console.log(`   BU: ${p.businessUnit?.name || 'N/A'}`);
      console.log(`   Status: ${p.isActive ? 'Active' : 'Inactive'}`);
      console.log(`   Verification: ${p.verificationStatus}`);
      console.log('');
    });
    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
