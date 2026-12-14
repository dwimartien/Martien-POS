import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  FileText,
  Users,
  Wallet,
  Settings as SettingsIcon,
  Moon,
  Sun,
  Save,
  Menu,
  X,
} from 'lucide-react';
import { usePOS } from '../context/POSContext';
import { ActiveWorkspace } from '../types';
import { getInvoicePayment } from '../utils/helpers';

interface NavItem {
  id: ActiveWorkspace;
  label: string;
  desc?: string;
  icon: React.ReactNode;
  badge?: number | string;
}

export const Sidebar: React.FC = () => {
  const {
    activeWorkspace,
    setActiveWorkspace,
    setMobileDetailView,
    theme,
    toggleTheme,
    fbSyncStatus,
    settings,
    cart,
    orders,
    invoices,
    quotations,
    customers,
    syncNow,
  } = usePOS();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unpaidCount = invoices.filter((inv) => {
    const st = getInvoicePayment(inv, orders).statusPembayaran;
    return st === 'Belum Bayar' || st === 'DP';
  }).length;

  const draftQuotationCount = quotations.filter((q) => q.status === 'Draft').length;
  const cartCount = cart.items.length;

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      desc: 'Omzet, laba bersih & status produksi',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'kasir',
      label: 'Kasir POS',
      desc: 'Buat pesanan cetak & desain baru',
      icon: <ShoppingCart className="w-5 h-5" />,
      badge: cartCount > 0 ? cartCount : undefined,
    },
    {
      id: 'produk',
      label: 'Katalog Produk',
      desc: 'Daftar tarif cetak m², lembar & jasa',
      icon: <Package className="w-5 h-5" />,
    },
    {
      id: 'invoice',
      label: 'Invoice',
      desc: 'Faktur tagihan & pengiriman WhatsApp',
      icon: <Receipt className="w-5 h-5" />,
    },
    {
      id: 'quotation',
      label: 'Quotation',
      desc: 'Surat penawaran harga resmi klien',
      icon: <FileText className="w-5 h-5" />,
      badge: draftQuotationCount > 0 ? draftQuotationCount : undefined,
    },
    {
      id: 'pelanggan',
      label: 'Pelanggan',
      desc: 'CRM & gabung beberapa pesanan',
      icon: <Users className="w-5 h-5" />,
      badge: customers.length > 0 ? customers.length : undefined,
    },
    {
      id: 'piutang',
      label: 'Buku Piutang',
      desc: 'Tagihan DP & belum lunas',
      icon: <Wallet className="w-5 h-5" />,
      badge: unpaidCount > 0 ? unpaidCount : undefined,
    },
    {
      id: 'pengaturan',
      label: 'Pengaturan',
      desc: 'Profil usaha, rekening, tanda tangan & backup',
      icon: <SettingsIcon className="w-5 h-5" />,
    },
  ];

  const isSecondaryActive = ['produk', 'quotation', 'pelanggan', 'pengaturan'].includes(activeWorkspace);

  return (
    <>
      {/* Desktop Sidebar (Left Rail) */}
      <aside className="no-print hidden md:flex flex-col w-64 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-r border-slate-200/80 dark:border-slate-800 shrink-0 h-screen sticky top-0 z-40 select-none transition-colors">
        {/* Brand header */}
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {settings.logoSvg ? (
              <img
                src={settings.logoSvg}
                alt="Logo"
                className="w-10 h-10 rounded-full object-contain bg-white p-1 border border-slate-200/80 dark:border-white/10 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <img
                src="/icon.svg"
                alt="Logo"
                className="w-10 h-10 rounded-full object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                {settings.namaUsaha || 'Martien Design'}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tracking-wide flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    fbSyncStatus === 'synced'
                      ? 'bg-emerald-500 ring-2 ring-emerald-500/20'
                      : fbSyncStatus === 'connecting'
                      ? 'bg-amber-400 animate-pulse'
                      : fbSyncStatus === 'error'
                      ? 'bg-rose-500'
                      : 'bg-slate-400 dark:bg-slate-500'
                  }`}
                  title={
                    fbSyncStatus === 'synced'
                      ? 'Tersinkron ke Firebase'
                      : fbSyncStatus === 'connecting'
                      ? 'Menghubungkan ke Cloud...'
                      : fbSyncStatus === 'error'
                      ? 'Gagal sinkron cloud - data aman lokal'
                      : 'Data tersimpan di perangkat'
                  }
                />
                <span className="truncate">POS Percetakan & Desain</span>
              </p>
            </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = activeWorkspace === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setMobileDetailView(false);
                  setActiveWorkspace(item.id);
                }}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-full text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={isActive ? 'text-white' : 'text-slate-400 dark:text-slate-400'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-full tabular-nums ${
                      isActive
                        ? 'bg-white text-blue-700'
                        : item.id === 'piutang'
                        ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer actions */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
          <button
            onClick={() => {
              void syncNow();
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Simpan &amp; Sinkron</span>
          </button>

          <div className="flex items-center justify-between px-2 pt-1 text-[11px] text-slate-400 dark:text-slate-500">
            <span className="truncate">POS Martien v3.2 Pro</span>
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
              title="Ganti Tema"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-blue-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Full Menu Sheet (Drawer) */}
      {mobileMenuOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-xs flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-8 space-y-4 max-h-[82vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                {settings.logoSvg ? (
                  <img
                    src={settings.logoSvg}
                    alt="Logo"
                    className="w-9 h-9 rounded-full object-contain bg-white border border-slate-200/80 dark:border-slate-700 p-0.5 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <img
                    src="/icon.svg"
                    alt="Logo"
                    className="w-9 h-9 rounded-full object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {settings.namaUsaha || 'Martien Design'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Navigasi Semua Menu POS</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={toggleTheme}
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  title="Ganti Tema"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-blue-400" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {navItems.map((item) => {
                const isActive = activeWorkspace === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setMobileDetailView(false);
                      setActiveWorkspace(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 relative cursor-pointer ${
                      isActive
                        ? 'bg-blue-50/90 dark:bg-blue-600/20 border-blue-500 text-slate-900 dark:text-white shadow-xs'
                        : 'bg-slate-50/80 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-700/80 border border-slate-200/80 dark:border-transparent text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.icon}
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={`px-2 py-0.5 text-[10px] tabular-nums font-bold rounded-full ${
                            item.id === 'piutang'
                              ? 'bg-rose-500 text-white'
                              : 'bg-blue-100 dark:bg-blue-500/30 text-blue-700 dark:text-blue-200 border border-blue-200 dark:border-blue-400/30'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">{item.label}</p>
                      {item.desc && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{item.desc}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-around px-1.5 py-1.5 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] dark:shadow-2xl safe-area-pb">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
          {
            id: 'kasir',
            label: 'Kasir',
            icon: <ShoppingCart className="w-5 h-5" />,
            badge: cartCount > 0 ? cartCount : undefined,
          },
          { id: 'invoice', label: 'Invoice', icon: <Receipt className="w-5 h-5" /> },
          {
            id: 'piutang',
            label: 'Piutang',
            icon: <Wallet className="w-5 h-5" />,
            badge: unpaidCount > 0 ? unpaidCount : undefined,
          },
        ].map((item) => {
          const isActive = activeWorkspace === item.id && !mobileMenuOpen;
          return (
            <button
              key={item.id}
              onClick={() => {
                setMobileMenuOpen(false);
                setMobileDetailView(false);
                setActiveWorkspace(item.id as ActiveWorkspace);
              }}
              className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white font-bold shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.icon}
              {item.badge !== undefined && (
                <span className={`absolute top-0.5 right-1 px-1.5 min-w-[16px] h-4 rounded-full text-[9px] tabular-nums font-bold flex items-center justify-center ${
                  isActive ? 'bg-white text-blue-700' : 'bg-rose-500 text-white'
                }`}>
                  {item.badge}
                </span>
              )}
              <span className="mt-0.5">{item.label}</span>
            </button>
          );
        })}

        {/* Menu Lainnya Button */}
        <button
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
            mobileMenuOpen || isSecondaryActive
              ? 'bg-blue-600 text-white font-bold shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="mt-0.5">Lainnya</span>
        </button>
      </nav>
    </>
  );
};
