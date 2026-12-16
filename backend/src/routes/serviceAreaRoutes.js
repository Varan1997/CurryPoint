const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const saController = require('../controllers/serviceAreaController');

router.post('/check-eligibility', saController.checkEligibility); // public: used before/after login
router.get('/boundary', authenticate, authorize('admin'), saController.lookupBoundary);
router.get('/search', authenticate, authorize('admin'), saController.searchPlaces);
router.get('/hostels', authenticate, authorize('admin'), saController.searchHostels);
router.post('/', authenticate, authorize('admin'), saController.create);
router.get('/', authenticate, authorize('admin'), saController.list);
router.put('/:id', authenticate, authorize('admin'), saController.update);
router.delete('/:id', authenticate, authorize('admin'), saController.remove);

module.exports = router;
