/**
 * Script to generate random delivery locations for orders
 * Each order gets a unique location within the service area polygon
 */

require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/DeliveryGroup');
require('../src/models/Order');
require('../src/models/ServiceArea');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const Order = require('../src/models/Order');
const ServiceArea = require('../src/models/ServiceArea');

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/raghu';

async function connectDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log('✓ MongoDB connected\n');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

// Generate random point within a bounding box
const generateRandomPoint = (minLat, maxLat, minLng, maxLng) => {
  const lat = minLat + Math.random() * (maxLat - minLat);
  const lng = minLng + Math.random() * (maxLng - minLng);
  return { lat, lng };
};

async function generateLocations() {
  try {
    // Get the service area
    const serviceArea = await ServiceArea.findOne({ isEnabled: true });
    if (!serviceArea) {
      console.error('✗ No service area found');
      process.exit(1);
    }

    console.log(`📍 Service Area: ${serviceArea._id}`);
    console.log(`📌 Type: ${serviceArea.type}\n`);

    // Get bounding box from polygon
    if (serviceArea.type === 'polygon' && serviceArea.polygon?.length > 0) {
      const lats = serviceArea.polygon.map(p => p.lat);
      const lngs = serviceArea.polygon.map(p => p.lng);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      console.log(`Bounding Box:`);
      console.log(`  Lat: ${minLat.toFixed(4)} to ${maxLat.toFixed(4)}`);
      console.log(`  Lng: ${minLng.toFixed(4)} to ${maxLng.toFixed(4)}\n`);

      // Find the latest claimed group
      const group = await DeliveryGroup.findOne({ status: 'claimed' }).sort({ createdAt: -1 });
      if (!group) {
        console.error('✗ No claimed group found');
        process.exit(1);
      }

      console.log(`🗂️  Generating locations for ${group.orderCount} orders...\n`);

      // Update each order with a random location
      let updated = 0;
      for (const orderId of group.orderIds) {
        try {
          const point = generateRandomPoint(minLat, maxLat, minLng, maxLng);
          
          await Order.findByIdAndUpdate(orderId, {
            deliveryLocation: {
              type: 'Point',
              coordinates: [point.lng, point.lat],
              addressLabel: `Delivery Location ${updated + 1}`
            }
          });
          
          updated++;
          console.log(`✓ Order ${updated}: [${point.lng.toFixed(4)}, ${point.lat.toFixed(4)}]`);
        } catch (err) {
          console.error(`✗ Failed to update order: ${err.message}`);
        }
      }

      console.log(`\n✅ Updated ${updated} orders with random delivery locations\n`);
      console.log('📱 Next:');
      console.log('1. Reload partner app (press R in terminal)');
      console.log('2. Go to Map tab');
      console.log('3. See all 18 delivery pins scattered across the service area! 🎯\n');
    } else {
      console.error('✗ Service area is not a polygon type');
      process.exit(1);
    }

  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ Database connection closed');
  }
}

connectDB().then(() => {
  generateLocations();
});
