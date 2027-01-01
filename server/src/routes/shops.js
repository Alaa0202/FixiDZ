// shops.js
// Routes for the shop of the logged-in user.
// POST /api/shops    → create the shop right after Firebase sign up (+ default categories)
// GET  /api/shops/me → get the shop of the logged-in user
// PUT  /api/shops/me → update the name, phone and address of that shop (Settings page)

import express from 'express';
import prisma from '../lib/prisma.js';
import { verifyFirebaseToken, requireShop } from '../middleware/auth.js';
import { validateShopInput } from '../lib/shopValidation.js';

const router = express.Router();

// Categories created automatically for every new shop
const DEFAULT_REPAIR_CATEGORIES = [
  'Cracked screen',
  'Battery',
  'Charging port',
  'Water damage',
  'No power',
  'Software',
  'Other',
];
const DEFAULT_PART_CATEGORIES = ['Screens', 'Batteries', 'Charging ports', 'Other'];

// Create the shop of the logged-in Firebase user
// Only verifyFirebaseToken here: the user has no shop yet, that is what we are creating.
router.post('/', verifyFirebaseToken, async (req, res) => {
  try {
    // Validate name (required), phone (required + format) and address
    const { values, fieldErrors, fieldCodes } = validateShopInput(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      // The main message is the first field error (with its code, for the translation)
      const firstField = Object.keys(fieldErrors)[0];
      return res.status(400).json({ error: fieldErrors[firstField], code: fieldCodes[firstField], fields: fieldErrors, fieldCodes });
    }

    // One Firebase user can only have one shop
    const existingShop = await prisma.shop.findUnique({ where: { ownerUid: req.uid } });
    if (existingShop) {
      return res.status(400).json({ error: 'This account already has a shop', code: 'shopExists' });
    }

    // Create the shop and its default categories in one go
    const shop = await prisma.shop.create({
      data: {
        name: values.name,
        phone: values.phone,
        address: values.address,
        ownerUid: req.uid, // the uid comes from the verified token, never from the body
        repairCategories: {
          create: DEFAULT_REPAIR_CATEGORIES.map((categoryName) => ({ name: categoryName, isDefault: true })),
        },
        partCategories: {
          create: DEFAULT_PART_CATEGORIES.map((categoryName) => ({ name: categoryName, isDefault: true })),
        },
      },
    });

    res.status(201).json(shop);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not create the shop', code: 'couldNotCreateShop' });
  }
});

// Return the shop of the logged-in user (403 from requireShop if there is none)
router.get('/me', verifyFirebaseToken, requireShop, (req, res) => {
  res.status(200).json(req.shop);
});

// Update the shop of the logged-in user (Settings page).
// Only name, phone and address can change; the shop is always req.shop (never an id from the body).
router.put('/me', verifyFirebaseToken, requireShop, async (req, res) => {
  try {
    // Same rules as sign up
    const { values, fieldErrors, fieldCodes } = validateShopInput(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      // The main message is the first field error (with its code, for the translation)
      const firstField = Object.keys(fieldErrors)[0];
      return res.status(400).json({ error: fieldErrors[firstField], code: fieldCodes[firstField], fields: fieldErrors, fieldCodes });
    }

    const updatedShop = await prisma.shop.update({
      where: { id: req.shop.id },
      data: { name: values.name, phone: values.phone, address: values.address },
    });

    res.status(200).json(updatedShop);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save the shop profile', code: 'couldNotSaveShop' });
  }
});

export default router;
