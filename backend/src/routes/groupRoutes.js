const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const groupController = require('../controllers/groupController');

router.get('/available', authenticate, authorize('partner'), groupController.listAvailable);
router.get('/active-group', authenticate, authorize('partner'), groupController.getActiveGroup);
router.post('/:id/claim', authenticate, authorize('partner'), groupController.claimGroup);
router.get('/all', authenticate, authorize('admin'), groupController.listAll);
router.get('/:id', authenticate, authorize('partner', 'admin'), groupController.getGroup);

module.exports = router;
