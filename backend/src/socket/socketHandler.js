const { verifyAccessToken } = require('../utils/jwtUtils');
const CallSession = require('../models/CallSession');
const DeliveryPartner = require('../models/DeliveryPartner');
const Customer = require('../models/Customer');
const DeliveryGroup = require('../models/DeliveryGroup');
const Order = require('../models/Order');

// Sockets join rooms by User id, but CallSession stores the Customer profile id.
const customerRoom = async (customerId) => {
  const customer = await Customer.findById(customerId).populate('userId');
  return customer?.userId ? `user_${customer.userId._id}` : null;
};

const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const etaMinutes = (meters) => {
  // conservative city average ~18 km/h + small buffer
  const mins = Math.ceil((meters / 18000) * 60 + 2);
  return Math.max(2, Math.min(mins, 120));
};

/**
 * Socket.IO handler for:
 *   - Authentication
 *   - WebRTC signaling (offer, answer, ICE candidates)
 *   - Call session management
 *   - Live delivery tracking (partner location -> customer)
 */
let ioInstance = null;
const getIO = () => ioInstance;

const initSocket = (io) => {
  ioInstance = io;
  // Authenticate every socket connection
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication required'));

      const decoded = verifyAccessToken(token);
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id} role=${socket.userRole}`);

    // Join a personal room for direct messages
    socket.join(`user_${socket.userId}`);

    // --- Live delivery tracking -----------------------------------------------

    // Customer joins an order tracking room to receive partner location
    socket.on('tracking:join', async ({ orderId }) => {
      try {
        if (!orderId) return;
        const order = await Order.findById(orderId).select('customerId groupId status deliveryLocation');
        if (!order) return;

        // only the owning customer (or admin) can join
        if (socket.userRole === 'customer') {
          const customer = await Customer.findOne({ userId: socket.userId }).select('_id');
          if (!customer || order.customerId.toString() !== customer._id.toString()) return;
        } else if (socket.userRole !== 'admin') {
          return;
        }

        socket.join(`order_${orderId}`);

        // Immediately send last known partner location for this group (if any)
        if (order.groupId) {
          const group = await DeliveryGroup.findById(order.groupId).select('currentLocation');
          const loc = group?.currentLocation;
          if (loc?.lat != null && loc?.lng != null) {
            const coords = order.deliveryLocation?.coordinates;
            const distanceMeters = (coords?.length >= 2)
              ? haversineMeters(loc.lat, loc.lng, coords[1], coords[0])
              : null;
            socket.emit('tracking:location', {
              orderId,
              lat: loc.lat,
              lng: loc.lng,
              updatedAt: loc.updatedAt,
              distanceMeters,
              etaMinutes: distanceMeters != null ? etaMinutes(distanceMeters) : null,
            });
          }
        }
      } catch (err) {
        console.error('[Socket] tracking:join error:', err.message);
      }
    });

    socket.on('tracking:leave', ({ orderId }) => {
      if (orderId) socket.leave(`order_${orderId}`);
    });

    // Partner pushes live GPS location while delivering a group
    socket.on('partner:location', async ({ groupId, lat, lng }) => {
      try {
        if (socket.userRole !== 'partner') return;
        const latitude = Number(lat);
        const longitude = Number(lng);
        if (!groupId || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return;

        const partner = await DeliveryPartner.findOne({ userId: socket.userId }).select('_id activeGroupId');
        if (!partner) return;

        const group = await DeliveryGroup.findOne({
          _id: groupId,
          claimedBy: partner._id,
          status: { $in: ['claimed', 'in_progress'] },
        }).select('_id orderIds');
        if (!group) return;

        const now = new Date();
        await DeliveryGroup.findByIdAndUpdate(group._id, {
          $set: { currentLocation: { lat: latitude, lng: longitude, updatedAt: now } },
        });

        // Fan out to each active order's tracking room with per-order ETA
        const orders = await Order.find({
          _id: { $in: group.orderIds },
          status: { $in: ['confirmed', 'grouped', 'out_for_delivery'] },
        }).select('_id deliveryLocation');

        for (const o of orders) {
          const coords = o.deliveryLocation?.coordinates;
          const distanceMeters = (coords?.length >= 2)
            ? haversineMeters(latitude, longitude, coords[1], coords[0])
            : null;
          io.to(`order_${o._id}`).emit('tracking:location', {
            orderId: o._id.toString(),
            groupId: group._id.toString(),
            lat: latitude,
            lng: longitude,
            updatedAt: now,
            distanceMeters,
            etaMinutes: distanceMeters != null ? etaMinutes(distanceMeters) : null,
          });
        }
      } catch (err) {
        console.error('[Socket] partner:location error:', err.message);
      }
    });

    // --- WebRTC Signaling -----------------------------------------------------

    // Partner sends offer to customer
    socket.on('call:offer', async ({ callSessionId, offer }) => {
      try {
        const session = await CallSession.findById(callSessionId);
        if (!session) return;

        const partner = await DeliveryPartner.findOne({ userId: socket.userId });
        if (!partner || session.partnerId.toString() !== partner._id.toString()) return;

        // Update session status
        session.status = 'active';
        session.startedAt = new Date();
        await session.save();

        // Forward offer to the customer's User-id room (not the Customer profile id)
        const customerRoomId = await customerRoom(session.customerId);
        if (customerRoomId) {
          io.to(customerRoomId).emit('call:offer', {
            callSessionId,
            offer,
            from: 'partner',
          });
        }
      } catch (err) {
        console.error('[Socket] call:offer error:', err.message);
      }
    });

    // Customer sends answer back to partner
    socket.on('call:answer', async ({ callSessionId, answer }) => {
      try {
        const session = await CallSession.findById(callSessionId);
        if (!session) return;

        const customer = await Customer.findOne({ userId: socket.userId });
        if (!customer || session.customerId.toString() !== customer._id.toString()) return;

        // Forward answer to partner's room (via partner's userId)
        const partner = await DeliveryPartner.findById(session.partnerId).populate('userId');
        if (partner) {
          io.to(`user_${partner.userId._id}`).emit('call:answer', {
            callSessionId,
            answer,
          });
        }
      } catch (err) {
        console.error('[Socket] call:answer error:', err.message);
      }
    });

    // ICE candidate exchange (bidirectional)
    socket.on('call:ice-candidate', async ({ callSessionId, candidate }) => {
      try {
        const session = await CallSession.findById(callSessionId);
        if (!session) return;

        const partner = await DeliveryPartner.findById(session.partnerId).populate('userId');
        const customer = await Customer.findById(session.customerId).populate('userId');

        // Forward to the other party
        if (partner && partner.userId._id.toString() === socket.userId) {
          // Partner is sending to customer
          io.to(`user_${customer.userId._id}`).emit('call:ice-candidate', { callSessionId, candidate });
        } else if (customer && customer.userId._id.toString() === socket.userId) {
          // Customer is sending to partner
          io.to(`user_${partner.userId._id}`).emit('call:ice-candidate', { callSessionId, candidate });
        }
      } catch (err) {
        console.error('[Socket] ice-candidate error:', err.message);
      }
    });

    // Customer accepts call
    socket.on('call:accept', async ({ callSessionId }) => {
      try {
        const session = await CallSession.findById(callSessionId);
        if (!session) return;
        const customer = await Customer.findOne({ userId: socket.userId });
        if (!customer || session.customerId.toString() !== customer._id.toString()) return;

        session.status = 'active';
        session.startedAt = session.startedAt || new Date();
        await session.save();

        const partner = await DeliveryPartner.findById(session.partnerId).populate('userId');
        if (partner?.userId?._id) {
          io.to(`user_${partner.userId._id}`).emit('call:accepted', { callSessionId });
        }
      } catch (err) {
        console.error('[Socket] call:accept error:', err.message);
      }
    });

    // Customer rejects call
    socket.on('call:reject', async ({ callSessionId }) => {
      try {
        const session = await CallSession.findById(callSessionId);
        if (!session) return;
        const customer = await Customer.findOne({ userId: socket.userId });
        if (!customer || session.customerId.toString() !== customer._id.toString()) return;

        session.status = 'ended';
        session.endedAt = new Date();
        await session.save();

        const partner = await DeliveryPartner.findById(session.partnerId).populate('userId');
        if (partner?.userId?._id) {
          io.to(`user_${partner.userId._id}`).emit('call:rejected', { callSessionId });
        }
      } catch (err) {
        console.error('[Socket] call:reject error:', err.message);
      }
    });

    // Call ended by either party
    socket.on('call:end', async ({ callSessionId }) => {
      try {
        const session = await CallSession.findByIdAndUpdate(callSessionId, {
          status: 'ended',
          endedAt: new Date(),
        });
        if (!session) return;

        // Notify both parties
        const customerRoomId = await customerRoom(session.customerId);
        if (customerRoomId) io.to(customerRoomId).emit('call:ended', { callSessionId });
        const partner = await DeliveryPartner.findById(session.partnerId).populate('userId');
        if (partner) {
          io.to(`user_${partner.userId._id}`).emit('call:ended', { callSessionId });
        }
      } catch (err) {
        console.error('[Socket] call:end error:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });
};

module.exports = { initSocket, getIO };
