const express = require('express');
const router  = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Expense = require('../models/Expense');
const { success, error } = require('../utils/apiResponse');

router.use(authenticate, authorize('admin'));

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.from) filter.date = { $gte: req.query.from };
    if (req.query.to)   filter.date = { ...(filter.date || {}), $lte: req.query.to };
    const expenses = await Expense.find(filter).sort({ date: -1, createdAt: -1 });
    return success(res, expenses);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

router.post('/', async (req, res) => {
  try {
    const expense = await Expense.create({ ...req.body, enteredBy: req.user._id });
    return success(res, expense, 'Expense recorded', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;
