require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/Customer');
const Customer = require('../src/models/Customer');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const customers = await Customer.find({ mobile: { $regex: '^900000' } });
    console.log(`Total test customers: ${customers.length}`);
    customers.forEach((c, i) => {
      console.log(`${i + 1}. ${c.name} - ${c.mobile}`);
    });
    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
