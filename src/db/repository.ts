import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  addons,
  branches,
  drivers,
  inspections,
  maintenanceLogs,
  payments,
  rentalAddons,
  rentals,
  users,
  vehicleCategories,
  vehicles,
} from './schema.ts';

export async function getPublicCatalog() {
  try {
    const [branchRows, categoryRows, vehicleRows, driverRows, addonRows] =
      await Promise.all([
        db.select().from(branches).orderBy(branches.branchId),
        db
          .select()
          .from(vehicleCategories)
          .orderBy(vehicleCategories.categoryId),
        db.select().from(vehicles).orderBy(vehicles.vehicleId),
        db.select().from(drivers).orderBy(drivers.driverId),
        db.select().from(addons).orderBy(addons.addonId),
      ]);

    return {
      branches: branchRows,
      categories: categoryRows,
      vehicles: vehicleRows,
      drivers: driverRows,
      addons: addonRows,
    };
  } catch (error) {
    console.error('Failed to fetch catalog:', error);
    throw new Error('Unable to load fleet catalog from database.', {
      cause: error,
    });
  }
}

export async function updateUserKyc(
  userId: number,
  input: {
    fullName: string;
    whatsappNumber: string;
    nikKtp: string;
    simNumber: string;
    ktpFileUrl: string;
    simFileUrl: string;
  },
) {
  try {
    const updated = await db
      .update(users)
      .set({
        fullName: input.fullName,
        whatsappNumber: input.whatsappNumber,
        nikKtp: input.nikKtp,
        simNumber: input.simNumber,
        ktpFileUrl: input.ktpFileUrl,
        simFileUrl: input.simFileUrl,
        verificationStatus: 'Pending',
      })
      .where(eq(users.userId, userId))
      .returning();

    return updated[0];
  } catch (error) {
    console.error('Failed to update KYC profile:', error);
    throw new Error(
      'Unable to save KYC details. Ensure NIK is unique and 16 digits.',
      { cause: error },
    );
  }
}

export async function getRentalsForUser(userId: number, includeAll: boolean) {
  try {
    const rentalRows = includeAll
      ? await db.select().from(rentals).orderBy(desc(rentals.rentalId))
      : await db
          .select()
          .from(rentals)
          .where(eq(rentals.userId, userId))
          .orderBy(desc(rentals.rentalId));

    const [
      userRows,
      vehicleRows,
      branchRows,
      driverRows,
      addonRows,
      rentalAddonRows,
      paymentRows,
      inspectionRows,
    ] = await Promise.all([
      db
        .select({
          userId: users.userId,
          fullName: users.fullName,
          email: users.email,
          verificationStatus: users.verificationStatus,
        })
        .from(users),
      db.select().from(vehicles),
      db.select().from(branches),
      db.select().from(drivers),
      db.select().from(addons),
      db.select().from(rentalAddons),
      db.select().from(payments).orderBy(desc(payments.paymentId)),
      db.select().from(inspections).orderBy(desc(inspections.inspectionId)),
    ]);

    const userMap = new Map(userRows.map((u) => [u.userId, u]));
    const vehicleMap = new Map(vehicleRows.map((v) => [v.vehicleId, v]));
    const branchMap = new Map(branchRows.map((b) => [b.branchId, b]));
    const driverMap = new Map(driverRows.map((d) => [d.driverId, d]));
    const addonMap = new Map(addonRows.map((a) => [a.addonId, a]));

    return rentalRows.map((r) => ({
      ...r,
      customer: userMap.get(r.userId) ?? null,
      vehicle: vehicleMap.get(r.vehicleId) ?? null,
      pickupBranch: branchMap.get(r.pickupBranchId) ?? null,
      returnBranch: branchMap.get(r.returnBranchId) ?? null,
      driver: r.driverId ? (driverMap.get(r.driverId) ?? null) : null,
      addons: rentalAddonRows
        .filter((ra) => ra.rentalId === r.rentalId)
        .map((ra) => ({
          ...ra,
          addonName: addonMap.get(ra.addonId)?.addonName ?? 'Add-on',
        })),
      payments: paymentRows.filter((p) => p.rentalId === r.rentalId),
      inspections: inspectionRows.filter((i) => i.rentalId === r.rentalId),
    }));
  } catch (error) {
    console.error('Failed to fetch rentals:', error);
    throw new Error('Unable to load rental records from database.', {
      cause: error,
    });
  }
}

export async function createBookingTransaction(input: {
  userId: number;
  vehicleId: number;
  pickupBranchId: number;
  returnBranchId: number;
  driverId: number | null;
  serviceType: 'Self-Drive' | 'With Driver';
  startDatetime: Date;
  endDatetime: Date;
  days: number;
  addonIds: number[];
}) {
  try {
    return await db.transaction(async (tx) => {
      const [vehicle] = await tx
        .select()
        .from(vehicles)
        .where(eq(vehicles.vehicleId, input.vehicleId))
        .limit(1);

      if (!vehicle) {
        throw new Error('Selected vehicle not found.');
      }
      if (vehicle.status !== 'Available') {
        throw new Error('Selected vehicle is no longer available.');
      }

      let driverFeeTotal = 0;
      if (input.serviceType === 'With Driver') {
        if (!input.driverId) {
          throw new Error('Please choose an available driver.');
        }
        const [driver] = await tx
          .select()
          .from(drivers)
          .where(eq(drivers.driverId, input.driverId))
          .limit(1);
        if (!driver || driver.status !== 'Available') {
          throw new Error('Selected driver is currently unavailable.');
        }
        driverFeeTotal = Number(driver.dailyFee) * input.days;
      }

      const allAddons = await tx.select().from(addons);
      const selectedAddons = allAddons.filter((a) =>
        input.addonIds.includes(a.addonId),
      );

      let addonsTotal = 0;
      const computedAddonRows = selectedAddons.map((a) => {
        const unitPrice = Number(a.price);
        const subtotal =
          a.pricingType === 'per_day' ? unitPrice * input.days : unitPrice;
        addonsTotal += subtotal;
        return {
          addonId: a.addonId,
          quantity: a.pricingType === 'per_day' ? input.days : 1,
          subtotal: subtotal.toFixed(2),
        };
      });

      const baseRentalCost = Number(vehicle.dailyRate) * input.days;
      const depositAmount = Number(vehicle.depositAmount);
      const grandTotal =
        baseRentalCost + driverFeeTotal + addonsTotal + depositAmount;

      const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      const bookingCode = `RNT-${dateStamp}-${randomSuffix}`;

      const [createdRental] = await tx
        .insert(rentals)
        .values({
          bookingCode,
          userId: input.userId,
          vehicleId: input.vehicleId,
          pickupBranchId: input.pickupBranchId,
          returnBranchId: input.returnBranchId,
          driverId: input.serviceType === 'With Driver' ? input.driverId : null,
          serviceType: input.serviceType,
          startDatetime: input.startDatetime,
          endDatetime: input.endDatetime,
          totalAmount: grandTotal.toFixed(2),
          rentalStatus: 'Pending Payment',
        })
        .returning();

      if (computedAddonRows.length > 0) {
        await tx.insert(rentalAddons).values(
          computedAddonRows.map((row) => ({
            rentalId: createdRental.rentalId,
            addonId: row.addonId,
            quantity: row.quantity,
            subtotal: row.subtotal,
          })),
        );
      }

      await tx
        .update(vehicles)
        .set({ status: 'Rented' })
        .where(eq(vehicles.vehicleId, input.vehicleId));

      if (input.serviceType === 'With Driver' && input.driverId) {
        await tx
          .update(drivers)
          .set({ status: 'On Duty' })
          .where(eq(drivers.driverId, input.driverId));
      }

      return createdRental;
    });
  } catch (error) {
    console.error('Failed to create rental booking:', error);
    if (
      error instanceof Error &&
      (error.message.includes('no longer available') ||
        error.message.includes('unavailable') ||
        error.message.includes('not found') ||
        error.message.includes('driver'))
    ) {
      throw error;
    }
    throw new Error('Unable to create rental booking.', { cause: error });
  }
}

export async function recordPayment(input: {
  rentalId: number;
  userId: number;
  isAdmin: boolean;
  paymentChannel: 'QRIS' | 'Transfer Bank' | 'E-Wallet' | 'Cash';
  amountPaid: number;
  proofFileUrl: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [rental] = await tx
        .select()
        .from(rentals)
        .where(eq(rentals.rentalId, input.rentalId))
        .limit(1);

      if (!rental) {
        throw new Error('Rental transaction not found.');
      }
      if (!input.isAdmin && rental.userId !== input.userId) {
        throw new Error('Forbidden: You do not own this rental.');
      }

      const [payment] = await tx
        .insert(payments)
        .values({
          rentalId: input.rentalId,
          paymentChannel: input.paymentChannel,
          amountPaid: input.amountPaid.toFixed(2),
          penaltyAmount: '0.00',
          proofFileUrl: input.proofFileUrl,
          paymentStatus: 'Pending',
        })
        .returning();

      return payment;
    });
  } catch (error) {
    console.error('Failed to record payment:', error);
    if (
      error instanceof Error &&
      (error.message.includes('not found') ||
        error.message.includes('Forbidden'))
    ) {
      throw error;
    }
    throw new Error('Unable to save payment record.', { cause: error });
  }
}

export async function getAdminOverview() {
  try {
    const [allUsers, pendingPayments, logs, vehicleRows] = await Promise.all([
      db
        .select({
          userId: users.userId,
          fullName: users.fullName,
          email: users.email,
          whatsappNumber: users.whatsappNumber,
          nikKtp: users.nikKtp,
          simNumber: users.simNumber,
          role: users.role,
          verificationStatus: users.verificationStatus,
          ktpFileUrl: users.ktpFileUrl,
          simFileUrl: users.simFileUrl,
        })
        .from(users)
        .orderBy(users.userId),
      db.select().from(payments).orderBy(desc(payments.paymentId)),
      db
        .select()
        .from(maintenanceLogs)
        .orderBy(desc(maintenanceLogs.logId)),
      db.select().from(vehicles),
    ]);

    const vehicleMap = new Map(vehicleRows.map((v) => [v.vehicleId, v]));

    return {
      users: allUsers,
      payments: pendingPayments,
      maintenanceLogs: logs.map((l) => ({
        ...l,
        vehicle: vehicleMap.get(l.vehicleId) ?? null,
      })),
    };
  } catch (error) {
    console.error('Failed to load admin overview:', error);
    throw new Error('Unable to load admin operations data.', { cause: error });
  }
}

export async function updateUserVerificationStatus(
  targetUserId: number,
  status: 'Verified' | 'Rejected' | 'Pending',
) {
  try {
    const [updated] = await db
      .update(users)
      .set({ verificationStatus: status })
      .where(eq(users.userId, targetUserId))
      .returning({
        userId: users.userId,
        fullName: users.fullName,
        verificationStatus: users.verificationStatus,
      });
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update user verification:', error);
    throw new Error('Unable to update user verification status.', {
      cause: error,
    });
  }
}

export async function updatePaymentVerification(
  paymentId: number,
  status: 'Verified' | 'Rejected',
) {
  try {
    return await db.transaction(async (tx) => {
      const [updatedPayment] = await tx
        .update(payments)
        .set({ paymentStatus: status })
        .where(eq(payments.paymentId, paymentId))
        .returning();

      if (!updatedPayment) {
        return null;
      }

      if (status === 'Verified') {
        await tx
          .update(rentals)
          .set({ rentalStatus: 'Active' })
          .where(eq(rentals.rentalId, updatedPayment.rentalId));
      }

      return updatedPayment;
    });
  } catch (error) {
    console.error('Failed to verify payment:', error);
    throw new Error('Unable to update payment verification.', { cause: error });
  }
}

export async function updateVehicleStatus(
  vehicleId: number,
  status: 'Available' | 'Rented' | 'Maintenance',
) {
  try {
    const [updated] = await db
      .update(vehicles)
      .set({ status })
      .where(eq(vehicles.vehicleId, vehicleId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update vehicle status:', error);
    throw new Error('Unable to update vehicle status.', { cause: error });
  }
}

export async function createMaintenanceLog(input: {
  vehicleId: number;
  serviceType: string;
  cost: number;
  targetOdometer: number;
  notes: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [log] = await tx
        .insert(maintenanceLogs)
        .values({
          vehicleId: input.vehicleId,
          serviceType: input.serviceType,
          cost: input.cost.toFixed(2),
          targetOdometer: input.targetOdometer,
          notes: input.notes,
        })
        .returning();

      await tx
        .update(vehicles)
        .set({ status: 'Maintenance' })
        .where(eq(vehicles.vehicleId, input.vehicleId));

      return log;
    });
  } catch (error) {
    console.error('Failed to create maintenance log:', error);
    throw new Error('Unable to record maintenance log.', { cause: error });
  }
}

export async function recordVehicleInspection(input: {
  rentalId: number;
  inspectorId: number;
  stage: 'Pickup' | 'Return';
  odometerReading: number;
  fuelPercentage: number;
  conditionNotes: string;
  lateHours: number;
  damageFee: number;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [rental] = await tx
        .select()
        .from(rentals)
        .where(eq(rentals.rentalId, input.rentalId))
        .limit(1);

      if (!rental) {
        throw new Error('Rental transaction not found.');
      }

      const [vehicle] = await tx
        .select()
        .from(vehicles)
        .where(eq(vehicles.vehicleId, rental.vehicleId))
        .limit(1);

      const [inspection] = await tx
        .insert(inspections)
        .values({
          rentalId: input.rentalId,
          inspectorId: input.inspectorId,
          stage: input.stage,
          odometerReading: input.odometerReading,
          fuelPercentage: input.fuelPercentage,
          conditionNotes: input.conditionNotes,
          lateHours: input.lateHours,
          damageFee: input.damageFee.toFixed(2),
        })
        .returning();

      if (input.stage === 'Pickup') {
        await tx
          .update(rentals)
          .set({ rentalStatus: 'Active' })
          .where(eq(rentals.rentalId, input.rentalId));

        await tx
          .update(vehicles)
          .set({ currentOdometer: input.odometerReading })
          .where(eq(vehicles.vehicleId, rental.vehicleId));
      } else {
        const fuelPenalty =
          input.fuelPercentage < 100 ? (100 - input.fuelPercentage) * 5000 : 0;
        const overtimePenalty =
          vehicle && input.lateHours > 0
            ? Number(vehicle.overtimeRatePerHour) * input.lateHours
            : 0;
        const totalPenalty = fuelPenalty + overtimePenalty + input.damageFee;

        await tx
          .update(vehicles)
          .set({
            currentOdometer: input.odometerReading,
            branchId: rental.returnBranchId,
            status: 'Available',
          })
          .where(eq(vehicles.vehicleId, rental.vehicleId));

        if (rental.driverId) {
          await tx
            .update(drivers)
            .set({ status: 'Available' })
            .where(eq(drivers.driverId, rental.driverId));
        }

        await tx
          .update(rentals)
          .set({ rentalStatus: 'Completed' })
          .where(eq(rentals.rentalId, input.rentalId));

        if (totalPenalty > 0) {
          await tx.insert(payments).values({
            rentalId: input.rentalId,
            paymentChannel: 'Cash',
            amountPaid: totalPenalty.toFixed(2),
            penaltyAmount: totalPenalty.toFixed(2),
            proofFileUrl: `INSPECTION-${inspection.inspectionId}`,
            paymentStatus: 'Pending',
          });
        }
      }

      return inspection;
    });
  } catch (error) {
    console.error('Failed to record inspection:', error);
    if (error instanceof Error && error.message.includes('not found')) {
      throw error;
    }
    throw new Error('Unable to save inspection report.', { cause: error });
  }
}
