/**
 * Script to reset orders (remove from groups) so they can be assigned to partner
 */

require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/Order');
require('../src/models/DeliveryGroup');
require('../src/models/Delivery');
const Order = require('../src/models/Order');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const Delivery = require('../src/models/Delivery');
const { ORDER_STATUS } = require('../src/config/constants');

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

async function resetOrders() {
  try {
    console.log('\n🔄 Resetting orders for new assignment...\n');

    // Get all delivery groups
    const groups = await DeliveryGroup.find();
    console.log(`Found ${groups.length} delivery groups`);

    // Delete all delivery records
    const deletedDeliveries = await Delivery.deleteMany({});
    console.log(`Deleted ${deletedDeliveries.deletedCount} delivery records`);

    // Reset all orders (remove groupId, change status back to confirmed)
    const result = await Order.updateMany(
      { status: ORDER_STATUS.GROUPED },
      { $set: { groupId: null, status: ORDER_STATUS.CONFIRMED } }
    );
    console.log(`Updated ${result.modifiedCount} orders to CONFIRMED status`);

    // Delete all delivery groups
    const deletedGroups = await DeliveryGroup.deleteMany({});
    console.log(`Deleted ${deletedGroups.deletedCount} delivery groups\n`);

    // Verify
    const confirmedOrders = await Order.countDocuments({ status: ORDER_STATUS.CONFIRMED });
    console.log(`✓ Now have ${confirmedOrders} CONFIRMED orders ready for assignment\n`);

    console.log('Ready to assign orders to partner!');

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  resetOrders();
});
