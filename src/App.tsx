/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { BookingView } from './components/BookingView';
import { CatalogView } from './components/CatalogView';
import { OperationsView } from './components/OperationsView';
import { PaymentsView } from './components/PaymentsView';
import { ProfileKycView } from './components/ProfileKycView';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { apiFetch } from './lib/api';
import type {
  AppTab,
  CatalogResponse,
  RentalRecord,
  Vehicle,
} from './types/rentalhub';

interface ToastState {
  id: number;
  tone: 'neutral' | 'error';
  text: string;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'catalog', label: 'Katalog Armada' },
  { id: 'booking', label: 'Booking & Add-ons' },
  { id: 'payments', label: 'Bayar & Denda' },
  { id: 'operations', label: 'Operasional' },
  { id: 'profile', label: 'Profil & KYC' },
];

function RentalHubShell() {
  const { firebaseUser, profile, signInWithGoogle, signOutUser, getToken } =
    useAuth();

  const [activeTab, setActiveTab] = useState<AppTab>('catalog');
  const [catalog, setCatalog] = useState<CatalogResponse>({
    branches: [],
    categories: [],
    vehicles: [],
    drivers: [],
    addons: [],
  });
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [rentals, setRentals] = useState<RentalRecord[]>([]);
  const [rentalsLoading, setRentalsLoading] = useState<boolean>(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (text: string, tone: 'neutral' | 'error' = 'neutral') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), tone, text });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3000);
    },
    [],
  );

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await apiFetch<CatalogResponse>('/api/catalog');
      setCatalog(data);
      setSelectedVehicle((prev) => {
        if (prev) {
          const fresh = data.vehicles.find(
            (v) => v.vehicleId === prev.vehicleId,
          );
          if (fresh && fresh.status === 'Available') {
            return fresh;
          }
        }
        return (
          data.vehicles.find((v) => v.status === 'Available') ??
          data.vehicles[0] ??
          null
        );
      });
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Gagal memuat katalog.',
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadRentals = useCallback(async () => {
    if (!firebaseUser) {
      setRentals([]);
      return;
    }
    setRentalsLoading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<RentalRecord[]>('/api/rentals', {}, token);
      setRentals(data);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Gagal memuat riwayat sewa.',
        'error',
      );
    } finally {
      setRentalsLoading(false);
    }
  }, [firebaseUser, getToken, notify]);

  const refreshAll = useCallback(() => {
    void loadCatalog();
    void loadRentals();
  }, [loadCatalog, loadRentals]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    void loadRentals();
  }, [loadRentals]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function handleSelectVehicle(vehicle: Vehicle) {
    setSelectedVehicle(vehicle);
    setActiveTab('booking');
    notify(`${vehicle.brandModel} dipilih untuk reservasi.`);
  }

  function handleBookingCreated(rental: RentalRecord) {
    notify(`Booking ${rental.bookingCode} berhasil dibuat.`);
    refreshAll();
    setActiveTab('payments');
  }

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            RentalHub
          </button>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 cursor-pointer ${
                    isActive
                      ? 'text-slate-900 border-blue-600'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {profile?.fullName
                  ? `${profile.fullName.split(' ')[0]} · Keluar`
                  : 'Keluar'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk Google
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Fallback */}
        <nav
          aria-label="Navigasi mobile"
          className="md:hidden flex items-center gap-4 overflow-x-auto pt-3 mt-3 border-t border-slate-100"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-xs font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 cursor-pointer ${
                  isActive
                    ? 'text-slate-900 border-blue-600'
                    : 'text-slate-600 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'catalog' && (
          <CatalogView
            branches={catalog.branches}
            categories={catalog.categories}
            vehicles={catalog.vehicles}
            loading={catalogLoading}
            error={catalogError}
            onRetry={() => void loadCatalog()}
            onSelectVehicle={handleSelectVehicle}
          />
        )}

        {activeTab === 'booking' && (
          <BookingView
            vehicle={selectedVehicle}
            branches={catalog.branches}
            drivers={catalog.drivers}
            addons={catalog.addons}
            onChangeVehicle={() => setActiveTab('catalog')}
            onBookingCreated={handleBookingCreated}
            onNotify={notify}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsView
            rentals={rentals}
            loading={rentalsLoading}
            onRefresh={() => void refreshAll()}
            onNotify={notify}
          />
        )}

        {activeTab === 'operations' && (
          <OperationsView
            branches={catalog.branches}
            vehicles={catalog.vehicles}
            rentals={rentals}
            onRefreshAll={refreshAll}
            onNotify={notify}
          />
        )}

        {activeTab === 'profile' && <ProfileKycView onNotify={notify} />}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-xs font-medium shadow-md transition-opacity duration-150 ${
            toast.tone === 'error'
              ? 'bg-rose-950 text-rose-50 border-rose-800'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RentalHubShell />
    </AuthProvider>
  );
}
