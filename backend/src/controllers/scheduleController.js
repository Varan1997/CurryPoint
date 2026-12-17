const BookingSchedule = require('../models/BookingSchedule');
const DeliveryPartner = require('../models/DeliveryPartner');
const { SCHEDULE_STATUS, NOTIFICATION_TYPES } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');
const { runGrouping } = require('../services/groupingService');
const notificationService = require('../services/notificationService');

exports.create = async (req, res) => {
  try {
    const { date, startTime, closeTime, operationTime, businessUnit } = req.body;

    if (new Date(closeTime) <= new Date(startTime)) {
      return error(res, 'closeTime must be after startTime', 400);
    }

    const schedule = await BookingSchedule.create({
      date,
      startTime: new Date(startTime),
      closeTime: new Date(closeTime),
      operationTime: new Date(operationTime),
      businessUnit,
      createdBy: req.user._id,
      status: SCHEDULE_STATUS.DRAFT,
    });
    return success(res, schedule, 'Schedule created', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.list = async (req, res) => {
  try {
    const schedules = await BookingSchedule.find()
      .populate('businessUnit')
      .sort({ date: -1, startTime: -1 });

    // Keep statuses in sync with time so admin always sees real state.
    const now = new Date();
    const result = [];
    for (const s of schedules) {
      let computed = SCHEDULE_STATUS.DRAFT;
      if (now >= new Date(s.closeTime)) computed = SCHEDULE_STATUS.CLOSED;
      else if (now >= new Date(s.startTime)) computed = SCHEDULE_STATUS.OPEN;

      if (s.status !== computed) {
        s.status = computed;
        if (computed === SCHEDULE_STATUS.OPEN) s.hasOpenedOnce = true;
        await s.save();
      }
      result.push(s);
    }

    return success(res, result);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.publish = async (req, res) => {
  try {
    const schedule = await BookingSchedule.findById(req.params.id);
    if (!schedule) return error(res, 'Schedule not found', 404);
    if (schedule.status !== SCHEDULE_STATUS.DRAFT) {
      return error(res, 'Only draft schedules can be published', 400);
    }
    schedule.status = SCHEDULE_STATUS.PUBLISHED;
    await schedule.save();
    return success(res, schedule, 'Schedule published');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.getActive = async (req, res) => {
  try {
    const now = new Date();
    const businessUnit = req.query.businessUnit;

    const filter = {
      startTime: { $lte: now },
      closeTime: { $gt: now },
      status: { $ne: SCHEDULE_STATUS.CLOSED },
    };
    if (businessUnit) filter.businessUnit = businessUnit;

    const schedule = await BookingSchedule.findOne(filter).sort({ startTime: -1 }).populate('businessUnit');
    if (schedule && schedule.status !== SCHEDULE_STATUS.OPEN) {
      schedule.status = SCHEDULE_STATUS.OPEN;
      schedule.hasOpenedOnce = true;
      await schedule.save();
    }
    return success(res, schedule);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.getToday = async (req, res) => {
  try {
    const businessUnit = req.query.businessUnit;
    if (!businessUnit) return error(res, 'Business unit is required', 400);

    const today = new Date().toISOString().split('T')[0];

    // Query with PRIMARY read preference to avoid stale secondaries
    const schedule = await BookingSchedule.findOne({
      date: today,
      businessUnit,
    })
      .read('primary')
      .populate('businessUnit');

    if (!schedule) return success(res, null);

    // Compute status from time: DRAFT (before start) -> OPEN (window) -> CLOSED (after close)
    const now = new Date();
    const startTime = new Date(schedule.startTime);
    const closeTime = new Date(schedule.closeTime);

    let computedStatus = SCHEDULE_STATUS.DRAFT;
    if (now >= closeTime) {
      computedStatus = SCHEDULE_STATUS.CLOSED;
    } else if (now >= startTime) {
      computedStatus = SCHEDULE_STATUS.OPEN;
    }

    const statusChanged = schedule.status !== computedStatus;
    if (statusChanged) {
      schedule.status = computedStatus;
      if (computedStatus === SCHEDULE_STATUS.OPEN) schedule.hasOpenedOnce = true;
      await schedule.save();

      // If we crossed into CLOSED outside the cron tick, trigger grouping once.
      if (computedStatus === SCHEDULE_STATUS.CLOSED) {
        try {
          const grouping = await runGrouping(schedule);
          const partners = await DeliveryPartner.find({ businessUnit: schedule.businessUnit, isActive: true });
          for (const partner of partners) {
            await notificationService.sendToPartner(partner, NOTIFICATION_TYPES.BOOKING_CLOSE, {
              title: 'Booking closed',
              body: 'Orders are ready. Check your delivery groups and claim them.',
              data: { scheduleId: schedule._id.toString(), groupCount: grouping?.groupsCreated || 0 },
            });
          }
        } catch (sideErr) {
          console.error('[getToday] Close side-effects failed:', sideErr.message);
        }
      }
    }

    return success(res, schedule);
  } catch (err) {
    console.error(`[getToday] Error:`, err.message);
    return error(res, err.message, 500);
  }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { startTime, closeTime, operationTime } = req.body;
    
    const schedule = await BookingSchedule.findById(id);
    if (!schedule) return error(res, 'Schedule not found', 404);
    
    // Can only edit times if NOT yet opened (hasOpenedOnce = false)
    if (schedule.hasOpenedOnce) {
      return error(res, 'Cannot edit times after schedule has been opened', 400);
    }
    
    // Validate times
    if (new Date(closeTime) <= new Date(startTime)) {
      return error(res, 'closeTime must be after startTime', 400);
    }
    
    schedule.startTime = new Date(startTime);
    schedule.closeTime = new Date(closeTime);
    schedule.operationTime = new Date(operationTime);
    await schedule.save();
    
    return success(res, schedule, 'Schedule updated successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.close = async (req, res) => {
  try {
    const schedule = await BookingSchedule.findById(req.params.id);
    if (!schedule) return error(res, 'Schedule not found', 404);
    if (schedule.status !== SCHEDULE_STATUS.OPEN) {
      return error(res, 'Only OPEN schedules can be closed', 400);
    }
    // Manual close acts like the scheduled close time: use the actual close moment
    // so customers cannot book afterwards and grouping uses the real cut-off.
    schedule.status = SCHEDULE_STATUS.CLOSED;
    schedule.closeTime = new Date();
    await schedule.save();

    // Split the booked orders among delivery partners right away.
    let grouping = null;
    try {
      grouping = await runGrouping(schedule);
    } catch (groupErr) {
      console.error('[Schedule] Grouping after manual close failed:', groupErr.message);
    }

    // Inform partners on their mobile that booking is closed and groups are ready.
    try {
      const partners = await DeliveryPartner.find({
        businessUnit: schedule.businessUnit,
        isActive: true,
      });
      for (const partner of partners) {
        await notificationService.sendToPartner(partner, NOTIFICATION_TYPES.BOOKING_CLOSE, {
          title: 'Booking closed',
          body: 'Orders are ready. Check your delivery groups and claim them.',
          data: { scheduleId: schedule._id.toString(), groupCount: grouping?.groupsCreated || 0 },
        });
      }
      console.log(`[Schedule] Booking-close notification sent to ${partners.length} partner(s)`);
    } catch (notifyErr) {
      console.error('[Schedule] Partner close notification failed:', notifyErr.message);
    }

    return success(res, { ...schedule.toObject(), grouping }, 'Schedule closed and orders divided among partners');
  } catch (err) {
    return error(res, err.message, 500);
  }
};
