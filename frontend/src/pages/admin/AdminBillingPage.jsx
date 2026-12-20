import { useCallback, useEffect, useState } from 'react';
import { Plus, Wallet, Receipt, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { billingApi, patientApi } from '@/api/services';
import { usePageTitle } from '@/context/PageTitleContext';
import { Card, CardContent } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Badge from '@/components/ui/Badge';
import { Input, Select, FormField } from '@/components/ui/Input';
import DataTable from '@/components/common/DataTable';
import StatCard from '@/components/common/StatCard';
import { format } from 'date-fns';
import { formatCurrency } from '@/lib/utils';

const emptyItem = { description: '', category: 'consultation', quantity: 1, unitPrice: '' };

const updateLineItem = (form, setForm, index, field, value) => {
  const items = [...form.items];
  items[index] = { ...items[index], [field]: value };
  setForm({ ...form, items });
};

export default function AdminBillingPage() {
  usePageTitle('Billing Overview');
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [invoiceEntryOpen, setInvoiceEntryOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [editForm, setEditForm] = useState({ items: [], discount: 0, tax: 0, totalAmount: '' });
  const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'cash' });
  const [invoiceEntryForm, setInvoiceEntryForm] = useState({ patientId: '', description: '', amount: '' });
  const [summaryForm, setSummaryForm] = useState({
    totalRevenue: '',
    totalOutstanding: '',
    invoiceCount: '',
  });

  const loadBillingData = useCallback(async () => {
    setLoading(true);
    try {
      const [invoiceResponse, summaryResponse] = await Promise.all([
        billingApi.getAll(),
        billingApi.getSummary(),
      ]);
      setInvoices(invoiceResponse.data.data);
      setSummary(summaryResponse.data.data);
      setSummaryForm({
        totalRevenue: summaryResponse.data.data.totalRevenue,
        totalOutstanding: summaryResponse.data.data.totalOutstanding,
        invoiceCount: summaryResponse.data.data.invoiceCount,
      });
    } catch {
      toast.error('Failed to load billing data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  useEffect(() => {
    let active = true;
    patientApi.getAll()
      .then((response) => {
        if (active) setPatients(response.data.data);
      })
      .catch(() => toast.error('Failed to load patients'));
    return () => { active = false; };
  }, []);

  const provideInvoice = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await billingApi.create({
        patientId: invoiceEntryForm.patientId,
        items: [{
          description: invoiceEntryForm.description,
          category: 'other',
          quantity: 1,
          unitPrice: Number(invoiceEntryForm.amount),
        }],
        totalAmount: Number(invoiceEntryForm.amount),
      });
      toast.success('Invoice added');
      setInvoiceEntryOpen(false);
      setInvoiceEntryForm({ patientId: '', description: '', amount: '' });
      await loadBillingData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add invoice');
    } finally {
      setSaving(false);
    }
  };

  const openInvoiceEditor = (invoice) => {
    setEditingInvoice(invoice);
    setEditForm({
      items: invoice.items.map(({ description, category, quantity, unitPrice }) => ({
        description,
        category,
        quantity,
        unitPrice,
      })),
      discount: invoice.discount,
      tax: invoice.tax,
      totalAmount: invoice.totalAmount,
    });
  };

  const updateInvoice = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await billingApi.update(editingInvoice._id, editForm);
      toast.success('Invoice updated');
      setEditingInvoice(null);
      await loadBillingData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update invoice');
    } finally {
      setSaving(false);
    }
  };

  const recordPayment = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await billingApi.recordPayment(paymentInvoice._id, paymentForm);
      toast.success('Payment recorded');
      setPaymentInvoice(null);
      setPaymentForm({ amount: '', method: 'cash' });
      await loadBillingData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const removeInvoice = async (invoice) => {
    const confirmed = window.confirm(
      `Remove ${invoice.invoiceNumber} from the active invoice list? Its audit history will be retained. Manually entered summary totals will not change.`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      await billingApi.remove(invoice._id);
      toast.success('Invoice removed from active billing');
      await loadBillingData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove invoice');
    } finally {
      setSaving(false);
    }
  };

  const updateSummary = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await billingApi.updateSummary({
        totalRevenue: Number(summaryForm.totalRevenue),
        totalOutstanding: Number(summaryForm.totalOutstanding),
        invoiceCount: Number(summaryForm.invoiceCount),
      });
      toast.success('Billing totals updated');
      setSummaryOpen(false);
      await loadBillingData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update billing totals');
    } finally {
      setSaving(false);
    }
  };

  const addLineItem = (form, setForm) => {
    setForm({ ...form, items: [...form.items, { ...emptyItem }] });
  };

  const removeLineItem = (form, setForm, index) => {
    if (form.items.length <= 1) return;
    setForm({ ...form, items: form.items.filter((_, itemIndex) => itemIndex !== index) });
  };

  const lineItemsForm = (form, setForm) => (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink">Line items</p>
      {form.items.map((item, index) => (
        <div key={index} className="grid grid-cols-12 gap-2">
          <Input
            className="col-span-4"
            placeholder="Description"
            required
            value={item.description}
            onChange={(event) => updateLineItem(form, setForm, index, 'description', event.target.value)}
          />
          <Select
            className="col-span-3"
            value={item.category}
            onChange={(event) => updateLineItem(form, setForm, index, 'category', event.target.value)}
          >
            {['consultation', 'lab_test', 'medicine', 'ward_charge', 'procedure', 'other'].map((category) => (
              <option key={category} value={category}>{category.replace('_', ' ')}</option>
            ))}
          </Select>
          <Input
            className="col-span-2"
            type="number"
            min="1"
            step="1"
            placeholder="Qty"
            required
            value={item.quantity}
            onChange={(event) => updateLineItem(form, setForm, index, 'quantity', event.target.value)}
          />
          <Input
            className="col-span-2"
            type="number"
            min="0"
            step="0.01"
            placeholder="Price"
            required
            value={item.unitPrice}
            onChange={(event) => updateLineItem(form, setForm, index, 'unitPrice', event.target.value)}
          />
          <button
            type="button"
            onClick={() => removeLineItem(form, setForm, index)}
            disabled={form.items.length <= 1}
            className="col-span-1 text-xs text-critical disabled:opacity-30"
            aria-label={`Remove line item ${index + 1}`}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => addLineItem(form, setForm)}
        className="text-xs font-medium text-brand hover:underline"
      >
        + Add item
      </button>
    </div>
  );

  const invoiceAdjustmentsForm = (form, setForm) => (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <FormField label="Discount (₹)">
        <Input
          type="number"
          min="0"
          step="0.01"
          value={form.discount}
          onChange={(event) => setForm({ ...form, discount: event.target.value })}
        />
      </FormField>
      <FormField label="Tax (₹)">
        <Input
          type="number"
          min="0"
          step="0.01"
          value={form.tax}
          onChange={(event) => setForm({ ...form, tax: event.target.value })}
        />
      </FormField>
      <FormField label="Final amount (₹)">
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder="Calculated from line items"
          value={form.totalAmount}
          onChange={(event) => setForm({ ...form, totalAmount: event.target.value })}
        />
        <p className="mt-1 text-xs text-ink/50">Optional. Leave blank to use the calculated total.</p>
      </FormField>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button onClick={() => setInvoiceEntryOpen(true)}>
          <Plus size={16} /> Provide invoice
        </Button>
        <Button onClick={() => setSummaryOpen(true)} disabled={!summary}>
          Edit billing totals
        </Button>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Total Revenue" value={formatCurrency(summary.totalRevenue)} icon={Wallet} tone="stable" />
          <StatCard label="Outstanding" value={formatCurrency(summary.totalOutstanding)} icon={AlertTriangle} tone="critical" />
          <StatCard label="Total Invoices" value={summary.invoiceCount} icon={Receipt} tone="brand" sub={`${summary.actualInvoiceCount} active invoice records`} />
        </div>
      )}

      <Card>
        <CardContent className="pt-4">
          <DataTable
            loading={loading}
            data={invoices}
            emptyTitle="No invoices yet"
            columns={[
              { key: 'invoiceNumber', label: 'Invoice #', render: (invoice) => <span className="font-mono text-xs">{invoice.invoiceNumber}</span> },
              { key: 'patient', label: 'Patient', render: (invoice) => invoice.patient?.user?.name },
              { key: 'total', label: 'Amount', render: (invoice) => formatCurrency(invoice.totalAmount) },
              { key: 'paid', label: 'Paid', render: (invoice) => formatCurrency(invoice.amountPaid) },
              { key: 'status', label: 'Status', render: (invoice) => <Badge status={invoice.paymentStatus} /> },
              { key: 'date', label: 'Date', render: (invoice) => format(new Date(invoice.createdAt), 'MMM d, yyyy') },
              {
                key: 'actions',
                label: '',
                render: (invoice) => (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => openInvoiceEditor(invoice)}>Update invoice</Button>
                    {invoice.totalAmount > invoice.amountPaid && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPaymentInvoice(invoice);
                          setPaymentForm({ amount: invoice.totalAmount - invoice.amountPaid, method: 'cash' });
                        }}
                      >
                        Record payment
                      </Button>
                    )}
                    <Button size="sm" variant="danger" onClick={() => removeInvoice(invoice)}>
                      Remove
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      <Modal
        open={invoiceEntryOpen}
        onClose={() => setInvoiceEntryOpen(false)}
        title="Provide invoice"
      >
        <form onSubmit={provideInvoice} className="space-y-4">
          <FormField label="Patient">
            <Select
              required
              value={invoiceEntryForm.patientId}
              onChange={(event) => setInvoiceEntryForm({ ...invoiceEntryForm, patientId: event.target.value })}
            >
              <option value="">Select patient</option>
              {patients.map((patient) => (
                <option key={patient._id} value={patient._id}>
                  {patient.user?.name} ({patient.registrationNumber})
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Invoice description">
            <Input
              required
              value={invoiceEntryForm.description}
              onChange={(event) => setInvoiceEntryForm({ ...invoiceEntryForm, description: event.target.value })}
              placeholder="e.g. Consultation fee"
            />
          </FormField>
          <FormField label="Amount (₹)">
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={invoiceEntryForm.amount}
              onChange={(event) => setInvoiceEntryForm({ ...invoiceEntryForm, amount: event.target.value })}
            />
          </FormField>
          <p className="text-xs text-ink/60">
            The invoice appears in the list. Summary totals remain manually managed.
          </p>
          <Button type="submit" className="w-full" loading={saving}>Add invoice</Button>
        </form>
      </Modal>

      <Modal
        open={!!editingInvoice}
        onClose={() => setEditingInvoice(null)}
        title={`Update Invoice — ${editingInvoice?.invoiceNumber}`}
        size="xl"
      >
        <form onSubmit={updateInvoice} className="space-y-4">
          {lineItemsForm(editForm, setEditForm)}
          {invoiceAdjustmentsForm(editForm, setEditForm)}
          <p className="text-xs text-ink/60">
            Enter a final amount to override the calculated total. Existing payments are preserved, and the total cannot be set below the amount already paid.
          </p>
          <Button type="submit" className="w-full" loading={saving}>Save Invoice</Button>
        </form>
      </Modal>

      <Modal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        title="Update billing totals"
      >
        <form onSubmit={updateSummary} className="space-y-4">
          <FormField label="Total revenue (₹)">
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={summaryForm.totalRevenue}
              onChange={(event) => setSummaryForm({ ...summaryForm, totalRevenue: event.target.value })}
            />
          </FormField>
          <FormField label="Outstanding (₹)">
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={summaryForm.totalOutstanding}
              onChange={(event) => setSummaryForm({ ...summaryForm, totalOutstanding: event.target.value })}
            />
          </FormField>
          <FormField label="Total invoices">
            <Input
              type="number"
              min="0"
              step="1"
              required
              value={summaryForm.invoiceCount}
              onChange={(event) => setSummaryForm({ ...summaryForm, invoiceCount: event.target.value })}
            />
          </FormField>
          <p className="text-xs text-ink/60">
            These summary totals are saved independently from the invoice records.
          </p>
          <Button type="submit" className="w-full" loading={saving}>Save totals</Button>
        </form>
      </Modal>

      <Modal
        open={!!paymentInvoice}
        onClose={() => setPaymentInvoice(null)}
        title={`Record Payment — ${paymentInvoice?.invoiceNumber}`}
      >
        <form onSubmit={recordPayment} className="space-y-4">
          <FormField label="Amount (₹)">
            <Input
              type="number"
              min="0.01"
              max={paymentInvoice ? paymentInvoice.totalAmount - paymentInvoice.amountPaid : undefined}
              step="0.01"
              required
              value={paymentForm.amount}
              onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })}
            />
          </FormField>
          <FormField label="Payment method">
            <Select value={paymentForm.method} onChange={(event) => setPaymentForm({ ...paymentForm, method: event.target.value })}>
              {['cash', 'card', 'insurance', 'mobile_banking'].map((method) => (
                <option key={method} value={method}>{method.replace('_', ' ')}</option>
              ))}
            </Select>
          </FormField>
          <Button type="submit" className="w-full" loading={saving}>Record Payment</Button>
        </form>
      </Modal>
    </div>
  );
}
