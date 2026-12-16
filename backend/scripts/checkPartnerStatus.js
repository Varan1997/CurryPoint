require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/User');
require('../src/models/DeliveryPartner');
const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const { ROLES } = require('../src/config/constants');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const user = await User.findOne({ mobile: '7893858514', role: ROLES.PARTNER });
    if (user) {
      const partner = await DeliveryPartner.findOne({ userId: user._id });
      console.log('\nPartner Status:');
      console.log('  ID:', partner._id);
      console.log('  Name:', partner.name);
      console.log('  Phone:', partner.userId?.mobile);
      console.log('  Active:', partner.isActive);
      console.log('  activeGroupId:', partner.activeGroupId);
      console.log('  activeGroupId is null/undefined:', !partner.activeGroupId);
      console.log('');
      
      // Check if activeGroupId exists in DB
      if (partner.activeGroupId) {
        console.log('  WARNING: activeGroupId still set!');
      } else {
        console.log('  ✓ activeGroupId is properly cleared');
      }
    }
    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
