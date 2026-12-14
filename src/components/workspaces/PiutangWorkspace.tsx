import React, { useMemo, useState } from 'react';
import {
  Wallet,
  AlertTriangle,
  ArrowRight,
  Receipt,
  Clock,
  CheckCircle2,
  Share2,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { fmtDateShort, getInvoicePayment, rupiah, sisaTagihanOf } from '../../utils/helpers';
import { Invoice } from '../../types';

export const PiutangWorkspace: React.FC = () => {
  const {
    invoices,
    orders,
    settings,
    setCurrentInvoiceId,
    setActiveWorkspace,
    setMobileDetailView,
    updatePaymentStatus,
    deleteInvoice,
    addToast,
  } = usePOS();

  const [invoiceToDelete, setInvoiceToDelete] = useState<{ invoice: Invoice; customer: any; sisa: number } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);

  // Find all invoices that have remaining unpaid balance (DP or Belum Bayar)
  const piutangRows = useMemo(() => {
    return invoices
      .map((inv) => {
        const invOrders = inv.isMerged
          ? (inv.orderIds || []).map((id) => orders.find((o) => o.id === id)).filter(Boolean)
          : [orders.find((o) => o.id === inv.orderId)].filter(Boolean);

        const cust = invOrders[0]?.customer || { nama: 'Pelanggan', noWA: '' };
        const payment = getInvoicePayment(inv, orders);
        const sisa = sisaTagihanOf({
          statusPembayaran: payment.statusPembayaran,
          nominalDP: payment.nominalDP,
          total: payment.total,
        });

        return {
          invoice: {
            ...inv,
            statusPembayaran: payment.statusPembayaran,
            nominalDP: payment.nominalDP,
            total: payment.total,
          },
          customer: cust,
          sisa,
          total: payment.total,
        };
      })
      .filter((r) => r.sisa > 0)
      .sort((a, b) => new Date(a.invoice.tanggal).getTime() - new Date(b.invoice.tanggal).getTime());
  }, [invoices, orders]);

  const totalPiutang = piutangRows.reduce((s, r) => s + r.sisa, 0);

  const handleSendReminderWA = (row: { invoice: Invoice; customer: any; sisa: number; total: number }) => {
    const { invoice, customer, sisa, total } = row;
    const phone = (customer.noWA || '').replace(/[^0-9]/g, '').replace(/^0/, '62');
    const invNumStr = `INV-${String(invoice.nomorInvoice).padStart(4, '0')}`;

    const lines = [
      `Halo *${customer.nama}*, mengingatkan terkait sisa tagihan faktur dari *${settings.namaUsaha}*:`,
      `📄 No. Faktur: *${invNumStr}*`,
      `💰 Total Transaksi: *${rupiah(total)}*`,
      invoice.statusPembayaran === 'DP'
        ? `✅ DP Telah Masuk: ${rupiah(invoice.nominalDP || 0)}`
        : `⚠️ Status: *Belum Ada Pembayaran*`,
      `⚠️ Sisa Tagihan: *${rupiah(sisa)}*`,
    ];

    if (settings.bankInfo) {
      lines.push(`\nRekening Pembayaran:\n${settings.bankInfo}`);
    }
    lines.push('\nMohon konfirmasi jika pembayaran telah dilakukan. Terima kasih atas kerja samanya.');

    const text = encodeURIComponent(lines.join('\n'));
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const handleQuickMarkLunas = (invoiceId: string) => {
    updatePaymentStatus(invoiceId, 'Lunas', 0, 'Tunai');
  };

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Buku Piutang & Tagihan Belum Lunas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daftar seluruh faktur pelanggan yang masih berstatus DP atau Belum Bayar, diurutkan dari tagihan tertua
          </p>
        </div>
      </div>

      {/* Metric Stat Banner */}
      <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60 shadow-xs max-w-sm flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 block">
            Total Piutang Berjalan:
          </span>
          <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
            {rupiah(totalPiutang)}
          </span>
          <p className="text-[11px] text-slate-500 mt-0.5">{piutangRows.length} faktur menunggu pelunasan</p>
        </div>
        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
      </div>

      {/* Piutang Table List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        {piutangRows.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 stroke-[1.5]" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Tidak Ada Piutang Tertunggak!
            </p>
            <p className="text-xs text-slate-400">Seluruh transaksi faktur telah lunas dibayarkan.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {piutangRows.map((row) => {
              const { invoice, customer, sisa, total } = row;
              return (
                <div
                  key={invoice.id}
                  onClick={() => {
                    setCurrentInvoiceId(invoice.id);
                    setMobileDetailView(true);
                    setActiveWorkspace('invoice');
                  }}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold flex items-center justify-center shrink-0 text-sm">
                      {customer.nama ? customer.nama.trim()[0].toUpperCase() : '?'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-full">
                          {customer.nama}
                        </h4>
                        <span className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
                          INV-{String(invoice.nomorInvoice).padStart(4, '0')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {fmtDateShort(invoice.tanggal)} &middot; Status:{' '}
                        <span
                          className={
                            invoice.statusPembayaran === 'DP'
                              ? 'text-amber-600 dark:text-amber-400 font-bold'
                              : 'text-rose-600 dark:text-rose-400 font-bold'
                          }
                        >
                          {invoice.statusPembayaran}
                        </span>
                        {customer.noWA && ` · WA: ${customer.noWA}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 flex-wrap">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] text-rose-500 uppercase font-bold block">
                        Sisa Tagihan
                      </span>
                      <span className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                        {rupiah(sisa)}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        dari {rupiah(total)}
                      </span>
                    </div>

                    {/* Action Buttons for Piutang */}
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleSendReminderWA(row)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold transition-colors cursor-pointer"
                        title="Kirim Pengingat Tagihan via WhatsApp"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Tagih WA</span>
                      </button>

                      <button
                        onClick={() => handleQuickMarkLunas(invoice.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
                        title="Tandai Faktur Ini Lunas Langsung"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Lunas</span>
                      </button>

                      <button
                        onClick={() => {
                          setInvoiceToDelete(row);
                          setShowDeleteModal(true);
                        }}
                        className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-rose-600 dark:hover:bg-rose-600 transition-all cursor-pointer"
                        title={`Hapus Faktur INV-${String(invoice.nomorInvoice).padStart(4, '0')}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          setCurrentInvoiceId(invoice.id);
                          setMobileDetailView(true);
                          setActiveWorkspace('invoice');
                        }}
                        className="p-2 rounded-full bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
                        title="Buka Dokumen Faktur"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal for Piutang */}
      {showDeleteModal && invoiceToDelete && (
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
                  INV-{String(invoiceToDelete.invoice.nomorInvoice).padStart(4, '0')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pelanggan:</span>
                <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[170px]">
                  {invoiceToDelete.customer.nama}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sisa Tagihan:</span>
                <span className="font-bold text-rose-600 dark:text-rose-400">
                  {rupiah(invoiceToDelete.sisa)}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Faktur ini akan dihapus permanen dari sistem beserta data pesanan dan catatan piutangnya.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setInvoiceToDelete(null);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  deleteInvoice(invoiceToDelete.invoice.id);
                  setShowDeleteModal(false);
                  setInvoiceToDelete(null);
                }}
                className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow-xs cursor-pointer"
              >
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
