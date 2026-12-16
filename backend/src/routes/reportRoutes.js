const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const reportController = require('../controllers/reportController');

router.use(authenticate, authorize('admin'));

router.get('/orders', reportController.orders);
router.get('/revenue', reportController.revenue);
router.get('/expenses', reportController.expenses);
router.get('/profit-loss', reportController.profitLoss);
router.get('/partners', reportController.partners);
router.get('/payments', reportController.payments);
router.post('/expenses', reportController.addExpense);

module.exports = router;
