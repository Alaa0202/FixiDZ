// parts.js
// Routes for the spare parts (inventory) of the logged-in shop.
// GET    /api/parts?search=&categoryId=&status=  → list with search and filters + the numbers of the cards
// GET    /api/parts/low-stock                    → every part that needs restocking (quantity <= minimum)
// POST   /api/parts                              → add a part
// PUT    /api/parts/:id                          → edit a part (the "In stock" field is the manual stock adjustment)
// DELETE /api/parts/:id                          → delete a part (refused while it is used on a repair)
// Stock used by repairs is changed in repairParts.js, never here.

import express from 'express';
import prisma from '../lib/prisma.js';
import { isValidId } from '../lib/ids.js';
import { verifyFirebaseToken, requireShop } from '../middleware/auth.js';
import { MAX_PRICE, MAX_QUANTITY, TRANSACTION_OPTIONS, StockError, addStockFlags, getStockSummary, parseWholeNumber } from '../lib/partStock.js';

const router = express.Router();

// Every route in this file needs a logged-in user with a shop
router.use(verifyFirebaseToken, requireShop);

// The allowed values of the status filter ("in" = in stock, above the minimum)
const STATUS_FILTERS = ['all', 'in', 'low', 'out'];

// Checks the fields of a part form (used by POST and PUT).
// partIdToIgnore = the part being edited (so it is not "a duplicate of itself").
// Returns { fieldErrors, fieldCodes, values }: fieldErrors is empty when everything is correct.
// fieldCodes holds a stable code per field, translated by the client (SRS NFR-04).
async function validatePartFields(body, shopId, partIdToIgnore) {
  const fieldErrors = {}; // field name → error message (English)
  const fieldCodes = {}; // field name → error code

  const name = String(body.name || '').trim();
  const nameIsValid = name !== '' && name.length <= 100;
  const categoryGiven = body.categoryId !== undefined && body.categoryId !== null && body.categoryId !== '';
  const requestedCategoryId = Number(body.categoryId);

  // Look for a part with the same name and for the category at the same time (only in THIS shop)
  const [sameName, category] = await Promise.all([
    nameIsValid
      ? prisma.part.findFirst({
          where: {
            shopId,
            name: { equals: name, mode: 'insensitive' },
            ...(partIdToIgnore ? { NOT: { id: partIdToIgnore } } : {}),
          },
        })
      : null,
    categoryGiven && isValidId(requestedCategoryId)
      ? prisma.partCategory.findFirst({ where: { id: requestedCategoryId, shopId } })
      : null,
  ]);

  // --- Name (required, unique in this shop, ignoring upper/lower case) ---
  if (!name) {
    fieldErrors.name = 'Part name is required';
    fieldCodes.name = 'partNameRequired';
  } else if (name.length > 100) {
    fieldErrors.name = 'Part name must have 100 characters or less';
    fieldCodes.name = 'partNameTooLong';
  } else if (sameName) {
    fieldErrors.name = 'A part with this name already exists';
    fieldCodes.name = 'partNameExists';
  }

  // --- Category (optional): must belong to THIS shop ---
  let categoryId = null;
  if (categoryGiven) {
    if (!category) {
      fieldErrors.categoryId = 'Category not found in your shop';
      fieldCodes.categoryId = 'categoryNotFound';
    } else {
      categoryId = category.id;
    }
  }

  // --- Description (optional) ---
  const description = String(body.description || '').trim() || null;
  if (description && description.length > 500) {
    fieldErrors.description = 'Description must have 500 characters or less';
    fieldCodes.description = 'descriptionTooLong';
  }

  // --- Quantity in stock (required), minimum (empty = 0) and unit price (empty = 0): whole numbers >= 0 ---
  const quantity = parseWholeNumber(body.quantity, 0, MAX_QUANTITY);
  if (quantity === null) {
    fieldErrors.quantity = 'In stock must be a whole number, 0 or more';
    fieldCodes.quantity = 'stockQuantityInvalid';
  }

  let minQuantity = 0;
  if (body.minQuantity !== undefined && body.minQuantity !== null && body.minQuantity !== '') {
    minQuantity = parseWholeNumber(body.minQuantity, 0, MAX_QUANTITY);
    if (minQuantity === null) {
      fieldErrors.minQuantity = 'Minimum must be a whole number, 0 or more';
      fieldCodes.minQuantity = 'minQuantityInvalid';
    }
  }

  let unitPrice = 0;
  if (body.unitPrice !== undefined && body.unitPrice !== null && body.unitPrice !== '') {
    unitPrice = parseWholeNumber(body.unitPrice, 0, MAX_PRICE);
    if (unitPrice === null) {
      fieldErrors.unitPrice = 'Unit cost must be a whole number of DA, 0 or more';
      fieldCodes.unitPrice = 'unitPriceInvalid';
    }
  }

  return { fieldErrors, fieldCodes, values: { name, categoryId, description, quantity, minQuantity, unitPrice } };
}

// Reads the part id of the address (returns null if it is not a number)
function readPartId(req) {
  const id = Number(req.params.id);
  return isValidId(id) ? id : null;
}

// ---------------------------------------------------------------------------
// GET /api/parts → the parts of this shop, with filters, and the numbers of the cards
// ---------------------------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const status = req.query.status || 'all';
    const categoryIdText = req.query.categoryId || '';

    if (!STATUS_FILTERS.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${STATUS_FILTERS.join(', ')}`, code: 'invalidRequest' });
    }
    let categoryId = null;
    if (categoryIdText) {
      categoryId = Number(categoryIdText);
      if (!isValidId(categoryId)) {
        return res.status(400).json({ error: 'categoryId must be a number', code: 'invalidRequest' });
      }
    }

    // All the parts of this shop (a shop has a few thousand parts at most), then filter them here
    const allParts = await prisma.part.findMany({
      where: { shopId: req.shop.id },
      include: { category: true },
      orderBy: { name: 'asc' },
    });

    const parts = allParts
      .map(addStockFlags)
      .filter((part) => {
        if (categoryId !== null && part.categoryId !== categoryId) return false;
        if (status === 'in' && part.stockStatus !== 'ok') return false;
        if (status === 'low' && part.stockStatus !== 'low') return false;
        if (status === 'out' && part.stockStatus !== 'out') return false;
        if (search && !`${part.name} ${part.description || ''}`.toLowerCase().includes(search)) return false;
        return true;
      });

    // The cards always count the whole inventory, not only the filtered list
    res.status(200).json({ parts, summary: getStockSummary(allParts) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load the parts', code: 'couldNotLoadParts' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/parts/low-stock → the parts that need restocking (quantity <= minimum), emptiest first
// ---------------------------------------------------------------------------
router.get('/low-stock', async (req, res) => {
  try {
    const allParts = await prisma.part.findMany({
      where: { shopId: req.shop.id },
      include: { category: true },
      orderBy: { name: 'asc' },
    });
    const parts = allParts
      .map(addStockFlags)
      .filter((part) => part.isLowStock)
      .sort((a, b) => a.quantity - b.quantity);

    res.status(200).json({ count: parts.length, parts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load the low-stock parts', code: 'couldNotLoadLowStock' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/parts → add a part to this shop
// ---------------------------------------------------------------------------
router.post('/', async (req, res) => {
  try {
    const shopId = req.shop.id;
    const { fieldErrors, fieldCodes, values } = await validatePartFields(req.body || {}, shopId, null);

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({ error: 'Please fix the highlighted fields', code: 'fixFields', fields: fieldErrors, fieldCodes });
    }

    // shopId comes from the logged-in shop, never from the request body
    const part = await prisma.part.create({
      data: { shopId, ...values },
      include: { category: true },
    });

    res.status(201).json(addStockFlags(part));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not add the part', code: 'couldNotAddPart' });
  }
});

// ---------------------------------------------------------------------------
// PUT /api/parts/:id → edit a part of this shop
// Body: the same fields as POST. To change the stock by hand, send the new "quantity" together with
// "previousQuantity" (the number the user saw). If the stock changed in the meantime (a repair used
// some), the answer is 409 and nothing is overwritten. If quantity is unchanged, the stock is not touched.
// ---------------------------------------------------------------------------
router.put('/:id', async (req, res) => {
  try {
    const id = readPartId(req);
    if (id === null) {
      return res.status(400).json({ error: 'id must be a number', code: 'invalidRequest' });
    }
    const shopId = req.shop.id;
    const body = req.body || {};

    // The part must belong to THIS shop (otherwise it is "not found")
    const part = await prisma.part.findFirst({ where: { id, shopId } });
    if (!part) {
      return res.status(404).json({ error: 'Part not found', code: 'partNotFound' });
    }

    const { fieldErrors, fieldCodes, values } = await validatePartFields(body, shopId, id);

    // The number the user saw when opening the form (optional)
    let previousQuantity = null;
    if (body.previousQuantity !== undefined && body.previousQuantity !== null && body.previousQuantity !== '') {
      previousQuantity = parseWholeNumber(body.previousQuantity, 0, MAX_QUANTITY);
      if (previousQuantity === null) {
        fieldErrors.previousQuantity = 'previousQuantity must be a whole number, 0 or more';
        fieldCodes.previousQuantity = 'invalidRequest';
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({ error: 'Please fix the highlighted fields', code: 'fixFields', fields: fieldErrors, fieldCodes });
    }

    const { quantity, ...otherValues } = values;

    // Save in ONE transaction (all or nothing)
    const updatedPart = await prisma.$transaction(async (tx) => {
      // The stock is changed with a conditional update, so it never overwrites what a repair just took
      if (previousQuantity === null || quantity !== previousQuantity) {
        const stockWhere = { id, shopId };
        if (previousQuantity !== null) {
          stockWhere.quantity = previousQuantity;
        }
        const stockChange = await tx.part.updateMany({ where: stockWhere, data: { quantity } });
        if (stockChange.count !== 1) {
          const message = 'The stock changed since you opened this form. Close it and open it again.';
          throw new StockError(409, message, { quantity: message }, 'stockChangedReopen');
        }
      }
      return tx.part.update({ where: { id }, data: otherValues, include: { category: true } });
    }, TRANSACTION_OPTIONS);

    res.status(200).json(addStockFlags(updatedPart));
  } catch (error) {
    if (error instanceof StockError) {
      return res.status(error.status).json(error.toResponse());
    }
    console.error(error);
    res.status(500).json({ error: 'Could not update the part', code: 'couldNotUpdatePart' });
  }
});

// ---------------------------------------------------------------------------
// DELETE /api/parts/:id → delete a part of this shop (only when no repair uses it)
// ---------------------------------------------------------------------------
router.delete('/:id', async (req, res) => {
  try {
    const id = readPartId(req);
    if (id === null) {
      return res.status(400).json({ error: 'id must be a number', code: 'invalidRequest' });
    }

    const part = await prisma.part.findFirst({ where: { id, shopId: req.shop.id } });
    if (!part) {
      return res.status(404).json({ error: 'Part not found', code: 'partNotFound' });
    }

    const usedOn = await prisma.repairPart.count({ where: { partId: id } });
    if (usedOn > 0) {
      return res.status(409).json({
        error: `"${part.name}" is used on ${usedOn} ${usedOn === 1 ? 'repair' : 'repairs'} and cannot be deleted.`,
        code: 'partUsedOnRepairs',
        params: { name: part.name, count: usedOn },
      });
    }

    await prisma.part.delete({ where: { id } });
    res.status(200).json({ message: `Part "${part.name}" deleted` });
  } catch (error) {
    // The database refused the delete because a repair started using this part at the same moment
    // (Prisma code P2003, "foreign key failed"). The error can look different depending on the setup, so if
    // the code is not P2003 we look at the repairs once: only if the part IS used is it the 409 case.
    // Any other error stays a 500.
    let usedOnRepair = error.code === 'P2003';
    if (!usedOnRepair) {
      try {
        usedOnRepair = (await prisma.repairPart.count({ where: { partId: readPartId(req) } })) > 0;
      } catch {
        usedOnRepair = false;
      }
    }
    if (usedOnRepair) {
      return res.status(409).json({ error: 'This part is used on a repair and cannot be deleted.', code: 'partUsedOnRepair' });
    }
    console.error(error);
    res.status(500).json({ error: 'Could not delete the part', code: 'couldNotDeletePart' });
  }
});

export default router;
