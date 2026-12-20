const { verifyAccessToken } = require('../utils/jwtUtils');
const CallSession = require('../models/CallSession');
const DeliveryPartner = require('../models/DeliveryPartner');
const Customer = require('../models/Customer');
const DeliveryGroup = require('../models/DeliveryGroup');

// Sockets join rooms by User id, but CallSession stores the Customer profile id.
const customerRoom = async (customerId) => {
  const customer = await Customer.findById(customerId).populate('userId');
  return customer?.userId ? `user_${customer.userId._id}` : null;
};

/**
 * Socket.IO handler for:
 *   - Authentication
 *   - WebRTC signaling (offer, answer, ICE candidates)
 *   - Call session management
 */
const initSocket = (io) => {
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

    // ── WebRTC Signaling ──────────────────────────────────────────────────────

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

module.exports = { initSocket };
