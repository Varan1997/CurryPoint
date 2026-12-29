const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const orderController = require('../controllers/orderController');

router.post('/', authenticate, authorize('customer'), orderController.createOrder);
router.patch('/:id', authenticate, authorize('customer'), orderController.updateOrder);
router.post('/:id/cancel', authenticate, authorize('customer'), orderController.cancelOrder);
router.post('/:id/confirm-received', authenticate, authorize('customer'), orderController.confirmOrderReceived);
router.get('/my', authenticate, authorize('customer'), orderController.myOrders);
router.get('/:id', authenticate, authorize('customer', 'admin'), orderController.getOrder);
router.get('/', authenticate, authorize('admin'), orderController.listAll);

module.exports = router;
