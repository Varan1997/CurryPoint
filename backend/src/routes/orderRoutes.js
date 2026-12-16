const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const orderController = require('../controllers/orderController');

router.post('/', authenticate, authorize('customer'), orderController.createOrder);
router.get('/my', authenticate, authorize('customer'), orderController.myOrders);
router.get('/:id', authenticate, authorize('customer', 'admin'), orderController.getOrder);
router.get('/', authenticate, authorize('admin'), orderController.listAll);

module.exports = router;
