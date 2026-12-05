import { relations } from 'drizzle-orm';
import {
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

export const branches = pgTable('branches', {
  branchId: serial('branch_id').primaryKey(),
  branchName: varchar('branch_name', { length: 100 }).notNull(),
  city: varchar('city', { length: 50 }).notNull(),
  address: text('address'),
});

export const users = pgTable('users', {
  userId: serial('user_id').primaryKey(),
  uid: text('uid').unique(),
  fullName: varchar('full_name', { length: 100 }).notNull(),
  email: varchar('email', { length: 100 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  whatsappNumber: varchar('whatsapp_number', { length: 20 }).notNull().default(''),
  nikKtp: varchar('nik_ktp', { length: 16 }).unique(),
  simNumber: varchar('sim_number', { length: 20 }),
  role: varchar('role', { length: 20 }).notNull().default('Customer'),
  verificationStatus: varchar('verification_status', { length: 20 })
    .notNull()
    .default('Pending'),
  ktpFileUrl: text('ktp_file_url'),
  simFileUrl: text('sim_file_url'),
});

export const vehicleCategories = pgTable('vehicle_categories', {
  categoryId: serial('category_id').primaryKey(),
  categoryName: varchar('category_name', { length: 50 }).notNull(),
  vehicleType: varchar('vehicle_type', { length: 20 }).notNull(),
});

export const vehicles = pgTable('vehicles', {
  vehicleId: serial('vehicle_id').primaryKey(),
  branchId: integer('branch_id')
    .references(() => branches.branchId)
    .notNull(),
  categoryId: integer('category_id')
    .references(() => vehicleCategories.categoryId)
    .notNull(),
  brandModel: varchar('brand_model', { length: 100 }).notNull(),
  plateNumber: varchar('plate_number', { length: 20 }).notNull().unique(),
  productionYear: integer('production_year').notNull(),
  transmission: varchar('transmission', { length: 20 }).notNull(),
  seatCapacity: integer('seat_capacity').notNull(),
  currentOdometer: integer('current_odometer').notNull(),
  dailyRate: numeric('daily_rate', { precision: 12, scale: 2 }).notNull(),
  depositAmount: numeric('deposit_amount', { precision: 12, scale: 2 }).notNull(),
  overtimeRatePerHour: numeric('overtime_rate_per_hour', {
    precision: 12,
    scale: 2,
  }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('Available'),
});

export const drivers = pgTable('drivers', {
  driverId: serial('driver_id').primaryKey(),
  branchId: integer('branch_id')
    .references(() => branches.branchId)
    .notNull(),
  driverName: varchar('driver_name', { length: 100 }).notNull(),
  licenseType: varchar('license_type', { length: 30 }).notNull(),
  dailyFee: numeric('daily_fee', { precision: 12, scale: 2 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('Available'),
});

export const addons = pgTable('addons', {
  addonId: serial('addon_id').primaryKey(),
  addonName: varchar('addon_name', { length: 100 }).notNull(),
  pricingType: varchar('pricing_type', { length: 20 }).notNull(),
  price: numeric('price', { precision: 12, scale: 2 }).notNull(),
});

export const rentals = pgTable('rentals', {
  rentalId: serial('rental_id').primaryKey(),
  bookingCode: varchar('booking_code', { length: 30 }).notNull().unique(),
  userId: integer('user_id')
    .references(() => users.userId)
    .notNull(),
  vehicleId: integer('vehicle_id')
    .references(() => vehicles.vehicleId)
    .notNull(),
  pickupBranchId: integer('pickup_branch_id')
    .references(() => branches.branchId)
    .notNull(),
  returnBranchId: integer('return_branch_id')
    .references(() => branches.branchId)
    .notNull(),
  driverId: integer('driver_id').references(() => drivers.driverId),
  serviceType: varchar('service_type', { length: 20 }).notNull(),
  startDatetime: timestamp('start_datetime').notNull(),
  endDatetime: timestamp('end_datetime').notNull(),
  totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
  rentalStatus: varchar('rental_status', { length: 20 })
    .notNull()
    .default('Pending Payment'),
});

export const rentalAddons = pgTable('rental_addons', {
  rentalAddonId: serial('rental_addon_id').primaryKey(),
  rentalId: integer('rental_id')
    .references(() => rentals.rentalId, { onDelete: 'cascade' })
    .notNull(),
  addonId: integer('addon_id')
    .references(() => addons.addonId)
    .notNull(),
  quantity: integer('quantity').notNull().default(1),
  subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull(),
});

export const payments = pgTable('payments', {
  paymentId: serial('payment_id').primaryKey(),
  rentalId: integer('rental_id')
    .references(() => rentals.rentalId)
    .notNull(),
  paymentChannel: varchar('payment_channel', { length: 30 }).notNull(),
  amountPaid: numeric('amount_paid', { precision: 12, scale: 2 }).notNull(),
  penaltyAmount: numeric('penalty_amount', { precision: 12, scale: 2 })
    .notNull()
    .default('0'),
  proofFileUrl: text('proof_file_url'),
  paymentStatus: varchar('payment_status', { length: 20 })
    .notNull()
    .default('Pending'),
  paidAt: timestamp('paid_at').defaultNow(),
});

export const inspections = pgTable('inspections', {
  inspectionId: serial('inspection_id').primaryKey(),
  rentalId: integer('rental_id')
    .references(() => rentals.rentalId)
    .notNull(),
  inspectorId: integer('inspector_id')
    .references(() => users.userId)
    .notNull(),
  stage: varchar('stage', { length: 20 }).notNull(),
  odometerReading: integer('odometer_reading').notNull(),
  fuelPercentage: integer('fuel_percentage').notNull(),
  conditionNotes: text('condition_notes'),
  lateHours: integer('late_hours').notNull().default(0),
  damageFee: numeric('damage_fee', { precision: 12, scale: 2 })
    .notNull()
    .default('0'),
  inspectedAt: timestamp('inspected_at').defaultNow(),
});

export const maintenanceLogs = pgTable('maintenance_logs', {
  logId: serial('log_id').primaryKey(),
  vehicleId: integer('vehicle_id')
    .references(() => vehicles.vehicleId)
    .notNull(),
  serviceType: varchar('service_type', { length: 100 }).notNull(),
  cost: numeric('cost', { precision: 12, scale: 2 }).notNull(),
  targetOdometer: integer('target_odometer').notNull(),
  notes: text('notes'),
  servicedAt: timestamp('serviced_at').defaultNow(),
});

export const branchesRelations = relations(branches, ({ many }) => ({
  vehicles: many(vehicles),
  drivers: many(drivers),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  branch: one(branches, {
    fields: [vehicles.branchId],
    references: [branches.branchId],
  }),
  category: one(vehicleCategories, {
    fields: [vehicles.categoryId],
    references: [vehicleCategories.categoryId],
  }),
  rentals: many(rentals),
  maintenanceLogs: many(maintenanceLogs),
}));

export const rentalsRelations = relations(rentals, ({ one, many }) => ({
  user: one(users, {
    fields: [rentals.userId],
    references: [users.userId],
  }),
  vehicle: one(vehicles, {
    fields: [rentals.vehicleId],
    references: [vehicles.vehicleId],
  }),
  pickupBranch: one(branches, {
    fields: [rentals.pickupBranchId],
    references: [branches.branchId],
  }),
  returnBranch: one(branches, {
    fields: [rentals.returnBranchId],
    references: [branches.branchId],
  }),
  driver: one(drivers, {
    fields: [rentals.driverId],
    references: [drivers.driverId],
  }),
  addons: many(rentalAddons),
  payments: many(payments),
  inspections: many(inspections),
}));
