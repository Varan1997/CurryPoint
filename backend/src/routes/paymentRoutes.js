const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const paymentController = require('../controllers/paymentController');

// Webhook must receive raw body — handled in app.js before JSON middleware
router.post('/webhook', paymentController.webhook);

router.post('/create', authenticate, authorize('customer'), paymentController.createPaymentOrder);
router.post('/verify', authenticate, authorize('customer'), paymentController.verifyPayment);
router.get('/', authenticate, authorize('admin'), paymentController.listAll);

module.exports = router;
