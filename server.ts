import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  createBookingTransaction,
  createMaintenanceLog,
  getAdminOverview,
  getPublicCatalog,
  getRentalsForUser,
  recordPayment,
  recordVehicleInspection,
  updatePaymentVerification,
  updateUserKyc,
  updateUserVerificationStatus,
  updateVehicleStatus,
} from './src/db/repository.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

dotenv.config();

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/catalog', async (_req, res) => {
  try {
    const catalog = await getPublicCatalog();
    res.json(catalog);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to load catalog.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Invalid user claims.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );
    res.json(dbUser);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to load user profile.';
    res.status(500).json({ error: msg });
  }
});

app.put('/api/me/kyc', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );
    const {
      fullName,
      whatsappNumber,
      nikKtp,
      simNumber,
      ktpFileUrl,
      simFileUrl,
    } = req.body ?? {};

    if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof whatsappNumber !== 'string' ||
      !whatsappNumber.trim() ||
      typeof nikKtp !== 'string' ||
      !/^\d{16}$/.test(nikKtp.trim()) ||
      typeof simNumber !== 'string' ||
      !simNumber.trim()
    ) {
      res.status(400).json({
        error:
          'Nama lengkap, nomor WhatsApp, NIK KTP (16 digit), dan nomor SIM wajib diisi.',
      });
      return;
    }

    const updated = await updateUserKyc(dbUser.userId, {
      fullName: fullName.trim().slice(0, 100),
      whatsappNumber: whatsappNumber.trim().slice(0, 20),
      nikKtp: nikKtp.trim(),
      simNumber: simNumber.trim().slice(0, 20),
      ktpFileUrl:
        typeof ktpFileUrl === 'string' && ktpFileUrl.trim()
          ? ktpFileUrl.trim().slice(0, 200)
          : 'e-KTP_Uploaded.jpg',
      simFileUrl:
        typeof simFileUrl === 'string' && simFileUrl.trim()
          ? simFileUrl.trim().slice(0, 200)
          : 'SIM_Uploaded.jpg',
    });

    res.json(updated);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to update KYC profile.';
    res.status(400).json({ error: msg });
  }
});

app.get('/api/rentals', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );
    const includeAll =
      dbUser.role === 'Admin' || dbUser.role === 'Inspector';
    const data = await getRentalsForUser(dbUser.userId, includeAll);
    res.json(data);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to load rentals.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/rentals', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );

    const {
      vehicleId,
      pickupBranchId,
      returnBranchId,
      driverId,
      serviceType,
      startDatetime,
      days,
      addonIds,
    } = req.body ?? {};

    const parsedVehicleId = Number(vehicleId);
    const parsedPickupId = Number(pickupBranchId);
    const parsedReturnId = Number(returnBranchId);
    const parsedDays = Number(days);

    if (
      !Number.isInteger(parsedVehicleId) ||
      !Number.isInteger(parsedPickupId) ||
      !Number.isInteger(parsedReturnId) ||
      !Number.isInteger(parsedDays) ||
      parsedDays < 1 ||
      parsedDays > 60
    ) {
      res.status(400).json({ error: 'Invalid booking parameters.' });
      return;
    }

    if (serviceType !== 'Self-Drive' && serviceType !== 'With Driver') {
      res.status(400).json({ error: 'Invalid service type.' });
      return;
    }

    const start = startDatetime ? new Date(startDatetime) : new Date();
    if (Number.isNaN(start.getTime())) {
      res.status(400).json({ error: 'Invalid start date/time.' });
      return;
    }
    const end = new Date(start.getTime() + parsedDays * 24 * 60 * 60 * 1000);

    const sanitizedAddons = Array.isArray(addonIds)
      ? addonIds.map(Number).filter(Number.isInteger)
      : [];

    const rental = await createBookingTransaction({
      userId: dbUser.userId,
      vehicleId: parsedVehicleId,
      pickupBranchId: parsedPickupId,
      returnBranchId: parsedReturnId,
      driverId:
        serviceType === 'With Driver' && driverId ? Number(driverId) : null,
      serviceType,
      startDatetime: start,
      endDatetime: end,
      days: parsedDays,
      addonIds: sanitizedAddons,
    });

    res.status(201).json(rental);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to create booking.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/payments', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );
    const { rentalId, paymentChannel, amountPaid, proofFileUrl } =
      req.body ?? {};

    const parsedRentalId = Number(rentalId);
    const parsedAmount = Number(amountPaid);
    const allowedChannels = ['QRIS', 'Transfer Bank', 'E-Wallet', 'Cash'];

    if (
      !Number.isInteger(parsedRentalId) ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      !allowedChannels.includes(paymentChannel)
    ) {
      res.status(400).json({ error: 'Invalid payment payload.' });
      return;
    }

    const payment = await recordPayment({
      rentalId: parsedRentalId,
      userId: dbUser.userId,
      isAdmin: dbUser.role === 'Admin',
      paymentChannel,
      amountPaid: parsedAmount,
      proofFileUrl:
        typeof proofFileUrl === 'string' && proofFileUrl.trim()
          ? proofFileUrl.trim().slice(0, 200)
          : 'bukti_pembayaran.jpg',
    });

    res.status(201).json(payment);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to record payment.';
    res.status(400).json({ error: msg });
  }
});

app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );
    if (dbUser.role !== 'Admin') {
      res.status(403).json({ error: 'Forbidden: Admin access required.' });
      return;
    }
    const data = await getAdminOverview();
    res.json(data);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to load admin data.';
    res.status(500).json({ error: msg });
  }
});

app.patch(
  '/api/admin/users/:id/verify',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid || !req.user.email) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }
      const dbUser = await getOrCreateUser(
        req.user.uid,
        req.user.email,
        req.user.name,
      );
      if (dbUser.role !== 'Admin') {
        res.status(403).json({ error: 'Forbidden: Admin access required.' });
        return;
      }

      const targetId = Number(req.params.id);
      const { status } = req.body ?? {};
      if (
        !Number.isInteger(targetId) ||
        !['Verified', 'Rejected', 'Pending'].includes(status)
      ) {
        res.status(400).json({ error: 'Invalid user verification payload.' });
        return;
      }

      const updated = await updateUserVerificationStatus(targetId, status);
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to update verification.';
      res.status(500).json({ error: msg });
    }
  },
);

app.patch(
  '/api/admin/payments/:id/verify',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid || !req.user.email) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }
      const dbUser = await getOrCreateUser(
        req.user.uid,
        req.user.email,
        req.user.name,
      );
      if (dbUser.role !== 'Admin') {
        res.status(403).json({ error: 'Forbidden: Admin access required.' });
        return;
      }

      const paymentId = Number(req.params.id);
      const { status } = req.body ?? {};
      if (
        !Number.isInteger(paymentId) ||
        !['Verified', 'Rejected'].includes(status)
      ) {
        res.status(400).json({ error: 'Invalid payment verification payload.' });
        return;
      }

      const updated = await updatePaymentVerification(paymentId, status);
      if (!updated) {
        res.status(404).json({ error: 'Payment not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Failed to verify payment.';
      res.status(500).json({ error: msg });
    }
  },
);

app.patch(
  '/api/admin/vehicles/:id/status',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid || !req.user.email) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }
      const dbUser = await getOrCreateUser(
        req.user.uid,
        req.user.email,
        req.user.name,
      );
      if (dbUser.role !== 'Admin') {
        res.status(403).json({ error: 'Forbidden: Admin access required.' });
        return;
      }

      const vehicleId = Number(req.params.id);
      const { status } = req.body ?? {};
      if (
        !Number.isInteger(vehicleId) ||
        !['Available', 'Rented', 'Maintenance'].includes(status)
      ) {
        res.status(400).json({ error: 'Invalid vehicle status payload.' });
        return;
      }

      const updated = await updateVehicleStatus(vehicleId, status);
      if (!updated) {
        res.status(404).json({ error: 'Vehicle not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to update vehicle status.';
      res.status(500).json({ error: msg });
    }
  },
);

app.post(
  '/api/admin/maintenance',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid || !req.user.email) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }
      const dbUser = await getOrCreateUser(
        req.user.uid,
        req.user.email,
        req.user.name,
      );
      if (dbUser.role !== 'Admin') {
        res.status(403).json({ error: 'Forbidden: Admin access required.' });
        return;
      }

      const { vehicleId, serviceType, cost, targetOdometer, notes } =
        req.body ?? {};
      const parsedVehicleId = Number(vehicleId);
      const parsedCost = Number(cost);
      const parsedTargetOdo = Number(targetOdometer);

      if (
        !Number.isInteger(parsedVehicleId) ||
        typeof serviceType !== 'string' ||
        !serviceType.trim() ||
        !Number.isFinite(parsedCost) ||
        parsedCost < 0 ||
        !Number.isInteger(parsedTargetOdo) ||
        parsedTargetOdo < 0
      ) {
        res.status(400).json({ error: 'Invalid maintenance log payload.' });
        return;
      }

      const created = await createMaintenanceLog({
        vehicleId: parsedVehicleId,
        serviceType: serviceType.trim().slice(0, 100),
        cost: parsedCost,
        targetOdometer: parsedTargetOdo,
        notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : '',
      });
      res.status(201).json(created);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to save maintenance log.';
      res.status(500).json({ error: msg });
    }
  },
);

app.post('/api/inspections', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user?.uid || !req.user.email) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const dbUser = await getOrCreateUser(
      req.user.uid,
      req.user.email,
      req.user.name,
    );
    if (dbUser.role !== 'Admin' && dbUser.role !== 'Inspector') {
      res
        .status(403)
        .json({ error: 'Forbidden: Inspector or Admin access required.' });
      return;
    }

    const {
      rentalId,
      stage,
      odometerReading,
      fuelPercentage,
      conditionNotes,
      lateHours,
      damageFee,
    } = req.body ?? {};

    const parsedRentalId = Number(rentalId);
    const parsedOdo = Number(odometerReading);
    const parsedFuel = Number(fuelPercentage);
    const parsedLate = Number(lateHours ?? 0);
    const parsedDamage = Number(damageFee ?? 0);

    if (
      !Number.isInteger(parsedRentalId) ||
      (stage !== 'Pickup' && stage !== 'Return') ||
      !Number.isInteger(parsedOdo) ||
      parsedOdo < 0 ||
      !Number.isInteger(parsedFuel) ||
      parsedFuel < 0 ||
      parsedFuel > 100 ||
      !Number.isInteger(parsedLate) ||
      parsedLate < 0 ||
      !Number.isFinite(parsedDamage) ||
      parsedDamage < 0
    ) {
      res.status(400).json({ error: 'Invalid inspection report payload.' });
      return;
    }

    const inspection = await recordVehicleInspection({
      rentalId: parsedRentalId,
      inspectorId: dbUser.userId,
      stage,
      odometerReading: parsedOdo,
      fuelPercentage: parsedFuel,
      conditionNotes:
        typeof conditionNotes === 'string'
          ? conditionNotes.trim().slice(0, 1000)
          : '',
      lateHours: parsedLate,
      damageFee: parsedDamage,
    });

    res.status(201).json(inspection);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Failed to save inspection.';
    res.status(400).json({ error: msg });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RentalHub server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
