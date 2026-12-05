import { BadgeCheck, Clock, CreditCard, IdCard, XCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import type { UserProfile } from '../types/rentalhub';

interface ProfileKycViewProps {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function ProfileKycView({ onNotify }: ProfileKycViewProps) {
  const {
    firebaseUser,
    profile,
    authError,
    signInWithGoogle,
    signOutUser,
    getToken,
    refreshProfile,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [nikKtp, setNikKtp] = useState('');
  const [simNumber, setSimNumber] = useState('');
  const [ktpFileUrl, setKtpFileUrl] = useState('e-KTP_Dokumen.jpg');
  const [simFileUrl, setSimFileUrl] = useState('SIM_A_C_Dokumen.jpg');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setWhatsappNumber(profile.whatsappNumber || '');
      setNikKtp(profile.nikKtp || '');
      setSimNumber(profile.simNumber || '');
      setKtpFileUrl(profile.ktpFileUrl || 'e-KTP_Dokumen.jpg');
      setSimFileUrl(profile.simFileUrl || 'SIM_A_C_Dokumen.jpg');
    }
  }, [profile]);

  async function handleSaveKyc(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      await apiFetch<UserProfile>(
        '/api/me/kyc',
        {
          method: 'PUT',
          body: JSON.stringify({
            fullName,
            whatsappNumber,
            nikKtp,
            simNumber,
            ktpFileUrl,
            simFileUrl,
          }),
        },
        token,
      );
      await refreshProfile();
      onNotify('Profil & dokumen KYC berhasil disimpan.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menyimpan profil KYC.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Auth Portal */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-blue-600">Portal Akun</p>
          <h1 className="text-xl font-bold text-slate-900">
            Akun & Peran RentalHub
          </h1>
          <p className="text-xs text-slate-600">
            Masuk dengan Google untuk menyewa kendaraan lepas kunci, melacak
            transaksi, atau mengelola operasional cabang.
          </p>
        </div>

        {authError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {authError}
          </div>
        )}

        {!firebaseUser ? (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-sm transition-colors cursor-pointer"
          >
            Masuk dengan Google
          </button>
        ) : (
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="space-y-1 text-sm">
              <p className="font-bold text-slate-900">
                {profile?.fullName ?? firebaseUser.displayName}
              </p>
              <p className="text-xs text-slate-600 font-mono">
                {profile?.email ?? firebaseUser.email}
              </p>
              <p className="text-xs text-slate-600">
                Peran Akses: <strong>{profile?.role ?? 'Customer'}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full py-2 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg text-xs transition-colors cursor-pointer"
            >
              Keluar dari Akun
            </button>
          </div>
        )}
      </div>

      {/* KYC Profile Form */}
      <form
        onSubmit={(e) => void handleSaveKyc(e)}
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Profil & Validasi Identitas (KTP / SIM)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelengkapan dokumen untuk layanan lepas kunci (self-drive)
            </p>
          </div>

          {profile && (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                profile.verificationStatus === 'Verified'
                  ? 'text-emerald-700'
                  : profile.verificationStatus === 'Rejected'
                    ? 'text-rose-700'
                    : 'text-amber-700'
              }`}
            >
              {profile.verificationStatus === 'Verified' ? (
                <BadgeCheck className="w-4 h-4" aria-hidden="true" />
              ) : profile.verificationStatus === 'Rejected' ? (
                <XCircle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Clock className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Status: {profile.verificationStatus}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="kyc-fullname"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nama Lengkap
            </label>
            <input
              id="kyc-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Sesuai e-KTP"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="kyc-whatsapp"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nomor WhatsApp
            </label>
            <input
              id="kyc-whatsapp"
              type="text"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="kyc-nik"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              NIK KTP (16 Digit)
            </label>
            <input
              id="kyc-nik"
              type="text"
              required
              maxLength={16}
              pattern="\d{16}"
              value={nikKtp}
              onChange={(e) => setNikKtp(e.target.value)}
              placeholder="3573xxxxxxxxxxxx"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="kyc-sim"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nomor SIM A / C
            </label>
            <input
              id="kyc-sim"
              type="text"
              required
              value={simNumber}
              onChange={(e) => setSimNumber(e.target.value)}
              placeholder="Nomor SIM aktif"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="border border-slate-200 bg-slate-50 rounded-lg p-3.5 flex items-center gap-3">
            <IdCard
              className="w-5 h-5 text-slate-600 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="kyc-ktp-file"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Berkas e-KTP
              </label>
              <input
                id="kyc-ktp-file"
                type="text"
                value={ktpFileUrl}
                onChange={(e) => setKtpFileUrl(e.target.value)}
                className="w-full bg-transparent text-xs font-mono text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="border border-slate-200 bg-slate-50 rounded-lg p-3.5 flex items-center gap-3">
            <CreditCard
              className="w-5 h-5 text-slate-600 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="kyc-sim-file"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Berkas SIM A / C
              </label>
              <input
                id="kyc-sim-file"
                type="text"
                value={simFileUrl}
                onChange={(e) => setSimFileUrl(e.target.value)}
                className="w-full bg-transparent text-xs font-mono text-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving || !firebaseUser}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:bg-slate-200 disabled:text-slate-500 text-white transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan & Ajukan Verifikasi'}
          </button>
        </div>
      </form>
    </div>
  );
}
