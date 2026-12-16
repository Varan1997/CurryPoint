const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const callController = require('../controllers/callController');

router.post('/initiate', authenticate, authorize('partner'), callController.initiateCall);
router.post('/:id/end', authenticate, authorize('partner', 'customer'), callController.endCall);

module.exports = router;
