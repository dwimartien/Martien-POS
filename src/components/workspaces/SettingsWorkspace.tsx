import React, { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Building,
  Upload,
  Trash2,
  Lock,
  Download,
  FileCode,
  AlertTriangle,
  Check,
  UserCheck,
  LogIn,
  LogOut,
  Stamp,
  PenTool,
  ShieldAlert,
  Sun,
  Moon,
  Plus,
  RefreshCw,
  Copy,
  ExternalLink,
  Database,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Layers,
  RotateCcw,
  Move,
  QrCode,
  Clock,
  ClipboardList,
  Truck,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { SignatureStampItemLayout, SignatureStampLayout } from '../../types';
import {
  DEFAULT_SIGNATURE_STAMP_LAYOUT,
  getRecentVendors,
  getSignatureStampLayout,
} from '../../utils/helpers';
import { DocumentSignatureBlock } from '../common/DocumentSignatureBlock';
import { PWAInstallButton } from '../common/PWAInstallControls';

export const SettingsWorkspace: React.FC = () => {
  const {
    settings,
    updateSettings,
    resetAllData,
    importBackupData,
    products,
    orders,
    invoices,
    quotations,
    fbUser,
    fbAuthDomain,
    changeFbAuthDomain,
    fbAuthError,
    clearFbAuthError,
    loginGoogle,
    logoutGoogle,
    pullFromCloudNow,
    syncNow,
    connectWithCloudToken,
    fbSyncStatus,
    fbConnectionMode,
    fbLastSyncedAt,
    theme,
    toggleTheme,
    addToast,
  } = usePOS();

  const [namaUsaha, setNamaUsaha] = useState(settings.namaUsaha);
  const [alamat, setAlamat] = useState(settings.alamat);
  const [noWA, setNoWA] = useState(settings.noWA);
  const [bankInfo, setBankInfo] = useState(settings.bankInfo);
  const [targetTarifPerJam, setTargetTarifPerJam] = useState(
    settings.targetTarifPerJam ? String(settings.targetTarifPerJam) : ''
  );
  const [logoIncludesName, setLogoIncludesName] = useState(settings.logoIncludesName);
  const [watermarkEnabled, setWatermarkEnabled] = useState(settings.watermarkEnabled);
  const [watermarkText, setWatermarkText] = useState(settings.watermarkText);

  const [draftLayout, setDraftLayout] = useState<SignatureStampLayout>(() =>
    getSignatureStampLayout(settings.signatureStampLayout)
  );
  const draftLayoutRef = React.useRef<SignatureStampLayout>(draftLayout);
  draftLayoutRef.current = draftLayout;
  const [activeLayoutTarget, setActiveLayoutTarget] = useState<'signature' | 'stamp'>('stamp');

  useEffect(() => {
    setNamaUsaha(settings.namaUsaha);
    setAlamat(settings.alamat);
    setNoWA(settings.noWA);
    setBankInfo(settings.bankInfo);
    setTargetTarifPerJam(settings.targetTarifPerJam ? String(settings.targetTarifPerJam) : '');
    setLogoIncludesName(settings.logoIncludesName);
    setWatermarkEnabled(settings.watermarkEnabled);
    setWatermarkText(settings.watermarkText);
  }, [
    settings.namaUsaha,
    settings.alamat,
    settings.noWA,
    settings.bankInfo,
    settings.targetTarifPerJam,
    settings.logoIncludesName,
    settings.watermarkEnabled,
    settings.watermarkText,
  ]);

  useEffect(() => {
    setDraftLayout(getSignatureStampLayout(settings.signatureStampLayout));
  }, [settings.signatureStampLayout]);

  // PIN change modal
  const [showPinModal, setShowPinModal] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Vendor Management State
  const [newVendorInput, setNewVendorInput] = useState('');
  const [customUidInput, setCustomUidInput] = useState('');
  const [cloudTokenInput, setCloudTokenInput] = useState('');
  const [showDomainHelper, setShowDomainHelper] = useState(false);
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  const currentVendors = React.useMemo(
    () => getRecentVendors(products, orders, settings.customVendors),
    [products, orders, settings.customVendors]
  );

  const handleAddVendor = () => {
    const trimmed = newVendorInput.trim();
    if (!trimmed) return;
    const list =
      settings.customVendors && settings.customVendors.length > 0
        ? settings.customVendors
        : currentVendors;
    if (list.some((v) => v.toLowerCase() === trimmed.toLowerCase())) {
      addToast('Vendor tersebut sudah ada di daftar', 'error');
      return;
    }
    updateSettings({ customVendors: [...list, trimmed] });
    setNewVendorInput('');
    addToast(`Vendor "${trimmed}" berhasil ditambahkan ke daftar`);
  };

  const handleRemoveVendor = (vendorName: string) => {
    const list =
      settings.customVendors && settings.customVendors.length > 0
        ? settings.customVendors
        : currentVendors;
    const updated = list.filter((v) => v !== vendorName);
    updateSettings({ customVendors: updated });
    addToast(`Vendor "${vendorName}" dihapus dari daftar`);
  };

  const handleSaveInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = Math.max(0, Math.round(Number(targetTarifPerJam) || 0));
    updateSettings({
      namaUsaha: namaUsaha.trim() || 'Martien Design',
      alamat: alamat.trim(),
      noWA: noWA.trim(),
      bankInfo: bankInfo.trim(),
      targetTarifPerJam: parsedTarget,
      logoIncludesName,
      watermarkEnabled,
      watermarkText: watermarkText.trim(),
    });
    addToast('Pengaturan informasi usaha berhasil disimpan');
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
    const isRaster = file.type.startsWith('image/') && !isSvg;

    if (!isSvg && !isRaster) {
      addToast('File logo harus format SVG, PNG, JPG, atau WebP', 'error');
      e.target.value = '';
      return;
    }

    if (isSvg) {
      const reader = new FileReader();
      reader.onload = () => {
        const raw = String(reader.result);
        if (!/<svg[\s>]/i.test(raw)) {
          addToast('File SVG tidak valid', 'error');
          return;
        }
        const clean = raw
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/\son\w+\s*=\s*"[^"]*"/gi, '');
        const dataUri = `data:image/svg+xml;utf8,${encodeURIComponent(clean)}`;
        updateSettings({ logoSvg: dataUri });
        addToast('Logo usaha berhasil diunggah & diterapkan ke Header, Favicon, dan PWA');
      };
      reader.readAsText(file);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          updateSettings({ logoSvg: rawUrl });
          addToast('Logo usaha berhasil diunggah & diterapkan');
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const finalUrl = pngUrl.length > 350_000 ? canvas.toDataURL('image/webp', 0.92) : pngUrl;
        updateSettings({ logoSvg: finalUrl });
        addToast('Logo usaha berhasil diunggah & diterapkan ke Header, Favicon, dan PWA');
      };
      img.onerror = () => {
        addToast('Gagal memproses file gambar logo', 'error');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'signatureImg' | 'stampImg',
    label: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast('File harus berupa gambar PNG atau JPG', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateSettings({ [field]: String(reader.result) });
      addToast(`${label} berhasil diunggah`);
    };
    reader.readAsDataURL(file);
  };

  const handleQrisUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast('File QRIS harus berupa gambar PNG atau JPG', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        if (img.width <= maxDim && img.height <= maxDim && rawUrl.length < 300_000) {
          updateSettings({ qrisImg: rawUrl });
          addToast('Gambar QRIS usaha berhasil disimpan & tampil di Faktur');
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          updateSettings({ qrisImg: rawUrl });
          addToast('Gambar QRIS usaha berhasil disimpan');
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/png');
        const finalUrl = compressed.length > 350_000 ? canvas.toDataURL('image/jpeg', 0.9) : compressed;
        updateSettings({ qrisImg: finalUrl });
        addToast('Gambar QRIS usaha berhasil disimpan & dioptimalkan untuk cetak');
      };
      img.onerror = () => {
        updateSettings({ qrisImg: rawUrl });
        addToast('Gambar QRIS usaha berhasil disimpan');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const commitLayout = (nextLayout: SignatureStampLayout, silentToast = true) => {
    const normalized = getSignatureStampLayout(nextLayout);
    draftLayoutRef.current = normalized;
    setDraftLayout(normalized);
    updateSettings({ signatureStampLayout: normalized }, { silentToast });
  };

  const updateItemLayoutDraft = (
    target: 'signature' | 'stamp',
    patch: Partial<SignatureStampItemLayout>
  ) => {
    setDraftLayout((prev) => {
      const next = {
        ...prev,
        [target]: {
          ...prev[target],
          ...patch,
        },
      };
      draftLayoutRef.current = next;
      return next;
    });
  };

  const applyPresetLayout = (
    presetName: string,
    next: Partial<SignatureStampLayout>
  ) => {
    const merged = getSignatureStampLayout({
      ...draftLayout,
      ...next,
    });
    setDraftLayout(merged);
    updateSettings({ signatureStampLayout: merged }, { silentToast: true });
    addToast(`Preset "${presetName}" diterapkan ke Invoice & Quotation`);
  };

  const handleExportBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      appName: 'POS Martien Design',
      version: '3.0',
      products,
      orders,
      invoices,
      quotations,
      settings,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-pos-martien-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('File cadangan JSON berhasil diunduh');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const success = importBackupData(parsed);
        if (success) {
          setNamaUsaha(parsed.settings?.namaUsaha || settings.namaUsaha);
          setAlamat(parsed.settings?.alamat || settings.alamat);
          setNoWA(parsed.settings?.noWA || settings.noWA);
          setBankInfo(parsed.settings?.bankInfo || settings.bankInfo);
        }
      } catch (err) {
        addToast('File backup JSON tidak valid', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (settings.securityPin && oldPin !== settings.securityPin) {
      addToast('PIN saat ini salah.', 'error');
      return;
    }
    if (newPin.length < 4 || newPin.length > 6) {
      addToast('PIN baru harus terdiri dari 4 sampai 6 angka.', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      addToast('Konfirmasi PIN baru tidak cocok.', 'error');
      return;
    }
    updateSettings({ securityPin: newPin });
    setShowPinModal(false);
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    addToast('PIN keamanan berhasil diperbarui');
  };

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-4xl mx-auto space-y-5">
      {/* Top Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Pengaturan Usaha & Keamanan</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Kelola profil percetakan, nomor rekening, tanda tangan resmi, dan cadangan data
        </p>
      </div>

      {/* Cloud & Account Sync */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-600" />
              <span>Akun & Sinkronisasi Cloud (Firebase: pos-martien-design)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Status koneksi database cloud (`kasirPercetakan`):
              <span
                className={`font-bold ml-1.5 ${
                  fbSyncStatus === 'synced'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : fbSyncStatus === 'connecting'
                    ? 'text-amber-600 dark:text-amber-400'
                    : fbSyncStatus === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500'
                }`}
              >
                {fbSyncStatus === 'synced'
                  ? fbConnectionMode === 'token'
                    ? 'Tersinkron Otomatis (Token Cloud — Auto-Sync Aktif)'
                    : 'Tersinkron Real-time (Firebase Firestore)'
                  : fbSyncStatus === 'connecting'
                  ? 'Sedang Menghubungkan & Menyinkronkan Data...'
                  : fbSyncStatus === 'error'
                  ? 'Gagal Sinkron / Perlu Login Ulang'
                  : 'Belum Terhubung ke Cloud (Hanya Tersimpan Lokal)'}
              </span>
              {fbLastSyncedAt && fbSyncStatus === 'synced' && (
                <span className="ml-2 text-[11px] text-slate-400 font-mono">
                  • Update terakhir:{' '}
                  {new Date(fbLastSyncedAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowDomainHelper((prev) => !prev)}
            className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto cursor-pointer"
          >
            {showDomainHelper ? 'Tutup Panduan Domain' : 'Panduan Domain & Tarik Data Lama'}
          </button>
        </div>

        {/* Active Firebase Domain Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Domain Firebase (authDomain):
            </span>
            <code className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono font-bold text-[11px]">
              {fbAuthDomain}
            </code>
          </div>
          <div className="flex items-center gap-1.5">
            {(['pos-martien-design.web.app', 'pos-martien-design.firebaseapp.com'] as const).map(
              (dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => changeFbAuthDomain(dom)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                    fbAuthDomain === dom
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {dom}
                </button>
              )
            )}
          </div>
        </div>

        {/* Alert if unauthorized-domain or auth error occurred */}
        {(fbAuthError || showDomainHelper) && (
          <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  2 Cara Memuat Invoice Lama Anda dari `pos-martien-design.web.app`:
                </span>
              </div>
              {fbAuthError && (
                <button
                  type="button"
                  onClick={clearFbAuthError}
                  className="text-[11px] text-amber-700 hover:underline cursor-pointer"
                >
                  Tutup
                </button>
              )}
            </div>

            <div className="p-3 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-200/80 dark:border-amber-800 space-y-1.5">
              <div className="font-bold text-emerald-700 dark:text-emerald-400">
                Cara 1 (Paling Cepat — Tanpa Ubah Pengaturan Firebase):
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                Buka web lama Anda di{' '}
                <a
                  href="https://pos-martien-design.web.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline text-blue-600 dark:text-blue-400"
                >
                  pos-martien-design.web.app
                </a>{' '}
                → masuk ke menu <strong>Pengaturan</strong> → klik{' '}
                <strong>Export Backup (.json)</strong>. Lalu klik tombol{' '}
                <strong>Import / Merge Backup (.json)</strong> di bagian bawah halaman ini. Seluruh invoice, pesanan, produk, logo, dan stempel Anda langsung masuk!
              </p>
            </div>

            <div className="p-3 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-200/80 dark:border-amber-800 space-y-1.5">
              <div className="font-bold text-blue-700 dark:text-blue-400">
                Cara 2 (Agar Tombol &ldquo;Masuk dengan Google&rdquo; Aktif di Preview Ini):
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                Tampilan <em>Domains (pos-martien-design.web.app)</em> yang bertuliskan <em>Default</em> adalah menu <strong>Hosting</strong>. Untuk mengizinkan login Google dari halaman preview ini, buka menu <strong>Authentication → Settings → Authorized domains</strong> (tempat <code className="font-mono">dwimartien.github.io</code> terdaftar):
              </p>
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <code className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[11px] font-bold text-slate-900 dark:text-white select-all break-all max-w-full">
                  {currentHost}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(currentHost);
                    addToast(`Domain "${currentHost}" berhasil disalin!`);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-slate-800 hover:bg-blue-50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-bold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>1. Salin URL Preview Ini</span>
                </button>
                <a
                  href="https://console.firebase.google.com/project/pos-martien-design/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                >
                  <span>2. Buka Authorized Domains & Klik Add Domain</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        )}

        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          {fbUser ? (
            <div className="flex flex-wrap items-center gap-3 w-full justify-between">
              <div className="text-xs">
                <span className="text-slate-400 block text-[10px]">Akun Google Terhubung:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {fbUser.displayName || fbUser.email}
                </span>
                <span className="block text-[10px] font-mono text-slate-400">
                  UID: {fbUser.uid}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${fbSyncStatus === 'connecting' ? 'animate-spin' : ''}`} />
                  <span>Sinkronkan Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={logoutGoogle}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar Akun</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={loginGoogle}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk dengan Google</span>
              </button>
              <a
                href="https://pos-martien-design.web.app"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                <span>Buka pos-martien-design.web.app</span>
              </a>
            </div>
          )}
        </div>

        {/* Direct Cloud Token / JSON Paste Bridge */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
            Atau tempel Token / JSON Cloud:
          </span>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
            <input
              type="text"
              placeholder="Tempel Refresh Token Firebase atau isi JSON dari pos-martien-design.web.app..."
              value={cloudTokenInput}
              onChange={(e) => setCloudTokenInput(e.target.value)}
              className="w-full sm:flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono focus:outline-none dark:text-white"
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await connectWithCloudToken(cloudTokenInput);
                if (ok) setCloudTokenInput('');
              }}
              disabled={!cloudTokenInput.trim()}
              className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              Muat Data Cloud
            </button>
          </div>
        </div>
      </div>

      {/* Theme Appearance Mode */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          {theme === 'dark' ? (
            <Moon className="w-4 h-4 text-blue-500" />
          ) : (
            <Sun className="w-4 h-4 text-blue-600" />
          )}
          <span>Tema & Tampilan Aplikasi</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pilih mode tampilan sesuai preferensi kenyamanan mata Anda saat bekerja di kasir
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              if (theme !== 'light') toggleTheme();
            }}
            className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
              theme === 'light'
                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 ring-2 ring-blue-500/20'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Mode Terang (Light)</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Latar bersih putih & abu-abu</p>
            </div>
            {theme === 'light' && (
              <span className="ml-auto w-2.5 h-2.5 rounded-full bg-blue-600"></span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (theme !== 'dark') toggleTheme();
            }}
            className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
              theme === 'dark'
                ? 'border-blue-500 bg-blue-950/40 ring-2 ring-blue-500/20'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className={`p-2 rounded-full ${theme === 'dark' ? 'bg-blue-900/60 text-blue-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
              <Moon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Mode Gelap (Dark)</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Kontras gelap ramah di mata</p>
            </div>
            {theme === 'dark' && (
              <span className="ml-auto w-2.5 h-2.5 rounded-full bg-blue-500"></span>
            )}
          </button>
        </div>
      </div>

      {/* Business Information Form */}
      <form
        onSubmit={handleSaveInfo}
        className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Building className="w-4 h-4 text-blue-600" />
          <span>Informasi Identitas Usaha</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Usaha / Brand
            </label>
            <input
              type="text"
              value={namaUsaha}
              onChange={(e) => setNamaUsaha(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nomor WhatsApp Usaha
            </label>
            <input
              type="text"
              value={noWA}
              onChange={(e) => setNoWA(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Alamat Workshop / Percetakan
          </label>
          <input
            type="text"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Informasi Rekening Bank (Muncul di Bawah Faktur):
          </label>
          <textarea
            rows={3}
            value={bankInfo}
            onChange={(e) => setBankInfo(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white font-mono"
          />
        </div>

        {/* Upload Gambar QRIS Pembayaran & Target Tarif/Jam */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <QrCode className="w-3.5 h-3.5 text-blue-600" />
              <span>Gambar QRIS Pembayaran (Muncul di Faktur)</span>
            </label>
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded-xl bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                {settings.qrisImg ? (
                  <img
                    src={settings.qrisImg}
                    alt="QRIS Usaha"
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <span className="text-[10px] text-slate-400 text-center font-medium">
                    Belum ada QRIS
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer w-fit transition-colors">
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>{settings.qrisImg ? 'Ganti QRIS' : 'Upload QRIS'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleQrisUpload}
                    className="hidden"
                  />
                </label>
                {settings.qrisImg && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({ qrisImg: '' });
                      addToast('Gambar QRIS dihapus dari faktur', 'info');
                    }}
                    className="text-[11px] text-rose-500 hover:underline flex items-center gap-1 w-fit cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Hapus QRIS
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>Target Tarif Ideal per Jam (Rp/jam)</span>
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              placeholder="Contoh: 75000"
              value={targetTarifPerJam}
              onChange={(e) => setTargetTarifPerJam(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white font-mono tabular-nums"
            />
            <p className="text-[11px] text-slate-400">
              Patokan untuk mengevaluasi proyek mana yang paling menguntungkan di Dashboard.
            </p>
          </div>
        </div>

        {/* Logo Upload */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Logo Usaha (SVG Vektor, PNG, atau JPG)
            </label>
            <PWAInstallButton compact />
          </div>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center p-2 shrink-0 overflow-hidden">
              {settings.logoSvg ? (
                <img src={settings.logoSvg} alt="Logo" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
              ) : (
                <img src="/icon.svg" alt="Logo Default" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer w-fit transition-colors">
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>Pilih File Logo (SVG / PNG / JPG)</span>
                <input
                  type="file"
                  accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>

              {settings.logoSvg && (
                <button
                  type="button"
                  onClick={() => updateSettings({ logoSvg: '' })}
                  className="text-[11px] text-rose-500 hover:underline flex items-center gap-1 w-fit cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Hapus Logo
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Otomatis dipakai di pojok kiri Header, Faktur/Quotation, icon tab browser, layar pembuka (splash screen), dan ikon PWA saat diinstal ke ponsel.
          </p>

          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={logoIncludesName}
              onChange={(e) => setLogoIncludesName(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
            />
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Logo sudah memuat tulisan nama usaha (sembunyikan teks nama dobel di faktur)
            </span>
          </label>
        </div>

        {/* Watermark Settings */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={watermarkEnabled}
              onChange={(e) => setWatermarkEnabled(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
            />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Aktifkan Watermark Transparan Anti-Palsu pada Dokumen Faktur & Quotation
            </span>
          </label>

          {watermarkEnabled && (
            <div className="pl-6">
              <input
                type="text"
                placeholder="Teks watermark (contoh: MARTIEN DESIGN ASLI)"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full max-w-sm px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl dark:text-white uppercase font-bold"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-sm transition-colors cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>Simpan Informasi Usaha</span>
        </button>
      </form>

      {/* Optional Document Modes (SPK & Surat Jalan) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-600" />
            <span>Dokumen Tambahan (SPK &amp; Surat Jalan)</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Aktifkan tab dokumen tambahan di halaman Faktur jika diperlukan. Nonaktifkan jika Anda fokus ke Faktur Tagihan saja (misal karena cetak masih dilempar ke vendor).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label
            className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
              settings.enableSpkDocument
                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(settings.enableSpkDocument)}
              onChange={(e) => {
                const enabled = e.target.checked;
                updateSettings({ enableSpkDocument: enabled }, { silentToast: true });
                addToast(
                  enabled
                    ? 'Tab SPK Produksi diaktifkan di halaman Faktur'
                    : 'Tab SPK Produksi dinonaktifkan',
                  'info'
                );
              }}
              className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
            />
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5 text-blue-600" />
                <span>SPK Produksi</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Lembar instruksi cetak &amp; checklist QC untuk workshop (tanpa menampilkan harga).
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
              settings.enableSuratJalanDocument
                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(settings.enableSuratJalanDocument)}
              onChange={(e) => {
                const enabled = e.target.checked;
                updateSettings({ enableSuratJalanDocument: enabled }, { silentToast: true });
                addToast(
                  enabled
                    ? 'Tab Surat Jalan diaktifkan di halaman Faktur'
                    : 'Tab Surat Jalan dinonaktifkan',
                  'info'
                );
              }}
              className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
            />
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-blue-600" />
                <span>Surat Jalan / Tanda Terima</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Tanda terima penyerahan barang ke klien/kurir tanpa mencantumkan harga.
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Tanda Tangan & Stempel Resmi */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PenTool className="w-4 h-4 text-blue-600" />
              <span>Tanda Tangan & Stempel Usaha</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Atur gambar dan custom posisi, ukuran, kemiringan, serta urutan stempel &amp; TTD untuk semua dokumen (Invoice, SPK, Quotation).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const reset = getSignatureStampLayout(DEFAULT_SIGNATURE_STAMP_LAYOUT);
              setDraftLayout(reset);
              updateSettings({ signatureStampLayout: reset }, { silentToast: true });
              addToast('Posisi stempel & tanda tangan dikembalikan ke default');
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold self-start sm:self-auto cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Posisi Default</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
          {/* Tanda Tangan */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanda Tangan Digital (PNG Transparan)
            </span>
            <div className="h-24 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-3 relative overflow-hidden">
              {settings.signatureImg ? (
                <img
                  src={settings.signatureImg}
                  alt="Tanda Tangan"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">Belum ada tanda tangan</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3.5 py-1.5 text-xs font-semibold bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-full cursor-pointer">
                <span>Upload TTD</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleImageUpload(e, 'signatureImg', 'Tanda tangan')}
                  className="hidden"
                />
              </label>
              {settings.signatureImg && (
                <button
                  type="button"
                  onClick={() => updateSettings({ signatureImg: '' })}
                  className="text-xs text-rose-500 hover:underline cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>

          {/* Stempel */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Stempel Usaha (PNG Transparan)
            </span>
            <div className="h-24 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-3 relative overflow-hidden">
              {settings.stampImg ? (
                <img
                  src={settings.stampImg}
                  alt="Stempel"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">Belum ada stempel</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3.5 py-1.5 text-xs font-semibold bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-full cursor-pointer">
                <span>Upload Stempel</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleImageUpload(e, 'stampImg', 'Stempel')}
                  className="hidden"
                />
              </label>
              {settings.stampImg && (
                <button
                  type="button"
                  onClick={() => updateSettings({ stampImg: '' })}
                  className="text-xs text-rose-500 hover:underline cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Custom Position & Appearance Studio */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Move className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Atur Posisi &amp; Tampilan di Dokumen (Invoice, SPK, Quotation)
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Seret langsung gambar di area kertas atau gunakan slider presisi
            </span>
          </div>

          {/* Preset Posisi Cepat */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Preset Cepat:
            </span>
            <button
              type="button"
              onClick={() =>
                applyPresetLayout('Klasik (Stempel Kiri)', {
                  signature: { x: 8, y: 0, scale: 1, rotation: 0, opacity: 1 },
                  stamp: { x: -34, y: -4, scale: 1, rotation: -6, opacity: 0.85 },
                  stampOnTop: false,
                })
              }
              className="px-3 py-1 rounded-full bg-white hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
            >
              Klasik (Stempel Kiri)
            </button>
            <button
              type="button"
              onClick={() =>
                applyPresetLayout('Menumpuk di Tengah', {
                  signature: { x: 0, y: 2, scale: 1, rotation: 0, opacity: 1 },
                  stamp: { x: 0, y: -2, scale: 1.05, rotation: -8, opacity: 0.78 },
                  stampOnTop: true,
                })
              }
              className="px-3 py-1 rounded-full bg-white hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
            >
              Menumpuk di Tengah
            </button>
            <button
              type="button"
              onClick={() =>
                applyPresetLayout('Stempel Kanan', {
                  signature: { x: -12, y: 0, scale: 1, rotation: 0, opacity: 1 },
                  stamp: { x: 36, y: -4, scale: 1, rotation: 6, opacity: 0.85 },
                  stampOnTop: false,
                })
              }
              className="px-3 py-1 rounded-full bg-white hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
            >
              Stempel Kanan
            </button>
            <button
              type="button"
              onClick={() =>
                applyPresetLayout('Bersebelahan Rapi', {
                  signature: { x: 34, y: 2, scale: 0.9, rotation: 0, opacity: 1 },
                  stamp: { x: -46, y: 0, scale: 0.9, rotation: -4, opacity: 0.9 },
                  stampOnTop: false,
                })
              }
              className="px-3 py-1 rounded-full bg-white hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
            >
              Bersebelahan
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Live Interactive Paper Preview */}
            <div className="lg:col-span-5 space-y-2">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950/60 p-3 flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-2 px-1">
                  <span>Pratinjau Kertas Asli (1:1)</span>
                  <span className="font-mono text-blue-600 dark:text-blue-400">
                    {activeLayoutTarget === 'stamp' ? 'Edit: Stempel' : 'Edit: TTD'}
                  </span>
                </div>

                {/* White Paper Simulating Document Signature Column */}
                <div className="w-full max-w-[320px] rounded-xl bg-white text-slate-900 border border-slate-200 shadow-xs p-4 text-xs">
                  <div className="border-t border-slate-200 pt-3">
                    <DocumentSignatureBlock
                      namaUsaha={namaUsaha || settings.namaUsaha}
                      signatureImg={settings.signatureImg}
                      stampImg={settings.stampImg}
                      layout={draftLayout}
                      headingText="Hormat Kami,"
                      defaultSignerLabel="( Penanggung Jawab )"
                      interactive={true}
                      activeTarget={activeLayoutTarget}
                      onSelectTarget={setActiveLayoutTarget}
                      onDragTarget={(target, nextX, nextY) => {
                        setActiveLayoutTarget(target);
                        updateItemLayoutDraft(target, { x: nextX, y: nextY });
                      }}
                      onDragEnd={() => {
                        commitLayout(draftLayoutRef.current, true);
                      }}
                    />
                  </div>
                </div>

                <p className="text-[10px] text-slate-500 dark:text-slate-400 text-center mt-2">
                  Klik &amp; geser Tanda Tangan atau Stempel di atas — tersimpan otomatis.
                </p>
              </div>
            </div>

            {/* Precision Sliders & Block Options */}
            <div className="lg:col-span-7 space-y-4">
              {/* Target Switcher Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveLayoutTarget('signature')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-full font-bold transition-all cursor-pointer ${
                    activeLayoutTarget === 'signature'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Atur Tanda Tangan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLayoutTarget('stamp')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-full font-bold transition-all cursor-pointer ${
                    activeLayoutTarget === 'stamp'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Stamp className="w-3.5 h-3.5" />
                  <span>Atur Stempel</span>
                </button>
              </div>

              {/* Active Item Sliders */}
              {(() => {
                const item = draftLayout[activeLayoutTarget];
                const commitNow = () => commitLayout(draftLayoutRef.current, true);
                return (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          <span>Posisi Kiri / Kanan (X)</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            {item.x > 0 ? `+${item.x}` : item.x} px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-90}
                          max={90}
                          step={1}
                          value={item.x}
                          onChange={(e) =>
                            updateItemLayoutDraft(activeLayoutTarget, {
                              x: Number(e.target.value),
                            })
                          }
                          onMouseUp={commitNow}
                          onTouchEnd={commitNow}
                          onKeyUp={commitNow}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          <span>Posisi Atas / Bawah (Y)</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            {item.y > 0 ? `+${item.y}` : item.y} px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-60}
                          max={60}
                          step={1}
                          value={item.y}
                          onChange={(e) =>
                            updateItemLayoutDraft(activeLayoutTarget, {
                              y: Number(e.target.value),
                            })
                          }
                          onMouseUp={commitNow}
                          onTouchEnd={commitNow}
                          onKeyUp={commitNow}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          <span>Ukuran / Skala</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            {Math.round(item.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={2.0}
                          step={0.05}
                          value={item.scale}
                          onChange={(e) =>
                            updateItemLayoutDraft(activeLayoutTarget, {
                              scale: Number(e.target.value),
                            })
                          }
                          onMouseUp={commitNow}
                          onTouchEnd={commitNow}
                          onKeyUp={commitNow}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          <span>Kemiringan (Rotasi)</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            {item.rotation}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          step={1}
                          value={item.rotation}
                          onChange={(e) =>
                            updateItemLayoutDraft(activeLayoutTarget, {
                              rotation: Number(e.target.value),
                            })
                          }
                          onMouseUp={commitNow}
                          onTouchEnd={commitNow}
                          onKeyUp={commitNow}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        <span>Transparansi (Opasitas)</span>
                        <span className="font-mono text-blue-600 dark:text-blue-400">
                          {Math.round(item.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={1.0}
                        step={0.05}
                        value={item.opacity}
                        onChange={(e) =>
                          updateItemLayoutDraft(activeLayoutTarget, {
                            opacity: Number(e.target.value),
                          })
                        }
                        onMouseUp={commitNow}
                        onTouchEnd={commitNow}
                        onKeyUp={commitNow}
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Block Alignment & Layering Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Perataan Blok Tanda Tangan
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px]">
                    {(
                      [
                        { id: 'left', label: 'Kiri', icon: AlignLeft },
                        { id: 'center', label: 'Tengah', icon: AlignCenter },
                        { id: 'right', label: 'Kanan', icon: AlignRight },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = draftLayout.align === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            commitLayout({ ...draftLayout, align: opt.id }, true)
                          }
                          className={`flex items-center justify-center gap-1 py-1.5 rounded-full font-bold cursor-pointer transition-all ${
                            active
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Urutan Lapisan (Layer)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      commitLayout(
                        { ...draftLayout, stampOnTop: !draftLayout.stampOnTop },
                        true
                      )
                    }
                    className={`w-full flex items-center justify-between px-4 py-2 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                      draftLayout.stampOnTop
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        {draftLayout.stampOnTop
                          ? 'Stempel di Atas TTD'
                          : 'Stempel di Belakang TTD'}
                      </span>
                    </span>
                    <span className="text-[10px] underline">Ubah</span>
                  </button>
                </div>
              </div>

              {/* Optional Signer Label & Surat Jalan Toggle */}
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama / Jabatan Penandatangan (Opsional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Contoh: Dwi Martien / Owner (kosongkan untuk default dokumen)"
                      value={draftLayout.signerLabel || ''}
                      onChange={(e) =>
                        setDraftLayout((prev) => ({
                          ...prev,
                          signerLabel: e.target.value,
                        }))
                      }
                      onBlur={() => commitLayout(draftLayout, true)}
                      className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        commitLayout(draftLayout, true);
                        addToast('Posisi stempel & tanda tangan disimpan ke semua dokumen');
                      }}
                      className="flex items-center gap-1 px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Posisi</span>
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={Boolean(draftLayout.showOnSuratJalan)}
                    onChange={(e) =>
                      commitLayout(
                        { ...draftLayout, showOnSuratJalan: e.target.checked },
                        true
                      )
                    }
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    Tampilkan juga TTD &amp; Stempel pada dokumen Surat Jalan (Diserahkan Oleh)
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Printing Vendors Management */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building className="w-4 h-4 text-blue-600" />
              <span>Daftar Rekanan Vendor Percetakan</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kelola nama-nama percetakan rekanan pihak ketiga untuk auto-suggest saat input produk dan transaksi kasir
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {currentVendors.map((v) => (
            <div
              key={v}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <span className="text-slate-900 dark:text-white font-semibold">{v}</span>
              <button
                type="button"
                onClick={() => handleRemoveVendor(v)}
                className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                title={`Hapus "${v}" dari daftar`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 max-w-md pt-1">
          <input
            type="text"
            placeholder="Tambah vendor percetakan baru..."
            value={newVendorInput}
            onChange={(e) => setNewVendorInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddVendor();
              }
            }}
            className="w-full sm:flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={handleAddVendor}
            className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>
      </div>

      {/* Security PIN */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Lock className="w-4 h-4 text-blue-600" />
          <span>Keamanan & PIN Otorisasi</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          PIN digunakan untuk melindungi perubahan harga jual produk di kasir dan melihat laporan keuntungan / margin usaha.
        </p>

        <div>
          <button
            onClick={() => setShowPinModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-full transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-blue-600" />
            <span>Ganti PIN Keamanan</span>
          </button>
        </div>
      </div>

      {/* Data Backup & Disaster Recovery */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileCode className="w-4 h-4 text-blue-600" />
          <span>Cadangan Data (Backup & Restore)</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Unduh cadangan data format JSON secara berkala agar seluruh data katalog, riwayat transaksi, dan faktur tetap aman.
        </p>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleExportBackup}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Ekspor File Cadangan (JSON)</span>
          </button>

          <label className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-blue-600" />
            <span>Pulihkan Data dari JSON</span>
            <input
              type="file"
              accept="application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Danger Zone: Reset All Data */}
      <div className="p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-3">
        <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          <span>Zona Berbahaya: Reset Semua Data</span>
        </h3>
        <p className="text-xs text-rose-600/80 dark:text-rose-400/80">
          Menghapus seluruh daftar transaksi, faktur invoice, penawaran harga, dan mengembalikan produk ke katalog bawaan awal.
        </p>
        {showResetConfirm ? (
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
              Yakin hapus seluruh data transaksi & faktur?
            </span>
            <button
              onClick={() => {
                resetAllData();
                setShowResetConfirm(false);
              }}
              className="px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              Ya, Reset Sekarang
            </button>
            <button
              onClick={() => setShowResetConfirm(false)}
              className="px-4 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowResetConfirm(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset Seluruh Data</span>
          </button>
        )}
      </div>

      {/* Change PIN Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Ganti PIN Keamanan</h3>

            <form onSubmit={handleChangePin} className="space-y-3">
              {settings.securityPin && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    PIN Saat Ini:
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={oldPin}
                    onChange={(e) => setOldPin(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border rounded-xl dark:text-white font-mono"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  PIN Baru (4-6 angka):
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border rounded-xl dark:text-white font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ulangi PIN Baru:
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border rounded-xl dark:text-white font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-sm cursor-pointer"
                >
                  Simpan PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
