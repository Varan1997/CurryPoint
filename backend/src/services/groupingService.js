const Order = require('../models/Order');
const DeliveryGroup = require('../models/DeliveryGroup');
const DeliveryPartner = require('../models/DeliveryPartner');
const PartnerAvailability = require('../models/PartnerAvailability');
const { ORDER_STATUS, GROUP_STATUS, AVAILABILITY_RESPONSE } = require('../config/constants');
const { distanceMeters } = require('../utils/geoUtils');
const notificationService = require('./notificationService');

/**
 * Run after a booking schedule closes.
 * Groups confirmed orders by BU and geography, distributes among available partners.
 */
const runGrouping = async (schedule) => {
  console.log(`[Grouping] Starting for schedule ${schedule._id}`);

  // Avoid creating duplicate groups if close is triggered twice
  // (manual close by admin + cron close in the same minute).
  const existingGroups = await DeliveryGroup.countDocuments({
    schedule: schedule._id,
    isReturnedGroup: { $ne: true },
  });
  if (existingGroups > 0) {
    console.log(`[Grouping] Already ${existingGroups} group(s) exist for schedule ${schedule._id}. Skipping.`);
    return { groupsCreated: 0, ordersGrouped: 0, alreadyGrouped: true };
  }

  // 1. Fetch all confirmed, paid orders for this schedule
  const orders = await Order.find({
    schedule: schedule._id,
    status: ORDER_STATUS.CONFIRMED,
  });

  if (orders.length === 0) {
    console.log('[Grouping] No confirmed orders found.');
    return { groupsCreated: 0, ordersGrouped: 0 };
  }

  // 2. Separate by Business Unit
  const ordersByBU = {};
  for (const order of orders) {
    const buId = order.businessUnit.toString();
    if (!ordersByBU[buId]) ordersByBU[buId] = [];
    ordersByBU[buId].push(order);
  }

  // 3. Process each BU independently
  let groupsCreated = 0;
  for (const [buId, buOrders] of Object.entries(ordersByBU)) {
    groupsCreated += await groupOrdersForBU(buId, buOrders, schedule);
  }

  return { groupsCreated, ordersGrouped: orders.length };
};

const groupOrdersForBU = async (buId, orders, schedule) => {
  // Find partners who responded YES for this schedule in this BU
  const availabilities = await PartnerAvailability.find({
    schedule: schedule._id,
    response: AVAILABILITY_RESPONSE.YES,
  }).populate({
    path: 'partnerId',
    match: { businessUnit: buId, isActive: true, activeGroupId: null },
  });

  let availablePartners = availabilities
    .map((a) => a.partnerId)
    .filter(Boolean);

  // When the admin closes manually, partners may not have responded yet.
  // Fall back to every active partner in this BU so all orders are still split.
  if (availablePartners.length === 0) {
    availablePartners = await DeliveryPartner.find({
      businessUnit: buId,
      isActive: true,
      activeGroupId: null,
    });
    console.log(`[Grouping] No YES responses for BU ${buId}; using ${availablePartners.length} active partner(s)`);
  }

  // 4. Geographic clustering
  // Simple k-means-style distribution: sort orders by proximity, split evenly
  const partnerCount = availablePartners.length || 1;
  const groups = splitOrdersGeographically(orders, partnerCount);

  // 5. Create group documents and publish
  for (const groupOrders of groups) {
    const group = await DeliveryGroup.create({
      businessUnit: buId,
      schedule: schedule._id,
      orderIds: groupOrders.map((o) => o._id),
      orderCount: groupOrders.length,
      status: GROUP_STATUS.AVAILABLE,
      deliveryArea: inferDeliveryArea(groupOrders),
    });

    // Update orders to grouped status
    await Order.updateMany(
      { _id: { $in: groupOrders.map((o) => o._id) } },
      { status: ORDER_STATUS.GROUPED, groupId: group._id }
    );
  }

  // 6. Notify all available partners in this BU
  const partners = await DeliveryPartner.find({
    businessUnit: buId,
    isActive: true,
  });

  for (const partner of partners) {
    await notificationService.sendToPartner(partner, 'GROUP_AVAILABLE', {
      title: 'Delivery Groups Available',
      body: 'New delivery groups are ready to claim.',
      data: { businessUnit: buId },
    });
  }

  console.log(`[Grouping] Created ${groups.length} group(s) for BU ${buId}`);
  return groups.length;
};

/**
 * Split orders geographically into n groups.
 * Uses a simple centroid-based approach:
 * 1. Find the centroid of all order locations.
 * 2. Sort orders by angle from centroid (like a clock sweep).
 * 3. Split into n equal segments.
 *
 * This is a reasonable baseline. A more sophisticated algorithm
 * (actual road-distance clustering) can replace this later.
 */
const splitOrdersGeographically = (orders, n) => {
  if (orders.length === 0) return [];
  if (n <= 1) return [orders];

  // Calculate centroid
  const lats = orders.map((o) => o.deliveryLocation.coordinates[1]);
  const lngs = orders.map((o) => o.deliveryLocation.coordinates[0]);
  const cLat = lats.reduce((a, b) => a + b, 0) / lats.length;
  const cLng = lngs.reduce((a, b) => a + b, 0) / lngs.length;

  // Sort by angle from centroid
  const sorted = [...orders].sort((a, b) => {
    const angleA = Math.atan2(
      a.deliveryLocation.coordinates[1] - cLat,
      a.deliveryLocation.coordinates[0] - cLng
    );
    const angleB = Math.atan2(
      b.deliveryLocation.coordinates[1] - cLat,
      b.deliveryLocation.coordinates[0] - cLng
    );
    return angleA - angleB;
  });

  // Distribute evenly — no fixed cap
  const groups = Array.from({ length: n }, () => []);
  sorted.forEach((order, i) => {
    groups[i % n].push(order);
  });

  return groups.filter((g) => g.length > 0);
};

const inferDeliveryArea = (orders) => {
  // Rough label: use the most common address label if available
  const labels = orders.map((o) => o.deliveryLocation.addressLabel).filter(Boolean);
  if (labels.length > 0) return labels[0];
  return 'KPHB Area';
};

module.exports = { runGrouping };
