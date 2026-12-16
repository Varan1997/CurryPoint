require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/User');
require('../src/models/DeliveryPartner');
const User = require('../src/models/User');
const DeliveryPartner = require('../src/models/DeliveryPartner');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const user = await User.findOne({ mobile: '7893858514' });
    console.log('User found:', !!user);
    if (user) {
      console.log('  ID:', user._id);
      console.log('  Role:', user.role);
      console.log('  Mobile:', user.mobile);
      const partner = await DeliveryPartner.findOne({ userId: user._id });
      console.log('Partner found:', !!partner);
      if (partner) {
        console.log('  Name:', partner.name);
        console.log('  Status:', partner.isActive);
      }
    }
    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
