import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  Calendar,
  Clock,
  AlertTriangle,
  Lock,
  Unlock,
  Package,
  PlusCircle,
  ArrowRight,
  Receipt,
  CheckCircle2,
  ListTodo,
  Repeat,
  Check,
  ExternalLink,
  Timer,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import {
  computeMonthlyMarginSummary,
  computeProjectHourlyRates,
  computeTopProducts,
  fmtDateShort,
  formatMonthKeyLabel,
  formatWorkHours,
  getInvoicePayment,
  getPendingWorkQueue,
  rupiah,
  sisaTagihanOf,
} from '../../utils/helpers';
import { PinPromptModal } from '../modals/PinPromptModal';
import { RevenueTrendChart } from '../charts/RevenueTrendChart';

export const DashboardWorkspace: React.FC = () => {
  const {
    orders,
    invoices,
    settings,
    setActiveWorkspace,
    setCurrentInvoiceId,
    setMobileDetailView,
    toggleRetainerTaskStatus,
    updateOrderStatus,
  } = usePOS();
  const [isMarginUnlocked, setIsMarginUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [queueFilter, setQueueFilter] = useState<'semua' | 'langganan' | 'satuan'>('semua');

  // Calculate Metrics
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let omzetHariIni = 0;
  let omzetMingguIni = 0;
  let omzetBulanIni = 0;
  let totalPiutang = 0;
  let jumlahPiutang = 0;

  invoices.forEach((inv) => {
    const invTime = new Date(inv.tanggal).getTime();
    const payment = getInvoicePayment(inv, orders);
    const total = payment.total;

    if (invTime >= startOfDay) omzetHariIni += total;
    if (invTime >= startOfWeek) omzetMingguIni += total;
    if (invTime >= startOfMonth) omzetBulanIni += total;

    const sisa = sisaTagihanOf({
      statusPembayaran: payment.statusPembayaran,
      nominalDP: payment.nominalDP,
      total: payment.total,
    });
    if (sisa > 0) {
      totalPiutang += sisa;
      jumlahPiutang += 1;
    }
  });

  // Monthly Margin Breakdown (Revisi 1)
  const { currentMonthKey, months: monthlyMargins } = useMemo(
    () => computeMonthlyMarginSummary(orders),
    [orders]
  );

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);

  const activeMonthMargin = useMemo(() => {
    const found = monthlyMargins.find((m) => m.monthKey === selectedMonthKey);
    if (found) return found;
    if (selectedMonthKey === currentMonthKey) {
      return {
        monthKey: currentMonthKey,
        label: formatMonthKeyLabel(currentMonthKey),
        orderCount: 0,
        totalOmzet: 0,
        totalVendorCost: 0,
        totalMargin: 0,
        marginPercent: 0,
        totalJamKerja: 0,
        trackedOrderCount: 0,
        trackedMargin: 0,
        avgHourlyRate: 0,
      };
    }
    return (
      monthlyMargins[0] || {
        monthKey: currentMonthKey,
        label: formatMonthKeyLabel(currentMonthKey),
        orderCount: 0,
        totalOmzet: 0,
        totalVendorCost: 0,
        totalMargin: 0,
        marginPercent: 0,
        totalJamKerja: 0,
        trackedOrderCount: 0,
        trackedMargin: 0,
        avgHourlyRate: 0,
      }
    );
  }, [monthlyMargins, selectedMonthKey, currentMonthKey]);

  const monthChoices = useMemo(() => {
    if (monthlyMargins.some((m) => m.monthKey === currentMonthKey)) {
      return monthlyMargins;
    }
    return [
      {
        monthKey: currentMonthKey,
        label: formatMonthKeyLabel(currentMonthKey),
        orderCount: 0,
        totalOmzet: 0,
        totalVendorCost: 0,
        totalMargin: 0,
        marginPercent: 0,
        totalJamKerja: 0,
        trackedOrderCount: 0,
        trackedMargin: 0,
        avgHourlyRate: 0,
      },
      ...monthlyMargins,
    ];
  }, [monthlyMargins, currentMonthKey]);

  const hourlyRatesData = useMemo(
    () => computeProjectHourlyRates(orders, activeMonthMargin.monthKey),
    [orders, activeMonthMargin.monthKey]
  );

  const targetHourlyRate = Math.max(0, Number(settings.targetTarifPerJam) || 0);

  // Top Selling Products sorted by Quantity Ordered (Revisi 2)
  const topProduk = useMemo(() => computeTopProducts(orders, 5), [orders]);

  // Pending Work & Periodic Retainer Task Queue
  const pendingQueue = useMemo(
    () => getPendingWorkQueue(invoices, orders),
    [invoices, orders]
  );

  const retainerQueueCount = useMemo(
    () => pendingQueue.filter((item) => item.isLangganan).length,
    [pendingQueue]
  );
  const regularQueueCount = pendingQueue.length - retainerQueueCount;

  const displayedQueue = useMemo(() => {
    if (queueFilter === 'langganan') return pendingQueue.filter((i) => i.isLangganan);
    if (queueFilter === 'satuan') return pendingQueue.filter((i) => !i.isLangganan);
    return pendingQueue;
  }, [pendingQueue, queueFilter]);

  const recentOrders = orders.slice(0, 5);

  const openInvoiceDetail = (invoiceId: string) => {
    setCurrentInvoiceId(invoiceId);
    setMobileDetailView(true);
    setActiveWorkspace('invoice');
  };

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl mx-auto space-y-5">
      {/* Top Banner & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div>
          <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest">
            Sistem Kasir & Operasional Desain
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
            Ringkasan Usaha & Antrean Kerja
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pantau arus kas, tugas desain berkala klien langganan, serta tagihan hari ini.
          </p>
        </div>
        <button
          onClick={() => setActiveWorkspace('kasir')}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition-all transform active:scale-95 shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 text-white" />
          <span>Buat Pesanan Baru</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Omzet Hari Ini */}
        <div className="p-3.5 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">Omzet Hari Ini</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 text-base sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight truncate">
            {rupiah(omzetHariIni)}
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-slate-500 truncate">Per {fmtDateShort(now.toISOString())}</p>
        </div>

        {/* Omzet Minggu Ini */}
        <div className="p-3.5 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">Omzet Minggu Ini</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 text-base sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight truncate">
            {rupiah(omzetMingguIni)}
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-slate-500 truncate">7 hari terakhir</p>
        </div>

        {/* Omzet Bulan Ini */}
        <div className="p-3.5 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">Omzet Bulan Ini</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 text-base sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight truncate">
            {rupiah(omzetBulanIni)}
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-slate-500 truncate">Bulan berjalan</p>
        </div>

        {/* Total Piutang */}
        <div
          onClick={() => setActiveWorkspace('piutang')}
          className="p-3.5 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60 hover:border-rose-300 dark:hover:border-rose-800 shadow-xs cursor-pointer transition-all group min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-rose-600 dark:text-rose-400 truncate">Piutang</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3 text-base sm:text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums tracking-tight truncate">
            {rupiah(totalPiutang)}
          </div>
          <div className="mt-1 text-[10px] sm:text-[11px] text-slate-500 flex items-center justify-between gap-1">
            <span className="truncate">{jumlahPiutang} pending</span>
            <span className="text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-0.5 shrink-0">
              Lihat <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </div>

      {/* Active Work & Periodic Retainer Tasks Reminder Queue */}
      <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ListTodo className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Antrean Tugas &amp; Pekerjaan Aktif
                </h3>
                {pendingQueue.length > 0 ? (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300">
                    {pendingQueue.length} belum selesai
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                    Semua beres
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Menampilkan semua pesanan aktif &amp; tugas berkala klien langganan (termasuk invoice yang sudah Lunas) agar tidak terlewat.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-full self-start sm:self-auto text-[11px]">
            <button
              type="button"
              onClick={() => setQueueFilter('semua')}
              className={`px-3 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                queueFilter === 'semua'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Semua ({pendingQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('langganan')}
              className={`px-3 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                queueFilter === 'langganan'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Langganan ({retainerQueueCount})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('satuan')}
              className={`px-3 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                queueFilter === 'satuan'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Pesanan ({regularQueueCount})
            </button>
          </div>
        </div>

        {displayedQueue.length === 0 ? (
          <div className="py-6 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-1">
            <CheckCircle2 className="w-7 h-7 mx-auto text-emerald-500" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {queueFilter === 'langganan'
                ? 'Tidak ada tugas langganan yang tertunda.'
                : 'Semua pekerjaan & tugas berkala sudah selesai!'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tambahkan tugas berkala kapan saja di menu Invoice klien langganan Anda.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[340px] overflow-y-auto pr-1">
            {displayedQueue.map((item) => {
              const isOverdue = item.daysDiff !== null && item.daysDiff < 0;
              const isDueToday = item.daysDiff === 0;
              return (
                <div
                  key={item.key}
                  className="py-3 flex items-start sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (item.kind === 'retainer_task' && item.taskId) {
                          toggleRetainerTaskStatus(item.orderId, item.taskId);
                        } else {
                          updateOrderStatus(item.orderId, 'Selesai');
                        }
                      }}
                      className="mt-0.5 w-5 h-5 rounded-md border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer group"
                      title="Tandai tugas ini selesai"
                    >
                      <Check className="w-3 h-3 text-transparent group-hover:text-emerald-600 dark:group-hover:text-emerald-400" />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </span>
                        {item.isLangganan && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300">
                            <Repeat className="w-2.5 h-2.5" />
                            <span>Langganan</span>
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-bold rounded ${
                            item.statusPembayaran === 'Lunas'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : item.statusPembayaran === 'DP'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {item.statusPembayaran}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {item.customerNama}
                        </span>
                        <span>·</span>
                        <span className="font-mono">
                          INV-{String(item.nomorInvoice).padStart(4, '0')}
                        </span>
                        {item.subtitle && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[220px]">{item.subtitle}</span>
                          </>
                        )}
                      </div>

                      {item.catatan && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                          Catatan: {item.catatan}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.deadline && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                          isOverdue
                            ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                            : isDueToday
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                            : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {isOverdue
                          ? `Terlambat ${Math.abs(item.daysDiff!)} hr`
                          : isDueToday
                          ? 'Deadline Hari Ini'
                          : `Target: ${fmtDateShort(item.deadline)}`}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openInvoiceDetail(item.invoiceId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <span>Buka</span>
                      <ExternalLink className="w-3 h-3 text-blue-600" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Revenue Trend Interactive Animated Chart */}
      <RevenueTrendChart invoices={invoices} />

      {/* Monthly Margin & Profit Recap Card with PIN Gate (Revisi 1) */}
      <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Rekapan Margin &amp; Keuntungan Per Bulan
              </h3>
              {isMarginUnlocked ? (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Unlock className="w-3 h-3" /> Terbuka
                </span>
              ) : (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Dilindungi PIN
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rekap bulanan selisih omzet bersih dikurangi modal vendor pada item cetak, ditambah 100% margin jasa desain.
            </p>
          </div>

          {!isMarginUnlocked ? (
            <button
              onClick={() => setShowPinModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-full shadow-xs transition-colors shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-blue-600" />
              <span>Buka Rekapan Margin</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <select
                value={activeMonthMargin.monthKey}
                onChange={(e) => setSelectedMonthKey(e.target.value)}
                className="px-3.5 py-1.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {monthChoices.map((m) => (
                  <option key={m.monthKey} value={m.monthKey}>
                    {m.label}
                    {m.monthKey === currentMonthKey ? ' (Bulan Ini)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {isMarginUnlocked && (
          <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            {/* Selected Month KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Margin {activeMonthMargin.label}
                </span>
                <span className="text-lg sm:text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {rupiah(activeMonthMargin.totalMargin)}
                </span>
                <span className="block text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-400/80">
                  Profitabilitas {activeMonthMargin.marginPercent}%
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Omzet Bulan Ini
                </span>
                <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {rupiah(activeMonthMargin.totalOmzet)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Modal Vendor
                </span>
                <span className="text-sm sm:text-base font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                  {rupiah(activeMonthMargin.totalVendorCost)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Jumlah Transaksi
                </span>
                <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {activeMonthMargin.orderCount} pesanan
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Tarif Efektif / Jam
                </span>
                <span
                  className={`text-sm sm:text-base font-extrabold tabular-nums ${
                    activeMonthMargin.avgHourlyRate > 0
                      ? targetHourlyRate > 0 && activeMonthMargin.avgHourlyRate < targetHourlyRate
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-400'
                  }`}
                >
                  {activeMonthMargin.avgHourlyRate > 0
                    ? `${rupiah(activeMonthMargin.avgHourlyRate)}/jam`
                    : 'Belum ada log'}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeMonthMargin.totalJamKerja > 0
                    ? `${formatWorkHours(activeMonthMargin.totalJamKerja)} · ${activeMonthMargin.trackedOrderCount} proyek`
                    : 'Catat jam di menu Faktur'}
                </span>
              </div>
            </div>

            {/* Monthly Breakdown Table */}
            {monthlyMargins.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      <th className="py-2 pr-3">Bulan</th>
                      <th className="py-2 px-2 text-right">Order</th>
                      <th className="py-2 px-2 text-right">Omzet</th>
                      <th className="py-2 px-2 text-right">Modal Vendor</th>
                      <th className="py-2 px-2 text-right">Tarif/Jam</th>
                      <th className="py-2 pl-2 text-right">Margin Bersih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {monthlyMargins.map((m) => {
                      const isSelected = m.monthKey === activeMonthMargin.monthKey;
                      return (
                        <tr
                          key={m.monthKey}
                          onClick={() => setSelectedMonthKey(m.monthKey)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2.5 pr-3 text-slate-900 dark:text-white">
                            <span>{m.label}</span>
                            {m.monthKey === currentMonthKey && (
                              <span className="ml-1.5 px-1.5 py-0.5 text-[9px] font-bold rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                Bulan Ini
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {m.orderCount}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                            {rupiah(m.totalOmzet)}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-amber-600 dark:text-amber-400">
                            {rupiah(m.totalVendorCost)}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums font-mono text-indigo-600 dark:text-indigo-400">
                            {m.avgHourlyRate > 0 ? `${rupiah(m.avgHourlyRate)}/j` : '-'}
                          </td>
                          <td className="py-2.5 pl-2 text-right tabular-nums font-extrabold text-emerald-600 dark:text-emerald-400">
                            {rupiah(m.totalMargin)}{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              ({m.marginPercent}%)
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Time-to-Profit Hourly Rate Evaluation per Project */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Evaluasi Tarif Efektif per Jam ({activeMonthMargin.label})
                  </h4>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {targetHourlyRate > 0 ? (
                    <span className="font-mono tabular-nums">
                      Target Studio: <strong className="text-slate-800 dark:text-slate-200">{rupiah(targetHourlyRate)}/jam</strong>
                    </span>
                  ) : (
                    <span>Belum ada patokan target tarif/jam</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setActiveWorkspace('pengaturan')}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {targetHourlyRate > 0 ? 'Ubah Target' : 'Atur Target'}
                  </button>
                </div>
              </div>

              {hourlyRatesData.trackedProjects.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    Belum ada proyek di bulan {activeMonthMargin.label} yang memiliki catatan jam kerja. Isi durasi kerja atau gunakan Timer di menu Faktur untuk mengukur tarif efektif per jam Anda.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDetailView(false);
                      setActiveWorkspace('invoice');
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 text-[11px] font-bold shrink-0 cursor-pointer hover:bg-blue-50"
                  >
                    Catat di Faktur
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        <th className="py-2 pr-3">Proyek &amp; Klien</th>
                        <th className="py-2 px-2 text-right">Margin</th>
                        <th className="py-2 px-2 text-right">Durasi</th>
                        <th className="py-2 px-2 text-right">Tarif / Jam</th>
                        <th className="py-2 pl-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {hourlyRatesData.trackedProjects.map((proj, idx) => {
                        const benchmark = targetHourlyRate > 0 ? targetHourlyRate : activeMonthMargin.avgHourlyRate;
                        const isAbove = benchmark > 0 ? proj.tarifPerJam >= benchmark : true;
                        const linkedInv = invoices.find(
                          (i) => i.orderId === proj.orderId || (i.isMerged && i.orderIds?.includes(proj.orderId))
                        );

                        return (
                          <tr key={proj.orderId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-2 pr-3">
                              <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[230px]">
                                {idx + 1}. {proj.namaPesanan}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {proj.customerNama} · {fmtDateShort(proj.tanggal)}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300 font-medium">
                              {rupiah(proj.margin)}
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatWorkHours(proj.jamKerja)}
                            </td>
                            <td className="py-2 px-2 text-right whitespace-nowrap">
                              <div
                                className={`font-extrabold tabular-nums font-mono ${
                                  isAbove
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {rupiah(proj.tarifPerJam)}/jam
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {targetHourlyRate > 0
                                  ? isAbove
                                    ? 'Sesuai / Di Atas Target'
                                    : 'Di Bawah Target'
                                  : isAbove
                                  ? 'Di Atas Rata-rata'
                                  : 'Di Bawah Rata-rata'}
                              </div>
                            </td>
                            <td className="py-2 pl-2 text-right">
                              {linkedInv ? (
                                <button
                                  type="button"
                                  onClick={() => openInvoiceDetail(linkedInv.id)}
                                  className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-700 dark:text-slate-200 hover:text-blue-600 text-[11px] font-semibold cursor-pointer"
                                >
                                  Buka
                                </button>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {hourlyRatesData.untrackedCount > 0 && (
                <p className="text-[11px] text-slate-400">
                  {hourlyRatesData.untrackedCount} transaksi lain di bulan {activeMonthMargin.label} belum memiliki catatan jam kerja.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Two Column Layout: Top Selling Products & Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 5 Products by Order Quantity (Revisi 2) */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-600" />
              <span>Produk Terlaris</span>
            </h3>
            <span className="text-xs text-slate-400">Berdasarkan Jumlah Dipesan</span>
          </div>

          {topProduk.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada data transaksi yang tercatat.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {topProduk.map((item, idx) => (
                <div key={item.nama} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-3">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate block">
                      {idx + 1}. {item.nama}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Omzet: {rupiah(item.omzet)}
                      {item.orderCount !== item.qty ? ` · ${item.orderCount}× transaksi` : ''}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-extrabold font-mono tabular-nums shrink-0">
                    {item.qty}× dipesan
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-blue-600" />
              <span>Pesanan &amp; Produksi Terbaru</span>
            </h3>
            <button
              onClick={() => {
                setMobileDetailView(false);
                setActiveWorkspace('invoice');
              }}
              className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-100 cursor-pointer transition-colors"
            >
              Lihat Faktur
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada pesanan terbaru.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentOrders.map((o) => (
                <div
                  key={o.id}
                  onClick={() => {
                    const inv = invoices.find((i) => i.orderId === o.id || (i.isMerged && i.orderIds?.includes(o.id)));
                    if (inv) {
                      openInvoiceDetail(inv.id);
                    } else {
                      setMobileDetailView(false);
                      setActiveWorkspace('invoice');
                    }
                  }}
                  className="py-2.5 flex items-center justify-between text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 -mx-2 transition-colors"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {o.namaPesanan ? `${o.namaPesanan} · ` : ''}
                        {o.customer.nama}
                      </p>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        o.statusPesanan === 'Selesai' || o.statusPesanan === ('Diambil/Dikirim' as any)
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      }`}>
                        {o.statusPesanan === 'Selesai' || o.statusPesanan === ('Diambil/Dikirim' as any) ? 'Selesai' : 'Proses'}
                      </span>
                      {o.isLangganan && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                          Langganan
                        </span>
                      )}
                      {o.estimasiSelesai && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                          Target: {fmtDateShort(o.estimasiSelesai)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {fmtDateShort(o.tanggal)} · {o.items.length} item ·{' '}
                      <span
                        className={
                          o.statusPembayaran === 'Lunas'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : o.statusPembayaran === 'DP'
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-rose-600 dark:text-rose-400 font-semibold'
                        }
                      >
                        {o.statusPembayaran}
                      </span>
                      {o.metodePembayaran && o.statusPembayaran !== 'Belum Bayar'
                        ? ` (${o.metodePembayaran})`
                        : ''}
                    </p>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                    {rupiah(o.total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* PIN Prompt Modal */}
      {showPinModal && (
        <PinPromptModal
          title="Buka Rekapan Margin"
          description="Masukkan PIN keamanan untuk menampilkan rekapan margin dan keuntungan bulanan."
          onSuccess={() => setIsMarginUnlocked(true)}
          onClose={() => setShowPinModal(false)}
        />
      )}
    </div>
  );
};
