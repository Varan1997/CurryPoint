import { useEffect, useMemo, useRef, useState } from 'react';
import { menuAPI, buAPI } from '../../services/api';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input, { Select } from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import { Plus, Send, Pencil, Trash2, RefreshCw, UtensilsCrossed, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { SearchInput, Pagination } from '../../components/ui/ListControls';

const emptyItem = { name: '', category: '', description: '', sellingPrice: '', portionSize: '', isVeg: 'true', imageUrl: '' };

const PRESET_MENU_IMAGES = [
  { label: 'Chicken Curry', url: '/menu-images/image_d594c4b8.jpg', keywords: ['chicken', 'mutton', 'lamb', 'meat'] },
  { label: 'Egg Curry',     url: '/menu-images/image_767a97bf.jpg', keywords: ['egg'] },
  { label: 'Mixed Curry',   url: '/menu-images/image_cb1ac54f.jpg', keywords: ['mixed', 'veg', 'vegetable', 'paneer', 'dal', 'daal', 'rice', 'biryani'] },
];

const autoMatchImage = (itemName) => {
  const lower = (itemName || '').toLowerCase();
  return PRESET_MENU_IMAGES.find(p => p.keywords.some(k => lower.includes(k))) || null;
};

const imageToDataUrl = (src, maxWidth = 900, quality = 0.78) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('Failed to load image'));
    img.onload = () => {
      const scale = Math.min(1, maxWidth / (img.width || maxWidth));
      const w = Math.max(1, Math.round((img.width || maxWidth) * scale));
      const h = Math.max(1, Math.round((img.height || maxWidth) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Canvas not supported')); return; }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = src;
  });

const compressImageFile = (file, maxWidth = 900, quality = 0.78) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = async () => {
      try {
        const dataUrl = await imageToDataUrl(String(reader.result || ''), maxWidth, quality);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsDataURL(file);
  });

export default function MenuPage() {
  const [bus, setBUs] = useState([]);
  const [menus, setMenus] = useState([]);
  const [listQ, setListQ] = useState('');
  const [listBU, setListBU] = useState('');
  const [listPage, setListPage] = useState(1);
  const [listPageSize, setListPageSize] = useState(10);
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
  const [deleteModal, setDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deletingMenu, setDeletingMenu] = useState(false);
  const [autoAssigning, setAutoAssigning] = useState(false);
  const [imagePreviewError, setImagePreviewError] = useState(false);
  const deletePasswordRef = useRef(null);

  const handleAutoAssignImages = async () => {
    const noImageItems = items.filter(i => !i.imageUrl);
    if (noImageItems.length === 0) { toast.success('All items already have images!'); return; }
    if (!window.confirm(`Auto-assign images to ${noImageItems.length} item(s) based on their names?`)) return;
    setAutoAssigning(true);
    let updated = 0;
    try {
      for (const item of noImageItems) {
        const match = autoMatchImage(item.name);
        if (!match) continue;
        try {
          const dataUrl = await imageToDataUrl(match.url, 900, 0.78);
          await menuAPI.updateItem(menuId, item._id, { ...item, imageUrl: dataUrl, isVeg: item.isVeg });
          updated++;
        } catch {}
      }
      toast.success(`✓ Images assigned to ${updated} item(s)`);
      await loadMenus(menuId);
    } catch (err) {
      toast.error('Some images could not be assigned');
    } finally {
      setAutoAssigning(false);
    }
  };

  const selectedMenu = useMemo(() => menus.find((m) => m._id === menuId) || null, [menus, menuId]);

  const loadBUs = async () => {
    try {
      const r = await buAPI.list();
      const list = (r.data.data || []).filter((b) => b.isEnabled);
      setBUs(list);
      const menuBUs = [...new Set((menus || []).map((m) => String(m.businessUnit?._id || m.businessUnit || '')))];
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
    setCreating(true);
    try {
      const r = await menuAPI.create({ businessUnit: form.businessUnit, name: form.name?.trim() || '' });
      const menu = r.data.data;
      toast.success(r.data.message || 'Menu ready');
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
    if (!menuId) { toast.error('Select a menu from left list first'); return; }
    setEditingItemId(null);
    setItemForm(emptyItem);
    setImagePreviewError(false);
    setItemModal(true);
  };

  const openEditItem = (item) => {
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
    setImagePreviewError(false);
    setItemModal(true);
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    try {
      const dataUrl = await compressImageFile(file);
      setItemForm((f) => ({ ...f, imageUrl: dataUrl }));
      setImagePreviewError(false);
    } catch (err) {
      toast.error(err.message || 'Failed to process image');
    }
  };

  const handleSaveItem = async () => {
    if (!menuId) { toast.error('Select a menu first'); return; }
    if (!itemForm.name.trim()) { toast.error('Item name is required'); return; }
    if (itemForm.sellingPrice === '' || Number(itemForm.sellingPrice) < 0) { toast.error('Valid selling price is required'); return; }

    setSavingItem(true);
    try {
      let imageUrl = (itemForm.imageUrl || '').trim();
      // Convert local preset path to embedded data URL so it works in customer app and persists in DB.
      if (imageUrl.startsWith('/menu-images/')) {
        try { imageUrl = await imageToDataUrl(imageUrl, 900, 0.78); } catch { /* fallback to path */ }
      }

      const payload = {
        ...itemForm,
        imageUrl,
        sellingPrice: parseFloat(itemForm.sellingPrice),
        isVeg: itemForm.isVeg === 'true',
      };

      if (editingItemId) {
        const r = await menuAPI.updateItem(menuId, editingItemId, payload);
        const updated = r.data.data?.item || { ...itemForm, ...payload, _id: editingItemId };
        setItems((prev) => prev.map((it) => (it._id === editingItemId ? { ...it, ...updated, imageUrl: payload.imageUrl || updated.imageUrl || '' } : it)));
        toast.success('Item updated');
      } else {
        const r = await menuAPI.addItem(menuId, payload);
        const created = r.data?.data?.item;
        if (created?._id) {
          setItems((prev) => [created, ...prev.filter((x) => x._id !== created._id)]);
        }
        toast.success('Item added');
      }

      setItemModal(false);
      setEditingItemId(null);
      setItemForm(emptyItem);
      await loadMenus(menuId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving item');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!menuId) return;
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
    if (!menuId) { toast.error('Select a menu first'); return; }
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

  const handleDeleteMenu = () => {
    if (!menuId || !selectedMenu) return;
    setDeletePassword('');
    setDeleteError('');
    setDeleteModal(true);
    setTimeout(() => deletePasswordRef.current?.focus(), 50);
  };

  const confirmDeleteMenu = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!menuId || !selectedMenu) return;

    const pwd = String(deletePasswordRef.current?.value ?? deletePassword ?? '').trim();
    if (!pwd) {
      setDeleteError('Admin password is required');
      toast.error('Admin password is required');
      deletePasswordRef.current?.focus();
      return;
    }

    setDeleteError('');
    setDeletingMenu(true);
    try {
      await menuAPI.deleteMenu(menuId, pwd);
      toast.success('Menu deleted');
      setDeleteModal(false);
      setDeletePassword('');
      setDeleteError('');
      if (deletePasswordRef.current) deletePasswordRef.current.value = '';
      setMenuId(null);
      setItems([]);
      setForm((f) => ({ ...f, name: '' }));
      await loadMenus(null);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to delete menu';
      setDeleteError(msg);
      toast.error(msg);
      console.error('Delete menu failed:', err?.response?.data || err);
    } finally {
      setDeletingMenu(false);
    }
  };

  const filteredMenus = menus.filter((m) => {
    const q = listQ.trim().toLowerCase();
    if (listBU && String(m.businessUnit?._id || m.businessUnit) !== listBU) return false;
    if (!q) return true;
    return [m.name, m.businessUnit?.name, (m.items || []).map((it) => it.name).join(' ')].some((v) => String(v ?? '').toLowerCase().includes(q));
  });
  const listTotal = filteredMenus.length;
  const listTotalPages = Math.max(1, Math.ceil(listTotal / listPageSize));
  const safeListPage = Math.min(listPage, listTotalPages);
  const pagedMenus = filteredMenus.slice((safeListPage - 1) * listPageSize, safeListPage * listPageSize);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-semibold text-slate-800 text-base">Menu Management</h3>
            <p className="text-xs text-slate-500 mt-1">Create/select menu on the left, then manage its items on the right.</p>
          </div>
          <Button variant="secondary" onClick={() => loadMenus(menuId)} disabled={loadingMenus}>
            <RefreshCw size={15} className={loadingMenus ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="md:col-span-1">
            <Select
              label="Business Unit"
              value={form.businessUnit}
              onChange={(e) => setForm({ ...form, businessUnit: e.target.value })}
              options={[{ value: '', label: 'Select BU...' }, ...bus.map((b) => ({ value: b._id, label: b.name }))]}
            />
          </div>
          <div className="md:col-span-2">
            <Input label="Menu Name (optional)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Dinner Menu" />
          </div>
          <Button onClick={handleCreateMenu} disabled={creating} className="w-full">
            <Plus size={15} /> {creating ? 'Creating...' : 'Create Menu'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 min-h-[560px]">
        {/* LEFT: created menus list */}
        <div className="xl:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-semibold text-slate-800 text-sm">Created Menus (BU-wise)</h3>
                <p className="text-xs text-slate-500 mt-1">Click a menu row to open its items</p>
              </div>
              <span className="text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-full px-2.5 py-1">{menus.length}</span>
            </div>
            <div className="flex flex-col gap-2 mt-3 sm:flex-row sm:items-center">
              <SearchInput value={listQ} onChange={(v) => { setListQ(v); setListPage(1); }} placeholder="Search menu / BU..." className="flex-1" />
              <select value={listBU} onChange={(e) => { setListBU(e.target.value); setListPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                <option value="">All BUs</option>
                {bus.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
            </div>
          </div>

          <div className="p-3 space-y-2 overflow-auto flex-1">
            {loadingMenus && menus.length === 0 && (
              <p className="text-sm text-slate-400 p-3">Loading menus...</p>
            )}
            {!loadingMenus && filteredMenus.length === 0 && (
              <div className="p-8 text-center text-slate-400">
                <Store size={28} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm font-medium text-slate-500">No menus created yet</p>
                <p className="text-xs mt-1">Select a BU and create a menu.</p>
              </div>
            )}

            {pagedMenus.map((m) => {
              const active = m._id === menuId;
              return (
                <button
                  key={m._id}
                  onClick={() => handleSelectMenu(m._id)}
                  className={`w-full text-left border rounded-xl p-4 transition ${active ? 'border-orange-300 bg-orange-50 shadow-sm' : 'border-slate-100 hover:border-orange-200 hover:bg-slate-50 bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className={`text-xs font-semibold uppercase tracking-wide ${active ? 'text-orange-700' : 'text-slate-500'}`}>
                        {m.businessUnit?.name || 'Business Unit'}
                      </p>
                      <p className="font-semibold text-slate-800 mt-1 truncate">{m.name || 'Untitled Menu'}</p>
                      <p className="text-xs text-slate-500 mt-1">{(m.items || []).length} items</p>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <Badge variant={m.isPublished ? 'green' : 'amber'}>{m.isPublished ? 'Published' : 'Draft'}</Badge>
                      {active && <span className="text-[11px] text-orange-600 font-medium">Selected</span>}
                    </div>
                  </div>
                </button>
              );
            })}
            <div className="pt-2">
              <Pagination page={safeListPage} totalPages={listTotalPages} total={listTotal} pageSize={listPageSize} onPageChange={setListPage} onPageSizeChange={setListPageSize} />
            </div>
          </div>
        </div>

        {/* RIGHT: selected menu items/options */}
        <div className="xl:col-span-8 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-slate-800 text-sm">Menu Items / Options</h3>
                {selectedMenu && <Badge variant={selectedMenu.isPublished ? 'green' : 'amber'}>{selectedMenu.isPublished ? 'Published' : 'Draft'}</Badge>}
              </div>
              {selectedMenu ? (
                <p className="text-xs text-slate-500 mt-1">
                  <span className="font-medium text-slate-700">{selectedMenu.businessUnit?.name || 'Business Unit'}</span>
                  {' · '}
                  {selectedMenu.name || 'Untitled Menu'}
                  {' · '}
                  {items.length} item{items.length === 1 ? '' : 's'}
                </p>
              ) : (
                <p className="text-xs text-slate-500 mt-1">Select a menu from the left list to view/add items.</p>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button onClick={openAddItem} variant="secondary" disabled={!menuId}>
                <Plus size={15} /> Add Item
              </Button>
              {menuId && items.some(i => !i.imageUrl) && (
                <Button onClick={handleAutoAssignImages} variant="secondary" disabled={autoAssigning} className="border-purple-200 text-purple-700 hover:bg-purple-50">
                  {autoAssigning ? '⏳ Assigning...' : '🖼️ Auto Photos'}
                </Button>
              )}
              <Button onClick={handlePublish} variant="success" disabled={!menuId || publishing || items.length === 0}>
                <Send size={15} /> {publishing ? 'Publishing...' : 'Published'}
              </Button>
              <Button onClick={handleDeleteMenu} variant="outline" disabled={!menuId} className="border-red-200 text-red-600 hover:bg-red-50">
                <Trash2 size={15} /> Delete Menu
              </Button>
            </div>
          </div>

          <div className="px-5 py-2 bg-emerald-50 border-b border-emerald-100 text-xs text-emerald-700">
            Menu is always published. Items you add/update are available for customers.
          </div>

          <div className="p-5 flex-1 overflow-auto">
            {!menuId ? (
              <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center text-slate-400">
                <UtensilsCrossed size={34} className="mb-3 opacity-40" />
                <p className="font-medium text-slate-600">No menu selected</p>
                <p className="text-sm mt-1">Create a BU menu or click a menu row on the left.</p>
              </div>
            ) : items.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-10 text-center">
                <p className="text-slate-600 font-medium">No items in this menu</p>
                <p className="text-slate-400 text-sm mt-1">Click <span className="font-medium">Add Item</span> to create menu options.</p>
                <div className="mt-4">
                  <Button onClick={openAddItem}><Plus size={15} /> Add First Item</Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {items.map((item) => (
                  <div key={item._id} className="border border-slate-100 rounded-xl p-4 hover:border-slate-200 transition">
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <UtensilsCrossed size={18} className="text-slate-400" />
                        )}
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${item.isVeg ? 'border-green-500' : 'border-red-500'}`}>
                        <div className={`w-2 h-2 rounded-full ${item.isVeg ? 'bg-green-500' : 'bg-red-500'}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-slate-800 truncate">{item.name}</p>
                            <p className="text-xs text-slate-500">{item.category || 'Uncategorized'}{item.portionSize ? ` · ${item.portionSize}` : ''}</p>
                          </div>
                          <p className="text-orange-600 font-semibold text-sm whitespace-nowrap">Rs {item.sellingPrice}</p>
                        </div>
                        {item.description && <p className="text-xs text-slate-500 mt-2 line-clamp-2">{item.description}</p>}
                        <div className="mt-3 flex items-center justify-between">
                          <span className={`text-xs ${item.isAvailable === false ? 'text-slate-400' : 'text-emerald-600'}`}>
                            {item.isAvailable === false ? 'Unavailable' : 'Available'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button onClick={() => openEditItem(item)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600" title="Edit">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => handleDeleteItem(item._id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={itemModal} onClose={() => { setItemModal(false); setEditingItemId(null); }} title={editingItemId ? 'Edit Menu Item' : 'Add Menu Item'}>
        <div className="space-y-3">
          <Input label="Item Name" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="e.g. Chicken Curry" />
          <Input label="Category" value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} placeholder="e.g. Curry" />
          <Input label="Description" value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} placeholder="Short description" />
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Item Photo (optional)</label>
            <div className="flex items-start gap-3">
              <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                {itemForm.imageUrl && !imagePreviewError ? (
                  <img src={itemForm.imageUrl} alt="Preview" className="w-full h-full object-cover" onError={() => setImagePreviewError(true)} />
                ) : (
                  <span className="text-[11px] text-slate-400 text-center px-1">No photo</span>
                )}
              </div>
              <div className="flex-1 space-y-2">
                <input type="file" accept="image/*" onChange={handleImageFileChange} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-orange-700 hover:file:bg-orange-100" />
                <Input label="" value={itemForm.imageUrl?.startsWith('data:') ? '' : itemForm.imageUrl} onChange={(e) => { setImagePreviewError(false); setItemForm({ ...itemForm, imageUrl: e.target.value }); }} placeholder="Or paste image URL (https://...)" />
                <div className="pt-1">
                  <p className="text-[11px] font-medium text-slate-500 mb-2">Quick curry pics (one bowl)</p>
                  <div className="grid grid-cols-3 gap-2">
                    {PRESET_MENU_IMAGES.map((img) => (
                      <button
                        key={img.url}
                        type="button"
                        onClick={async () => {
                          try {
                            setImagePreviewError(false);
                            const dataUrl = await imageToDataUrl(img.url, 900, 0.78);
                            setItemForm((f) => ({ ...f, imageUrl: dataUrl }));
                          } catch (err) {
                            setImagePreviewError(false);
                            setItemForm((f) => ({ ...f, imageUrl: img.url }));
                            toast.error('Photo selected, but preview conversion failed. URL will be used.');
                          }
                        }}
                        className={`rounded-lg border overflow-hidden text-left ${itemForm.imageUrl === img.url ? 'border-orange-400 ring-2 ring-orange-100' : 'border-slate-200 hover:border-orange-200'}`}
                        title={img.label}
                      >
                        <img src={img.url} alt={img.label} className="w-full h-14 object-cover" />
                        <div className="px-1.5 py-1 text-[10px] text-slate-600 truncate bg-white">{img.label}</div>
                      </button>
                    ))}
                  </div>
                </div>
                {itemForm.imageUrl ? (
                  <button type="button" onClick={() => { setItemForm({ ...itemForm, imageUrl: '' }); setImagePreviewError(false); }} className="text-xs text-red-600 hover:underline">Remove photo</button>
                ) : null}
                {itemForm.imageUrl?.startsWith('data:') ? <p className="text-[11px] text-slate-500">Photo selected (saved to database).</p> : null}
              </div>
            </div>
          </div>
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

      <Modal
        isOpen={deleteModal}
        onClose={() => { if (!deletingMenu) { setDeleteModal(false); setDeletePassword(''); setDeleteError(''); if (deletePasswordRef.current) deletePasswordRef.current.value = ''; } }}
        title="Delete Menu"
      >
        <form className="space-y-4" onSubmit={confirmDeleteMenu}>
          <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-sm text-red-700">
            This will permanently delete <span className="font-semibold">{selectedMenu?.businessUnit?.name || selectedMenu?.name || 'this menu'}</span> and all its items.
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">Admin Password</label>
            <input
              ref={deletePasswordRef}
              name="password"
              type="password"
              value={deletePassword}
              onChange={(e) => { setDeletePassword(e.target.value); if (deleteError) setDeleteError(''); }}
              placeholder="Enter admin password"
              autoFocus
              autoComplete="current-password"
              className={`w-full px-3 py-2.5 rounded-xl border bg-white text-sm outline-none focus:border-orange-400 ${deleteError ? 'border-red-300 bg-red-50' : 'border-slate-200'}`}
            />
            {deleteError && <p className="text-xs text-red-500">{deleteError}</p>}
          </div>
          <p className="text-xs text-slate-500">Enter admin delete password (or your admin login password).</p>
          <p className="text-[11px] text-slate-400">Local default (if configured): 1234</p>
          <div className="flex gap-3 pt-1">
            <Button type="button" variant="secondary" onClick={() => { setDeleteModal(false); setDeletePassword(''); setDeleteError(''); if (deletePasswordRef.current) deletePasswordRef.current.value = ''; }} className="flex-1" disabled={deletingMenu}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1 bg-red-600 hover:bg-red-700" disabled={deletingMenu}>
              {deletingMenu ? 'Deleting...' : 'Delete Menu'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}



