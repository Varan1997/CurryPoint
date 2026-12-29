module.exports = {
  ROLES: {
    ADMIN: 'admin',
    CUSTOMER: 'customer',
    PARTNER: 'partner',
    FOODPOINT_STAFF: 'foodpoint_staff',
  },

  ORDER_STATUS: {
    PENDING_PAYMENT: 'pending_payment',
    CONFIRMED: 'confirmed',
    GROUPED: 'grouped',
    OUT_FOR_DELIVERY: 'out_for_delivery',
    DELIVERED: 'delivered',
    RETURNED: 'returned',
    CANCELLED: 'cancelled',
  },

  GROUP_STATUS: {
    AVAILABLE: 'available',
    CLAIMED: 'claimed',
    COMPLETED: 'completed',
    RETURNED: 'returned',
    RETURNED_AVAILABLE: 'returned_available',
    RETURNED_CLAIMED: 'returned_claimed',
    RETURNED_COMPLETED: 'returned_completed',
  },

  PAYMENT_STATUS: {
    PENDING: 'pending',
    SUCCESS: 'success',
    FAILED: 'failed',
  },

  SCHEDULE_STATUS: {
    DRAFT: 'draft',
    PUBLISHED: 'published',
    OPEN: 'open',
    CLOSED: 'closed',
  },

  AVAILABILITY_RESPONSE: {
    YES: 'yes',
    NO: 'no',
    NO_RESPONSE: 'no_response',
  },

  DELIVERY_CHARGE: 0,
  PARTNER_EARNING_PER_ORDER: 7,

  NOTIFICATION_TYPES: {
    BOOKING_OPEN: 'booking_open',
    BOOKING_CLOSE: 'booking_close',
    PAYMENT_SUCCESS: 'payment_success',
    PAYMENT_FAILED: 'payment_failed',
    ORDER_PLACED: 'order_placed',
    ORDER_CONFIRMED: 'order_confirmed',
    ORDER_CANCELLED: 'order_cancelled',
    ORDER_OUT_FOR_DELIVERY: 'order_out_for_delivery',
    ORDER_DELIVERED: 'order_delivered',
    ORDER_RETURNED: 'order_returned',
    INCOMING_CALL: 'incoming_call',
    GROUP_AVAILABLE: 'group_available',
    GROUP_CLAIMED: 'group_claimed',
    AVAILABILITY_REQUEST: 'availability_request',
    RETURN_REQUEST_SUBMITTED: 'return_request_submitted',
    RETURN_CONFIRMED: 'return_confirmed',
    RETURNED_GROUP_AVAILABLE: 'returned_group_available',
    WALLET_CREDITED: 'wallet_credited',
  },
};
