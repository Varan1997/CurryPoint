require('dotenv').config();
const mongoose = require('mongoose');
const MenuItem = require('../src/models/MenuItem');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const result = await MenuItem.updateMany(
    { imageUrl: { $ne: null } },
    { $set: { imageUrl: null } }
  );
  console.log('Cleared imageUrl from', result.modifiedCount, 'items');
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
