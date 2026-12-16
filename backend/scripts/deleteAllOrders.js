require('dotenv').config();
const mongoose = require('mongoose');

const Order = require('../src/models/Order');
const Payment = require('../src/models/Payment');
const Delivery = require('../src/models/Delivery');
const WalletTransaction = require('../src/models/WalletTransaction');
const DeliveryGroup = require('../src/models/DeliveryGroup');

async function deleteAllOrders() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');

    // Delete in order of dependencies
    console.log('Deleting orders and related records...\n');

    // 1. Delete deliveries
    const deliveriesDeleted = await Delivery.deleteMany({});
    console.log(`✓ Deleted ${deliveriesDeleted.deletedCount} delivery record(s)`);

    // 2. Delete wallet transactions related to orders
    const transactionsDeleted = await WalletTransaction.deleteMany({
      reason: 'delivery_earned'
    });
    console.log(`✓ Deleted ${transactionsDeleted.deletedCount} wallet transaction(s)`);

    // 3. Delete payments
    const paymentsDeleted = await Payment.deleteMany({});
    console.log(`✓ Deleted ${paymentsDeleted.deletedCount} payment record(s)`);

    // 4. Delete delivery groups
    const groupsDeleted = await DeliveryGroup.deleteMany({});
    console.log(`✓ Deleted ${groupsDeleted.deletedCount} delivery group(s)`);

    // 5. Delete orders (last)
    const ordersDeleted = await Order.deleteMany({});
    console.log(`✓ Deleted ${ordersDeleted.deletedCount} order(s)`);

    console.log('\n═'.repeat(56));
    console.log('✅ All orders and related records deleted successfully!');
    console.log('═'.repeat(56) + '\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

deleteAllOrders();
