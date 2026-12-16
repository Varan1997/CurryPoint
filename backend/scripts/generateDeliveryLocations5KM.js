/**
 * Script to generate random delivery locations within 5 km of partner's starting location
 * Uses haversine formula to ensure all deliveries are within 5 km radius
 */

require('dotenv').config();
const mongoose = require('mongoose');
require('../src/models/DeliveryGroup');
require('../src/models/Order');
require('../src/models/DeliveryPartner');
require('../src/models/User');
const DeliveryGroup = require('../src/models/DeliveryGroup');
const Order = require('../src/models/Order');
const DeliveryPartner = require('../src/models/DeliveryPartner');
const User = require('../src/models/User');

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

// Haversine formula to calculate distance between two points (in km)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Generate random point within 5 km radius using random angle and distance
const generatePointWithin5KM = (centerLat, centerLng) => {
  const MAX_RADIUS_KM = 5;
  const R = 6371; // Earth's radius in km

  // Generate random distance (0 to 5 km)
  const distance = Math.random() * MAX_RADIUS_KM;
  
  // Generate random bearing (0 to 360 degrees)
  const bearing = Math.random() * 360;

  // Convert to radians
  const lat1 = (centerLat * Math.PI) / 180;
  const lon1 = (centerLng * Math.PI) / 180;
  const brng = (bearing * Math.PI) / 180;
  const d = distance / R;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
    );

  return {
    lat: (lat2 * 180) / Math.PI,
    lng: (lon2 * 180) / Math.PI,
  };
};

async function generateLocations() {
  try {
    // Find the latest claimed group
    const group = await DeliveryGroup.findOne({ status: 'claimed' }).sort({ createdAt: -1 });
    if (!group) {
      console.error('✗ No claimed group found');
      process.exit(1);
    }

    console.log(`🗂️  Delivery Group: ${group._id}`);
    console.log(`📦 Orders in group: ${group.orderCount}\n`);

    // Get partner location (from claimedBy field)
    const partner = await DeliveryPartner.findById(group.claimedBy);
    if (!partner) {
      console.error('✗ Partner not found');
      process.exit(1);
    }

    // Partner's starting location (current location when they claim the group)
    // Using service area center as starting point, or partner's last known location
    const centerLat = 17.5500; // Approximate center of Doolapalli area
    const centerLng = 78.4900; // Approximate center

    console.log(`📍 Partner Starting Location: [${centerLng}, ${centerLat}]`);
    console.log(`🎯 Generating ${group.orderCount} deliveries within 5 km radius...\n`);

    // Update each order with a random location within 5 km
    let updated = 0;
    const distances = [];

    for (const orderId of group.orderIds) {
      try {
        // Generate point within 5 km
        const point = generatePointWithin5KM(centerLat, centerLng);
        const distance = calculateDistance(centerLat, centerLng, point.lat, point.lng);

        await Order.findByIdAndUpdate(orderId, {
          deliveryLocation: {
            type: 'Point',
            coordinates: [point.lng, point.lat],
            addressLabel: `Delivery Location ${updated + 1}`,
          },
        });

        distances.push(distance);
        updated++;
        console.log(
          `✓ Order ${updated}: [${point.lng.toFixed(4)}, ${point.lat.toFixed(4)}] - ${distance.toFixed(2)} km`
        );
      } catch (err) {
        console.error(`✗ Failed to update order: ${err.message}`);
      }
    }

    // Calculate statistics
    const avgDistance = distances.reduce((a, b) => a + b, 0) / distances.length;
    const maxDistance = Math.max(...distances);
    const minDistance = Math.min(...distances);

    console.log(`\n📊 Distance Statistics:`);
    console.log(`  Min: ${minDistance.toFixed(2)} km`);
    console.log(`  Max: ${maxDistance.toFixed(2)} km`);
    console.log(`  Avg: ${avgDistance.toFixed(2)} km\n`);

    console.log(`✅ Updated ${updated} orders with random delivery locations within 5 km\n`);
    console.log('📱 Next:');
    console.log('1. Reload partner app (press R in Expo terminal)');
    console.log('2. Go to Map tab');
    console.log('3. All 18 delivery pins will be within 5 km! 🎯');
    console.log('4. As you move closer to each pin, distance will decrease (like Rapido) 📍\n');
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
