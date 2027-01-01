const DeliveryGroup = require('../models/DeliveryGroup');
const DeliveryPartner = require('../models/DeliveryPartner');
const PartnerAvailability = require('../models/PartnerAvailability');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const { GROUP_STATUS, ORDER_STATUS, AVAILABILITY_RESPONSE } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');
const notificationService = require('../services/notificationService');

// ─── Partner: View available groups (own BU only) ─────────────────────────────
exports.listAvailable = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found or inactive', 403);

    const groups = await DeliveryGroup.find({
      businessUnit: partner.businessUnit,
      status: { $in: [GROUP_STATUS.AVAILABLE, GROUP_STATUS.RETURNED_AVAILABLE] },
      claimedBy: null,
    })
      .populate('foodPoint')
      .populate('businessUnit')
      .sort({ createdAt: -1 });

    return success(res, groups);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Get their active/claimed group ───────────────────────────────────
exports.getActiveGroup = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found or inactive', 403);

    // Get the partner's active group (claimed or in progress)
    const group = await DeliveryGroup.findOne({
      businessUnit: partner.businessUnit,
      claimedBy: partner._id,
      status: { $in: [GROUP_STATUS.CLAIMED, GROUP_STATUS.IN_PROGRESS] },
    })
      .populate('foodPoint')
      .populate('businessUnit')
      .populate({
        path: 'orderIds',
        populate: [
          { path: 'items.menuItem' },
          { path: 'customerId', select: 'name mobile deliveryLocation' },
        ],
      });

    if (!group) {
      return success(res, null, 'No active group');
    }

    return success(res, group);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Claim a group (atomic) ─────────────────────────────────────────
exports.claimGroup = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found or inactive', 403);

    // Partner can hold only one active group
    if (partner.activeGroupId) {
      return error(res, 'Not possible: you already have an active group. Complete and deliver it first.', 409);
    }

    const groupId = req.params.id;

    // Atomic claim: findOneAndUpdate only if status is available
    const group = await DeliveryGroup.findOneAndUpdate(
      {
        _id: groupId,
        businessUnit: partner.businessUnit,
        status: { $in: [GROUP_STATUS.AVAILABLE, GROUP_STATUS.RETURNED_AVAILABLE] },
        claimedBy: null,
      },
      {
        $set: {
          status: GROUP_STATUS.CLAIMED,
          claimedBy: partner._id,
          claimedAt: new Date(),
        },
      },
      { new: true }
    ).populate('foodPoint').populate('orderIds');

    if (!group) {
      return error(res, 'Group already claimed or not available', 409);
    }

    // Set partner's active group
    await DeliveryPartner.findByIdAndUpdate(partner._id, { activeGroupId: group._id });

    // Update all orders in this group to out_for_delivery
    await Order.updateMany(
      { _id: { $in: group.orderIds } },
      { status: ORDER_STATUS.OUT_FOR_DELIVERY, groupId: group._id }
    );

    await notificationService.sendToPartner(partner, 'GROUP_CLAIMED', {
      title: 'Group claimed',
      body: `You claimed ${group.orderIds.length} order${group.orderIds.length === 1 ? '' : 's'} for delivery.`,
      data: { groupId: group._id.toString() },
    });

    // Let every customer in the group know their order is now on the way
    const claimedOrders = await Order.find({ _id: { $in: group.orderIds } }).select('customerId');
    const customerIds = [...new Set(claimedOrders.map((o) => o.customerId?.toString()).filter(Boolean))];
    const customers = await Customer.find({ _id: { $in: customerIds } });
    for (const customer of customers) {
      await notificationService.sendToCustomer(customer, 'ORDER_OUT_FOR_DELIVERY', {
        title: 'Order is on the way',
        body: 'Your delivery partner has picked up your order.',
        data: { groupId: group._id.toString() },
      });
    }

    return success(res, group, 'Group claimed successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Get group details ────────────────────────────────────────────────
// Partner/Admin: Get group details
exports.getGroup = async (req, res) => {
  try {
    const isAdmin = req.user?.role === 'admin';

    let groupQuery = { _id: req.params.id };
    let partner = null;
    if (!isAdmin) {
      partner = await DeliveryPartner.findOne({ userId: req.user._id });
      if (!partner) return error(res, 'Partner not found', 404);
      groupQuery.businessUnit = partner.businessUnit;
    }

    const group = await DeliveryGroup.findOne(groupQuery)
      .populate('foodPoint')
      .populate('businessUnit')
      .populate('claimedBy')
      .populate({
        path: 'orderIds',
        populate: [
          { path: 'items.menuItem' },
          { path: 'customerId', select: 'name mobile deliveryLocation' },
        ],
      });

    if (!group) return error(res, 'Group not found', 404);

    // Restrict order details to the claiming partner (partners only)
    const claimedById = group.claimedBy?._id?.toString?.() || group.claimedBy?.toString?.();
    if (!isAdmin && claimedById && claimedById !== partner._id.toString()) {
      return error(res, 'Access denied', 403);
    }

    return success(res, group);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// Admin: All groups
exports.listAll = async (req, res) => {
  try {
    const filter = {};
    if (req.query.businessUnit) filter.businessUnit = req.query.businessUnit;
    if (req.query.status) filter.status = req.query.status;

    const groups = await DeliveryGroup.find(filter)
      .populate('businessUnit')
      .populate('claimedBy')
      .populate('foodPoint')
      .sort({ createdAt: -1 });
    return success(res, groups);
  } catch (err) {
    return error(res, err.message, 500);
  }
};
