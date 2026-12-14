import React, { useEffect, useState, useMemo } from 'react';
import {
  Download,
  Printer,
  Share2,
  Edit2,
  Undo2,
  Receipt,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  CreditCard,
  Building,
  Trash2,
  Layers,
  Send,
  Sparkles,
  ChevronRight,
  Package,
  Truck,
  CheckCheck,
  X,
  Filter,
  Image as ImageIcon,
  Copy,
  Check,
  CalendarClock,
  ClipboardList,
  Wallet,
  QrCode,
  Building2,
  ArrowLeft,
  Repeat,
  ListTodo,
  Plus,
  RefreshCw,
  Play,
  Square,
  Timer,
  ShieldCheck,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { Invoice, Order, OrderStatus, PaymentMethod, PaymentStatus } from '../../types';
import { ScaledDocumentPreview } from '../common/ScaledDocumentPreview';
import { DocumentSignatureBlock } from '../common/DocumentSignatureBlock';
import {
  buildDesignAccWhatsAppText,
  buildVendorOrderWhatsAppText,
  captureDocCanvas,
  downloadPdfFromCanvas,
  downloadDocJpg,
  copyDocImageToClipboard,
  fmtDate,
  fmtDateShort,
  formatWorkHours,
  getDeadlineDaysDiff,
  getInvoicePayment,
  getOrderTaskStats,
  getSignatureStampLayout,
  itemDetailText,
  itemRollBillingNote,
  normalizeOrderStatus,
  printPdfFromCanvas,
  rupiah,
  sisaTagihanOf,
  STATUS_PESANAN_LIST,
} from '../../utils/helpers';

const WORK_TIMER_STORAGE_KEY = 'pos_active_work_timer';

type DocumentMode = 'invoice' | 'spk' | 'surat_jalan';

export const InvoiceWorkspace: React.FC = () => {
  const {
    invoices,
    orders,
    currentInvoiceId,
    setCurrentInvoiceId,
    settings,
    updatePaymentStatus,
    updateOrderStatus,
    updateOrderWorkHours,
    updateOrderRetainerConfig,
    addRetainerTask,
    toggleRetainerTaskStatus,
    deleteRetainerTask,
    duplicateRetainerInvoice,
    deleteInvoice,
    deleteInvoices,
    mergeOrders,
    undoMergeInvoice,
    startEditOrder,
    addToast,
    setActiveWorkspace,
    mobileDetailView,
    setMobileDetailView,
  } = usePOS();

  // Document View Mode (Invoice vs optional SPK Produksi / Surat Jalan)
  const showSpk = Boolean(settings.enableSpkDocument);
  const showSuratJalan = Boolean(settings.enableSuratJalanDocument);
  const [docMode, setDocMode] = useState<DocumentMode>('invoice');

  useEffect(() => {
    if ((docMode === 'spk' && !showSpk) || (docMode === 'surat_jalan' && !showSuratJalan)) {
      setDocMode('invoice');
    }
  }, [docMode, showSpk, showSuratJalan]);

  // Filters
  const [filterPayment, setFilterPayment] = useState<string>('Semua');
  const [filterProduction, setFilterProduction] = useState<string>('Semua');
  const [onlyRetainerFilter, setOnlyRetainerFilter] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick-add periodic task form state
  const [newTaskJudul, setNewTaskJudul] = useState<string>('');
  const [newTaskDeadline, setNewTaskDeadline] = useState<string>('');
  const [newTaskCatatan, setNewTaskCatatan] = useState<string>('');

  // Work hours & live stopwatch timer state
  const [workHoursInput, setWorkHoursInput] = useState<string>('');
  const [activeWorkTimer, setActiveWorkTimer] = useState<{
    orderId: string;
    startedAt: number;
  } | null>(() => {
    try {
      const saved = localStorage.getItem(WORK_TIMER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.orderId === 'string' && typeof parsed.startedAt === 'number') {
          return parsed;
        }
      }
    } catch {}
    return null;
  });
  const [timerNowMs, setTimerNowMs] = useState<number>(() => Date.now());

  // Merge Mode & Batch Actions
  const [isMergeMode, setIsMergeMode] = useState<boolean>(false);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<Set<string>>(new Set());

  // Modals & Export State
  const [showEditPaymentModal, setShowEditPaymentModal] = useState<boolean>(false);
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('Belum Bayar');
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [editNominalDP, setEditNominalDP] = useState<string>('');

  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [showBatchDeleteConfirm, setShowBatchDeleteConfirm] = useState<boolean>(false);
  const [showUndoMergeConfirm, setShowUndoMergeConfirm] = useState<boolean>(false);
  const [showWaModal, setShowWaModal] = useState<boolean>(false);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  // Active Invoice
  const activeInvoice = useMemo(() => {
    if (currentInvoiceId) {
      const found = invoices.find((i) => i.id === currentInvoiceId);
      if (found) return found;
    }
    return invoices.length > 0 ? invoices[0] : null;
  }, [invoices, currentInvoiceId]);

  // Orders linked to active invoice
  const activeOrders = useMemo(() => {
    if (!activeInvoice) return [];
    if (activeInvoice.isMerged) {
      return (activeInvoice.orderIds || [])
        .map((id) => orders.find((o) => o.id === id))
        .filter(Boolean) as Order[];
    }
    const o = orders.find((x) => x.id === activeInvoice.orderId);
    return o ? [o] : [];
  }, [activeInvoice, orders]);

  // Primary Order (for production status)
  const primaryOrder = activeOrders[0] || null;

  useEffect(() => {
    setWorkHoursInput(
      primaryOrder?.jamKerja && primaryOrder.jamKerja > 0
        ? String(primaryOrder.jamKerja)
        : ''
    );
  }, [primaryOrder?.id, primaryOrder?.jamKerja]);

  useEffect(() => {
    if (!activeWorkTimer) return;
    setTimerNowMs(Date.now());
    const id = window.setInterval(() => setTimerNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeWorkTimer]);

  const handleStartWorkTimer = (orderId: string) => {
    const next = { orderId, startedAt: Date.now() };
    setActiveWorkTimer(next);
    setTimerNowMs(Date.now());
    try {
      localStorage.setItem(WORK_TIMER_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    addToast('Timer pengerjaan proyek dimulai', 'info');
  };

  const handleStopAndSaveWorkTimer = () => {
    if (!activeWorkTimer || !primaryOrder) return;
    const elapsedMs = Math.max(0, Date.now() - activeWorkTimer.startedAt);
    const addedHours = Math.max(0.05, Math.round((elapsedMs / 3_600_000) * 100) / 100);
    const targetOrder =
      orders.find((o) => o.id === activeWorkTimer.orderId) || primaryOrder;
    const currentHours = Math.max(0, Number(targetOrder.jamKerja) || 0);
    const nextTotal = Number((currentHours + addedHours).toFixed(2));
    updateOrderWorkHours(targetOrder.id, nextTotal);
    setActiveWorkTimer(null);
    try {
      localStorage.removeItem(WORK_TIMER_STORAGE_KEY);
    } catch {}
  };

  const formatTimerClock = (ms: number): string => {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Compute pre-discount subtotal and total discount across activeOrders
  const { rawSubtotalBeforeDiskon, totalDiskonNominal } = useMemo(() => {
    let rawSub = 0;
    let totDisc = 0;
    activeOrders.forEach((o) => {
      const itemsSub = (o.items || []).reduce((acc, it) => acc + (it.subtotal || 0), 0);
      const feeSub = (o.biayaTambahan || []).reduce((acc, b) => acc + (b.nominal || 0), 0);
      const base = itemsSub + feeSub;
      rawSub += base;
      if (o.diskon && o.diskon.nilai > 0) {
        const d =
          o.diskon.tipe === 'persen'
            ? (base * Math.min(o.diskon.nilai, 100)) / 100
            : Math.min(o.diskon.nilai, base);
        totDisc += d;
      }
    });
    return { rawSubtotalBeforeDiskon: rawSub, totalDiskonNominal: totDisc };
  }, [activeOrders]);

  // Invoice Filter List
  const filteredInvoiceList = useMemo(() => {
    return invoices.filter((inv) => {
      const invPayment = getInvoicePayment(inv, orders);
      const matchPayment =
        filterPayment === 'Semua' || invPayment.statusPembayaran === filterPayment;

      const invOrders = inv.isMerged
        ? (inv.orderIds || []).map((id) => orders.find((o) => o.id === id)).filter(Boolean)
        : [orders.find((o) => o.id === inv.orderId)].filter(Boolean);

      const mainStatus = normalizeOrderStatus(invOrders[0]?.statusPesanan);
      const matchProduction =
        filterProduction === 'Semua' || mainStatus === filterProduction;

      const matchRetainer =
        !onlyRetainerFilter || invOrders.some((o) => getOrderTaskStats(o).isRetainer);

      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchPayment && matchProduction && matchRetainer;

      const invNum = `inv-${String(inv.nomorInvoice).padStart(4, '0')}`;
      const custNames = invOrders.map((o) => (o?.customer.nama || '').toLowerCase()).join(' ');
      const orderNames = invOrders.map((o) => (o?.namaPesanan || '').toLowerCase()).join(' ');

      const matchSearch =
        invNum.includes(q) || custNames.includes(q) || orderNames.includes(q);

      return matchPayment && matchProduction && matchRetainer && matchSearch;
    });
  }, [invoices, orders, filterPayment, filterProduction, onlyRetainerFilter, searchQuery]);

  const activePayment = useMemo(
    () => getInvoicePayment(activeInvoice, orders),
    [activeInvoice, orders]
  );

  const customer = primaryOrder?.customer || { nama: 'Pelanggan Umum', noWA: '' };
  const totalInvoice = activePayment.total;
  const sisa = sisaTagihanOf({
    statusPembayaran: activePayment.statusPembayaran,
    nominalDP: activePayment.nominalDP,
    total: totalInvoice,
  });

  const docPrefix =
    docMode === 'spk'
      ? 'SPK'
      : docMode === 'surat_jalan'
      ? 'SuratJalan'
      : 'Invoice';

  // Export PDF Handler
  const handleDownloadPDF = async () => {
    if (!activeInvoice || isExporting) return;
    setIsExporting(true);
    addToast(`Menyiapkan PDF ${docPrefix} resmi...`);
    try {
      const canvas = await captureDocCanvas('print-area');
      if (!canvas) {
        addToast('Gagal memproses dokumen untuk PDF. Silakan coba cetak langsung.', 'error');
        return;
      }
      const filename = `${docPrefix}-INV-${String(activeInvoice.nomorInvoice).padStart(4, '0')}.pdf`;
      await downloadPdfFromCanvas(canvas, filename);
      addToast(`PDF ${docPrefix} berhasil diunduh!`);
    } catch (err: any) {
      console.error('PDF export failed', err);
      addToast('Gagal mengunduh PDF: ' + (err.message || 'Coba lagi'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Export JPG Handler
  const handleDownloadJPG = async () => {
    if (!activeInvoice || isExporting) return;
    setIsExporting(true);
    addToast(`Membuat gambar ${docPrefix} JPG berkualitas tinggi...`);
    try {
      const filename = `${docPrefix}-INV-${String(activeInvoice.nomorInvoice).padStart(4, '0')}.jpg`;
      const ok = await downloadDocJpg('print-area', filename);
      if (ok) {
        addToast(`Gambar JPG ${docPrefix} berhasil diunduh!`);
      } else {
        addToast('Gagal mengunduh JPG', 'error');
      }
    } catch (err: any) {
      console.error('JPG export error', err);
      addToast('Gagal mengunduh JPG', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Copy Image to Clipboard Handler
  const handleCopyImage = async () => {
    if (!activeInvoice || isExporting) return;
    setIsExporting(true);
    addToast('Menyalin gambar dokumen ke clipboard...');
    try {
      const res = await copyDocImageToClipboard('print-area');
      if (res.success) {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
        addToast('Gambar dokumen berhasil disalin! Silakan langsung paste (Ctrl+V) ke WhatsApp.');
      } else if (res.blob) {
        const url = URL.createObjectURL(res.blob);
        setPreviewImageModal(url);
        addToast('Jendela gambar dibuka. Anda dapat klik kanan lalu "Salin Gambar".');
      } else {
        addToast(res.message || 'Gagal menyalin gambar', 'error');
      }
    } catch (err: any) {
      console.error('Copy image error', err);
      addToast('Gagal menyalin gambar', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Direct Print Handler
  const handlePrint = async () => {
    const canvas = await captureDocCanvas('print-area');
    if (canvas) {
      await printPdfFromCanvas(canvas);
    } else {
      window.print();
    }
  };

  // WhatsApp Messages
  const sendWhatsAppMessage = (type: 'tagihan' | 'proses' | 'selesai' | 'acc_desain') => {
    if (!activeInvoice) return;
    const phone = (customer.noWA || '').replace(/[^0-9]/g, '').replace(/^0/, '62');
    const invNumStr = `INV-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`;

    let messageBody = '';

    if (type === 'acc_desain') {
      const combinedItems = activeOrders.flatMap((o) => o.items || []);
      messageBody = buildDesignAccWhatsAppText({
        customerName: customer.nama,
        invoiceNumber: activeInvoice.nomorInvoice,
        projectName: primaryOrder?.namaPesanan,
        items: combinedItems,
        businessName: settings.namaUsaha,
      });
    } else if (type === 'tagihan') {
      const lines = [
        `Halo *${customer.nama}*, berikut rincian tagihan faktur dari *${settings.namaUsaha}*:`,
        `📄 No. Faktur: *${invNumStr}*`,
        primaryOrder?.namaPesanan ? `🏷️ Perihal: *${primaryOrder.namaPesanan}*` : '',
        primaryOrder?.estimasiSelesai
          ? `📅 Target Selesai: *${fmtDateShort(primaryOrder.estimasiSelesai)}*`
          : '',
        `💰 Total: *${rupiah(totalInvoice)}*`,
      ].filter(Boolean);

      if (activePayment.statusPembayaran === 'DP') {
        lines.push(`✅ DP Diterima: ${rupiah(activePayment.nominalDP || 0)}`);
        lines.push(`⚠️ Sisa Tagihan: *${rupiah(sisa)}*`);
      } else if (activePayment.statusPembayaran === 'Belum Bayar') {
        lines.push(`⚠️ Status: *Belum Bayar*`);
      } else {
        lines.push(`✅ Status: *LUNAS*`);
      }

      if (settings.bankInfo) {
        lines.push(`\nRekening Pembayaran:\n${settings.bankInfo}`);
      }
      lines.push('\nTerima kasih atas kerja samanya.');
      messageBody = lines.join('\n');
    } else if (type === 'proses') {
      const lines = [
        `Halo *${customer.nama}*,`,
        `Pesanan Anda (*${invNumStr}*${primaryOrder?.namaPesanan ? ` - ${primaryOrder.namaPesanan}` : ''}) sedang dalam *PROSES PENGERJAAN* di *${settings.namaUsaha}* ✨.`,
        primaryOrder?.estimasiSelesai
          ? `📅 Estimasi Selesai: *${fmtDateShort(primaryOrder.estimasiSelesai)}*`
          : '',
        `\nKami akan segera mengabari Anda setelah pengerjaan selesai dan siap diserahkan.`,
        `\nTerima kasih atas kepercayaannya pada *${settings.namaUsaha}*.`,
      ].filter(Boolean);
      messageBody = lines.join('\n');
    } else if (type === 'selesai') {
      const lines = [
        `Halo *${customer.nama}*! 🎉`,
        `Kabar baik, pesanan Anda (*${invNumStr}*${primaryOrder?.namaPesanan ? ` - ${primaryOrder.namaPesanan}` : ''}) telah *SELESAI* dan siap untuk diambil / dikirim 📦✨.`,
      ];

      if (activePayment.statusPembayaran !== 'Lunas' && sisa > 0) {
        lines.push(`\n⚠️ Sisa pelunasan saat pengambilan: *${rupiah(sisa)}*`);
      } else {
        lines.push(`\n✅ Pembayaran: *LUNAS*`);
      }

      if (settings.alamat) {
        lines.push(`\nLokasi Workshop:\n${settings.alamat}`);
      }
      lines.push(`\nTerima kasih telah memilih *${settings.namaUsaha}*!`);
      messageBody = lines.join('\n');
    }

    const text = encodeURIComponent(messageBody);
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
    setShowWaModal(false);
  };

  const handleCopyDesignAccText = async () => {
    if (!activeInvoice) return;
    const combinedItems = activeOrders.flatMap((o) => o.items || []);
    const messageBody = buildDesignAccWhatsAppText({
      customerName: customer.nama,
      invoiceNumber: activeInvoice.nomorInvoice,
      projectName: primaryOrder?.namaPesanan,
      items: combinedItems,
      businessName: settings.namaUsaha,
    });
    try {
      await navigator.clipboard.writeText(messageBody);
      addToast('Teks permintaan ACC Desain berhasil disalin! Tinggal paste ke WhatsApp.');
      setShowWaModal(false);
    } catch {
      addToast('Gagal menyalin ke clipboard browser', 'error');
    }
  };

  const handleCopyVendorOrderText = async () => {
    if (!activeInvoice) return;
    const combinedItems = activeOrders.flatMap((o) => o.items || []);
    const messageBody = buildVendorOrderWhatsAppText({
      invoiceNumber: activeInvoice.nomorInvoice,
      projectName: primaryOrder?.namaPesanan,
      deadline: primaryOrder?.estimasiSelesai || activeInvoice.estimasiSelesai,
      items: combinedItems,
      businessName: settings.namaUsaha,
    });
    try {
      await navigator.clipboard.writeText(messageBody);
      addToast('Format order cetak untuk vendor berhasil disalin (tanpa harga jual)!');
      setShowWaModal(false);
    } catch {
      addToast('Gagal menyalin ke clipboard browser', 'error');
    }
  };

  const handleOpenEditPayment = () => {
    if (!activeInvoice) return;
    setEditPaymentStatus(activePayment.statusPembayaran);
    setEditPaymentMethod(activePayment.metodePembayaran || 'Tunai');
    setEditNominalDP((activePayment.nominalDP || '').toString());
    setShowEditPaymentModal(true);
  };

  const handleSavePaymentStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;
    const dp = editPaymentStatus === 'DP' ? parseFloat(editNominalDP) || 0 : 0;
    if (editPaymentStatus === 'DP') {
      if (dp <= 0) {
        addToast('Masukkan nominal DP lebih dari Rp 0.', 'error');
        return;
      }
      if (totalInvoice > 0 && dp >= totalInvoice) {
        updatePaymentStatus(activeInvoice.id, 'Lunas', 0, editPaymentMethod);
        addToast('Nominal DP mencapai total tagihan, status otomatis diubah ke Lunas.', 'info');
        setShowEditPaymentModal(false);
        return;
      }
    }
    updatePaymentStatus(activeInvoice.id, editPaymentStatus, dp, editPaymentMethod);
    setShowEditPaymentModal(false);
  };

  const handleQuickMarkLunas = () => {
    if (!activeInvoice) return;
    updatePaymentStatus(
      activeInvoice.id,
      'Lunas',
      0,
      activeInvoice.metodePembayaran || primaryOrder?.metodePembayaran || 'Tunai'
    );
  };

  const handleUpdateOrderStatus = (newStatus: OrderStatus) => {
    if (!activeInvoice) return;
    activeOrders.forEach((o) => {
      updateOrderStatus(o.id, newStatus);
    });
  };

  const toggleInvoiceSelect = (id: string) => {
    const next = new Set(selectedInvoiceIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedInvoiceIds(next);
  };

  const handleExecuteMerge = () => {
    if (selectedInvoiceIds.size < 2) {
      addToast('Pilih minimal 2 faktur untuk digabungkan', 'error');
      return;
    }
    const targetOrderIds: string[] = [];
    selectedInvoiceIds.forEach((invId) => {
      const inv = invoices.find((i) => i.id === invId);
      if (inv) {
        if (inv.isMerged && inv.orderIds) {
          targetOrderIds.push(...inv.orderIds);
        } else if (inv.orderId) {
          targetOrderIds.push(inv.orderId);
        }
      }
    });

    if (targetOrderIds.length < 2) {
      addToast('Gagal memproses pesanan untuk digabung', 'error');
      return;
    }

    const newMergedId = mergeOrders(targetOrderIds);
    if (newMergedId) {
      setIsMergeMode(false);
      setSelectedInvoiceIds(new Set());
    }
  };

  const handleDeleteTargetInvoice = () => {
    const target = invoiceToDelete || activeInvoice;
    if (!target) return;
    const deletedActive = activeInvoice?.id === target.id;
    deleteInvoice(target.id);
    setInvoiceToDelete(null);
    setShowDeleteConfirm(false);
    if (deletedActive) {
      setMobileDetailView(false);
    }
  };

  const handleConfirmBatchDelete = () => {
    if (selectedInvoiceIds.size === 0) return;
    deleteInvoices(Array.from(selectedInvoiceIds));
    setSelectedInvoiceIds(new Set());
    setIsMergeMode(false);
    setShowBatchDeleteConfirm(false);
    setMobileDetailView(false);
  };

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl mx-auto space-y-5">
      {/* Mobile Back Button when viewing an Invoice detail */}
      {mobileDetailView && (
        <div className="no-print lg:hidden">
          <button
            type="button"
            onClick={() => setMobileDetailView(false)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs active:scale-95 transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Kembali ke Daftar Faktur</span>
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className={`items-center justify-between gap-4 ${mobileDetailView ? 'hidden lg:flex' : 'flex'}`}>
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-600/10 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Invoice
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {showSpk || showSuratJalan
                ? 'Pusat kelola faktur tagihan, dokumen tambahan, status pengerjaan, & pengiriman WhatsApp'
                : 'Pusat kelola faktur tagihan, status pembayaran, & pengiriman WhatsApp'}
            </p>
          </div>
        </div>
      </div>

      {/* Production & Payment Pipeline Controls (When Invoice is Active) */}
      {activeInvoice && primaryOrder && (
        <div className={`no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-4 ${mobileDetailView ? 'block' : 'hidden lg:block'}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Kelola Pesanan Aktif
              </span>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                  INV-{String(activeInvoice.nomorInvoice).padStart(4, '0')}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {customer.nama}
                </span>
                {primaryOrder.namaPesanan && (
                  <span className="text-xs text-slate-500 truncate max-w-xs">
                    ({primaryOrder.namaPesanan})
                  </span>
                )}
                {primaryOrder.estimasiSelesai && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    <CalendarClock className="w-3 h-3" />
                    Deadline: {fmtDateShort(primaryOrder.estimasiSelesai)}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Payment Action */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-500">Status Bayar:</span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  activePayment.statusPembayaran === 'Lunas'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : activePayment.statusPembayaran === 'DP'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {activePayment.statusPembayaran}
                {activePayment.statusPembayaran === 'DP' &&
                  ` (${rupiah(activePayment.nominalDP || 0)})`}
              </span>
              {activePayment.metodePembayaran &&
                activePayment.statusPembayaran !== 'Belum Bayar' && (
                  <span className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    via {activePayment.metodePembayaran}
                  </span>
                )}
              {activePayment.statusPembayaran !== 'Lunas' && (
                <button
                  onClick={handleQuickMarkLunas}
                  className="px-3.5 py-1 text-xs font-bold rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  Tandai Lunas
                </button>
              )}
              <button
                onClick={handleOpenEditPayment}
                className="px-3.5 py-1 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Ubah
              </button>
            </div>
          </div>

          {/* Compact Project Status Toggle (Proses vs Selesai) */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Status Pengerjaan:
            </span>

            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-full gap-1">
              {STATUS_PESANAN_LIST.map((statusName) => {
                const currentNormalized = normalizeOrderStatus(primaryOrder.statusPesanan);
                const isCurrent = currentNormalized === statusName;

                return (
                  <button
                    key={statusName}
                    type="button"
                    onClick={() => handleUpdateOrderStatus(statusName)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {statusName === 'Selesai' ? (
                      <CheckCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    <span>{statusName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Catatan Durasi Kerja Proyek (untuk Evaluasi Tarif Efektif di Dashboard) */}
          {(() => {
            const isTimerRunningForThis = activeWorkTimer?.orderId === primaryOrder.id;
            const isTimerRunningOther = Boolean(activeWorkTimer && activeWorkTimer.orderId !== primaryOrder.id);
            const currentHours = Number(primaryOrder.jamKerja) || 0;
            const elapsedMs = isTimerRunningForThis && activeWorkTimer ? Math.max(0, timerNowMs - activeWorkTimer.startedAt) : 0;

            return (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Durasi Kerja:</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {currentHours > 0 ? formatWorkHours(currentHours) : 'Belum dicatat'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden px-1">
                    <input
                      type="number"
                      min={0}
                      step={0.25}
                      placeholder="0"
                      value={workHoursInput}
                      onChange={(e) => setWorkHoursInput(e.target.value)}
                      onBlur={() => {
                        const parsed = Math.max(0, Number(workHoursInput) || 0);
                        if (parsed !== currentHours) {
                          updateOrderWorkHours(primaryOrder.id, parsed);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const parsed = Math.max(0, Number(workHoursInput) || 0);
                          updateOrderWorkHours(primaryOrder.id, parsed);
                        }
                      }}
                      className="w-14 px-2 py-1 text-xs font-mono font-bold bg-transparent text-slate-900 dark:text-white focus:outline-none tabular-nums"
                      title="Total jam pengerjaan proyek ini (contoh: 1.5)"
                    />
                    <span className="pr-2 text-[11px] text-slate-400 font-semibold">jam</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateOrderWorkHours(primaryOrder.id, Number((currentHours + 0.5).toFixed(2)))}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                    title="Tambah 30 menit"
                  >
                    +0.5j
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOrderWorkHours(primaryOrder.id, Number((currentHours + 1).toFixed(2)))}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                    title="Tambah 1 jam"
                  >
                    +1j
                  </button>

                  {isTimerRunningForThis ? (
                    <button
                      type="button"
                      onClick={handleStopAndSaveWorkTimer}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-xs cursor-pointer transition-colors font-mono tabular-nums"
                      title="Hentikan stopwatch & tambahkan ke total jam kerja"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Simpan ({formatTimerClock(elapsedMs)})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isTimerRunningOther}
                      onClick={() => handleStartWorkTimer(primaryOrder.id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/70 disabled:opacity-40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-bold cursor-pointer transition-colors"
                      title={
                        isTimerRunningOther
                          ? 'Timer sedang aktif di faktur lain'
                          : 'Mulai hitung waktu pengerjaan proyek ini'
                      }
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{isTimerRunningOther ? 'Timer Lain Aktif' : 'Mulai Timer'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Checklist Tugas Desain Berkala (Monthly Retainer Task Tracker) */}
          {(() => {
            const primaryStats = getOrderTaskStats(primaryOrder);
            const tasks = primaryOrder.tugasBerkala || [];

            if (!primaryStats.isRetainer) {
              return (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Klien langganan bulanan? Catat request desain berkala tanpa ubah tagihan.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateOrderRetainerConfig(primaryOrder.id, { isLangganan: true })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Aktifkan Pelacak Tugas Berkala</span>
                  </button>
                </div>
              );
            }

            const handleAddTaskSubmit = (e: React.FormEvent) => {
              e.preventDefault();
              if (!newTaskJudul.trim()) return;
              addRetainerTask(primaryOrder.id, {
                judul: newTaskJudul,
                deadline: newTaskDeadline || undefined,
                catatan: newTaskCatatan || undefined,
              });
              setNewTaskJudul('');
              setNewTaskDeadline('');
              setNewTaskCatatan('');
            };

            return (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                      <ListTodo className="w-4 h-4" />
                      <span>Daftar Tugas Desain Berkala</span>
                    </span>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {primaryStats.done} selesai · {primaryStats.pending} aktif
                      {primaryStats.kuota > 0
                        ? ` (Kuota ${primaryStats.total}/${primaryStats.kuota})`
                        : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Kuota/bln:</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={primaryOrder.kuotaLangganan || ''}
                        onChange={(e) => {
                          const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                          updateOrderRetainerConfig(primaryOrder.id, {
                            kuotaLangganan: val > 0 ? val : undefined,
                          });
                        }}
                        className="w-14 px-2 py-1 text-[11px] font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none"
                      />
                    </label>
                    {primaryStats.total === 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateOrderRetainerConfig(primaryOrder.id, { isLangganan: false })
                        }
                        className="px-3 py-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Nonaktifkan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => duplicateRetainerInvoice(activeInvoice.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                      title="Buat faktur baru bulan berikutnya dengan rincian langganan yang sama"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Perpanjang Bulan Berikutnya</span>
                    </button>
                  </div>
                </div>

                {/* Inline Add Periodic Task Form */}
                <form
                  onSubmit={handleAddTaskSubmit}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  <input
                    type="text"
                    placeholder="Contoh: Desain Feed Promo Weekend..."
                    value={newTaskJudul}
                    onChange={(e) => setNewTaskJudul(e.target.value)}
                    className="sm:col-span-5 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:text-white"
                  />
                  <input
                    type="date"
                    title="Target selesai tugas ini (opsional)"
                    value={newTaskDeadline}
                    onChange={(e) => setNewTaskDeadline(e.target.value)}
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none dark:text-white"
                  />
                  <input
                    type="text"
                    placeholder="Catatan singkat (opsional)"
                    value={newTaskCatatan}
                    onChange={(e) => setNewTaskCatatan(e.target.value)}
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!newTaskJudul.trim()}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                </form>

                {/* Task List */}
                {tasks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Belum ada tugas desain dicatat di periode ini. Tambahkan permintaan desain dari klien di atas agar muncul di antrean Dashboard.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {tasks.map((task) => {
                      const isDone = normalizeOrderStatus(task.status) === 'Selesai';
                      const diff = !isDone ? getDeadlineDaysDiff(task.deadline) : null;
                      return (
                        <div
                          key={task.id}
                          className={`flex items-start justify-between gap-2.5 p-2.5 rounded-xl border text-xs transition-colors ${
                            isDone
                              ? 'bg-slate-50/70 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800 opacity-75'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => toggleRetainerTaskStatus(primaryOrder.id, task.id)}
                              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`font-semibold ${
                                    isDone
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {task.judul}
                                </span>
                                {task.deadline && (
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                      isDone
                                        ? 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                                        : diff !== null && diff < 0
                                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                        : diff === 0
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                        : 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                    }`}
                                  >
                                    {!isDone && diff !== null && diff < 0
                                      ? `Terlambat (${fmtDateShort(task.deadline)})`
                                      : !isDone && diff === 0
                                      ? 'Hari ini'
                                      : fmtDateShort(task.deadline)}
                                  </span>
                                )}
                              </div>
                              {task.catatan && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {task.catatan}
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => deleteRetainerTask(primaryOrder.id, task.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer shrink-0"
                            title="Hapus tugas ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {tasks.length > 0 && (
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(primaryOrder.showTasksOnInvoice)}
                      onChange={(e) =>
                        updateOrderRetainerConfig(primaryOrder.id, {
                          showTasksOnInvoice: e.target.checked,
                        })
                      }
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>Lampirkan rekap daftar tugas ini di PDF/Cetak Invoice</span>
                  </label>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Split Layout: Invoices List (Left) and Invoice Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: List of Invoices & Search/Filters */}
        <div className={`no-print lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-3.5 ${mobileDetailView ? 'hidden lg:block' : 'block'}`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Daftar Faktur ({filteredInvoiceList.length})
              </h3>
              <p className="text-[11px] text-slate-400">Total {invoices.length} tersimpan</p>
            </div>

            <button
              onClick={() => {
                setIsMergeMode(!isMergeMode);
                setSelectedInvoiceIds(new Set());
              }}
              className={`flex items-center gap-1 px-3 py-1 text-[11px] font-bold rounded-full transition-colors cursor-pointer ${
                isMergeMode
                  ? 'bg-blue-600 text-white'
                  : 'bg-white hover:bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isMergeMode ? 'Selesai Pilih' : 'Pilih / Gabung'}</span>
            </button>
          </div>

          {/* Merge & Batch Delete Action Bar */}
          {isMergeMode && (
            <div className="p-3 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                <span className="font-semibold text-blue-900 dark:text-blue-200">
                  {selectedInvoiceIds.size} faktur dipilih
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={selectedInvoiceIds.size < 2}
                    onClick={handleExecuteMerge}
                    className="px-3 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-full font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    title="Gabungkan 2 atau lebih faktur menjadi 1 invoice konsolidasi"
                  >
                    Gabungkan
                  </button>
                  <button
                    disabled={selectedInvoiceIds.size === 0}
                    onClick={() => setShowBatchDeleteConfirm(true)}
                    className="flex items-center gap-1 px-3 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-full font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    title="Hapus semua faktur yang dipilih sekaligus"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus ({selectedInvoiceIds.size})</span>
                  </button>
                </div>
              </div>
              <p className="text-[10px] text-blue-700 dark:text-blue-300">
                Pilih faktur untuk digabungkan menjadi 1 tagihan (pembayaran DP sebelumnya otomatis diakumulasi).
              </p>
            </div>
          )}

          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari no. faktur, perihal, pelanggan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full focus:border-blue-500 focus:outline-none dark:text-white"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter 1: Payment Status Filter Buttons */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Status Bayar:
            </span>
            <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
              {['Semua', 'Belum Bayar', 'DP', 'Lunas'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterPayment(st)}
                  className={`px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    filterPayment === st
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Filter 2: Project Status + Retainer Filter Buttons */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Status Pengerjaan:
            </span>
            <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
              {['Semua', ...STATUS_PESANAN_LIST].map(
                (st) => (
                  <button
                    key={st}
                    onClick={() => setFilterProduction(st)}
                    className={`px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      filterProduction === st
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => setOnlyRetainerFilter((v) => !v)}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  onlyRetainerFilter
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Repeat className="w-3 h-3" />
                <span>Langganan</span>
              </button>
            </div>
          </div>

          {/* Invoice List Items */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[500px] overflow-y-auto space-y-1">
            {filteredInvoiceList.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                <Receipt className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 mb-2 stroke-[1.5]" />
                <p>Belum ada faktur yang cocok dengan filter.</p>
              </div>
            ) : (
              filteredInvoiceList.map((inv) => {
                const isSelected = activeInvoice?.id === inv.id;
                const invOrders = inv.isMerged
                  ? (inv.orderIds || []).map((id) => orders.find((o) => o.id === id)).filter(Boolean)
                  : [orders.find((o) => o.id === inv.orderId)].filter(Boolean);
                const invPayment = getInvoicePayment(inv, orders);
                const custName = invOrders[0]?.customer.nama || 'Pelanggan Umum';
                const mainProdStatus = normalizeOrderStatus(invOrders[0]?.statusPesanan);
                const orderSubject = invOrders[0]?.namaPesanan;
                const taskStats = getOrderTaskStats(invOrders[0]);
                const isCheckedInMerge = selectedInvoiceIds.has(inv.id);

                return (
                  <div
                    key={inv.id}
                    onClick={() => {
                      if (isMergeMode) {
                        toggleInvoiceSelect(inv.id);
                      } else {
                        setCurrentInvoiceId(inv.id);
                        setMobileDetailView(true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className={`p-3 rounded-xl cursor-pointer transition-all ${
                      isSelected && !isMergeMode
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 shadow-xs'
                        : isCheckedInMerge
                        ? 'bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {isMergeMode && (
                          <input
                            type="checkbox"
                            checked={isCheckedInMerge}
                            onChange={() => toggleInvoiceSelect(inv.id)}
                            className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                            onClick={(e) => e.stopPropagation()}
                          />
                        )}
                        <span className="font-bold text-slate-900 dark:text-white font-mono">
                          INV-{String(inv.nomorInvoice).padStart(4, '0')}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {rupiah(invPayment.total)}
                        </span>
                        {!isMergeMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInvoiceToDelete(inv);
                              setShowDeleteConfirm(true);
                            }}
                            className="p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            title={`Hapus Faktur INV-${String(inv.nomorInvoice).padStart(4, '0')}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                      <span className="truncate max-w-[160px] font-medium text-slate-700 dark:text-slate-300">
                        {custName}
                        {orderSubject ? ` (${orderSubject})` : ''}
                      </span>
                      <span>{fmtDateShort(inv.tanggal)}</span>
                    </div>

                    {/* Status Chips */}
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          invPayment.statusPembayaran === 'Lunas'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : invPayment.statusPembayaran === 'DP'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {invPayment.statusPembayaran}
                      </span>

                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          mainProdStatus === 'Selesai'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        }`}
                      >
                        {mainProdStatus}
                      </span>

                      {taskStats.isRetainer && (
                        <span
                          className={`inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            taskStats.pending > 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          }`}
                        >
                          <Repeat className="w-2.5 h-2.5" />
                          <span>
                            {taskStats.pending > 0
                              ? `${taskStats.pending} tugas aktif`
                              : taskStats.total > 0
                              ? `${taskStats.done}${taskStats.kuota > 0 ? `/${taskStats.kuota}` : ''} selesai`
                              : 'Langganan'}
                          </span>
                        </span>
                      )}

                      {inv.isMerged && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          Gabungan ({invOrders.length})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Document Mode Switcher + Printable Document Card */}
        <div className={`lg:col-span-8 flex-col items-center w-full space-y-3 ${mobileDetailView ? 'flex' : 'hidden lg:flex'}`}>
          {!activeInvoice ? (
            <div className="w-full p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              <Receipt className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold">Tidak ada faktur yang dipilih</p>
              <p className="text-xs text-slate-400 mt-1">Buat transaksi baru di menu Kasir POS.</p>
              <button
                onClick={() => setActiveWorkspace('kasir')}
                className="mt-4 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Ke Kasir POS
              </button>
            </div>
          ) : (
            <>
              {/* Document Mode Switcher (only shown if SPK or Surat Jalan is enabled in Settings) */}
              {(showSpk || showSuratJalan) && (
                <div className="no-print w-full max-w-[760px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 px-2">
                    Mode Dokumen Cetak:
                  </span>
                  <div
                    className={`grid gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-full ${
                      showSpk && showSuratJalan ? 'grid-cols-3' : 'grid-cols-2'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDocMode('invoice')}
                      className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        docMode === 'invoice'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Receipt className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Faktur Tagihan</span>
                    </button>
                    {showSpk && (
                      <button
                        type="button"
                        onClick={() => setDocMode('spk')}
                        className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          docMode === 'spk'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">SPK Produksi</span>
                      </button>
                    )}
                    {showSuratJalan && (
                      <button
                        type="button"
                        onClick={() => setDocMode('surat_jalan')}
                        className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          docMode === 'surat_jalan'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Surat Jalan</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <ScaledDocumentPreview docWidth={760}>
              <div
                id="print-area"
                className="invoice-card relative w-[760px] box-border bg-white text-slate-900 border border-slate-200 rounded-3xl p-10 shadow-xl overflow-hidden font-sans select-text"
              >
                {/* Optional Translucent Repeating Security Watermark */}
                {settings.watermarkEnabled && (
                  <div
                    className="doc-watermark pointer-events-none absolute inset-0 z-0 overflow-hidden select-none opacity-4"
                    style={{
                      backgroundImage: `repeating-linear-gradient(45deg, #000 0, #000 1px, transparent 0, transparent 80px)`,
                    }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center rotate-[-30deg]">
                      <span className="text-7xl font-extrabold uppercase tracking-widest text-slate-900/10 whitespace-nowrap">
                        {settings.watermarkText || settings.namaUsaha || 'MARTIEN DESIGN'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Document Header */}
                <div className="doc-header-flex relative z-10 flex flex-row items-start justify-between gap-4 pb-5 border-b-2 border-slate-900">
                  <div className="space-y-1">
                    {settings.logoSvg ? (
                      <img
                        src={settings.logoSvg}
                        alt={settings.namaUsaha}
                        className="max-h-12 w-auto object-contain mb-2"
                      />
                    ) : null}
                    {(!settings.logoSvg || !settings.logoIncludesName) && (
                      <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {settings.namaUsaha || 'Martien Design'}
                      </h1>
                    )}
                    <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
                      {settings.alamat || 'Layanan Percetakan Digital & Desain Kreatif'}
                    </p>
                    {settings.noWA && (
                      <p className="text-xs text-slate-700 font-semibold font-mono">
                        WhatsApp: {settings.noWA}
                      </p>
                    )}
                  </div>

                  <div className="doc-text-right text-right space-y-1 shrink-0">
                    <div
                      className={`text-xl font-black tracking-wider uppercase ${
                        docMode === 'spk'
                          ? 'text-amber-700'
                          : docMode === 'surat_jalan'
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {docMode === 'spk'
                        ? 'SPK PRODUKSI / CETAK'
                        : docMode === 'surat_jalan'
                        ? 'SURAT JALAN / TANDA TERIMA'
                        : 'INVOICE'}
                    </div>
                    <div className="text-sm font-bold font-mono text-blue-700">
                      {docMode === 'spk'
                        ? `SPK-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`
                        : docMode === 'surat_jalan'
                        ? `SJ-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`
                        : `INV-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`}
                    </div>
                    <p className="text-xs text-slate-500 font-mono">
                      Tanggal: {fmtDate(activeInvoice.tanggal)}
                    </p>
                  </div>
                </div>

                {/* Bill To & Metadata Grid */}
                <div className="doc-grid-2 relative z-10 grid grid-cols-2 gap-4 py-5 border-b border-slate-200 text-xs">
                  <div>
                    <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block mb-1">
                      {docMode === 'spk'
                        ? 'Pemesan / Klien:'
                        : docMode === 'surat_jalan'
                        ? 'Penerima Barang:'
                        : 'Ditagihkan Kepada:'}
                    </span>
                    <div className="font-bold text-sm text-slate-900">{customer.nama}</div>
                    {customer.noWA && (
                      <div className="text-slate-600 font-mono mt-0.5">WA: {customer.noWA}</div>
                    )}
                    {primaryOrder?.namaPesanan && (
                      <div className="text-slate-800 font-semibold mt-1">
                        Perihal: {primaryOrder.namaPesanan}
                      </div>
                    )}
                  </div>

                  <div className="doc-text-right text-right space-y-1.5">
                    {docMode === 'invoice' ? (
                      <>
                        <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block mb-1">
                          Status Dokumen & Pembayaran:
                        </span>
                        <div className="inline-flex items-center gap-2">
                          <span
                            className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                              activePayment.statusPembayaran === 'Lunas'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : activePayment.statusPembayaran === 'DP'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {activePayment.statusPembayaran}
                          </span>
                          <button
                            onClick={handleOpenEditPayment}
                            className="no-print p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                            title="Ubah Status Pembayaran"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {activePayment.metodePembayaran &&
                          activePayment.statusPembayaran !== 'Belum Bayar' && (
                            <div className="text-[11px] text-slate-600">
                              Metode Bayar:{' '}
                              <span className="font-bold text-slate-900">
                                {activePayment.metodePembayaran}
                              </span>
                            </div>
                          )}
                      </>
                    ) : (
                      <>
                        <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block mb-1">
                          Informasi Produksi Workshop:
                        </span>
                        <div className="text-xs font-bold text-slate-900">
                          Status: {normalizeOrderStatus(primaryOrder?.statusPesanan)}
                        </div>
                      </>
                    )}

                    {primaryOrder?.estimasiSelesai && (
                      <div className="text-[11px] text-blue-700 font-bold">
                        Target Selesai: {fmtDate(primaryOrder.estimasiSelesai)}
                      </div>
                    )}

                    {activeInvoice.isMerged && (
                      <p className="text-[11px] text-purple-700 font-semibold">
                        Gabungan dari {activeOrders.length} pesanan
                      </p>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="relative z-10 py-5 space-y-4">
                  <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b-2 border-slate-900 text-[10px] uppercase tracking-wider font-extrabold text-slate-700">
                          <th className="py-2.5 pr-2">Deskripsi Item / Spesifikasi Cetak</th>
                          <th className="py-2.5 px-2 text-right">Ukuran & Qty</th>
                          {docMode === 'invoice' ? (
                            <th className="py-2.5 pl-2 text-right">Subtotal</th>
                          ) : docMode === 'spk' ? (
                            <th className="py-2.5 pl-2 text-right">Cek Produksi</th>
                          ) : (
                            <th className="py-2.5 pl-2 text-right">Kondisi Barang</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeOrders.flatMap((order, oidx) => (
                          <React.Fragment key={order.id}>
                            {activeInvoice.isMerged && (
                              <tr className="bg-slate-50 font-bold text-slate-700">
                                <td colSpan={3} className="py-1.5 px-2 text-[11px]">
                                  {order.namaPesanan
                                    ? `${order.namaPesanan} · `
                                    : `Pesanan #${oidx + 1} · `}
                                  {fmtDateShort(order.tanggal)} ({normalizeOrderStatus(order.statusPesanan)})
                                </td>
                              </tr>
                            )}
                            {order.items.map((it, iidx) => (
                              <tr key={iidx} className="hover:bg-slate-50/50">
                                <td className="py-3 pr-2">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-slate-900">{it.nama}</span>
                                    {docMode === 'spk' &&
                                      (it.jenisProduksiSaatItu === 'vendor' ||
                                        Boolean(it.namaVendorSaatItu)) && (
                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                                          VENDOR: {it.namaVendorSaatItu || 'REKANAN'}
                                        </span>
                                      )}
                                  </div>
                                  {it.keterangan ? (
                                    <span className="text-[11px] text-slate-500 whitespace-pre-line block mt-0.5">
                                      {it.keterangan}
                                    </span>
                                  ) : docMode === 'spk' ? (
                                    <span className="text-[10px] text-slate-400 italic block mt-0.5">
                                      Tanpa catatan khusus
                                    </span>
                                  ) : null}
                                </td>
                                <td className="py-3 px-2 text-right text-slate-700 font-semibold whitespace-nowrap">
                                  {itemDetailText(it)}
                                  {(() => {
                                    const rollNote = itemRollBillingNote(it);
                                    if (!rollNote) return null;
                                    return (
                                      <span className="block text-[10px] text-blue-700 font-medium mt-0.5">
                                        {docMode === 'spk' ? `Potong jadi · ${rollNote}` : rollNote}
                                      </span>
                                    );
                                  })()}
                                  {docMode === 'invoice' && it.minApplied && (
                                    <span className="block text-[10px] text-amber-700">
                                      (Tarif minimum berlaku)
                                    </span>
                                  )}
                                </td>
                                {docMode === 'invoice' ? (
                                  <td className="py-3 pl-2 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                                    {rupiah(it.subtotal)}
                                  </td>
                                ) : docMode === 'spk' ? (
                                  <td className="py-3 pl-2 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                    [ &nbsp; ] Cetak &nbsp; [ &nbsp; ] Fin
                                  </td>
                                ) : (
                                  <td className="py-3 pl-2 text-right font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                    [ ✓ ] Lengkap / Baik
                                  </td>
                                )}
                              </tr>
                            ))}
                            {docMode === 'invoice' &&
                              order.biayaTambahan.map((b, bidx) => (
                                <tr key={bidx} className="text-slate-600">
                                  <td className="py-2 italic">{b.nama}</td>
                                  <td className="py-2 text-right text-slate-400">-</td>
                                  <td className="py-2 text-right font-semibold tabular-nums">
                                    {rupiah(b.nominal)}
                                  </td>
                                </tr>
                              ))}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>

                  {/* Totals Box (Only in Invoice Mode) */}
                  {docMode === 'invoice' && (
                    <div className="pt-4 border-t-2 border-slate-900 flex justify-end">
                      <div className="doc-totals-box w-72 space-y-1.5 text-xs">
                        {totalDiskonNominal > 0 && (
                          <>
                            <div className="flex justify-between text-slate-600">
                              <span>Subtotal:</span>
                              <span className="font-semibold tabular-nums">
                                {rupiah(rawSubtotalBeforeDiskon)}
                              </span>
                            </div>
                            <div className="flex justify-between text-emerald-700 font-semibold">
                              <span>Potongan Diskon:</span>
                              <span className="tabular-nums">-{rupiah(totalDiskonNominal)}</span>
                            </div>
                          </>
                        )}

                        <div className="flex justify-between text-slate-900 pt-1">
                          <span className="font-bold">Total Tagihan:</span>
                          <span className="font-extrabold text-base text-slate-900 tabular-nums">
                            {rupiah(totalInvoice)}
                          </span>
                        </div>

                        {activePayment.statusPembayaran === 'DP' && (
                          <>
                            <div className="flex justify-between text-emerald-700 font-semibold">
                              <span>DP Diterima:</span>
                              <span className="tabular-nums font-bold">
                                {rupiah(activePayment.nominalDP || 0)}
                              </span>
                            </div>
                            <div className="flex justify-between text-rose-700 font-bold text-sm pt-1 border-t border-slate-200">
                              <span>Sisa Pembayaran:</span>
                              <span className="tabular-nums">{rupiah(sisa)}</span>
                            </div>
                          </>
                        )}

                        {activePayment.statusPembayaran === 'Belum Bayar' && (
                          <div className="flex justify-between text-rose-700 font-bold text-sm pt-1 border-t border-slate-200">
                            <span>Sisa Tagihan:</span>
                            <span className="tabular-nums">{rupiah(sisa)}</span>
                          </div>
                        )}

                        {activePayment.statusPembayaran === 'Lunas' &&
                          (activeInvoice.uangDiterima || 0) > totalInvoice && (
                            <div className="flex justify-between text-slate-500 text-[11px] pt-1 border-t border-slate-100">
                              <span>Tunai: {rupiah(activeInvoice.uangDiterima || 0)}</span>
                              <span>
                                Kembali: {rupiah((activeInvoice.uangDiterima || 0) - totalInvoice)}
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  )}

                  {/* SPK Workshop Checklist Box */}
                  {docMode === 'spk' && (
                    <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-300 text-xs space-y-2">
                      <div className="font-bold uppercase tracking-wider text-slate-700 text-[10px]">
                        Checklist Kontrol Kualitas & Produksi Workshop:
                      </div>
                      <div className="doc-grid-4 grid grid-cols-4 gap-2 pt-1 font-medium text-slate-700">
                        <div>[ &nbsp; ] File Desain Siap Cetak</div>
                        <div>[ &nbsp; ] Ukuran & Bahan Sesuai</div>
                        <div>[ &nbsp; ] Proses Finishing Rapi</div>
                        <div>[ &nbsp; ] QC Lulus & Packing</div>
                      </div>
                    </div>
                  )}

                  {/* Optional Retainer Work Recap Table on Printed Invoice */}
                  {docMode === 'invoice' &&
                    primaryOrder?.showTasksOnInvoice &&
                    (primaryOrder.tugasBerkala?.length || 0) > 0 && (
                      <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                          Rekap Tugas Desain Berkala ({primaryOrder.tugasBerkala!.length} Tugas)
                        </div>
                        <table className="w-full text-left text-[11px] border border-slate-200 rounded-lg overflow-hidden">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
                              <th className="py-1.5 px-2.5 w-8">#</th>
                              <th className="py-1.5 px-2.5">Pekerjaan / Deskripsi</th>
                              <th className="py-1.5 px-2.5 text-right">Target / Tanggal</th>
                              <th className="py-1.5 px-2.5 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {primaryOrder.tugasBerkala!.map((t, idx) => {
                              const done = normalizeOrderStatus(t.status) === 'Selesai';
                              return (
                                <tr key={t.id}>
                                  <td className="py-1.5 px-2.5 text-slate-400 font-mono">{idx + 1}</td>
                                  <td className="py-1.5 px-2.5">
                                    <div className="font-semibold text-slate-800">{t.judul}</div>
                                    {t.catatan && (
                                      <div className="text-[10px] text-slate-500">{t.catatan}</div>
                                    )}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-right text-slate-600 font-mono whitespace-nowrap">
                                    {t.deadline ? fmtDateShort(t.deadline) : fmtDateShort(t.createdAt)}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-right font-bold whitespace-nowrap">
                                    <span className={done ? 'text-emerald-700' : 'text-amber-700'}>
                                      {done ? 'Selesai' : 'Proses'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                </div>

                {/* Footer Section: Differs by Mode */}
                {docMode === 'surat_jalan' ? (
                  <div className="doc-grid-2 relative z-10 pt-8 mt-4 border-t border-slate-200 grid grid-cols-2 gap-6 text-xs text-center">
                    <div className="flex flex-col justify-between items-center space-y-12">
                      <div>
                        <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block">
                          Penerima Barang,
                        </span>
                        <span className="font-bold text-slate-900">{customer.nama}</span>
                      </div>
                      <div className="mx-auto w-36 border-b border-slate-400 pt-2 text-[11px] text-slate-500">
                        ( Tanda Tangan & Nama Terang )
                      </div>
                    </div>
                    {getSignatureStampLayout(settings.signatureStampLayout).showOnSuratJalan &&
                    (settings.signatureImg || settings.stampImg) ? (
                      <DocumentSignatureBlock
                        namaUsaha={settings.namaUsaha}
                        signatureImg={settings.signatureImg}
                        stampImg={settings.stampImg}
                        layout={settings.signatureStampLayout}
                        headingText="Diserahkan Oleh,"
                        defaultSignerLabel="( Petugas Pengiriman / Kasir )"
                        forceAlign="center"
                      />
                    ) : (
                      <div className="flex flex-col justify-between items-center space-y-12">
                        <div>
                          <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block">
                            Diserahkan Oleh,
                          </span>
                          <span className="font-bold text-slate-900">{settings.namaUsaha}</span>
                        </div>
                        <div className="mx-auto w-36 border-b border-slate-400 pt-2 text-[11px] text-slate-500">
                          ( Petugas Pengiriman / Kasir )
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="doc-grid-2 relative z-10 pt-6 mt-4 border-t border-slate-200 grid grid-cols-2 gap-6 text-xs">
                    {/* Bank Transfer & QRIS Info (Only on Invoice) */}
                    <div className="space-y-1.5">
                      {docMode === 'invoice' ? (
                        <>
                          <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block">
                            Informasi Pembayaran / Transfer Bank:
                          </span>
                          <div className="flex items-start gap-2.5">
                            {settings.bankInfo ? (
                              <div className="flex-1 p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 whitespace-pre-line leading-relaxed font-medium text-[11px]">
                                {settings.bankInfo}
                              </div>
                            ) : !settings.qrisImg ? (
                              <p className="text-slate-400 italic">
                                Belum ada informasi bank yang diatur.
                              </p>
                            ) : null}

                            {settings.qrisImg && (
                              <div className="shrink-0 p-2 rounded-xl bg-white border border-slate-200 text-center space-y-1">
                                <img
                                  src={settings.qrisImg}
                                  alt="QRIS Pembayaran"
                                  referrerPolicy="no-referrer"
                                  className="w-24 h-24 object-contain mx-auto"
                                />
                                <span className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-700">
                                  Scan QRIS
                                </span>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
                          <strong>Instruksi Operator:</strong> Pastikan ukuran cetak (P×L), jumlah pcs,
                          dan spesifikasi finishing sesuai dengan catatan item sebelum mesin dijalankan.
                        </div>
                      )}
                    </div>

                    {/* Signature and Stamp Container */}
                    <DocumentSignatureBlock
                      namaUsaha={settings.namaUsaha}
                      signatureImg={settings.signatureImg}
                      stampImg={settings.stampImg}
                      layout={settings.signatureStampLayout}
                      headingText={docMode === 'spk' ? 'Disetujui Produksi,' : 'Hormat Kami,'}
                      defaultSignerLabel="( Penanggung Jawab )"
                    />
                  </div>
                )}

                <div className="text-center text-[10px] text-slate-400 pt-6 mt-6 border-t border-slate-100">
                  {docMode === 'spk'
                    ? `Dokumen SPK Internal Workshop ${settings.namaUsaha} — Dicetak otomatis dari sistem POS.`
                    : docMode === 'surat_jalan'
                    ? `Barang telah diterima dalam kondisi baik dan jumlah sesuai.`
                    : `Terima kasih atas kepercayaan Anda menggunakan layanan ${settings.namaUsaha}.`}
                </div>
              </div>
              </ScaledDocumentPreview>

              {/* Document Actions Toolbar below Preview */}
              <div className="no-print w-full max-w-[760px] p-3.5 sm:p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Aksi Dokumen:</span>
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {docMode === 'spk'
                      ? `SPK-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`
                      : docMode === 'surat_jalan'
                      ? `SJ-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`
                      : `INV-${String(activeInvoice.nomorInvoice).padStart(4, '0')}`}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleDownloadPDF}
                    disabled={isExporting}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
                    title="Unduh Dokumen dalam format PDF resolusi tinggi"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh PDF</span>
                  </button>
                  <button
                    onClick={handleDownloadJPG}
                    disabled={isExporting}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs transition-all cursor-pointer"
                    title="Unduh Dokumen dalam format gambar JPG berkualitas tinggi"
                  >
                    <ImageIcon className="w-4 h-4 text-blue-600" />
                    <span>Unduh JPG</span>
                  </button>
                  <button
                    onClick={handleCopyImage}
                    disabled={isExporting}
                    className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer border ${
                      isCopied
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 shadow-xs'
                    }`}
                    title="Salin gambar langsung ke clipboard (bisa di-paste Ctrl+V ke WhatsApp/Email)"
                  >
                    {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4 text-blue-600" />}
                    <span>{isCopied ? 'Tersalin!' : 'Salin Gambar'}</span>
                  </button>
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs transition-colors cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-slate-500" />
                    <span>Cetak</span>
                  </button>
                  <button
                    onClick={() => setShowWaModal(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Kirim WA</span>
                  </button>
                  <button
                    onClick={() => startEditOrder(activeInvoice)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4 text-slate-500" />
                    <span>Revisi</span>
                  </button>
                  {activeInvoice.isMerged ? (
                    showUndoMergeConfirm ? (
                      <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 px-3 py-1 rounded-full">
                        <span className="text-[11px] font-bold text-blue-800 dark:text-blue-200">
                          Pisahkan faktur?
                        </span>
                        <button
                          onClick={() => {
                            undoMergeInvoice(activeInvoice.id);
                            setShowUndoMergeConfirm(false);
                          }}
                          className="px-2.5 py-0.5 text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-full cursor-pointer"
                        >
                          Ya
                        </button>
                        <button
                          onClick={() => setShowUndoMergeConfirm(false)}
                          className="px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 rounded-full cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setShowUndoMergeConfirm(true)}
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                      >
                        <Undo2 className="w-4 h-4" />
                        <span>Pisahkan</span>
                      </button>
                    )
                  ) : null}
                  <button
                    onClick={() => {
                      setInvoiceToDelete(activeInvoice);
                      setShowDeleteConfirm(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20 transition-all cursor-pointer"
                    title="Hapus Faktur Ini"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* WhatsApp Message Template Chooser Modal */}
      {showWaModal && activeInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <Share2 className="w-4 h-4" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Kirim Notifikasi WhatsApp
                </h3>
              </div>
              <button
                onClick={() => setShowWaModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih pesan otomatis yang ingin Anda kirimkan kepada <strong>{customer.nama}</strong> ({customer.noWA || 'Tanpa No HP'}):
            </p>

            <div className="space-y-2.5">
              <button
                onClick={() => sendWhatsAppMessage('tagihan')}
                className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/60 dark:bg-slate-800/40 text-left transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600">
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Tagihan Faktur &amp; Nomor Rekening</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Kirim rincian total tagihan, status DP/Lunas, dan info rekening pembayaran.
                </p>
              </button>

              <div className="p-3.5 rounded-2xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/60 dark:bg-blue-950/30 space-y-2">
                <button
                  type="button"
                  onClick={() => sendWhatsAppMessage('acc_desain')}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-blue-900 dark:text-blue-200 group-hover:text-blue-600">
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>Minta ACC Desain Final (Sebelum Cetak / File Master)</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-blue-400 group-hover:text-blue-600 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    Minta klien cek ejaan, ukuran &amp; tata letak, plus pernyataan resmi batas tanggung jawab setelah ACC.
                  </p>
                </button>
                <div className="flex justify-end pt-1.5 border-t border-blue-200/60 dark:border-blue-800/60">
                  <button
                    type="button"
                    onClick={handleCopyDesignAccText}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700 cursor-pointer transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Salin Teks ACC saja</span>
                  </button>
                </div>
              </div>

              <button
                onClick={() => sendWhatsAppMessage('proses')}
                className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 bg-slate-50/60 dark:bg-slate-800/40 text-left transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600">
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Notifikasi: Pesanan Sedang Dikerjakan</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Kabari pelanggan bahwa pesanan telah masuk antrean pengerjaan.
                </p>
              </button>

              <button
                onClick={() => sendWhatsAppMessage('selesai')}
                className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/60 dark:bg-slate-800/40 text-left transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600">
                  <span className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Notifikasi: Pesanan Selesai &amp; Siap Diserahkan</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Beri tahu bahwa hasil sudah rapi dan siap diambil/dikirim beserta info sisa tagihan.
                </p>
              </button>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCopyVendorOrderText}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 bg-white dark:bg-slate-800/60 text-left transition-all group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600">
                    <span className="flex items-center gap-2">
                      <Building className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Salin Format Order ke Vendor Cetak (Tanpa Harga)</span>
                    </span>
                    <Copy className="w-4 h-4 text-slate-400 group-hover:text-blue-500 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Salin rincian ukuran, bahan roll, qty &amp; catatan untuk langsung di-paste ke WA vendor percetakan.
                  </p>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Payment Status Modal */}
      {showEditPaymentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Ubah Status &amp; Metode Pembayaran
              </h3>
              <button
                onClick={() => setShowEditPaymentModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePaymentStatus} className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-full text-xs">
                {(['Belum Bayar', 'DP', 'Lunas'] as PaymentStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEditPaymentStatus(st)}
                    className={`py-2 rounded-full font-semibold transition-all cursor-pointer ${
                      editPaymentStatus === st
                        ? 'bg-blue-600 text-white shadow-xs font-bold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {editPaymentStatus !== 'Belum Bayar' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Metode Pembayaran:
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'Tunai', label: 'Tunai', icon: Wallet },
                        { id: 'Transfer Bank', label: 'Transfer', icon: Building2 },
                        { id: 'QRIS', label: 'QRIS', icon: QrCode },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = editPaymentMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setEditPaymentMethod(m.id)}
                          className={`flex items-center justify-center gap-1 py-2 px-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {editPaymentStatus === 'DP' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Nominal DP (Rp):
                    </label>
                    <div className="flex gap-1">
                      {[30, 50, 70].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            setEditNominalDP(
                              String(Math.round((totalInvoice * pct) / 100 / 1000) * 1000)
                            )
                          }
                          className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 cursor-pointer"
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max={totalInvoice}
                    value={editNominalDP}
                    onChange={(e) => setEditNominalDP(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border rounded-xl dark:text-white font-mono"
                    autoFocus
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditPaymentModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-full cursor-pointer shadow-xs"
                >
                  Simpan Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Single Invoice) */}
      {showDeleteConfirm && (invoiceToDelete || activeInvoice) && (() => {
        const target = invoiceToDelete || activeInvoice!;
        const targetOrders = target.isMerged
          ? (target.orderIds || []).map((id) => orders.find((o) => o.id === id)).filter(Boolean)
          : [orders.find((o) => o.id === target.orderId)].filter(Boolean);
        const targetCust = targetOrders[0]?.customer.nama || 'Pelanggan Umum';

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center gap-2.5 text-rose-600">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Hapus Faktur Ini?
                  </h3>
                  <p className="text-[11px] text-slate-500">Tindakan ini tidak dapat dibatalkan</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">No. Faktur:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    INV-{String(target.nomorInvoice).padStart(4, '0')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pelanggan:</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[170px]">
                    {targetCust}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Tagihan:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {rupiah(target.total)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setInvoiceToDelete(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={handleDeleteTargetInvoice}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow-xs cursor-pointer"
                >
                  Ya, Hapus Permanen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Batch Delete Confirmation Modal */}
      {showBatchDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center gap-2.5 text-rose-600">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Hapus {selectedInvoiceIds.size} Faktur?
                </h3>
                <p className="text-[11px] text-slate-500">Hapus sekaligus beberapa faktur terpilih</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Apakah Anda yakin ingin menghapus <strong>{selectedInvoiceIds.size} faktur</strong> sekaligus? Seluruh data faktur yang dipilih akan dihapus permanen.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowBatchDeleteConfirm(false)}
                className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmBatchDelete}
                className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow-xs cursor-pointer"
              >
                Ya, Hapus {selectedInvoiceIds.size} Faktur
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Preview & Copy Modal */}
      {previewImageModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-600">
                <ImageIcon className="w-5 h-5" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Pratinjau Gambar Dokumen
                </h3>
              </div>
              <button
                onClick={() => setPreviewImageModal(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex flex-col items-center gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Klik kanan gambar di bawah dan pilih <strong>"Salin Gambar"</strong> atau gunakan tombol unduh di bawah:
              </p>
              <img
                src={previewImageModal}
                alt="Document Preview"
                className="max-h-[60vh] w-auto border border-slate-200 dark:border-slate-700 rounded-xl shadow-md object-contain"
              />
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-800/50">
              <a
                href={previewImageModal}
                download={activeInvoice ? `${docPrefix}-INV-${String(activeInvoice.nomorInvoice).padStart(4, '0')}.png` : 'dokumen.png'}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Gambar</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewImageModal(null)}
                className="px-4 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
