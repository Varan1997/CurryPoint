import { useEffect, useMemo, useState } from 'react';
import { menuAPI, buAPI } from '../../services/api';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input, { Select } from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import { Plus, Send, Pencil, Trash2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

const emptyItem = { name: '', category: '', description: '', sellingPrice: '', portionSize: '', isVeg: 'true', imageUrl: '' };

export default function MenuPage() {
  const [bus, setBUs] = useState([]);
  const [menus, setMenus] = useState([]);
  const [loadingMenus, setLoadingMenus] = useState(false);
  const [form, setForm] = useState({ name: '', businessUnit: '' });
  const [menuId, setMenuId] = useState(null);
  const [items, setItems] = useState([]);
  const [itemModal, setItemModal] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItem);
  const [editingItemId, setEditingItemId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const selectedMenu = useMemo(() => menus.find((m) => m._id === menuId) || null, [menus, menuId]);

  const loadBUs = async () => {
    try {
      const r = await buAPI.list();
      const list = (r.data.data || []).filter((b) => b.isEnabled);
      setBUs(list);
      // Default to first BU with an existing menu, or first available BU
      const menuBUs = [...new Set((menus || []).map(m => String(m.businessUnit?._id || m.businessUnit || '')))];
      const defaultBU = menuBUs[0] || list[0]?._id || '';
      setForm((f) => ({ ...f, businessUnit: f.businessUnit || defaultBU }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load business units');
    }
  };

  const loadMenus = async (preferredId = null) => {
    setLoadingMenus(true);
    try {
      const r = await menuAPI.list();
      const list = r.data.data || [];
      setMenus(list);

      let next = null;
      if (preferredId) next = list.find((m) => m._id === preferredId) || null;
      if (!next && menuId) next = list.find((m) => m._id === menuId) || null;
      if (!next && list.length > 0) next = list[0];

      if (next) {
        setMenuId(next._id);
        setItems(next.items || []);
        setForm((f) => ({
          ...f,
          name: next.name || '',
          businessUnit: String(next.businessUnit?._id || next.businessUnit || f.businessUnit),
        }));
      } else {
        setMenuId(null);
        setItems([]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load menus');
    } finally {
      setLoadingMenus(false);
    }
  };

  useEffect(() => { loadBUs(); }, []);
  useEffect(() => { loadMenus(); }, []);

  const handleCreateMenu = async () => {
    if (!form.businessUnit) { toast.error('Select a business unit'); return; }
    
    // Check if menu already exists for this BU
    const existingMenu = menus.find(m => String(m.businessUnit?._id || m.businessUnit) === form.businessUnit);
    if (existingMenu) {
      toast.error(`Menu already exists for this Business Unit. Select "${existingMenu.name || 'Untitled Menu'}" instead.`);
      setMenuId(existingMenu._id);
      return;
    }
    
    setCreating(true);
    try {
      const r = await menuAPI.create({ businessUnit: form.businessUnit, name: form.name?.trim() || '' });
      const menu = r.data.data;
      toast.success(r.data.message || 'Menu created');
      setForm((f) => ({ ...f, name: '' }));
      await loadMenus(menu._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error creating menu');
    } finally {
      setCreating(false);
    }
  };

  const handleSelectMenu = async (id) => {
    setMenuId(id);
    const local = menus.find((m) => m._id === id);
    if (local) {
      setItems(local.items || []);
      setForm({ name: local.name || '', businessUnit: String(local.businessUnit?._id || local.businessUnit || '') });
    }
    try {
      const r = await menuAPI.get(id);
      const menu = r.data.data;
      setItems(menu.items || []);
      setForm({ name: menu.name || '', businessUnit: String(menu.businessUnit?._id || menu.businessUnit || '') });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load menu');
    }
  };

  const openAddItem = () => {
    if (!menuId) { toast.error('Create or select a menu first'); return; }
    if (selectedMenu?.isPublished) { toast.error('Published menu cannot be edited'); return; }
    setEditingItemId(null);
    setItemForm(emptyItem);
    setItemModal(true);
  };

  const openEditItem = (item) => {
    if (selectedMenu?.isPublished) { toast.error('Published menu cannot be edited'); return; }
    setEditingItemId(item._id);
    setItemForm({
      name: item.name || '',
      category: item.category || '',
      description: item.description || '',
      sellingPrice: String(item.sellingPrice ?? ''),
      portionSize: item.portionSize || '',
      isVeg: String(!!item.isVeg),
      imageUrl: item.imageUrl || '',
    });
    setItemModal(true);
  };

  const handleSaveItem = async () => {
    if (!menuId) { toast.error('Create or select a menu first'); return; }
    if (!itemForm.name.trim()) { toast.error('Item name is required'); return; }
    if (itemForm.sellingPrice === '' || Number(itemForm.sellingPrice) < 0) { toast.error('Valid selling price is required'); return; }

    setSavingItem(true);
    try {
      const payload = {
        ...itemForm,
        sellingPrice: parseFloat(itemForm.sellingPrice),
        isVeg: itemForm.isVeg === 'true',
      };

      if (editingItemId) {
        const r = await menuAPI.updateItem(menuId, editingItemId, payload);
        const updated = r.data.data?.item || payload;
        setItems((prev) => prev.map((it) => (it._id === editingItemId ? { ...it, ...updated } : it)));
        toast.success('Item updated');
      } else {
        const r = await menuAPI.addItem(menuId, payload);
        const item = r.data.data?.item;
        if (item) {
          setItems((prev) => [...prev, item]);
        }
        toast.success('Item added');
      }

      setItemModal(false);
      setEditingItemId(null);
      setItemForm(emptyItem);
      // Refresh from API to get full item data
      await loadMenus(menuId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving item');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!menuId) return;
    if (selectedMenu?.isPublished) { toast.error('Published menu cannot be edited'); return; }
    if (!window.confirm('Delete this menu item?')) return;
    try {
      await menuAPI.deleteItem(menuId, itemId);
      setItems((prev) => prev.filter((it) => it._id !== itemId));
      toast.success('Item deleted');
      await loadMenus(menuId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete item');
    }
  };

  const handlePublish = async () => {
    if (!menuId) { toast.error('Create or select a menu first'); return; }
    if ((items || []).length === 0) { toast.error('Add at least one item before publishing'); return; }
    setPublishing(true);
    try {
      await menuAPI.publish(menuId);
      toast.success('Menu published! Customers can now see it.');
      await loadMenus(menuId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error publishing menu');
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!menuId) return;
    if (!window.confirm('Unpublish this menu? You will be able to edit items again.')) return;
    try {
      await axios.patch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/menus/${menuId}/unpublish`, {}, {
        headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
      });
      toast.success('Menu unpublished. You can now edit items.');
      await loadMenus(menuId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error unpublishing menu');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-semibold text-slate-800 text-base">Menu Management</h3>
            <p className="text-xs text-slate-500 mt-1">Create a menu for a business unit, add items, then publish it.</p>
          </div>
          <Button variant="secondary" onClick={() => loadMenus(menuId)} disabled={loadingMenus}>
            <RefreshCw size={15} className={loadingMenus ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>

        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-56">
            <Select
              label="Business Unit"
              value={form.businessUnit}
              onChange={(e) => setForm({ ...form, businessUnit: e.target.value })}
              options={[{ value: '', label: 'Select BU...' }, ...bus.map((b) => ({ value: b._id, label: b.name }))]}
            />
          </div>
          <div className="flex-1 min-w-56">
            <Input label="Menu Name (optional)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Dinner Menu" />
          </div>
          <Button onClick={handleCreateMenu} disabled={creating}>
            {creating ? 'Creating...' : 'Create Menu'}
          </Button>
          {menuId && (
            <>
              <Button onClick={openAddItem} variant="secondary" disabled={selectedMenu?.isPublished}>
                <Plus size={15} /> Add Item
              </Button>
              <Button onClick={handlePublish} variant="success" disabled={publishing || selectedMenu?.isPublished}>
                <Send size={15} /> {selectedMenu?.isPublished ? 'Published' : (publishing ? 'Publishing...' : 'Publish')}
              </Button>
              {selectedMenu?.isPublished && (
                <Button onClick={() => handleUnpublish()} variant="outline" className="border-amber-200 text-amber-600 hover:bg-amber-50">
                  Unpublish
                </Button>
              )}
            </>
          )}
        </div>

        {selectedMenu && (
          <div className="mt-4 flex items-center gap-2 flex-wrap text-sm">
            <span className="text-slate-500">Selected:</span>
            <span className="font-medium text-slate-800">{selectedMenu.name || 'Untitled Menu'}</span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-700">{selectedMenu.businessUnit?.name || 'Business Unit'}</span>
            <Badge variant={selectedMenu.isPublished ? 'green' : 'amber'}>
              {selectedMenu.isPublished ? 'Published' : 'Draft'}
            </Badge>
            <span className="text-slate-400">|</span>
            <span className="text-slate-500">{items.length} items</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 xl:col-span-1">
          <h3 className="font-semibold text-slate-700 mb-3 text-sm">Menus</h3>
          <div className="space-y-2 max-h-[420px] overflow-auto pr-1">
            {menus.length === 0 && !loadingMenus && (
              <p className="text-sm text-slate-400">No menus yet.</p>
            )}
            {menus.map((m) => {
              const active = m._id === menuId;
              return (
                <button
                  key={m._id}
                  onClick={() => handleSelectMenu(m._id)}
                  className={`w-full text-left border rounded-xl p-3 transition ${active ? 'border-orange-300 bg-orange-50' : 'border-slate-100 hover:border-slate-200 bg-white'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-sm text-slate-800 truncate">{m.name || 'Untitled Menu'}</p>
                    <Badge variant={m.isPublished ? 'green' : 'amber'}>{m.isPublished ? 'Published' : 'Draft'}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{m.businessUnit?.name || 'BU'} • {(m.items || []).length} items</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-700 text-sm">Menu Items {menuId ? `(${items.length})` : ''}</h3>
            {selectedMenu?.isPublished && <p className="text-xs text-amber-600">Published menu is locked for editing.</p>}
          </div>

          {!menuId ? (
            <p className="text-sm text-slate-400">Create or select a menu to manage items.</p>
          ) : items.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center">
              <p className="text-slate-500 text-sm">No items yet.</p>
              <p className="text-slate-400 text-xs mt-1">Add items, then publish the menu.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {items.map((item) => (
                <div key={item._id} className="border border-slate-100 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${item.isVeg ? 'border-green-500' : 'border-red-500'}`}>
                      <div className={`w-2.5 h-2.5 rounded-full ${item.isVeg ? 'bg-green-500' : 'bg-red-500'}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm text-slate-800">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.category || 'Uncategorized'}{item.portionSize ? ` • ${item.portionSize}` : ''}</p>
                        </div>
                        <p className="text-orange-600 font-semibold text-sm">Rs {item.sellingPrice}</p>
                      </div>
                      {item.description && <p className="text-xs text-slate-500 mt-2 line-clamp-2">{item.description}</p>}
                      <div className="mt-3 flex items-center justify-between">
                        <span className={`text-xs ${item.isAvailable === false ? 'text-slate-400' : 'text-emerald-600'}`}>
                          {item.isAvailable === false ? 'Unavailable' : 'Available'}
                        </span>
                        {!selectedMenu?.isPublished && (
                          <div className="flex items-center gap-2">
                            <button onClick={() => openEditItem(item)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600" title="Edit">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => handleDeleteItem(item._id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={itemModal} onClose={() => { setItemModal(false); setEditingItemId(null); }} title={editingItemId ? 'Edit Menu Item' : 'Add Menu Item'}>
        <div className="space-y-3">
          <Input label="Item Name" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="e.g. Chicken Curry" />
          <Input label="Category" value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} placeholder="e.g. Curry" />
          <Input label="Description" value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} placeholder="Short description" />
          <Input label="Image URL (optional)" value={itemForm.imageUrl} onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })} placeholder="https://..." />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Selling Price (Rs)" type="number" value={itemForm.sellingPrice} onChange={(e) => setItemForm({ ...itemForm, sellingPrice: e.target.value })} />
            <Input label="Portion Size" value={itemForm.portionSize} onChange={(e) => setItemForm({ ...itemForm, portionSize: e.target.value })} placeholder="e.g. 150g" />
          </div>
          <Select
            label="Type"
            value={itemForm.isVeg}
            onChange={(e) => setItemForm({ ...itemForm, isVeg: e.target.value })}
            options={[{ value: 'true', label: 'Vegetarian' }, { value: 'false', label: 'Non-Vegetarian' }]}
          />
          <div className="flex gap-3 pt-2">
            <Button onClick={handleSaveItem} className="flex-1" disabled={savingItem}>
              {savingItem ? 'Saving...' : (editingItemId ? 'Update Item' : 'Add Item')}
            </Button>
            <Button variant="secondary" onClick={() => { setItemModal(false); setEditingItemId(null); }} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
