const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const fpController = require('../controllers/foodPointController');

router.use(authenticate, authorize('admin'));
router.post('/', fpController.create);
router.get('/', fpController.list);
router.put('/:id', fpController.update);

module.exports = router;
