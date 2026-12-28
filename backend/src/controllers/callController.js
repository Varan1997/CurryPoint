const CallSession = require('../models/CallSession');
const DeliveryPartner = require('../models/DeliveryPartner');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const DeliveryGroup = require('../models/DeliveryGroup');
const { ORDER_STATUS } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');
const notificationService = require('../services/notificationService');
const { getIO } = require('../socket/socketHandler');

// ─── Partner: Initiate call ────────────────────────────────────────────────────
exports.initiateCall = async (req, res) => {
  try {
    const { orderId } = req.body;
    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found', 403);

    const order = await Order.findById(orderId);
    if (!order) return error(res, 'Order not found', 404);
    if (order.status !== ORDER_STATUS.OUT_FOR_DELIVERY) {
      return error(res, 'Cannot call for a completed or unassigned order', 400);
    }

    // Verify partner owns this group
    const group = await DeliveryGroup.findById(order.groupId);
    if (!group || group.claimedBy.toString() !== partner._id.toString()) {
      return error(res, 'You do not own this order', 403);
    }

    const customer = await Customer.findById(order.customerId);
    if (!customer) return error(res, 'Customer not found', 404);

    // Create call session
    const callSession = await CallSession.create({
      partnerId: partner._id,
      customerId: customer._id,
      orderId,
      status: 'initiated',
    });

    // Notify customer of incoming call via push — no phone number exposed
    // Signal the customer's live app immediately (no phone number exposed)
    const customerUser = await Customer.findById(customer._id).populate('userId');
    const io = getIO();
    if (io && customerUser?.userId?._id) {
      io.to(`user_${customerUser.userId._id}`).emit('call:incoming', {
        callSessionId: callSession._id.toString(),
        orderId: orderId.toString(),
        partnerName: partner.name || 'Delivery partner',
      });
    }

    await notificationService.sendToCustomer(customer, 'INCOMING_CALL', {
      title: 'Incoming Call',
      body: 'Your delivery partner is calling you.',
      data: {
        callSessionId: callSession._id.toString(),
        orderId: orderId.toString(),
      },
    });

    // Return call session ID — WebRTC signaling happens over Socket.IO
    return success(res, { callSessionId: callSession._id }, 'Call initiated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── End call ─────────────────────────────────────────────────────────────────
exports.endCall = async (req, res) => {
  try {
    const session = await CallSession.findById(req.params.id);
    if (!session) return error(res, 'Call session not found', 404);

    session.status = 'ended';
    session.endedAt = new Date();
    await session.save();

    return success(res, session, 'Call ended');
  } catch (err) {
    return error(res, err.message, 500);
  }
};
