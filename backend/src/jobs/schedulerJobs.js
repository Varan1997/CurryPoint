const cron = require('node-cron');
const BookingSchedule = require('../models/BookingSchedule');
const PartnerAvailability = require('../models/PartnerAvailability');
const DeliveryPartner = require('../models/DeliveryPartner');
const { SCHEDULE_STATUS, AVAILABILITY_RESPONSE, NOTIFICATION_TYPES } = require('../config/constants');
const { runGrouping } = require('../services/groupingService');
const { creditDailyEarnings } = require('../services/walletService');
const notificationService = require('../services/notificationService');

/**
 * Run every minute. Checks schedules and triggers:
 *   - Booking open
 *   - Availability notification (1 hour before operation)
 *   - Booking close + grouping
 */
const startSchedulerJobs = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();

      // Auto-open DRAFT schedules when startTime is reached
      const draftToOpen = await BookingSchedule.find({
        status: SCHEDULE_STATUS.DRAFT,
        startTime: { $lte: now },
      });
      for (const s of draftToOpen) {
        s.status = SCHEDULE_STATUS.OPEN;
        s.hasOpenedOnce = true;
        await s.save();
        console.log(`[Scheduler] Auto-opened DRAFT schedule ${s._id} at start time`);
      }

      // Schedules to open (old system - for PUBLISHED schedules)
      const publishedToOpen = await BookingSchedule.find({
        status: SCHEDULE_STATUS.PUBLISHED,
        startTime: { $lte: now },
      });
      for (const s of publishedToOpen) {
        s.status = SCHEDULE_STATUS.OPEN;
        s.hasOpenedOnce = true;
        await s.save();
        console.log(`[Scheduler] Opened PUBLISHED schedule ${s._id}`);
      }

      // Send availability notification 1 hour before operation
      const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
      const operationSoon = await BookingSchedule.find({
        status: SCHEDULE_STATUS.OPEN,
        operationTime: {
          $gte: now,
          $lte: oneHourFromNow,
        },
      });
      for (const s of operationSoon) {
        await sendAvailabilityNotifications(s);
      }

      // Schedules to close
      const toClose = await BookingSchedule.find({
        status: SCHEDULE_STATUS.OPEN,
        closeTime: { $lte: now },
      });
      for (const s of toClose) {
        s.status = SCHEDULE_STATUS.CLOSED;
        await s.save();
        console.log(`[Scheduler] Closed schedule ${s._id}. Starting grouping...`);
        const grouping = await runGrouping(s);
        const partners = await DeliveryPartner.find({
          businessUnit: s.businessUnit,
          isActive: true,
        });
        for (const partner of partners) {
          await notificationService.sendToPartner(partner, NOTIFICATION_TYPES.BOOKING_CLOSE, {
            title: 'Booking closed',
            body: 'Orders are ready. Check your delivery groups and claim them.',
            data: { scheduleId: s._id.toString(), groupCount: grouping?.groupsCreated || 0 },
          });
        }
      }

      // Auto-delete closed schedules (older than 24 hours)
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const toDelete = await BookingSchedule.find({
        status: SCHEDULE_STATUS.CLOSED,
        closeTime: { $lte: oneDayAgo },
      });
      if (toDelete.length > 0) {
        await BookingSchedule.deleteMany({
          status: SCHEDULE_STATUS.CLOSED,
          closeTime: { $lte: oneDayAgo },
        });
        console.log(`[Scheduler] Deleted ${toDelete.length} old closed schedule(s)`);
      }
    } catch (err) {
      console.error('[Scheduler] Error in cron job:', err.message);
    }
  });

  // Daily wallet credit (default: 7 AM)
  const walletCron = process.env.WALLET_CREDIT_CRON || '0 7 * * *';
  cron.schedule(walletCron, async () => {
    try {
      await creditDailyEarnings();
    } catch (err) {
      console.error('[WalletCron] Error:', err.message);
    }
  });

  console.log('[Scheduler] Cron jobs started.');
};

const sendAvailabilityNotifications = async (schedule) => {
  // Only send once — check if any availability records exist for this schedule
  const existing = await PartnerAvailability.countDocuments({ schedule: schedule._id });
  if (existing > 0) return; // Already sent

  const partners = await DeliveryPartner.find({
    businessUnit: schedule.businessUnit,
    isActive: true,
  });

  for (const partner of partners) {
    await PartnerAvailability.findOneAndUpdate(
      { partnerId: partner._id, schedule: schedule._id },
      { response: AVAILABILITY_RESPONSE.NO_RESPONSE },
      { upsert: true }
    );

    await notificationService.sendToPartner(partner, 'AVAILABILITY_REQUEST', {
      title: 'Are you available today?',
      body: 'Please confirm your availability for today\'s delivery operation.',
      data: { scheduleId: schedule._id.toString() },
    });
  }

  console.log(`[Scheduler] Sent availability notifications for schedule ${schedule._id}`);
};

module.exports = { startSchedulerJobs };
