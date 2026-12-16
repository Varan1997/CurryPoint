require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/Order');
require('../src/models/Customer');
const Order = require('../src/models/Order');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const orders = await Order.find().limit(10);
    console.log(`\nTotal orders: ${await Order.countDocuments()}\n`);
    console.log('Sample orders:');
    orders.forEach((o, i) => {
      console.log(`${i + 1}. Status: ${o.status} | GroupId: ${o.groupId ? 'Yes' : 'No'} | Amount: ₹${o.totalAmount}`);
    });

    const statuses = await Order.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    console.log('\nOrder Status Distribution:');
    statuses.forEach((s) => {
      console.log(`  ${s._id}: ${s.count}`);
    });

    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
