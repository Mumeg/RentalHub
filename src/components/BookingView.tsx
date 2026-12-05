import { ArrowRight, CalendarClock, Car, PackagePlus, UserCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiFetch, formatRupiah } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import type {
  Addon,
  Branch,
  Driver,
  RentalRecord,
  Vehicle,
} from '../types/rentalhub';

interface BookingViewProps {
  vehicle: Vehicle | null;
  branches: Branch[];
  drivers: Driver[];
  addons: Addon[];
  onChangeVehicle: () => void;
  onBookingCreated: (rental: RentalRecord) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function BookingView({
  vehicle,
  branches,
  drivers,
  addons,
  onChangeVehicle,
  onBookingCreated,
  onNotify,
}: BookingViewProps) {
  const { firebaseUser, profile, signInWithGoogle, getToken } = useAuth();

  const [pickupBranchId, setPickupBranchId] = useState<number>(
    vehicle?.branchId ?? branches[0]?.branchId ?? 1,
  );
  const [returnBranchId, setReturnBranchId] = useState<number>(
    vehicle?.branchId ?? branches[0]?.branchId ?? 1,
  );
  const [startDatetime, setStartDatetime] = useState<string>(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    return tomorrow.toISOString().slice(0, 16);
  });
  const [days, setDays] = useState<number>(2);
  const [serviceType, setServiceType] = useState<'Self-Drive' | 'With Driver'>(
    'Self-Drive',
  );
  const [selectedDriverId, setSelectedDriverId] = useState<number | null>(() => {
    const avail = drivers.find((d) => d.status === 'Available');
    return avail ? avail.driverId : null;
  });
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>(() =>
    addons.length > 0 ? [addons[0].addonId] : [],
  );
  const [submitting, setSubmitting] = useState<boolean>(false);

  const selectedDriver = useMemo(
    () => drivers.find((d) => d.driverId === selectedDriverId) ?? null,
    [drivers, selectedDriverId],
  );

  if (!vehicle) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Belum ada armada yang dipilih
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Pilih salah satu kendaraan dengan status Available dari Katalog Armada
          untuk memulai konfigurasi sewa.
        </p>
        <button
          type="button"
          onClick={onChangeVehicle}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 transition-colors cursor-pointer"
        >
          Buka Katalog Armada
        </button>
      </div>
    );
  }

  const baseCost = Number(vehicle.dailyRate) * days;
  const driverCost =
    serviceType === 'With Driver' && selectedDriver
      ? Number(selectedDriver.dailyFee) * days
      : 0;
  const addonsCost = addons
    .filter((a) => selectedAddonIds.includes(a.addonId))
    .reduce((sum, a) => {
      const unit = Number(a.price);
      return sum + (a.pricingType === 'per_day' ? unit * days : unit);
    }, 0);
  const depositCost = Number(vehicle.depositAmount);
  const grandTotal = baseCost + driverCost + addonsCost + depositCost;

  function toggleAddon(addonId: number) {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId],
    );
  }

  async function handleSubmitBooking() {
    if (!vehicle) return;
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }

    if (serviceType === 'With Driver' && !selectedDriverId) {
      onNotify('Pilih sopir yang tersedia terlebih dahulu.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getToken();
      const created = await apiFetch<RentalRecord>(
        '/api/rentals',
        {
          method: 'POST',
          body: JSON.stringify({
            vehicleId: vehicle.vehicleId,
            pickupBranchId,
            returnBranchId,
            driverId: serviceType === 'With Driver' ? selectedDriverId : null,
            serviceType,
            startDatetime,
            days,
            addonIds: selectedAddonIds,
          }),
        },
        token,
      );
      onBookingCreated(created);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal membuat reservasi sewa.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Car className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {vehicle.brandModel} ({vehicle.productionYear})
              </h1>
              <p className="text-xs text-slate-600 font-mono">
                {vehicle.plateNumber} · {vehicle.transmission} ·{' '}
                {vehicle.seatCapacity} Kursi · {formatRupiah(vehicle.dailyRate)}
                /hari
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onChangeVehicle}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ganti Unit
          </button>
        </div>

        {/* Schedule & Branches */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CalendarClock
              className="w-4 h-4 text-blue-600"
              aria-hidden="true"
            />
            <span>Jadwal & Cabang Serah Terima</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pickup-branch"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Cabang Pengambilan
              </label>
              <select
                id="pickup-branch"
                value={pickupBranchId}
                onChange={(e) => setPickupBranchId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
              >
                {branches.map((b) => (
                  <option key={b.branchId} value={b.branchId}>
                    {b.branchName} ({b.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="return-branch"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Cabang Pengembalian
              </label>
              <select
                id="return-branch"
                value={returnBranchId}
                onChange={(e) => setReturnBranchId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
              >
                {branches.map((b) => (
                  <option key={b.branchId} value={b.branchId}>
                    {b.branchName} ({b.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="start-datetime"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Waktu Mulai Sewa
              </label>
              <input
                id="start-datetime"
                type="datetime-local"
                value={startDatetime}
                onChange={(e) => setStartDatetime(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="rental-days-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Durasi Sewa (Hari)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDays((d) => Math.max(1, d - 1))}
                  className="w-10 h-10 rounded-lg border border-slate-200 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  -
                </button>
                <input
                  id="rental-days-input"
                  type="number"
                  min={1}
                  max={60}
                  value={days}
                  onChange={(e) =>
                    setDays(
                      Math.min(60, Math.max(1, Number(e.target.value) || 1)),
                    )
                  }
                  className="w-full text-center py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono font-bold tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setDays((d) => Math.min(60, d + 1))}
                  className="w-10 h-10 rounded-lg border border-slate-200 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Service Type */}
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>Jenis Layanan</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setServiceType('Self-Drive')}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                serviceType === 'Self-Drive'
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">
                Lepas Kunci (Self-Drive)
              </p>
              <p className="text-xs text-slate-600 mt-1">
                KTP & SIM terverifikasi direkomendasikan. Fleksibel atur rute.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setServiceType('With Driver')}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                serviceType === 'With Driver'
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">
                Dengan Sopir (With Driver)
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Termasuk pengemudi internal berpengalaman.
              </p>
            </button>
          </div>

          {serviceType === 'With Driver' && (
            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Pilih Pengemudi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {drivers.map((driver) => {
                  const avail = driver.status === 'Available';
                  const selected = selectedDriverId === driver.driverId;
                  return (
                    <button
                      key={driver.driverId}
                      type="button"
                      disabled={!avail}
                      onClick={() => setSelectedDriverId(driver.driverId)}
                      className={`p-3 rounded-lg border text-left flex items-center justify-between transition-colors ${
                        !avail
                          ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                          : selected
                            ? 'border-blue-600 bg-blue-50/40 cursor-pointer'
                            : 'border-slate-200 bg-white hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {driver.driverName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {driver.licenseType} · {driver.status}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                        {formatRupiah(driver.dailyFee)}/hr
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Add-ons */}
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <PackagePlus
              className="w-4 h-4 text-blue-600"
              aria-hidden="true"
            />
            <span>Perlengkapan & Layanan Tambahan</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {addons.map((addon) => {
              const checked = selectedAddonIds.includes(addon.addonId);
              return (
                <label
                  key={addon.addonId}
                  className={`cursor-pointer border rounded-lg p-3 flex items-center justify-between gap-3 transition-colors ${
                    checked
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAddon(addon.addonId)}
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {addon.addonName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {addon.pricingType === 'per_day'
                          ? 'Biaya per hari'
                          : 'Biaya per penyewaan'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums shrink-0">
                    +{formatRupiah(addon.price)}
                    {addon.pricingType === 'per_day' ? '/hr' : ''}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary Panel */}
      <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-6 space-y-5 lg:sticky lg:top-20">
        <div className="pb-4 border-b border-slate-800">
          <p className="text-xs text-blue-400 font-medium">
            Rincian Biaya Transparan
          </p>
          <h2 className="text-lg font-bold mt-0.5">Ringkasan Tagihan Sewa</h2>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between gap-2 text-slate-300">
            <span>
              Sewa Unit ({days} hari x {formatRupiah(vehicle.dailyRate)})
            </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {formatRupiah(baseCost)}
            </span>
          </div>

          <div className="flex justify-between gap-2 text-slate-300">
            <span>Jasa Sopir</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {formatRupiah(driverCost)}
            </span>
          </div>

          <div className="flex justify-between gap-2 text-slate-300">
            <span>Add-ons Terpilih ({selectedAddonIds.length})</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {formatRupiah(addonsCost)}
            </span>
          </div>

          <div className="flex justify-between gap-2 text-amber-300 text-xs pt-3 border-t border-slate-800">
            <span>Uang Jaminan / Deposit (Dikembalikan saat return)</span>
            <span className="font-mono font-semibold tabular-nums">
              {formatRupiah(depositCost)}
            </span>
          </div>
        </div>

        <div className="bg-slate-800 rounded-lg p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-400">Total Tagihan Awal</p>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              Overtime: {formatRupiah(vehicle.overtimeRatePerHour)}/jam
            </p>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {formatRupiah(grandTotal)}
          </p>
        </div>

        {!firebaseUser && (
          <p className="text-xs text-slate-300">
            Masuk dengan akun Google untuk mencatat transaksi sewa ke akun
            Anda.
          </p>
        )}

        {firebaseUser &&
          serviceType === 'Self-Drive' &&
          profile?.verificationStatus !== 'Verified' && (
            <p className="text-xs text-amber-300">
              Catatan: Status verifikasi KTP/SIM Anda saat ini{' '}
              <strong>{profile?.verificationStatus ?? 'Pending'}</strong>. Admin
              dapat menyetujui dokumen Anda di menu Profil & KYC.
            </p>
          )}

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSubmitBooking()}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 text-white font-semibold rounded-lg text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>
            {submitting
              ? 'Menyimpan Booking...'
              : firebaseUser
                ? 'Konfirmasi & Lanjut Pembayaran'
                : 'Masuk dengan Google untuk Booking'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
