const Menu = require('../models/Menu');
const MenuItem = require('../models/MenuItem');
const User = require('../models/User');
const { success, error } = require('../utils/apiResponse');

// ─── Admin: List menus ────────────────────────────────────────────────────────
exports.listMenus = async (req, res) => {
  try {
    const filter = {};
    if (req.query.businessUnit) filter.businessUnit = req.query.businessUnit;
    if (req.query.isPublished !== undefined) filter.isPublished = req.query.isPublished === 'true';

    const menus = await Menu.find(filter)
      .populate('businessUnit', 'name code')
      .populate('items')
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(100);
    return success(res, menus);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Get one menu ──────────────────────────────────────────────────────
exports.getMenu = async (req, res) => {
  try {
    const menu = await Menu.findById(req.params.id)
      .populate('businessUnit', 'name code')
      .populate('items');
    if (!menu) return error(res, 'Menu not found', 404);
    return success(res, menu);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Create menu (catalog) ─────────────────────────────────────────────
exports.createMenu = async (req, res) => {
  try {
    const { businessUnit, name, date } = req.body;
    if (!businessUnit) return error(res, 'businessUnit is required', 400);

    // One menu per BU: reuse existing menu instead of creating duplicates.
    const existing = await Menu.findOne({ businessUnit });
    if (existing) {
      if ((name || '').trim() && !existing.name) existing.name = String(name).trim();
      existing.isPublished = true;
      await existing.save();
      const populated = await Menu.findById(existing._id)
        .populate('businessUnit', 'name code')
        .populate('items');
      return success(res, populated, 'Menu already exists for this business unit. Add items to it.', 200);
    }

    const menu = await Menu.create({
      businessUnit,
      name: (name || '').trim(),
      date: (date || '').trim(), // optional legacy field
      isPublished: true,
      createdBy: req.user._id,
    });
    const populated = await Menu.findById(menu._id)
      .populate('businessUnit', 'name code')
      .populate('items');
    return success(res, populated, 'Menu created', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Add item to menu ─────────────────────────────────────────────────
exports.addItem = async (req, res) => {
  try {
    const menu = await Menu.findById(req.params.id);
    if (!menu) return error(res, 'Menu not found', 404);

    const { name, sellingPrice } = req.body;
    if (!name || String(name).trim().length < 2) return error(res, 'Item name is required', 400);
    if (sellingPrice === undefined || sellingPrice === null || Number(sellingPrice) < 0 || Number.isNaN(Number(sellingPrice))) {
      return error(res, 'Valid selling price is required', 400);
    }

    const item = await MenuItem.create({
      name: String(name).trim(),
      category: req.body.category?.trim() || '',
      imageUrl: req.body.imageUrl?.trim() || null,
      description: req.body.description?.trim() || '',
      sellingPrice: Number(sellingPrice),
      portionSize: req.body.portionSize?.trim() || '',
      isVeg: req.body.isVeg === true || req.body.isVeg === 'true',
      isAvailable: !(req.body.isAvailable === false || req.body.isAvailable === 'false'),
    });
    menu.items.push(item._id);
    menu.isPublished = true;
    await menu.save();
    const populated = await Menu.findById(menu._id).populate('businessUnit', 'name code').populate('items');
    return success(res, { menu: populated, item }, 'Item added', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Update menu item ──────────────────────────────────────────────────
exports.updateItem = async (req, res) => {
  try {
    const menu = await Menu.findById(req.params.id);
    if (!menu) return error(res, 'Menu not found', 404);
    if (!menu.items.map(String).includes(String(req.params.itemId))) {
      return error(res, 'Item does not belong to this menu', 400);
    }

    const allowed = ['name', 'category', 'imageUrl', 'description', 'sellingPrice', 'portionSize', 'isVeg', 'isAvailable'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.name !== undefined) updates.name = String(updates.name).trim();
    if (updates.category !== undefined) updates.category = String(updates.category).trim();
    if (updates.description !== undefined) updates.description = String(updates.description).trim();
    if (updates.portionSize !== undefined) updates.portionSize = String(updates.portionSize).trim();
    if (updates.imageUrl !== undefined) updates.imageUrl = String(updates.imageUrl).trim() || null;
    if (updates.sellingPrice !== undefined) updates.sellingPrice = Number(updates.sellingPrice);
    if (updates.isVeg !== undefined) updates.isVeg = updates.isVeg === true || updates.isVeg === 'true';
    if (updates.isAvailable !== undefined) updates.isAvailable = updates.isAvailable === true || updates.isAvailable === 'true';

    const item = await MenuItem.findByIdAndUpdate(req.params.itemId, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) return error(res, 'Menu item not found', 404);
    const populated = await Menu.findById(menu._id).populate('businessUnit', 'name code').populate('items');
    return success(res, { item, menu: populated }, 'Item updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Delete menu item ──────────────────────────────────────────────────
exports.deleteItem = async (req, res) => {
  try {
    const menu = await Menu.findById(req.params.id);
    if (!menu) return error(res, 'Menu not found', 404);
    if (!menu.items.map(String).includes(String(req.params.itemId))) {
      return error(res, 'Item does not belong to this menu', 400);
    }

    menu.items = menu.items.filter((id) => String(id) !== String(req.params.itemId));
    menu.isPublished = true;
    await menu.save();
    await MenuItem.findByIdAndDelete(req.params.itemId);
    const populated = await Menu.findById(menu._id).populate('businessUnit', 'name code').populate('items');
    return success(res, { menu: populated, menuId: menu._id, itemId: req.params.itemId }, 'Item deleted');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Publish menu ──────────────────────────────────────────────────────
exports.publishMenu = async (req, res) => {
  try {
    const menu = await Menu.findById(req.params.id).populate('items');
    if (!menu) return error(res, 'Menu not found', 404);
    if (menu.items.length === 0) return error(res, 'Cannot publish an empty menu', 400);
    menu.isPublished = true;
    await menu.save();
    const populated = await Menu.findById(menu._id).populate('businessUnit', 'name code').populate('items');
    return success(res, populated, 'Menu published');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Delete menu (admin password only) ────────────────────────────────
exports.deleteMenu = async (req, res) => {
  try {
    const raw = req.body;
    const password = String(
      (raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw.password ?? raw.adminPassword ?? raw.pass) : raw) || ''
    ).trim();
    if (!password) return error(res, 'Admin password is required', 400);

    const configured = process.env.MENU_DELETE_PASSWORD;
    let allowed = false;
    if (configured && password === String(configured)) {
      allowed = true;
    } else {
      // Fallback: verify logged-in admin account password
      const admin = await User.findById(req.user._id).select('+passwordHash');
      if (admin?.passwordHash && admin.passwordHash !== 'pending_otp_verification') {
        allowed = await admin.comparePassword(password);
      }
    }

    if (!allowed) return error(res, 'Invalid admin password', 403);

    const menu = await Menu.findById(req.params.id);
    if (!menu) return error(res, 'Menu not found', 404);

    const itemIds = (menu.items || []).map((id) => id);
    if (itemIds.length > 0) {
      await MenuItem.deleteMany({ _id: { $in: itemIds } });
    }
    await Menu.deleteOne({ _id: menu._id });

    return success(res, { id: menu._id, businessUnit: menu.businessUnit }, 'Menu deleted');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Customer: Get active menu for BU (not date-specific) ────────────────────

exports.getTodayMenu = async (req, res) => {
  try {
    const { businessUnit } = req.query;
    if (!businessUnit) return error(res, 'businessUnit is required', 400);

    const menu = await Menu.findOne({
      businessUnit,
      isPublished: true,
    })
      .sort({ updatedAt: -1, createdAt: -1 })
      .populate({
        path: 'items',
        match: { isAvailable: true },
      });

    if (!menu) return success(res, null, 'No menu available');
    return success(res, menu);
  } catch (err) {
    return error(res, err.message, 500);
  }
};
