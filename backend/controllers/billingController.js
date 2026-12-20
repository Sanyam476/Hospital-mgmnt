const asyncHandler = require('express-async-handler');
const Invoice = require('../models/Invoice');
const BillingMetrics = require('../models/BillingMetrics');
const Patient = require('../models/Patient');
const { PAYMENT_STATUS } = require('../utils/constants');

// Helper to compute totals from line items
const computeTotals = (items, discount = 0, tax = 0) => {
  const subtotal = items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0);
  const totalAmount = subtotal - Number(discount || 0) + Number(tax || 0);
  return { subtotal, totalAmount };
};

// @desc    Create an invoice
// @route   POST /api/billing
// @access  Private/Accountant,Receptionist,Admin
const createInvoice = asyncHandler(async (req, res) => {
  const { patientId, items, discount, tax, totalAmount: requestedTotal, dueDate, notes } = req.body;

  const itemsWithTotals = items.map((item) => ({
    ...item,
    total: item.quantity * item.unitPrice,
  }));
  const { subtotal, totalAmount: calculatedTotal } = computeTotals(itemsWithTotals, discount, tax);
  const hasManualTotal = requestedTotal !== undefined && requestedTotal !== null && requestedTotal !== '';
  const totalAmount = hasManualTotal ? Number(requestedTotal) : calculatedTotal;
  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    res.status(400);
    throw new Error('Invoice total must be a non-negative number');
  }

  const invoice = await Invoice.create({
    patient: patientId,
    items: itemsWithTotals,
    subtotal,
    discount: discount || 0,
    tax: tax || 0,
    totalAmount,
    manualAdjustment: totalAmount - calculatedTotal,
    issuedBy: req.user._id,
    dueDate,
    notes,
  });

  res.status(201).json({ success: true, data: invoice });
});

// @desc    Get invoices (patient sees own, staff sees all with filters)
// @route   GET /api/billing
// @access  Private
const getInvoices = asyncHandler(async (req, res) => {
  const filter = { isDeleted: { $ne: true } };

  if (req.user.role === 'patient') {
    const patient = await Patient.findOne({ user: req.user._id });
    filter.patient = patient._id;
  } else if (req.query.patientId) {
    filter.patient = req.query.patientId;
  }

  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;

  const invoices = await Invoice.find(filter)
    .populate({ path: 'patient', populate: { path: 'user', select: 'name email phone' } })
    .sort('-createdAt');

  res.json({ success: true, count: invoices.length, data: invoices });
});

// @desc    Get single invoice
// @route   GET /api/billing/:id
// @access  Private
const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: { $ne: true } }).populate({
    path: 'patient',
    populate: { path: 'user', select: 'name email phone address' },
  });
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }
  res.json({ success: true, data: invoice });
});

// @desc    Record a payment against an invoice
// @route   POST /api/billing/:id/pay
// @access  Private/Accountant,Receptionist,Admin
const recordPayment = asyncHandler(async (req, res) => {
  const { amount, method, transactionRef } = req.body;
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }

  const paymentAmount = Number(amount);
  const balance = invoice.totalAmount - invoice.amountPaid;
  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0 || paymentAmount > balance) {
    res.status(400);
    throw new Error('Payment amount must be greater than zero and no more than the remaining balance');
  }

  invoice.payments.push({ amount: paymentAmount, method, transactionRef, receivedBy: req.user._id });
  invoice.amountPaid += paymentAmount;
  invoice.paymentMethod = method;

  if (invoice.amountPaid >= invoice.totalAmount) {
    invoice.paymentStatus = PAYMENT_STATUS.PAID;
  } else if (invoice.amountPaid > 0) {
    invoice.paymentStatus = PAYMENT_STATUS.PARTIAL;
  }

  await invoice.save();
  res.json({ success: true, data: invoice });
});

// @desc    Update invoice line items, discount, or tax
// @route   PUT /api/billing/:id
// @access  Private/Admin
const updateInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }

  const {
    items,
    discount = invoice.discount,
    tax = invoice.tax,
    totalAmount: requestedTotal,
  } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400);
    throw new Error('At least one invoice line item is required');
  }

  const discountAmount = Number(discount);
  const taxAmount = Number(tax);
  const normalizedItems = items.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    return {
      ...item,
      quantity,
      unitPrice,
      total: quantity * unitPrice,
    };
  });

  const hasInvalidItem = normalizedItems.some((item) => (
    !Number.isFinite(item.quantity)
      || item.quantity <= 0
      || !Number.isFinite(item.unitPrice)
      || item.unitPrice < 0
  ));
  if (hasInvalidItem || !Number.isFinite(discountAmount) || discountAmount < 0
    || !Number.isFinite(taxAmount) || taxAmount < 0) {
    res.status(400);
    throw new Error('Invoice amounts must be valid non-negative numbers');
  }

  const { subtotal, totalAmount: calculatedTotal } = computeTotals(normalizedItems, discountAmount, taxAmount);
  const hasManualTotal = requestedTotal !== undefined && requestedTotal !== null && requestedTotal !== '';
  const totalAmount = hasManualTotal ? Number(requestedTotal) : calculatedTotal;
  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    res.status(400);
    throw new Error('Invoice total must be a non-negative number');
  }
  if (totalAmount < invoice.amountPaid) {
    res.status(400);
    throw new Error('Invoice total cannot be less than the amount already paid');
  }

  invoice.items = normalizedItems;
  invoice.subtotal = subtotal;
  invoice.discount = discountAmount;
  invoice.tax = taxAmount;
  invoice.totalAmount = totalAmount;
  invoice.manualAdjustment = totalAmount - calculatedTotal;
  if (invoice.amountPaid > 0 && invoice.amountPaid >= totalAmount) {
    invoice.paymentStatus = PAYMENT_STATUS.PAID;
  } else if (invoice.amountPaid > 0) {
    invoice.paymentStatus = PAYMENT_STATUS.PARTIAL;
  } else {
    invoice.paymentStatus = PAYMENT_STATUS.UNPAID;
  }

  await invoice.save();
  res.json({ success: true, data: invoice });
});

// @desc    Remove an invoice from active billing while preserving its audit history
// @route   DELETE /api/billing/:id
// @access  Private/Admin
const deleteInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
  if (!invoice) {
    res.status(404);
    throw new Error('Invoice not found');
  }

  invoice.isDeleted = true;
  invoice.deletedAt = new Date();
  invoice.deletedBy = req.user._id;
  await invoice.save();
  res.json({ success: true, message: 'Invoice removed from active billing' });
});

// @desc    Billing summary stats (for accountant/admin dashboard)
// @route   GET /api/billing/stats/summary
// @access  Private/Accountant,Admin
const getBillingSummary = asyncHandler(async (req, res) => {
  const [invoices, metrics] = await Promise.all([
    Invoice.find({ isDeleted: { $ne: true } }),
    BillingMetrics.findById('billing-summary'),
  ]);
  const calculatedRevenue = invoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
  const calculatedOutstanding = invoices.reduce((sum, inv) => sum + (inv.totalAmount - inv.amountPaid), 0);
  const totalRevenue = metrics ? metrics.totalRevenue : calculatedRevenue;
  const totalOutstanding = metrics ? metrics.totalOutstanding : calculatedOutstanding;

  res.json({
    success: true,
    data: {
      totalInvoiced: metrics ? totalRevenue + totalOutstanding : invoices.reduce((sum, inv) => sum + inv.totalAmount, 0),
      totalRevenue,
      totalOutstanding,
      invoiceCount: metrics ? metrics.invoiceCount : invoices.length,
      actualInvoiceCount: invoices.length,
      paidCount: invoices.filter((i) => i.paymentStatus === PAYMENT_STATUS.PAID).length,
      unpaidCount: invoices.filter((i) => i.paymentStatus === PAYMENT_STATUS.UNPAID).length,
    },
  });
});

// @desc    Set manually managed billing summary metrics
// @route   PUT /api/billing/stats/summary
// @access  Private/Admin
const updateBillingSummary = asyncHandler(async (req, res) => {
  const { totalRevenue: revenueInput, totalOutstanding: outstandingInput, invoiceCount: countInput } = req.body;
  const hasAllValues = [revenueInput, outstandingInput, countInput].every(
    (value) => value !== undefined && value !== null && String(value).trim() !== ''
  );
  if (!hasAllValues) {
    res.status(400);
    throw new Error('Revenue, outstanding, and invoice count are required');
  }

  const totalRevenue = Number(revenueInput);
  const totalOutstanding = Number(outstandingInput);
  const invoiceCount = Number(countInput);

  if (!Number.isFinite(totalRevenue) || totalRevenue < 0
    || !Number.isFinite(totalOutstanding) || totalOutstanding < 0
    || !Number.isInteger(invoiceCount) || invoiceCount < 0) {
    res.status(400);
    throw new Error('Revenue and outstanding must be non-negative amounts, and invoice count must be a non-negative whole number');
  }

  const metrics = await BillingMetrics.findByIdAndUpdate(
    'billing-summary',
    { $set: { totalRevenue, totalOutstanding, invoiceCount, updatedBy: req.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, data: metrics });
});

module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice,
  recordPayment,
  getBillingSummary,
  updateBillingSummary,
};
