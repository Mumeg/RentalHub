export type AppTab =
  | 'catalog'
  | 'booking'
  | 'payments'
  | 'operations'
  | 'profile';

export interface Branch {
  branchId: number;
  branchName: string;
  city: string;
  address: string | null;
}

export interface VehicleCategory {
  categoryId: number;
  categoryName: string;
  vehicleType: 'Mobil' | 'Motor' | string;
}

export interface Vehicle {
  vehicleId: number;
  branchId: number;
  categoryId: number;
  brandModel: string;
  plateNumber: string;
  productionYear: number;
  transmission: string;
  seatCapacity: number;
  currentOdometer: number;
  dailyRate: string;
  depositAmount: string;
  overtimeRatePerHour: string;
  status: 'Available' | 'Rented' | 'Maintenance' | string;
}

export interface Driver {
  driverId: number;
  branchId: number;
  driverName: string;
  licenseType: string;
  dailyFee: string;
  status: 'Available' | 'On Duty' | string;
}

export interface Addon {
  addonId: number;
  addonName: string;
  pricingType: 'per_rental' | 'per_day' | string;
  price: string;
}

export interface CatalogResponse {
  branches: Branch[];
  categories: VehicleCategory[];
  vehicles: Vehicle[];
  drivers: Driver[];
  addons: Addon[];
}

export interface UserProfile {
  userId: number;
  uid: string | null;
  fullName: string;
  email: string;
  whatsappNumber: string;
  nikKtp: string | null;
  simNumber: string | null;
  role: 'Customer' | 'Admin' | 'Inspector' | string;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected' | string;
  ktpFileUrl: string | null;
  simFileUrl: string | null;
}

export interface PaymentRecord {
  paymentId: number;
  rentalId: number;
  paymentChannel: string;
  amountPaid: string;
  penaltyAmount: string;
  proofFileUrl: string | null;
  paymentStatus: 'Pending' | 'Verified' | 'Rejected' | string;
  paidAt: string;
}

export interface InspectionRecord {
  inspectionId: number;
  rentalId: number;
  inspectorId: number;
  stage: 'Pickup' | 'Return' | string;
  odometerReading: number;
  fuelPercentage: number;
  conditionNotes: string | null;
  lateHours: number;
  damageFee: string;
  inspectedAt: string;
}

export interface RentalRecord {
  rentalId: number;
  bookingCode: string;
  userId: number;
  vehicleId: number;
  pickupBranchId: number;
  returnBranchId: number;
  driverId: number | null;
  serviceType: 'Self-Drive' | 'With Driver' | string;
  startDatetime: string;
  endDatetime: string;
  totalAmount: string;
  rentalStatus:
    | 'Pending Payment'
    | 'Active'
    | 'Completed'
    | 'Cancelled'
    | string;
  customer: {
    userId: number;
    fullName: string;
    email: string;
    verificationStatus: string;
  } | null;
  vehicle: Vehicle | null;
  pickupBranch: Branch | null;
  returnBranch: Branch | null;
  driver: Driver | null;
  addons: Array<{
    rentalAddonId: number;
    addonId: number;
    addonName: string;
    quantity: number;
    subtotal: string;
  }>;
  payments: PaymentRecord[];
  inspections: InspectionRecord[];
}

export interface MaintenanceLogRecord {
  logId: number;
  vehicleId: number;
  serviceType: string;
  cost: string;
  targetOdometer: number;
  notes: string | null;
  servicedAt: string;
  vehicle: Vehicle | null;
}

export interface AdminOverview {
  users: UserProfile[];
  payments: PaymentRecord[];
  maintenanceLogs: MaintenanceLogRecord[];
}
