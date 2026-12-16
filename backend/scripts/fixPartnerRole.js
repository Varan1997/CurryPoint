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
    
    // Find all partners
    const partners = await DeliveryPartner.find().populate('userId');
    console.log(`Found ${partners.length} partners\n`);

    for (const partner of partners) {
      if (partner.userId) {
        const oldRole = partner.userId.role;
        
        // Update role to partner if not already
        if (oldRole !== ROLES.PARTNER) {
          partner.userId.role = ROLES.PARTNER;
          await partner.userId.save();
          console.log(`✓ Fixed: ${partner.name}`);
          console.log(`  Old role: ${oldRole}`);
          console.log(`  New role: ${partner.userId.role}`);
          console.log(`  Phone: ${partner.userId.mobile}\n`);
        } else {
          console.log(`✓ Already fixed: ${partner.name}`);
          console.log(`  Role: ${partner.userId.role}\n`);
        }
      }
    }

    await mongoose.connection.close();
    console.log('✓ Done');
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
