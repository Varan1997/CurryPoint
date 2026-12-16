const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const scheduleController = require('../controllers/scheduleController');

router.get('/active', authenticate, authorize('customer', 'partner'), scheduleController.getActive);
router.get('/today', scheduleController.getToday); // Public endpoint for customers to check booking window
router.post('/', authenticate, authorize('admin'), scheduleController.create);
router.get('/', authenticate, authorize('admin'), scheduleController.list);
router.put('/:id', authenticate, authorize('admin'), scheduleController.update);
router.put('/:id/close', authenticate, authorize('admin'), scheduleController.close);
router.post('/:id/publish', authenticate, authorize('admin'), scheduleController.publish);

module.exports = router;
