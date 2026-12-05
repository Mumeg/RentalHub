import { Fuel, Gauge, ShieldCheck, UploadCloud } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiFetch, formatDateTime, formatRupiah } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import type { RentalRecord } from '../types/rentalhub';

interface PaymentsViewProps {
  rentals: RentalRecord[];
  loading: boolean;
  onRefresh: () => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

const PAYMENT_CHANNELS: Array<'QRIS' | 'Transfer Bank' | 'E-Wallet' | 'Cash'> = [
  'QRIS',
  'Transfer Bank',
  'E-Wallet',
  'Cash',
];

export function PaymentsView({
  rentals,
  loading,
  onRefresh,
  onNotify,
}: PaymentsViewProps) {
  const { firebaseUser, profile, signInWithGoogle, getToken } = useAuth();

  const payableRentals = useMemo(
    () =>
      rentals.filter(
        (r) => r.rentalStatus === 'Pending Payment' || r.rentalStatus === 'Active',
      ),
    [rentals],
  );

  const [selectedRentalId, setSelectedRentalId] = useState<number | null>(
    () => payableRentals[0]?.rentalId ?? rentals[0]?.rentalId ?? null,
  );
  const [channel, setChannel] = useState<
    'QRIS' | 'Transfer Bank' | 'E-Wallet' | 'Cash'
  >('QRIS');
  const [proofName, setProofName] = useState<string>('bukti_transfer_qris.jpg');
  const [submitting, setSubmitting] = useState<boolean>(false);

  if (!firebaseUser) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Masuk untuk melihat riwayat pembayaran & transaksi
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Riwayat penyewaan, status konfirmasi pembayaran, dan rincian denda
          inspeksi tersimpan per akun penyewa.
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

  const activeSelection =
    rentals.find((r) => r.rentalId === selectedRentalId) ??
    payableRentals[0] ??
    rentals[0] ??
    null;

  async function handlePaySubmit() {
    if (!activeSelection) {
      return;
    }
    setSubmitting(true);
    try {
      const token = await getToken();
      await apiFetch(
        '/api/payments',
        {
          method: 'POST',
          body: JSON.stringify({
            rentalId: activeSelection.rentalId,
            paymentChannel: channel,
            amountPaid: Number(activeSelection.totalAmount),
            proofFileUrl: proofName.trim() || 'bukti_pembayaran.jpg',
          }),
        },
        token,
      );
      onNotify(
        `Bukti pembayaran ${activeSelection.bookingCode} dikirim untuk verifikasi Admin.`,
      );
      onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mengirim pembayaran.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Payment Form */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <h1 className="text-base font-bold text-slate-900">
            Konfirmasi Pembayaran
          </h1>
          {activeSelection && (
            <span className="font-mono text-xs font-semibold text-blue-700">
              {activeSelection.bookingCode}
            </span>
          )}
        </div>

        {rentals.length === 0 ? (
          <p className="text-sm text-slate-600">
            Belum ada transaksi sewa. Buat reservasi di Katalog Armada terlebih
            dahulu.
          </p>
        ) : (
          <>
            <div>
              <label
                htmlFor="payment-rental-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Pilih Transaksi Sewa
              </label>
              <select
                id="payment-rental-select"
                value={activeSelection?.rentalId ?? ''}
                onChange={(e) => setSelectedRentalId(Number(e.target.value))}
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
                Metode Pembayaran
              </span>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                      channel === ch
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            {activeSelection && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between">
                <span className="text-xs text-slate-600">Nominal Tagihan</span>
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {formatRupiah(activeSelection.totalAmount)}
                </span>
              </div>
            )}

            <div>
              <label
                htmlFor="proof-file-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Referensi / Nama File Bukti Transfer
              </label>
              <div className="flex items-center gap-2">
                <UploadCloud
                  className="w-4 h-4 text-blue-600 shrink-0"
                  aria-hidden="true"
                />
                <input
                  id="proof-file-name"
                  type="text"
                  value={proofName}
                  onChange={(e) => setProofName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || !activeSelection}
              onClick={() => void handlePaySubmit()}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white font-semibold rounded-lg text-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Mengirim...' : 'Kirim Bukti Pembayaran'}
            </button>
          </>
        )}
      </div>

      {/* Rental History & Itemized Penalties */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Riwayat Sewa & Rincian Denda
          </h2>
          <span className="text-xs text-slate-600">
            Akun: <strong>{profile?.fullName ?? firebaseUser.email}</strong>
          </span>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : rentals.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Belum ada riwayat transaksi penyewaan pada akun ini.
          </div>
        ) : (
          rentals.map((rental) => {
            const totalPaid = rental.payments.reduce(
              (acc, p) => acc + Number(p.amountPaid),
              0,
            );
            const totalPenalty = rental.payments.reduce(
              (acc, p) => acc + Number(p.penaltyAmount),
              0,
            );
            const pickupInsp = rental.inspections.find(
              (i) => i.stage === 'Pickup',
            );
            const returnInsp = rental.inspections.find(
              (i) => i.stage === 'Return',
            );

            const statusColor =
              rental.rentalStatus === 'Completed'
                ? 'text-emerald-700'
                : rental.rentalStatus === 'Active'
                  ? 'text-blue-700'
                  : 'text-amber-700';

            return (
              <article
                key={rental.rentalId}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {rental.bookingCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <h3 className="font-bold text-sm text-slate-900">
                        {rental.vehicle?.brandModel ?? 'Kendaraan'} (
                        {rental.vehicle?.plateNumber ?? '-'})
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {formatDateTime(rental.startDatetime)} —{' '}
                      {formatDateTime(rental.endDatetime)} ·{' '}
                      {rental.pickupBranch?.branchName ?? ''} →{' '}
                      {rental.returnBranch?.branchName ?? ''}
                    </p>
                  </div>

                  <span className={`text-xs font-semibold ${statusColor}`}>
                    {rental.rentalStatus}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500">Total Tagihan</p>
                    <p className="font-mono font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                      {formatRupiah(rental.totalAmount)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {rental.serviceType}
                      {rental.driver ? ` · ${rental.driver.driverName}` : ''}
                    </p>
                  </div>

                  <div>
                    <p className="text-slate-500">Rincian Denda</p>
                    <p
                      className={`font-mono font-bold text-sm tabular-nums mt-0.5 ${
                        totalPenalty > 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {formatRupiah(totalPenalty)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {returnInsp?.lateHours
                        ? `Overtime ${returnInsp.lateHours} jam`
                        : 'Tidak ada denda'}
                    </p>
                  </div>

                  <div>
                    <p className="text-slate-500">Pembayaran Tercatat</p>
                    <p className="font-mono font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                      {formatRupiah(totalPaid)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {rental.payments[0]
                        ? `${rental.payments[0].paymentChannel} · ${rental.payments[0].paymentStatus}`
                        : 'Menunggu konfirmasi'}
                    </p>
                  </div>
                </div>

                {(pickupInsp || returnInsp) && (
                  <div className="pt-3 border-t border-slate-100 text-xs flex flex-wrap items-center gap-4 text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Gauge
                        className="w-3.5 h-3.5 text-blue-600"
                        aria-hidden="true"
                      />
                      Odometer: {pickupInsp?.odometerReading.toLocaleString('id-ID') ?? '-'} km →{' '}
                      {returnInsp?.odometerReading.toLocaleString('id-ID') ?? '-'} km
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Fuel
                        className="w-3.5 h-3.5 text-blue-600"
                        aria-hidden="true"
                      />
                      BBM: {pickupInsp?.fuelPercentage ?? '-'}% →{' '}
                      {returnInsp?.fuelPercentage ?? '-'}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck
                        className="w-3.5 h-3.5 text-emerald-600"
                        aria-hidden="true"
                      />
                      {returnInsp?.conditionNotes ??
                        pickupInsp?.conditionNotes ??
                        'Terinspeksi'}
                    </span>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
