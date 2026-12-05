import { ClipboardCheck, Wrench } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch, formatRupiah } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import type {
  AdminOverview,
  Branch,
  RentalRecord,
  Vehicle,
} from '../types/rentalhub';

interface OperationsViewProps {
  branches: Branch[];
  vehicles: Vehicle[];
  rentals: RentalRecord[];
  onRefreshAll: () => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function OperationsView({
  branches,
  vehicles,
  rentals,
  onRefreshAll,
  onNotify,
}: OperationsViewProps) {
  const { firebaseUser, profile, signInWithGoogle, getToken } = useAuth();
  const [subTab, setSubTab] = useState<'admin' | 'inspection'>('admin');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Maintenance form state
  const [maintVehicleId, setMaintVehicleId] = useState<number>(
    vehicles[0]?.vehicleId ?? 1,
  );
  const [maintType, setMaintType] = useState<string>('Routine Service (Oli)');
  const [maintCost, setMaintCost] = useState<string>('650000');
  const [maintTargetOdo, setMaintTargetOdo] = useState<string>('30000');
  const [savingMaint, setSavingMaint] = useState(false);

  // Inspection form state
  const inspectableRentals = rentals.filter(
    (r) => r.rentalStatus === 'Active' || r.rentalStatus === 'Pending Payment',
  );
  const [inspRentalId, setInspRentalId] = useState<number>(
    inspectableRentals[0]?.rentalId ?? rentals[0]?.rentalId ?? 1,
  );
  const [inspStage, setInspStage] = useState<'Pickup' | 'Return'>('Return');
  const [inspOdo, setInspOdo] = useState<string>('18540');
  const [inspFuel, setInspFuel] = useState<number>(85);
  const [inspLateHours, setInspLateHours] = useState<string>('0');
  const [inspDamageFee, setInspDamageFee] = useState<string>('0');
  const [inspNotes, setInspNotes] = useState<string>(
    'Bodi eksterior bersih tanpa goresan baru, kelengkapan standar lengkap.',
  );
  const [savingInsp, setSavingInsp] = useState(false);

  const isAdmin = profile?.role === 'Admin';
  const isInspector = profile?.role === 'Inspector';
  const canOperate = isAdmin || isInspector;

  const loadAdminOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdmin(true);
    try {
      const token = await getToken();
      const data = await apiFetch<AdminOverview>(
        '/api/admin/overview',
        {},
        token,
      );
      setOverview(data);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memuat data operasional.',
        'error',
      );
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdmin, getToken, onNotify]);

  useEffect(() => {
    if (isAdmin) {
      void loadAdminOverview();
    } else if (isInspector) {
      setSubTab('inspection');
    }
  }, [isAdmin, isInspector, loadAdminOverview]);

  if (!firebaseUser) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Masuk untuk Akses Operasional & Inspeksi
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Dasbor admin cabang, verifikasi dokumen penyewa, dan berita acara
          inspeksi serah terima memerlukan otorisasi staf.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Masuk dengan Google
        </button>
      </div>
    );
  }

  if (!canOperate) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Akses Terbatas untuk Peran Admin / Inspector
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Akun Anda saat ini terdaftar sebagai{' '}
          <strong>{profile?.role ?? 'Customer'}</strong>. Gunakan tab Katalog
          Armada, Booking, dan Bayar & Denda untuk transaksi penyewaan.
        </p>
      </div>
    );
  }

  const availableCount = vehicles.filter((v) => v.status === 'Available').length;
  const rentedCount = vehicles.filter((v) => v.status === 'Rented').length;
  const maintCount = vehicles.filter((v) => v.status === 'Maintenance').length;

  async function handleVerifyUser(
    userId: number,
    status: 'Verified' | 'Rejected',
  ) {
    try {
      const token = await getToken();
      await apiFetch(
        `/api/admin/users/${userId}/verify`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token,
      );
      onNotify(`Status KYC pengguna diperbarui menjadi ${status}.`);
      void loadAdminOverview();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memperbarui KYC.',
        'error',
      );
    }
  }

  async function handleVerifyPayment(
    paymentId: number,
    status: 'Verified' | 'Rejected',
  ) {
    try {
      const token = await getToken();
      await apiFetch(
        `/api/admin/payments/${paymentId}/verify`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token,
      );
      onNotify(`Pembayaran #${paymentId} ditandai ${status}.`);
      void loadAdminOverview();
      onRefreshAll();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal verifikasi pembayaran.',
        'error',
      );
    }
  }

  async function handleVehicleStatus(
    vehicleId: number,
    status: 'Available' | 'Maintenance',
  ) {
    try {
      const token = await getToken();
      await apiFetch(
        `/api/admin/vehicles/${vehicleId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token,
      );
      onNotify(`Status armada diperbarui menjadi ${status}.`);
      onRefreshAll();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memperbarui status unit.',
        'error',
      );
    }
  }

  async function handleAddMaintenance(e: FormEvent) {
    e.preventDefault();
    setSavingMaint(true);
    try {
      const token = await getToken();
      await apiFetch(
        '/api/admin/maintenance',
        {
          method: 'POST',
          body: JSON.stringify({
            vehicleId: maintVehicleId,
            serviceType: maintType,
            cost: Number(maintCost),
            targetOdometer: Number(maintTargetOdo),
            notes: 'Dicatat dari Dashboard Admin RentalHub.',
          }),
        },
        token,
      );
      onNotify('Log servis berhasil dicatat & status unit menjadi Maintenance.');
      void loadAdminOverview();
      onRefreshAll();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mencatat log servis.',
        'error',
      );
    } finally {
      setSavingMaint(false);
    }
  }

  async function handleSubmitInspection(e: FormEvent) {
    e.preventDefault();
    setSavingInsp(true);
    try {
      const token = await getToken();
      await apiFetch(
        '/api/inspections',
        {
          method: 'POST',
          body: JSON.stringify({
            rentalId: inspRentalId,
            stage: inspStage,
            odometerReading: Number(inspOdo),
            fuelPercentage: inspFuel,
            conditionNotes: inspNotes,
            lateHours: Number(inspLateHours) || 0,
            damageFee: Number(inspDamageFee) || 0,
          }),
        },
        token,
      );
      onNotify(
        inspStage === 'Return'
          ? 'Berita acara Return tersimpan. Status unit & sopir kembali Available.'
          : 'Berita acara Pickup tersimpan.',
      );
      onRefreshAll();
      if (isAdmin) {
        void loadAdminOverview();
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menyimpan inspeksi.',
        'error',
      );
    } finally {
      setSavingInsp(false);
    }
  }

  const selectedInspRental =
    rentals.find((r) => r.rentalId === inspRentalId) ?? rentals[0] ?? null;
  const fuelPenaltyEst =
    inspStage === 'Return' && inspFuel < 100 ? (100 - inspFuel) * 5000 : 0;
  const overtimePenaltyEst =
    inspStage === 'Return' && selectedInspRental?.vehicle
      ? Number(selectedInspRental.vehicle.overtimeRatePerHour) *
        (Number(inspLateHours) || 0)
      : 0;
  const totalInspectionFine =
    fuelPenaltyEst + overtimePenaltyEst + (Number(inspDamageFee) || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Operasional Cabang & Inspeksi Unit
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola verifikasi penyewa, log perawatan armada, dan berita acara
            serah terima unit.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubTab('admin')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'admin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dashboard Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubTab('inspection')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'inspection'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Inspeksi Serah Terima
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Armada</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {vehicles.length} Unit
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {branches.length} Cabang Aktif
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-emerald-700 font-medium">Available</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {availableCount} Unit
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Siap dipesan</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-blue-700 font-medium">Rented</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {rentedCount} Unit
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Sedang beroperasi</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-amber-700 font-medium">Maintenance</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {maintCount} Unit
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Dalam servis</p>
        </div>
      </div>

      {subTab === 'admin' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* KYC Verification Queue */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Antrean & Daftar Verifikasi KTP / SIM
            </h2>

            {loadingAdmin ? (
              <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
            ) : (
              <div className="divide-y divide-slate-100">
                {(overview?.users ?? [])
                  .filter((u) => u.role === 'Customer')
                  .map((u) => (
                    <div
                      key={u.userId}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {u.fullName}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">
                          NIK: {u.nikKtp ?? 'Belum diisi'} · {u.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold mr-2 ${
                            u.verificationStatus === 'Verified'
                              ? 'text-emerald-700'
                              : u.verificationStatus === 'Rejected'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {u.verificationStatus}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleVerifyUser(u.userId, 'Verified')}
                          className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifyUser(u.userId, 'Rejected')}
                          className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {/* Payment Verification Queue */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Verifikasi Pembayaran Masuk
              </h3>
              <div className="divide-y divide-slate-100">
                {(overview?.payments ?? []).slice(0, 5).map((p) => (
                  <div
                    key={p.paymentId}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-900">
                        #{p.paymentId} · {p.paymentChannel}
                      </span>
                      <p className="text-slate-600 font-mono tabular-nums">
                        {formatRupiah(p.amountPaid)} · {p.paymentStatus}
                      </p>
                    </div>
                    {p.paymentStatus === 'Pending' && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleVerifyPayment(p.paymentId, 'Verified')
                          }
                          className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleVerifyPayment(p.paymentId, 'Rejected')
                          }
                          className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Maintenance Logs & Fleet Control */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Log Servis & Status Armada</span>
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2 font-semibold">Plat</th>
                    <th className="pb-2 font-semibold">Jenis Servis</th>
                    <th className="pb-2 font-semibold text-right">Biaya</th>
                    <th className="pb-2 font-semibold text-right">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.maintenanceLogs ?? []).map((log) => (
                    <tr key={log.logId} className="h-10">
                      <td className="font-mono font-bold text-slate-900">
                        {log.vehicle?.plateNumber ?? `#${log.vehicleId}`}
                      </td>
                      <td className="text-slate-700">{log.serviceType}</td>
                      <td className="text-right font-mono tabular-nums text-slate-900">
                        {formatRupiah(log.cost)}
                      </td>
                      <td className="text-right font-mono tabular-nums text-amber-700 font-semibold">
                        {log.targetOdometer.toLocaleString('id-ID')} km
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Quick Vehicle Status Switch */}
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Ubah Status Siap Pakai Unit
              </p>
              <div className="space-y-2">
                {vehicles.map((v) => (
                  <div
                    key={v.vehicleId}
                    className="flex items-center justify-between text-xs py-1.5"
                  >
                    <span className="font-medium text-slate-800">
                      <span className="font-mono font-bold mr-2">
                        {v.plateNumber}
                      </span>
                      {v.brandModel} ({v.status})
                    </span>
                    {v.status === 'Maintenance' ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleVehicleStatus(v.vehicleId, 'Available')
                        }
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                      >
                        Set Available
                      </button>
                    ) : v.status === 'Available' ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleVehicleStatus(v.vehicleId, 'Maintenance')
                        }
                        className="px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                      >
                        Set Maintenance
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Record Maintenance Form */}
            <form
              onSubmit={(e) => void handleAddMaintenance(e)}
              className="pt-4 border-t border-slate-200 space-y-3"
            >
              <p className="text-xs font-bold text-slate-900">
                Catat Servis Baru
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={maintVehicleId}
                  onChange={(e) => setMaintVehicleId(Number(e.target.value))}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                >
                  {vehicles.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.plateNumber} — {v.brandModel}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={maintType}
                  onChange={(e) => setMaintType(e.target.value)}
                  placeholder="Jenis Servis"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
                <input
                  type="number"
                  required
                  min={0}
                  value={maintCost}
                  onChange={(e) => setMaintCost(e.target.value)}
                  placeholder="Biaya (Rp)"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                />
                <input
                  type="number"
                  required
                  min={0}
                  value={maintTargetOdo}
                  onChange={(e) => setMaintTargetOdo(e.target.value)}
                  placeholder="Target Servis (km)"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={savingMaint}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                {savingMaint ? 'Menyimpan...' : 'Simpan Log Servis'}
              </button>
            </form>
          </div>
        </div>
      )}

      {subTab === 'inspection' && (
        <form
          onSubmit={(e) => void handleSubmitInspection(e)}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">
              Formulir Berita Acara Serah Terima Unit
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="insp-rental"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Pilih Transaksi Sewa
                </label>
                <select
                  id="insp-rental"
                  value={inspRentalId}
                  onChange={(e) => setInspRentalId(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                >
                  {rentals.map((r) => (
                    <option key={r.rentalId} value={r.rentalId}>
                      {r.bookingCode} — {r.vehicle?.brandModel ?? 'Unit'} (
                      {r.rentalStatus})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tahap Inspeksi
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInspStage('Pickup')}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      inspStage === 'Pickup'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Pickup (Ambil)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspStage('Return')}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      inspStage === 'Return'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Return (Kembali)
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <label
                  htmlFor="insp-odo"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Angka Odometer Terkini (km)
                </label>
                <input
                  id="insp-odo"
                  type="number"
                  min={0}
                  required
                  value={inspOdo}
                  onChange={(e) => setInspOdo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono font-bold"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <label
                    htmlFor="insp-fuel"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Level Bahan Bakar (BBM)
                  </label>
                  <span className="text-xs font-mono font-bold text-blue-600 tabular-nums">
                    {inspFuel}%
                  </span>
                </div>
                <input
                  id="insp-fuel"
                  type="range"
                  min={0}
                  max={100}
                  value={inspFuel}
                  onChange={(e) => setInspFuel(Number(e.target.value))}
                  className="w-full accent-blue-600 mt-2"
                />
              </div>

              {inspStage === 'Return' && (
                <>
                  <div>
                    <label
                      htmlFor="insp-late"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Keterlambatan (Jam)
                    </label>
                    <input
                      id="insp-late"
                      type="number"
                      min={0}
                      value={inspLateHours}
                      onChange={(e) => setInspLateHours(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="insp-damage"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Biaya Kerusakan Tambahan (Rp)
                    </label>
                    <input
                      id="insp-damage"
                      type="number"
                      min={0}
                      value={inspDamageFee}
                      onChange={(e) => setInspDamageFee(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            <div>
              <label
                htmlFor="insp-notes"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Catatan Kondisi Bodi & Kelengkapan
              </label>
              <textarea
                id="insp-notes"
                rows={3}
                value={inspNotes}
                onChange={(e) => setInspNotes(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Ringkasan Kalkulasi & Pembaruan Status
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Petugas: {profile?.fullName}
              </p>
            </div>

            {inspStage === 'Return' && (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Selisih BBM ({Math.max(0, 100 - inspFuel)}%)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatRupiah(fuelPenaltyEst)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Denda Overtime ({inspLateHours || 0} jam)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatRupiah(overtimePenaltyEst)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Biaya Kerusakan</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatRupiah(Number(inspDamageFee) || 0)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 font-bold text-sm">
                  <span>Total Penalti Return</span>
                  <span className="font-mono tabular-nums text-amber-700">
                    {formatRupiah(totalInspectionFine)}
                  </span>
                </div>
              </div>
            )}

            <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
              <li>Berita acara inspeksi tersimpan permanen per transaksi.</li>
              <li>Angka odometer unit langsung diperbarui.</li>
              {inspStage === 'Return' && (
                <li>
                  Status unit & sopir otomatis kembali <strong>Available</strong>
                  .
                </li>
              )}
            </ul>

            <button
              type="submit"
              disabled={savingInsp || rentals.length === 0}
              className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold rounded-lg text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ClipboardCheck
                className="w-4 h-4 text-emerald-400"
                aria-hidden="true"
              />
              <span>
                {savingInsp
                  ? 'Menyimpan...'
                  : inspStage === 'Return'
                    ? 'Simpan Berita Acara & Selesaikan Sewa'
                    : 'Simpan Berita Acara Pickup'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
