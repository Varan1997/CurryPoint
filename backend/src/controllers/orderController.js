const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Delivery = require('../models/Delivery');
const DeliveryGroup = require('../models/DeliveryGroup');
const DeliveryPartner = require('../models/DeliveryPartner');
const Customer = require('../models/Customer');
const BookingSchedule = require('../models/BookingSchedule');
const MenuItem = require('../models/MenuItem');
const { SCHEDULE_STATUS, ORDER_STATUS, GROUP_STATUS, DELIVERY_CHARGE, PAYMENT_STATUS } = require('../config/constants');
const { isPointInRadius, isPointInPolygon } = require('../utils/geoUtils');
const ServiceArea = require('../models/ServiceArea');
const { success, error } = require('../utils/apiResponse');
const notificationService = require('../services/notificationService');

// ─── Customer: Create order (before payment) ──────────────────────────────────
exports.createOrder = async (req, res) => {
  try {
    const { items, latitude, longitude, useRegisteredLocation, addressId } = req.body;

    // Find customer
    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Customer profile not found', 404);

    // Determine delivery location and BU
    let deliveryLat, deliveryLng, businessUnit, addressLabel;

    if (addressId) {
      const addr = (customer.addresses || []).id(addressId);
      if (!addr) return error(res, 'Selected address not found', 404);
      const coords = addr.location?.coordinates || [];
      if (coords.length !== 2) return error(res, 'Selected address has no location', 400);
      [deliveryLng, deliveryLat] = coords;
      businessUnit = addr.businessUnit || customer.registeredBU;
      if (!businessUnit) return error(res, 'Selected address is not in a service area', 400);
      addressLabel = [addr.label, addr.houseNumber, addr.addressLine].filter(Boolean).join(' - ');
    } else if (useRegisteredLocation) {
      if (!customer.isEligible || !customer.registeredBU) {
        return error(res, 'Your registered location is not in a service area', 400);
      }
      [deliveryLng, deliveryLat] = customer.registeredLocation.coordinates;
      businessUnit = customer.registeredBU;
      addressLabel = [customer.houseNumber, customer.addressLine].filter(Boolean).join(', ') || customer.formattedAddress || 'Saved address';
    } else {
      if (!latitude || !longitude) return error(res, 'GPS coordinates are required', 400);
      deliveryLat = parseFloat(latitude);
      deliveryLng = parseFloat(longitude);

      const areas = await ServiceArea.find({ isEnabled: true }).populate('businessUnit');
      let matchedBU = null;
      for (const area of areas) {
        if (!area.businessUnit?.isEnabled) continue;
        if (area.type === 'radius' && area.center && area.radiusMeters) {
          const [aLng, aLat] = area.center.coordinates;
          if (isPointInRadius(deliveryLat, deliveryLng, aLat, aLng, area.radiusMeters)) {
            matchedBU = area.businessUnit._id;
            break;
          }
        } else if (area.type === 'polygon' && area.polygon.length > 0) {
          if (isPointInPolygon(deliveryLat, deliveryLng, area.polygon)) {
            matchedBU = area.businessUnit._id;
            break;
          }
        }
      }
      if (!matchedBU) return error(res, 'Your current location is not in a service area', 400);
      businessUnit = matchedBU;
      addressLabel = 'Current location';
    }

    // Verify booking window is open (time-driven; tolerate stale status)
    const now = new Date();
    const schedule = await BookingSchedule.findOne({
      businessUnit,
      startTime: { $lte: now },
      closeTime: { $gte: now },
      status: { $ne: SCHEDULE_STATUS.CLOSED },
    });
    if (!schedule) return error(res, 'No active booking window for this area', 400);
    if (schedule.status !== SCHEDULE_STATUS.OPEN) {
      schedule.status = SCHEDULE_STATUS.OPEN;
      schedule.hasOpenedOnce = true;
      await schedule.save();
    }

    // Calculate totals
    if (!items || items.length === 0) return error(res, 'No items in cart', 400);
    let foodSubtotal = 0;
    const orderItems = [];
    for (const cartItem of items) {
      const menuItem = await MenuItem.findById(cartItem.menuItemId);
      if (!menuItem || !menuItem.isAvailable) {
        return error(res, `Item ${cartItem.menuItemId} is not available`, 400);
      }
      const lineTotal = menuItem.sellingPrice * cartItem.quantity;
      foodSubtotal += lineTotal;
      orderItems.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        quantity: cartItem.quantity,
        price: menuItem.sellingPrice,
        isVeg: menuItem.isVeg,
      });
    }
    const totalAmount = foodSubtotal + DELIVERY_CHARGE;

    const order = await Order.create({
      customerId: customer._id,
      businessUnit,
      schedule: schedule._id,
      items: orderItems,
      deliveryLocation: { type: 'Point', coordinates: [deliveryLng, deliveryLat], addressLabel: addressLabel || '' },
      foodSubtotal,
      deliveryCharge: DELIVERY_CHARGE,
      totalAmount,
      status: ORDER_STATUS.PENDING_PAYMENT,
    });

    await notificationService.sendToCustomer(customer, 'ORDER_PLACED', {
      title: 'Order placed',
      body: `Your order of Rs ${totalAmount} has been placed. Complete payment to confirm it.`,
      data: { orderId: order._id.toString() },
    });

    return success(res, { order, totalAmount }, 'Order created. Proceed to payment.', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Customer: My orders ───────────────────────────────────────────────────────
exports.myOrders = async (req, res) => {
  try {
    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Customer not found', 404);

    const orders = await Order.find({ customerId: customer._id })
      .populate('items.menuItem')
      .populate('businessUnit')
      .sort({ createdAt: -1 });
    return success(res, orders);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Shared: validate & price cart items ───────────────────────────────────────
const buildOrderItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    return { err: 'No items in order' };
  }
  let foodSubtotal = 0;
  const orderItems = [];
  for (const cartItem of items) {
    const qty = Number(cartItem?.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { err: 'Invalid item quantity' };
    }
    const menuItem = await MenuItem.findById(cartItem.menuItemId);
    if (!menuItem || !menuItem.isAvailable) {
      return { err: `Item ${cartItem.menuItemId} is not available` };
    }
    foodSubtotal += menuItem.sellingPrice * qty;
    orderItems.push({
      menuItem: menuItem._id,
      name: menuItem.name,
      quantity: qty,
      price: menuItem.sellingPrice,
      isVeg: menuItem.isVeg,
    });
  }
  return { orderItems, foodSubtotal, totalAmount: foodSubtotal + DELIVERY_CHARGE };
};

const findOwnedOrder = async (req, res) => {
  const customer = await Customer.findOne({ userId: req.user._id });
  if (!customer) return { err: error(res, 'Customer not found', 404) };
  const order = await Order.findById(req.params.id);
  if (!order) return { err: error(res, 'Order not found', 404) };
  if (order.customerId.toString() !== customer._id.toString()) {
    return { err: error(res, 'Access denied', 403) };
  }
  return { customer, order };
};

// ─── Customer: Edit order (only before payment) ────────────────────────────────
exports.updateOrder = async (req, res) => {
  try {
    const { order, err } = await findOwnedOrder(req, res);
    if (err) return err;
    if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
      return error(res, 'Order can only be edited before payment', 400);
    }

    const priced = await buildOrderItems(req.body?.items);
    if (priced.err) return error(res, priced.err, 400);

    // Any pending/failed gateway order for the old amount is now stale.
    const Payment = require('../models/Payment');
    await Payment.deleteMany({ orderId: order._id, status: { $ne: PAYMENT_STATUS.SUCCESS } });

    order.items = priced.orderItems;
    order.foodSubtotal = priced.foodSubtotal;
    order.deliveryCharge = DELIVERY_CHARGE;
    order.totalAmount = priced.totalAmount;
    await order.save();

    return success(res, order, 'Order updated. Proceed to payment.');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Customer: Cancel order (before dispatch) ──────────────────────────────────
exports.cancelOrder = async (req, res) => {
  try {
    const { customer, order, err } = await findOwnedOrder(req, res);
    if (err) return err;
    if (![ORDER_STATUS.PENDING_PAYMENT, ORDER_STATUS.CONFIRMED].includes(order.status)) {
      return error(res, 'Order can no longer be cancelled once preparation or delivery has started', 400);
    }

    const wasPaid = order.status === ORDER_STATUS.CONFIRMED;
    order.status = ORDER_STATUS.CANCELLED;
    await order.save();

    // Invalidate stale unpaid payment attempts so they cannot confirm a cancelled order.
    const Payment = require('../models/Payment');
    await Payment.deleteMany({ orderId: order._id, status: { $ne: PAYMENT_STATUS.SUCCESS } });

    await notificationService.sendToCustomer(customer, 'ORDER_CANCELLED', {
      title: 'Order cancelled',
      body: wasPaid
        ? 'Your order was cancelled. Contact support for refund assistance.'
        : 'Your unpaid order has been cancelled.',
      data: { orderId: order._id.toString() },
    });

    return success(res, order, 'Order cancelled');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Customer: Confirm receipt ("Taken") — the ONLY way to mark delivered ─────
exports.confirmOrderReceived = async (req, res) => {
  try {
    const { customer, order, err } = await findOwnedOrder(req, res);
    if (err) return err;

    if (order.status === ORDER_STATUS.DELIVERED) {
      return success(res, order, 'Order already marked delivered');
    }
    if (order.status !== ORDER_STATUS.OUT_FOR_DELIVERY) {
      return error(res, 'Order is not out for delivery yet', 400);
    }

    const group = order.groupId ? await DeliveryGroup.findById(order.groupId) : null;
    const partnerId = group?.claimedBy || null;

    // Delivery record drives partner wallet credit; create/update without duplicating.
    if (partnerId) {
      await Delivery.findOneAndUpdate(
        { orderId: order._id },
        {
          orderId: order._id,
          partnerId,
          groupId: group._id,
          status: 'delivered',
          deliveredAt: new Date(),
          confirmedByCustomer: true,
        },
        { upsert: true, new: true }
      );
    }

    order.status = ORDER_STATUS.DELIVERED;
    await order.save();

    await notificationService.sendToCustomer(customer, 'ORDER_DELIVERED', {
      title: 'Order delivered!',
      body: 'Thanks for confirming receipt. Enjoy your meal!',
      data: { orderId: order._id.toString() },
    });

    if (partnerId) {
      const partner = await DeliveryPartner.findById(partnerId);
      if (partner) {
        await notificationService.sendToPartner(partner, 'ORDER_DELIVERED', {
          title: 'Customer confirmed receipt',
          body: `Order #${String(order._id).slice(-8).toUpperCase()} marked delivered by the customer.`,
          data: { orderId: order._id.toString(), groupId: group._id.toString() },
        });
      }
    }

    // Complete the group only when all its orders are confirmed by customers.
    if (group) {
      const remaining = await Order.countDocuments({
        groupId: group._id,
        status: ORDER_STATUS.OUT_FOR_DELIVERY,
      });
      if (remaining === 0) {
        await DeliveryGroup.findByIdAndUpdate(group._id, {
          status: GROUP_STATUS.COMPLETED,
          completedAt: new Date(),
        });
        if (partnerId) {
          await DeliveryPartner.findByIdAndUpdate(partnerId, { activeGroupId: null });
        }
      }
    }

    return success(res, order, 'Order marked as delivered');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Customer/Admin: Get order by ID ──────────────────────────────────────────
exports.getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('items.menuItem')
      .populate('businessUnit')
      .populate('paymentId')
      .populate('groupId', 'status currentLocation claimedAt');

    if (!order) return error(res, 'Order not found', 404);

    // Customers can only see their own orders
    if (req.user.role === 'customer') {
      const customer = await Customer.findOne({ userId: req.user._id });
      if (!customer || order.customerId.toString() !== customer._id.toString()) {
        return error(res, 'Access denied', 403);
      }
    }
    
    // Add lat/lng to businessUnit response if not present
    const orderData = order.toObject();

    // Expose partner live location (coords only) for active delivery tracking
    if (orderData.groupId?.currentLocation?.lat != null) {
      orderData.partnerLocation = {
        lat: orderData.groupId.currentLocation.lat,
        lng: orderData.groupId.currentLocation.lng,
        updatedAt: orderData.groupId.currentLocation.updatedAt,
      };
    }
    if (orderData.businessUnit && !orderData.businessUnit.lat && !orderData.businessUnit.lng) {
      // Try to get coordinates from serviceArea
      const ServiceArea = require('../models/ServiceArea');
      const serviceArea = await ServiceArea.findOne({ businessUnit: order.businessUnit });
      if (serviceArea?.center?.coordinates?.length >= 2) {
        orderData.businessUnit.lat = serviceArea.center.coordinates[1];
        orderData.businessUnit.lng = serviceArea.center.coordinates[0];
      }
    }
    
    return success(res, orderData);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: All orders ─────────────────────────────────────────────────────────
exports.listAll = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.businessUnit) filter.businessUnit = req.query.businessUnit;
    if (req.query.schedule) filter.schedule = req.query.schedule;

    const orders = await Order.find(filter)
      .populate('customerId')
      .populate('businessUnit')
      .sort({ createdAt: -1 });
    return success(res, orders);
  } catch (err) {
    return error(res, err.message, 500);
  }
};
