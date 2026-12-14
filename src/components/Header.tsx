import React from 'react';
import {
  Save,
  Moon,
  Sun,
  UserCheck,
  LogIn,
  AlertCircle,
} from 'lucide-react';
import { usePOS } from '../context/POSContext';
import { PWAInstallButton } from './common/PWAInstallControls';

export const Header: React.FC = () => {
  const {
    activeWorkspace,
    settings,
    theme,
    toggleTheme,
    fbUser,
    loginGoogle,
    fbSyncStatus,
    syncNow,
    setActiveWorkspace,
    cartEditMode,
  } = usePOS();

  const getWorkspaceTitle = () => {
    switch (activeWorkspace) {
      case 'dashboard':
        return { title: 'Dashboard', desc: 'Ringkasan performa omzet, margin, dan transaksi' };
      case 'kasir':
        return {
          title: 'Kasir & Buat Pesanan',
          desc: 'Hitung otomatis pesanan banner, stiker, dokumen, dan jasa desain',
        };
      case 'produk':
        return { title: 'Katalog & Tarif Produk', desc: 'Kelola harga dasar, satuan cetak, dan tier jasa' };
      case 'invoice':
        return { title: 'Invoice', desc: 'Pratinjau resmi, cetak A4, dan ekspor PDF anti-copy' };
      case 'quotation':
        return { title: 'Surat Penawaran (Quotation)', desc: 'Penawaran harga resmi dengan opsi konversi faktur' };
      case 'pelanggan':
        return { title: 'Data Pelanggan', desc: 'Daftar riwayat pesanan per nomor kontak WhatsApp' };
      case 'piutang':
        return { title: 'Buku Piutang', desc: 'Daftar invoice status Belum Bayar atau DP' };
      case 'pengaturan':
        return { title: 'Pengaturan Usaha', desc: 'Profil usaha, rekening bank, watermark, dan stempel' };
      default:
        return { title: 'Martien Design POS', desc: 'Sistem Kasir & Operasional Percetakan' };
    }
  };

  const info = getWorkspaceTitle();

  return (
    <header className="no-print bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 py-3 sm:py-3.5 sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-4 transition-colors">
      {/* Zone 1: Top-left logo + Breadcrumb and title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setActiveWorkspace('dashboard')}
          className="md:hidden w-9 h-9 rounded-full overflow-hidden shrink-0 border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center shadow-xs cursor-pointer"
          title={settings.namaUsaha || 'Martien Design'}
        >
          {settings.logoSvg ? (
            <img
              src={settings.logoSvg}
              alt="Logo"
              className="w-full h-full object-contain p-0.5"
              referrerPolicy="no-referrer"
            />
          ) : (
            <img
              src="/icon.svg"
              alt="Logo"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          )}
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider truncate max-w-[110px] sm:max-w-none">
              {settings.namaUsaha || 'Martien Design'}
            </span>
            <span className="text-slate-300 dark:text-slate-700 shrink-0">/</span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {info.title}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate mt-0.5">
            {info.desc}
          </p>
        </div>
      </div>

      {/* Zone 2: Edit mode banner or status banner if active */}
      {cartEditMode && (
        <div className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <span>Sedang Mengedit {cartEditMode.type === 'order' ? 'Invoice' : 'Quotation'}</span>
        </div>
      )}

      {/* Zone 3: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {cartEditMode && (
          <span className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
            <AlertCircle className="w-3 h-3 shrink-0" />
            Revisi
          </span>
        )}

        {/* Google Sync Status */}
        {fbUser ? (
          <>
            <button
              type="button"
              onClick={() => setActiveWorkspace('pengaturan')}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                fbSyncStatus === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400'
                  : fbSyncStatus === 'connecting'
                  ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
              title={`Akun: ${fbUser.email || fbUser.displayName} (${
                fbSyncStatus === 'error'
                  ? 'Gagal sinkron ke Cloud'
                  : fbSyncStatus === 'connecting'
                  ? 'Menyinkronkan...'
                  : 'Tersinkron ke Firebase'
              })`}
            >
              <UserCheck className={`w-3.5 h-3.5 shrink-0 ${fbSyncStatus === 'synced' ? 'text-blue-600 dark:text-blue-400' : ''}`} />
              <span className="max-w-[100px] truncate">
                {fbSyncStatus === 'error'
                  ? 'Sync Error'
                  : fbSyncStatus === 'connecting'
                  ? 'Syncing...'
                  : fbUser.displayName || 'Tersinkron'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveWorkspace('pengaturan')}
              className={`sm:hidden p-2 rounded-full border cursor-pointer ${
                fbSyncStatus === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                  : fbSyncStatus === 'connecting'
                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400'
              }`}
              title={`Tersinkron: ${fbUser.email || fbUser.displayName}`}
            >
              <UserCheck className="w-4 h-4" />
            </button>
          </>
        ) : (
          <button
            onClick={loginGoogle}
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            title="Masuk dengan Google untuk sinkron multi-perangkat"
          >
            <LogIn className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Masuk Google</span>
          </button>
        )}

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          title="Ganti Mode Terang/Gelap"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-blue-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" />
          )}
        </button>

        {/* In-App PWA Install Button */}
        <PWAInstallButton compact />

        {/* Quick Sync / Save Data Button */}
        <button
          onClick={() => void syncNow()}
          className="flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition-all hover:shadow cursor-pointer whitespace-nowrap"
          title="Simpan & sinkronkan data ke Firebase Cloud"
        >
          <Save className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          <span className="hidden sm:inline">Simpan</span>
        </button>
      </div>
    </header>
  );
};
