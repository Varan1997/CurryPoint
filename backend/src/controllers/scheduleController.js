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
      .sort({ date: -1 });
    return success(res, schedules);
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
      status: SCHEDULE_STATUS.OPEN,
      startTime: { $lte: now },
      closeTime: { $gte: now },
    };
    
    if (businessUnit) {
      filter.businessUnit = businessUnit;
    }
    
    const schedule = await BookingSchedule.findOne(filter).populate('businessUnit');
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
    
    console.log(`[getToday] Query: date=${today}, businessUnit=${businessUnit}`);
    
    // Query with PRIMARY read preference to avoid stale secondaries
    let schedule = await BookingSchedule.findOne({
      date: today,
      businessUnit,
    })
    .read('primary')
    .populate('businessUnit')
    .lean();
    
    console.log(`[getToday] Raw result:`, schedule ? JSON.stringify({ _id: String(schedule._id), startTime: schedule.startTime, closeTime: schedule.closeTime }) : 'null');
    
    if (!schedule) return success(res, null);
    
    // Check current time and update status dynamically (without saving to DB)
    const now = new Date();
    const startTime = new Date(schedule.startTime);
    const closeTime = new Date(schedule.closeTime);
    
    let computedStatus = schedule.status;
    
    if (now >= startTime && now < closeTime) {
      computedStatus = SCHEDULE_STATUS.OPEN;
    } else if (now >= closeTime) {
      computedStatus = SCHEDULE_STATUS.CLOSED;
    } else if (now < startTime) {
      computedStatus = SCHEDULE_STATUS.DRAFT;
    }
    
    schedule.status = computedStatus;
    
    console.log(`[getToday] Response:`, JSON.stringify({ _id: String(schedule._id), startTime: schedule.startTime, closeTime: schedule.closeTime, status: schedule.status }));
    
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
