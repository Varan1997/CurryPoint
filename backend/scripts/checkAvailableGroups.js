require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/BusinessUnit');
require('../src/models/DeliveryGroup');
require('../src/models/DeliveryPartner');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const { GROUP_STATUS } = require('../src/config/constants');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    const availableGroups = await DeliveryGroup.find({ 
      status: { $in: [GROUP_STATUS.AVAILABLE, GROUP_STATUS.RETURNED_AVAILABLE] }
    }).populate('businessUnit claimedBy');
    
    console.log(`\nAvailable Groups: ${availableGroups.length}\n`);
    
    availableGroups.forEach((g, i) => {
      console.log(`${i + 1}. Group ID: ${g._id}`);
      console.log(`   Status: ${g.status}`);
      console.log(`   Business Unit: ${g.businessUnit?.name || 'Unknown'}`);
      console.log(`   Orders: ${g.orderCount}`);
      console.log(`   Claimed By: ${g.claimedBy ? 'Yes' : 'No'}`);
      console.log('');
    });

    const claimedGroups = await DeliveryGroup.find({ 
      status: GROUP_STATUS.CLAIMED
    }).populate('businessUnit claimedBy');

    console.log(`Claimed Groups: ${claimedGroups.length}\n`);
    claimedGroups.forEach((g, i) => {
      console.log(`${i + 1}. Group ID: ${g._id}`);
      console.log(`   Business Unit: ${g.businessUnit?.name || 'Unknown'}`);
      console.log(`   Orders: ${g.orderCount}`);
      console.log(`   Claimed By: ${g.claimedBy?.name || 'Unknown'}`);
      console.log('');
    });

    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
