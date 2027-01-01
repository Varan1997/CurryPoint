/**
 * resetAllExceptMenu.js
 * ─────────────────────
 * Wipes ALL operational data from MongoDB EXCEPT Menu and MenuItem collections.
 *
 * Collections cleared:
 *   customers, users (non-admin), deliverypartners, orders, payments,
 *   deliveries, deliverygroups, notifications, bookingschedules,
 *   callsessions, wallets, wallettransactions, expenses,
 *   returnconfirmations, partneravailabilities, auditlogs, appsettings
 *
 * Collections KEPT:
 *   menus, menuitems, businessunits, serviceareas, foodpoints
 */
require('dotenv').config();
const mongoose = require('mongoose');

async function resetAllExceptMenu() {
  console.log('🔌 Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected\n');

  const db = mongoose.connection.db;

  // ---------- collections to WIPE ----------
  const toWipe = [
    'customers',
    'orders',
    'payments',
    'deliveries',
    'deliverygroups',
    'notifications',
    'bookingschedules',
    'callsessions',
    'wallets',
    'wallettransactions',
    'expenses',
    'returnconfirmations',
    'partneravailabilities',
    'auditlogs',
    'deliverypartners',
    'appsettings',
  ];

  // Delete non-admin users (keep admin role accounts)
  try {
    const User = require('../src/models/User');
    const r = await User.deleteMany({ role: { $ne: 'admin' } });
    console.log(`🗑  users (non-admin)       → deleted ${r.deletedCount}`);
  } catch (e) {
    console.warn('   users skipped:', e.message);
  }

  for (const name of toWipe) {
    try {
      const col = db.collection(name);
      const r   = await col.deleteMany({});
      console.log(`🗑  ${name.padEnd(28)} → deleted ${r.deletedCount}`);
    } catch (e) {
      console.warn(`   ${name} skipped: ${e.message}`);
    }
  }

  // ---------- collections KEPT ----------
  const kept = ['menus', 'menuitems', 'businessunits', 'serviceareas', 'foodpoints'];
  console.log('\n✅ Preserved (untouched):');
  for (const name of kept) {
    try {
      const count = await db.collection(name).countDocuments();
      console.log(`   ${name.padEnd(28)} → ${count} documents kept`);
    } catch {}
  }

  console.log('\n🏁 Reset complete — all operational data cleared, menu intact.\n');
  process.exit(0);
}

resetAllExceptMenu().catch((err) => {
  console.error('❌ Reset failed:', err.message);
  process.exit(1);
});
