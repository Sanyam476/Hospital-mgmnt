import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { pharmacyApi } from '@/api/services';
import { usePageTitle } from '@/context/PageTitleContext';
import { Card, CardContent } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import { Input, Select, FormField } from '@/components/ui/Input';
import DataTable from '@/components/common/DataTable';
import { formatCurrency } from '@/lib/utils';

export default function AdminPharmacyPage() {
  usePageTitle('Pharmacy Inventory');
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    genericName: '',
    category: '',
    unit: 'tablet',
    stockQuantity: '',
    unitPrice: '',
    reorderLevel: '',
  });

  useEffect(() => {
    pharmacyApi.getMedicines().then((res) => {
      setMedicines(res.data.data);
      setLoading(false);
    });
  }, []);

  const editMedicine = (medicine) => {
    setEditingMedicine(medicine);
    setForm({
      name: medicine.name,
      genericName: medicine.genericName || '',
      category: medicine.category || '',
      unit: medicine.unit || 'tablet',
      stockQuantity: medicine.stockQuantity,
      unitPrice: medicine.unitPrice,
      reorderLevel: medicine.reorderLevel,
    });
  };

  const saveMedicine = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = editingMedicine
        ? await pharmacyApi.updateMedicine(editingMedicine._id, form)
        : await pharmacyApi.createMedicine(form);
      if (editingMedicine) {
        setMedicines((current) => current.map((medicine) => (
          medicine._id === data.data._id ? data.data : medicine
        )));
      } else {
        setMedicines((current) => [...current, data.data].sort((a, b) => a.name.localeCompare(b.name)));
      }
      setEditingMedicine(null);
      setCreateOpen(false);
      toast.success(editingMedicine ? 'Medicine updated' : 'Medicine added');
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to ${editingMedicine ? 'update' : 'add'} medicine`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => {
          setEditingMedicine(null);
          setForm({
            name: '',
            genericName: '',
            category: '',
            unit: 'tablet',
            stockQuantity: '',
            unitPrice: '',
            reorderLevel: 20,
          });
          setCreateOpen(true);
        }}>
          <Plus size={16} /> Add Medicine
        </Button>
      </div>
      <Card>
        <CardContent className="pt-4">
          <DataTable
            loading={loading}
            data={medicines}
            emptyTitle="No medicines in inventory"
            columns={[
              { key: 'name', label: 'Medicine' },
              { key: 'category', label: 'Category', render: (m) => m.category || '—' },
              { key: 'stockQuantity', label: 'Stock', render: (m) => (
                <span className={m.stockQuantity <= m.reorderLevel ? 'text-critical font-medium' : ''}>{m.stockQuantity}</span>
              ) },
              { key: 'unitPrice', label: 'Unit Price', render: (m) => formatCurrency(m.unitPrice) },
              { key: 'status', label: 'Status', render: (m) => (
                <Badge variant={m.stockQuantity <= m.reorderLevel ? 'critical' : 'stable'}>
                  {m.stockQuantity <= m.reorderLevel ? 'Low Stock' : 'In Stock'}
                </Badge>
              ) },
              {
                key: 'actions',
                label: '',
                render: (medicine) => (
                  <Button size="sm" variant="outline" onClick={() => editMedicine(medicine)}>
                    Update medicine
                  </Button>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      <Modal
        open={createOpen || !!editingMedicine}
        onClose={() => { setEditingMedicine(null); setCreateOpen(false); }}
        title={editingMedicine ? 'Update medicine' : 'Add medicine'}
      >
        <form onSubmit={saveMedicine} className="space-y-4">
          <FormField label="Medicine name">
            <Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </FormField>
          <FormField label="Generic name">
            <Input value={form.genericName} onChange={(event) => setForm({ ...form, genericName: event.target.value })} />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Category">
              <Input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            </FormField>
            <FormField label="Unit">
              <Select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })}>
                {['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'other'].map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Stock quantity">
              <Input type="number" min="0" step="1" required value={form.stockQuantity} onChange={(event) => setForm({ ...form, stockQuantity: event.target.value })} />
            </FormField>
            <FormField label="Unit price (₹)">
              <Input type="number" min="0" step="0.01" required value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value })} />
            </FormField>
            <FormField label="Reorder level">
              <Input type="number" min="0" step="1" required value={form.reorderLevel} onChange={(event) => setForm({ ...form, reorderLevel: event.target.value })} />
            </FormField>
          </div>
          <Button type="submit" className="w-full" loading={saving}>
            {editingMedicine ? 'Save changes' : 'Add medicine'}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
