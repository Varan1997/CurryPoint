const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

// Customer auth
router.post('/customer/send-otp', authController.sendOTP);
router.post('/customer/verify-otp', authController.verifyOTPAndRegister);

// Partner auth
router.post('/partner/send-otp', authController.partnerSendOTP);
router.post('/partner/verify-otp', authController.partnerVerifyOTP);
router.post('/partner/login', authController.partnerLogin);

// Admin auth
router.post('/admin/login', authController.adminLogin);

// General
router.post('/refresh', authController.refreshToken);
router.post('/logout', authenticate, authController.logout);

module.exports = router;
