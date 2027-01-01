const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Delivery = require('../models/Delivery');
const Expense = require('../models/Expense');
const DeliveryPartner = require('../models/DeliveryPartner');
const WalletTransaction = require('../models/WalletTransaction');
const DeliveryGroup = require('../models/DeliveryGroup');
const { ORDER_STATUS, PAYMENT_STATUS, DELIVERY_CHARGE } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');

// ─── Orders report ─────────────────────────────────────────────────────────────
exports.orders = async (req, res) => {
  try {
    const { from, to, businessUnit } = req.query;
    const filter = {};
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
    if (businessUnit) filter.businessUnit = businessUnit;

    const [total, confirmed, delivered, returned] = await Promise.all([
      Order.countDocuments(filter),
      Order.countDocuments({ ...filter, status: ORDER_STATUS.CONFIRMED }),
      Order.countDocuments({ ...filter, status: ORDER_STATUS.DELIVERED }),
      Order.countDocuments({ ...filter, status: ORDER_STATUS.RETURNED }),
    ]);

    const buWise = await Order.aggregate([
      { $match: filter },
      { $group: { _id: '$businessUnit', count: { $sum: 1 } } },
    ]);

    return success(res, { total, confirmed, delivered, returned, buWise });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Revenue report ────────────────────────────────────────────────────────────
exports.revenue = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = { status: ORDER_STATUS.DELIVERED };
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const result = await Order.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalFoodRevenue: { $sum: '$foodSubtotal' },
          totalDeliveryCharge: { $sum: '$deliveryCharge' },
          totalRevenue: { $sum: '$totalAmount' },
          orderCount: { $sum: 1 },
        },
      },
    ]);

    return success(res, result[0] || { totalFoodRevenue: 0, totalDeliveryCharge: 0, totalRevenue: 0, orderCount: 0 });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Expenses report ───────────────────────────────────────────────────────────
exports.expenses = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (from) filter.date = { $gte: from };
    if (to) filter.date = { ...(filter.date || {}), $lte: to };

    const result = await Expense.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);

    const grandTotal = result.reduce((sum, r) => sum + r.total, 0);
    return success(res, { categories: result, grandTotal });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Profit and Loss report ────────────────────────────────────────────────────
exports.profitLoss = async (req, res) => {
  try {
    const { from, to } = req.query;

    const orderFilter = { status: ORDER_STATUS.DELIVERED };
    if (from || to) orderFilter.createdAt = {};
    if (from) orderFilter.createdAt.$gte = new Date(from);
    if (to) orderFilter.createdAt.$lte = new Date(to);

    const expenseFilter = {};
    if (from) expenseFilter.date = { $gte: from };
    if (to) expenseFilter.date = { ...(expenseFilter.date || {}), $lte: to };

    const [revenueResult, expenses] = await Promise.all([
      Order.aggregate([
        { $match: orderFilter },
        { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' }, deliveryCharges: { $sum: '$deliveryCharge' }, foodRevenue: { $sum: '$foodSubtotal' } } },
      ]),
      Expense.aggregate([
        { $match: expenseFilter },
        { $group: { _id: null, totalExpenses: { $sum: '$amount' } } },
      ]),
    ]);

    const totalRevenue = revenueResult[0]?.totalRevenue || 0;
    const totalExpenses = expenses[0]?.totalExpenses || 0;
    const profit = totalRevenue - totalExpenses;

    return success(res, {
      totalRevenue,
      foodRevenue: revenueResult[0]?.foodRevenue || 0,
      deliveryCharges: revenueResult[0]?.deliveryCharges || 0,
      totalExpenses,
      profit,
      isProfit: profit >= 0,
    });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner report ────────────────────────────────────────────────────────────
// Partner report
exports.partners = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = { status: 'delivered' };
    if (from || to) filter.deliveredAt = {};
    if (from) filter.deliveredAt.$gte = new Date(from);
    if (to) filter.deliveredAt.$lte = new Date(to);

    const partnerStats = await Delivery.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: 'wallettransactions',
          localField: 'orderId',
          foreignField: 'orderId',
          as: 'tx',
        },
      },
      { $addFields: { creditTx: { $first: '$tx' } } },
      {
        $group: {
          _id: '$partnerId',
          deliveredOrders: { $sum: 1 },
          totalEarned: { $sum: { $ifNull: ['$creditTx.amount', 0] } },
        },
      },
      {
        $lookup: {
          from: 'deliverypartners',
          localField: '_id',
          foreignField: '_id',
          as: 'partner',
        },
      },
      { $unwind: '$partner' },
      { $sort: { deliveredOrders: -1 } },
    ]);

    return success(res, partnerStats);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// Add expense
exports.addExpense = async (req, res) => {
  try {
    const expense = await Expense.create({ ...req.body, enteredBy: req.user._id });
    return success(res, expense, 'Expense recorded', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Payments report ───────────────────────────────────────────────────────────
exports.payments = async (req, res) => {
  try {
    const { status, from, to } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const payments = await require('../models/Payment').find(filter)
      .populate('orderId')
      .populate('customerId')
      .sort({ createdAt: -1 });
    return success(res, payments);
  } catch (err) {
    return error(res, err.message, 500);
  }
};
