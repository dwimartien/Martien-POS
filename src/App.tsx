import React, { useEffect } from 'react';
import { POSProvider, usePOS } from './context/POSContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardWorkspace } from './components/workspaces/DashboardWorkspace';
import { POSWorkspace } from './components/workspaces/POSWorkspace';
import { ProductWorkspace } from './components/workspaces/ProductWorkspace';
import { InvoiceWorkspace } from './components/workspaces/InvoiceWorkspace';
import { QuotationWorkspace } from './components/workspaces/QuotationWorkspace';
import { CustomerWorkspace } from './components/workspaces/CustomerWorkspace';
import { PiutangWorkspace } from './components/workspaces/PiutangWorkspace';
import { SettingsWorkspace } from './components/workspaces/SettingsWorkspace';
import { AppLaunchSplash, OfflineIndicator } from './components/common/PWAInstallControls';
import { lockMobilePortraitOrientation, syncDynamicPwaBranding } from './utils/pwaBranding';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const MainLayout: React.FC = () => {
  const { activeWorkspace, toasts, removeToast, theme, settings } = usePOS();

  useEffect(() => {
    void syncDynamicPwaBranding({
      logoSvg: settings.logoSvg,
      namaUsaha: settings.namaUsaha,
    });
  }, [settings.logoSvg, settings.namaUsaha]);

  useEffect(() => {
    lockMobilePortraitOrientation();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        lockMobilePortraitOrientation();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const renderActiveWorkspace = () => {
    switch (activeWorkspace) {
      case 'dashboard':
        return <DashboardWorkspace />;
      case 'kasir':
        return <POSWorkspace />;
      case 'produk':
        return <ProductWorkspace />;
      case 'invoice':
        return <InvoiceWorkspace />;
      case 'quotation':
        return <QuotationWorkspace />;
      case 'pelanggan':
        return <CustomerWorkspace />;
      case 'piutang':
        return <PiutangWorkspace />;
      case 'pengaturan':
        return <SettingsWorkspace />;
      default:
        return <POSWorkspace />;
    }
  };

  return (
    <div className={`flex min-h-screen ${theme === 'dark' ? 'dark' : ''} bg-[#f4f6fa] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors`}>
      <AppLaunchSplash logoSvg={settings.logoSvg} namaUsaha={settings.namaUsaha} />

      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        <Header />
        <main className="flex-1 overflow-x-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeWorkspace}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              {renderActiveWorkspace()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <OfflineIndicator />

      {/* Floating Toast Notification Container */}
      <div className="no-print fixed bottom-24 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 flex flex-col gap-2 pointer-events-none sm:max-w-sm sm:w-full">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 p-3.5 rounded-2xl shadow-xl text-xs font-semibold backdrop-blur-md animate-in slide-in-from-bottom duration-200 border ${
              toast.type === 'error'
                ? 'bg-rose-900/90 border-rose-700 text-white'
                : toast.type === 'info'
                ? 'bg-blue-900/90 border-blue-700 text-white'
                : 'bg-slate-900/90 border-slate-700 text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : toast.type === 'info' ? (
                <Info className="w-4 h-4 text-blue-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded-full text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <POSProvider>
      <MainLayout />
    </POSProvider>
  );
}
