const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const settingsController = require('../controllers/settingsController');

router.get('/partner-earning', authenticate, authorize('admin', 'partner'), settingsController.getPartnerEarning);
router.put('/partner-earning', authenticate, authorize('admin'), settingsController.updatePartnerEarning);

module.exports = router;
