const Delivery = require('../models/Delivery');
const DeliveryPartner = require('../models/DeliveryPartner');
const Wallet = require('../models/Wallet');
const WalletTransaction = require('../models/WalletTransaction');
const { PARTNER_EARNING_PER_ORDER } = require('../config/constants');
const notificationService = require('./notificationService');

/**
 * Credit ₹7 for each delivered order from yesterday that has not yet been credited.
 * Called by a daily cron job at the configured morning time.
 */
const creditDailyEarnings = async () => {
  console.log('[WalletService] Running daily earnings credit...');

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const dateFrom = new Date(yesterday.toISOString().split('T')[0] + 'T00:00:00.000Z');
  const dateTo = new Date(yesterday.toISOString().split('T')[0] + 'T23:59:59.999Z');

  // Find all deliveries from yesterday that have not been credited yet
  const deliveries = await Delivery.find({
    status: 'delivered',
    deliveredAt: { $gte: dateFrom, $lte: dateTo },
  });

  let credited = 0;
  for (const delivery of deliveries) {
    // Check if already credited (idempotency via unique orderId index on WalletTransaction)
    const existing = await WalletTransaction.findOne({ orderId: delivery.orderId });
    if (existing) continue;

    const partner = await DeliveryPartner.findById(delivery.partnerId);
    if (!partner) continue;

    const wallet = await Wallet.findOne({ partnerId: partner._id });
    if (!wallet) continue;

    // Create transaction and update balance atomically
    try {
      await WalletTransaction.create({
        walletId: wallet._id,
        partnerId: partner._id,
        orderId: delivery.orderId,
        amount: PARTNER_EARNING_PER_ORDER,
        type: 'credit',
        description: `Delivery earning for order ${delivery.orderId}`,
        creditedAt: new Date(),
      });

      await Wallet.findByIdAndUpdate(wallet._id, {
        $inc: { balance: PARTNER_EARNING_PER_ORDER },
      });
      await notificationService.sendToPartner(partner, 'WALLET_CREDITED', {
        title: 'Earning credited',
        body: `Rs ${PARTNER_EARNING_PER_ORDER} added to your wallet for a delivered order.`,
        data: { orderId: delivery.orderId.toString() },
      });
      credited++;
    } catch (err) {
      if (err.code === 11000) {
        // Duplicate key — already credited, skip
        continue;
      }
      console.error(`[WalletService] Credit failed for order ${delivery.orderId}:`, err.message);
    }
  }

  console.log(`[WalletService] Credited earnings for ${credited} deliveries.`);
};

module.exports = { creditDailyEarnings };
