const express = require('express');
const router = express.Router();
const {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice,
  recordPayment,
  getBillingSummary,
  updateBillingSummary,
} = require('../controllers/billingController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { ROLES } = require('../utils/constants');

router.use(protect);

router.get('/stats/summary', authorize(ROLES.ACCOUNTANT, ROLES.ADMIN), getBillingSummary);
router.put('/stats/summary', authorize(ROLES.ADMIN), updateBillingSummary);
router.route('/').post(authorize(ROLES.ACCOUNTANT, ROLES.RECEPTIONIST, ROLES.ADMIN), createInvoice).get(getInvoices);
router.get('/:id', getInvoiceById);
router.put('/:id', authorize(ROLES.ADMIN), updateInvoice);
router.delete('/:id', authorize(ROLES.ADMIN), deleteInvoice);
router.post('/:id/pay', authorize(ROLES.ACCOUNTANT, ROLES.RECEPTIONIST, ROLES.ADMIN), recordPayment);

module.exports = router;
