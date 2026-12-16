const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const buController = require('../controllers/businessUnitController');

router.use(authenticate, authorize('admin'));
router.post('/', buController.create);
router.get('/', buController.list);
router.put('/:id', buController.update);
router.patch('/:id/toggle', buController.toggle);

module.exports = router;
