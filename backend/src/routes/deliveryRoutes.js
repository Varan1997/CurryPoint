const express = require('express');
const router = express.Router();
const multer = require('multer');
const { authenticate, authorize } = require('../middleware/auth');
const deliveryController = require('../controllers/deliveryController');

// Multer: store locally for now; replace with Cloudinary/S3 upload in production
const upload = multer({ dest: 'uploads/' });

// Admin routes
router.get('/report', authenticate, authorize('admin'), deliveryController.report);

// Partner routes
router.post(
  '/:orderId/deliver',
  authenticate,
  authorize('partner'),
  upload.single('photo'),
  deliveryController.markDelivered
);

router.post(
  '/return-request',
  authenticate,
  authorize('partner'),
  deliveryController.submitReturnRequest
);

router.post(
  '/return-confirm',
  authenticate,
  authorize('foodpoint_staff', 'admin'),
  upload.single('photo'),
  deliveryController.confirmReturn
);

module.exports = router;
