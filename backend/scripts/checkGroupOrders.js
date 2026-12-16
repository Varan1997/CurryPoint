require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/DeliveryGroup');
require('../src/models/Order');
require('../src/models/Customer');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const Order = require('../src/models/Order');

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    // Find the latest claimed group
    const group = await DeliveryGroup.findOne({ status: 'claimed' }).sort({ createdAt: -1 });
    
    if (!group) {
      console.log('No claimed group found');
      await mongoose.connection.close();
      return;
    }

    console.log(`\nGroup: ${group._id}`);
    console.log(`Orders: ${group.orderCount}\n`);

    // Get all orders in the group
    const orders = await Order.find({ _id: { $in: group.orderIds } }).populate('customerId');
    
    console.log('Order Details:\n');
    orders.forEach((order, i) => {
      const coords = order.deliveryLocation?.coordinates;
      console.log(`${i + 1}. Order ${order._id}`);
      console.log(`   Customer: ${order.customerId?.name || 'N/A'}`);
      console.log(`   Coordinates: ${coords ? `[${coords[0]}, ${coords[1]}]` : 'MISSING!'}`);
      console.log(`   DeliveryLocation: ${order.deliveryLocation?.type || 'N/A'}`);
      console.log('');
    });

    const withCoords = orders.filter(o => o.deliveryLocation?.coordinates?.length === 2).length;
    console.log(`\nSummary: ${withCoords}/${orders.length} orders have coordinates`);
    
    if (withCoords < orders.length) {
      console.log(`\n⚠️  ${orders.length - withCoords} orders MISSING coordinates!`);
    }

    await mongoose.connection.close();
  } catch (e) {
    console.error('Error:', e.message);
  }
})();
