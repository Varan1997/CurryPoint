const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const menuController = require('../controllers/menuController');

// Customer
router.get('/today', authenticate, authorize('customer'), menuController.getTodayMenu);

// Admin
router.get('/', authenticate, authorize('admin'), menuController.listMenus);
router.get('/:id', authenticate, authorize('admin'), menuController.getMenu);
router.post('/', authenticate, authorize('admin'), menuController.createMenu);
router.post('/:id/items', authenticate, authorize('admin'), menuController.addItem);
router.put('/:id/items/:itemId', authenticate, authorize('admin'), menuController.updateItem);
router.delete('/:id/items/:itemId', authenticate, authorize('admin'), menuController.deleteItem);
router.post('/:id/publish', authenticate, authorize('admin'), menuController.publishMenu);
router.delete('/:id', authenticate, authorize('admin'), menuController.deleteMenu);

module.exports = router;
