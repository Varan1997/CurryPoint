const Order = require('../models/Order');
const Delivery = require('../models/Delivery');
const DeliveryGroup = require('../models/DeliveryGroup');
const DeliveryPartner = require('../models/DeliveryPartner');
const ReturnConfirmation = require('../models/ReturnConfirmation');
const Customer = require('../models/Customer');
const BusinessUnit = require('../models/BusinessUnit');
const { ORDER_STATUS, GROUP_STATUS } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');
const notificationService = require('../services/notificationService');

// ─── Admin: Delivery Report (for admin dashboard) ─────────────────────────────
exports.report = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // Total deliveries ever
    const totalDeliveries = await Delivery.countDocuments({ status: 'delivered' });

    // Deliveries this month
    const monthlyDeliveries = await Delivery.countDocuments({
      status: 'delivered',
      deliveredAt: { $gte: startOfMonth, $lt: endOfMonth },
    });

    // Deliveries today
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayDeliveries = await Delivery.countDocuments({
      status: 'delivered',
      deliveredAt: { $gte: startOfDay },
    });

    // Total delivery revenue (delivery charges)
    const deliveryStats = await Order.aggregate([
      {
        $match: {
          status: ORDER_STATUS.DELIVERED,
          deliveryCharge: { $exists: true },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$deliveryCharge' },
          orderCount: { $sum: 1 },
        },
      },
    ]);

    // Deliveries by partner
    const partnerStats = await Delivery.aggregate([
      {
        $match: { status: 'delivered' },
      },
      {
        $group: {
          _id: '$partnerId',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // Deliveries by business unit
    const buStats = await Order.aggregate([
      {
        $match: { status: ORDER_STATUS.DELIVERED },
      },
      {
        $lookup: {
          from: 'deliverygroups',
          localField: 'groupId',
          foreignField: '_id',
          as: 'group',
        },
      },
      { $unwind: { path: '$group', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$group.businessUnit',
          count: { $sum: 1 },
        },
      },
    ]);

    // Populate BU names
    const buNames = await BusinessUnit.find({ _id: { $in: buStats.map(s => s._id) } }).select('name');
    const buMap = Object.fromEntries(buNames.map(b => [b._id.toString(), b.name]));

    const enrichedBuStats = buStats.map(s => ({
      businessUnit: buMap[s._id] || 'Unknown',
      count: s.count,
    }));

    return success(res, {
      totalDeliveries,
      monthlyDeliveries,
      todayDeliveries,
      totalRevenue: deliveryStats[0]?.totalRevenue || 0,
      totalOrders: deliveryStats[0]?.orderCount || 0,
      partnerStats,
      byBusinessUnit: enrichedBuStats,
    });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Mark order delivered ────────────────────────────────────────────
exports.markDelivered = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { gpsLat, gpsLng } = req.body;
    const photoUrl = req.file ? req.file.path : null;

    if (!photoUrl) return error(res, 'Delivery photograph is required', 400);
    if (!gpsLat || !gpsLng) return error(res, 'GPS coordinates are required', 400);

    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found', 403);

    const order = await Order.findById(orderId);
    if (!order) return error(res, 'Order not found', 404);
    if (order.status !== ORDER_STATUS.OUT_FOR_DELIVERY) {
      return error(res, 'Order is not out for delivery', 400);
    }

    // Verify partner owns the group
    const group = await DeliveryGroup.findById(order.groupId);
    if (!group || group.claimedBy.toString() !== partner._id.toString()) {
      return error(res, 'You do not own this order', 403);
    }

    // Idempotency: check no existing delivery record
    const existingDelivery = await Delivery.findOne({ orderId });
    if (existingDelivery && existingDelivery.status === 'delivered') {
      return error(res, 'Order already marked delivered', 409);
    }

    // Create or update delivery proof record
    const delivery = await Delivery.findOneAndUpdate(
      { orderId },
      {
        orderId,
        partnerId: partner._id,
        groupId: group._id,
        status: 'delivered',
        deliveredAt: new Date(),
        proofPhotoUrl: photoUrl,
        gpsLat: parseFloat(gpsLat),
        gpsLng: parseFloat(gpsLng),
      },
      { upsert: true, new: true }
    );

    // Update order status
    await Order.findByIdAndUpdate(orderId, { status: ORDER_STATUS.DELIVERED });

    // Notify customer
    const customer = await Customer.findById(order.customerId);
    if (customer) {
      await notificationService.sendToCustomer(customer, 'ORDER_DELIVERED', {
        title: 'Order Delivered!',
        body: 'Your order has been delivered. Enjoy your meal!',
        data: { orderId: orderId.toString() },
      });
    }

    await notificationService.sendToPartner(partner, 'ORDER_DELIVERED', {
      title: 'Delivery completed',
      body: `Order delivered successfully. Proof and location saved.`,
      data: { orderId: orderId.toString(), groupId: group._id.toString() },
    });

    // Check if all orders in the group are done
    const pendingOrders = await Order.countDocuments({
      groupId: group._id,
      status: ORDER_STATUS.OUT_FOR_DELIVERY,
    });
    if (pendingOrders === 0) {
      await DeliveryGroup.findByIdAndUpdate(group._id, {
        status: GROUP_STATUS.COMPLETED,
        completedAt: new Date(),
      });
      await DeliveryPartner.findByIdAndUpdate(partner._id, { activeGroupId: null });
    }

    return success(res, delivery, 'Order marked as delivered');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Submit return request ───────────────────────────────────────────
exports.submitReturnRequest = async (req, res) => {
  try {
    const { orderIds, reason } = req.body;
    if (!orderIds || orderIds.length === 0) return error(res, 'No order IDs provided', 400);
    if (!reason) return error(res, 'Reason is required', 400);

    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found', 403);

    // Verify all orders belong to the partner's active group and are still out_for_delivery
    for (const orderId of orderIds) {
      const order = await Order.findById(orderId);
      if (!order) return error(res, `Order ${orderId} not found`, 404);
      if (order.status !== ORDER_STATUS.OUT_FOR_DELIVERY) {
        return error(res, `Order ${orderId} is not out for delivery`, 400);
      }
      const group = await DeliveryGroup.findById(order.groupId);
      if (!group || group.claimedBy.toString() !== partner._id.toString()) {
        return error(res, `Order ${orderId} does not belong to your active group`, 403);
      }
    }

    // Mark orders as returned
    await Order.updateMany(
      { _id: { $in: orderIds } },
      { status: ORDER_STATUS.RETURNED }
    );

    // Mark delivery records
    await Delivery.updateMany(
      { orderId: { $in: orderIds } },
      { status: 'returned', returnReason: reason }
    );

    await notificationService.sendToPartner(partner, 'RETURN_REQUEST_SUBMITTED', {
      title: 'Return request submitted',
      body: `${orderIds.length} order${orderIds.length === 1 ? '' : 's'} marked for return. Bring the packages to the Food Point.`,
      data: { orderIds },
    });

    const returnedOrders = await Order.find({ _id: { $in: orderIds } }).select('customerId');
    const returnedCustomerIds = [...new Set(returnedOrders.map((o) => o.customerId?.toString()).filter(Boolean))];
    const affectedCustomers = await Customer.find({ _id: { $in: returnedCustomerIds } });
    for (const customer of affectedCustomers) {
      await notificationService.sendToCustomer(customer, 'ORDER_RETURNED', {
        title: 'Delivery update',
        body: 'Your order could not be delivered. We are arranging a re-delivery.',
        data: { orderIds },
      });
    }

    return success(res, {}, 'Return request submitted. Please bring packages to Food Point.');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Food Point Staff: Confirm return receipt ─────────────────────────────────
exports.confirmReturn = async (req, res) => {
  try {
    const { groupId, orderIds } = req.body;
    const photoUrl = req.file ? req.file.path : null;

    if (!photoUrl) return error(res, 'Return photograph is required', 400);
    if (!orderIds || orderIds.length === 0) return error(res, 'No order IDs provided', 400);

    const group = await DeliveryGroup.findById(groupId);
    if (!group) return error(res, 'Group not found', 404);

    // Create return confirmation record
    const confirmation = await ReturnConfirmation.create({
      groupId,
      returnedOrderIds: orderIds,
      confirmedBy: req.user._id,
      foodPoint: group.foodPoint,
      photoUrl,
      confirmedAt: new Date(),
    });

    // Create a new returned group and publish it
    const returnedGroup = await DeliveryGroup.create({
      businessUnit: group.businessUnit,
      schedule: group.schedule,
      foodPoint: group.foodPoint,
      orderIds,
      orderCount: orderIds.length,
      status: GROUP_STATUS.RETURNED_AVAILABLE,
      isReturnedGroup: true,
      parentGroupId: group._id,
    });

    // Notify all eligible partners in the same BU
    const { DeliveryPartner: DP } = require('../models/DeliveryPartner');
    const partners = await require('../models/DeliveryPartner').find({
      businessUnit: group.businessUnit,
      isActive: true,
    });
    for (const p of partners) {
      await notificationService.sendToPartner(p, 'RETURNED_GROUP_AVAILABLE', {
        title: 'Returned Orders Available',
        body: `${orderIds.length} returned orders are available to claim.`,
        data: { groupId: returnedGroup._id.toString() },
      });
    }

    // Let the partner who submitted the return know it was accepted
    if (group.claimedBy) {
      const claimingPartner = await DeliveryPartner.findById(group.claimedBy);
      if (claimingPartner) {
        await notificationService.sendToPartner(claimingPartner, 'RETURN_CONFIRMED', {
          title: 'Return confirmed',
          body: `${orderIds.length} order${orderIds.length === 1 ? '' : 's'} confirmed as returned by the Food Point.`,
          data: { groupId: returnedGroup._id.toString() },
        });
      }
      await DeliveryPartner.findByIdAndUpdate(group.claimedBy, { activeGroupId: null });
    }

    return success(res, { confirmation, returnedGroup }, 'Return confirmed and group published');
  } catch (err) {
    return error(res, err.message, 500);
  }
};
