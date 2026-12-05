import { ArrowRight, Bike, Car, MapPin, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRupiah } from '../lib/api';
import type {
  Branch,
  Vehicle,
  VehicleCategory,
} from '../types/rentalhub';

interface CatalogViewProps {
  branches: Branch[];
  categories: VehicleCategory[];
  vehicles: Vehicle[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
}

export function CatalogView({
  branches,
  categories,
  vehicles,
  loading,
  error,
  onRetry,
  onSelectVehicle,
}: CatalogViewProps) {
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.branchId, b])),
    [branches],
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.categoryId, c])),
    [categories],
  );

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      const matchBranch =
        branchFilter === 'all' || String(v.branchId) === branchFilter;
      const matchCategory =
        categoryFilter === 'all' || String(v.categoryId) === categoryFilter;
      const matchStatus = statusFilter === 'all' || v.status === statusFilter;
      const matchQuery =
        !q ||
        v.brandModel.toLowerCase().includes(q) ||
        v.plateNumber.toLowerCase().includes(q);
      return matchBranch && matchCategory && matchStatus && matchQuery;
    });
  }, [vehicles, branchFilter, categoryFilter, statusFilter, searchQuery]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Gagal memuat katalog armada
        </h2>
        <p className="text-sm text-slate-600">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Muat Ulang Katalog
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Katalog Armada Multi-Cabang
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pilih unit siap pakai di Malang dan Sidoarjo dengan tarif harian
            serta deposit transparan.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          {filteredVehicles.length} dari {vehicles.length} unit ditampilkan
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div>
          <label
            htmlFor="catalog-search"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Cari Model / Plat Nomor
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-2.5"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Contoh: Brio atau N 1421"
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-branch"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Cabang Pengambilan
          </label>
          <select
            id="filter-branch"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Semua Cabang ({branches.length})</option>
            {branches.map((b) => (
              <option key={b.branchId} value={String(b.branchId)}>
                {b.branchName} ({b.city})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Kategori Kendaraan
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.categoryId} value={String(c.categoryId)}>
                {c.categoryName} ({c.vehicleType})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Status Ketersediaan
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Semua Status</option>
            <option value="Available">Available (Siap Sewa)</option>
            <option value="Rented">Rented (Sedang Disewa)</option>
            <option value="Maintenance">Maintenance (Servis)</option>
          </select>
        </div>
      </div>

      {/* Vehicle Grid */}
      {filteredVehicles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700">
            Tidak ada unit kendaraan yang sesuai filter pencarian.
          </p>
          <button
            type="button"
            onClick={() => {
              setBranchFilter('all');
              setCategoryFilter('all');
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredVehicles.map((vehicle) => {
            const branch = branchMap.get(vehicle.branchId);
            const category = categoryMap.get(vehicle.categoryId);
            const isAvailable = vehicle.status === 'Available';
            const isMotor = category?.vehicleType === 'Motor';

            const statusColor =
              vehicle.status === 'Available'
                ? 'text-emerald-700'
                : vehicle.status === 'Rented'
                  ? 'text-blue-700'
                  : 'text-amber-700';

            return (
              <article
                key={vehicle.vehicleId}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        {isMotor ? (
                          <Bike className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Car className="w-5 h-5" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-bold text-slate-900 text-base truncate">
                          {vehicle.brandModel}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {category?.categoryName ?? 'Kendaraan'} ·{' '}
                          <span className="font-mono">
                            {vehicle.productionYear}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${statusColor}`}
                    >
                      {vehicle.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs border-y border-slate-100 py-2.5">
                    <span className="font-mono font-semibold text-slate-900">
                      {vehicle.plateNumber}
                    </span>
                    <span className="text-slate-600 font-mono tabular-nums">
                      {vehicle.transmission} · {vehicle.seatCapacity} Kursi ·{' '}
                      {vehicle.currentOdometer.toLocaleString('id-ID')} km
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin
                      className="w-3.5 h-3.5 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {branch
                        ? `${branch.branchName} (${branch.city})`
                        : `Cabang #${vehicle.branchId}`}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                        {formatRupiah(vehicle.dailyRate)}
                      </span>
                      <span className="text-xs text-slate-500"> /hari</span>
                    </div>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      Deposit {formatRupiah(vehicle.depositAmount)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => onSelectVehicle(vehicle)}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                      isAvailable
                        ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span>
                      {isAvailable
                        ? 'Sewa Unit Ini'
                        : vehicle.status === 'Rented'
                          ? 'Sedang Disewa'
                          : 'Dalam Perawatan'}
                    </span>
                    {isAvailable && (
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
