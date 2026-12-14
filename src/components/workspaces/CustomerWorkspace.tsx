import React, { useState, useMemo } from 'react';
import { Users, Search, Phone, Calendar, ArrowRight, X, Receipt, Trash2, AlertCircle } from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { CustomerSummary, Order } from '../../types';
import { fmtDate, fmtDateShort, rupiah } from '../../utils/helpers';

export const CustomerWorkspace: React.FC = () => {
  const { customers, invoices, setCurrentInvoiceId, setActiveWorkspace, setMobileDetailView, deleteOrder } = usePOS();
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSummary | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.nama.toLowerCase().includes(q) || (c.noWA && c.noWA.includes(q))
    );
  }, [customers, search]);

  const activeCustomerOrders = useMemo(() => {
    if (!selectedCustomer) return [];
    const current = customers.find((c) =>
      selectedCustomer.noWA ? c.noWA === selectedCustomer.noWA : c.nama.toLowerCase() === selectedCustomer.nama.toLowerCase()
    );
    return current ? current.orders : [];
  }, [customers, selectedCustomer]);

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Data & Riwayat Pelanggan</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daftar pelanggan terorganisasi otomatis berdasarkan riwayat nomor WhatsApp dan nama
          </p>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Cari nama atau nomor WhatsApp pelanggan..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-full focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white shadow-xs"
        />
      </div>

      {/* Customers List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Users className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 stroke-[1.5]" />
            <p className="text-sm font-semibold">Belum Ada Pelanggan</p>
            <p className="text-xs text-slate-400">Data pelanggan akan otomatis terhimpun saat transaksi dibuat.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredCustomers.map((cust, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedCustomer(cust)}
                className="p-4 flex items-center justify-between gap-3 sm:gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 text-sm">
                    {cust.nama ? cust.nama.trim()[0].toUpperCase() : '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {cust.nama}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-mono mt-0.5 break-words">
                      {cust.noWA ? `WA: ${cust.noWA}` : 'Tanpa nomor WhatsApp'} &middot; {cust.totalOrder}× transaksi &middot; terakhir {fmtDateShort(cust.lastTanggal)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Belanja</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {rupiah(cust.totalOmzet)}
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Customer Order History Drilldown Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {selectedCustomer.nama}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                  WA: {selectedCustomer.noWA || '-'} &middot; {activeCustomerOrders.length} riwayat transaksi
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedCustomer.noWA && (
                  <button
                    onClick={() => {
                      const phone = selectedCustomer.noWA.replace(/[^0-9]/g, '').replace(/^0/, '62');
                      const a = document.createElement('a');
                      a.href = `https://wa.me/${phone}`;
                      a.target = '_blank';
                      a.rel = 'noopener noreferrer';
                      a.click();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold cursor-pointer"
                    title="Hubungi Pelanggan via WhatsApp"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Chat WA</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto text-xs">
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex justify-between items-center gap-2">
                <span className="text-blue-900 dark:text-blue-200 font-semibold">Total Nilai Pembelian:</span>
                <span className="text-base font-extrabold text-blue-700 dark:text-blue-300 tabular-nums shrink-0">
                  {rupiah(selectedCustomer.totalOmzet)}
                </span>
              </div>

              <div>
                <span className="font-bold text-slate-700 dark:text-slate-300 block mb-2">
                  Riwayat Seluruh Pesanan:
                </span>
                {activeCustomerOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">Belum ada pesanan tersisa.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {activeCustomerOrders.map((o) => {
                      const inv = invoices.find(
                        (i) => i.orderId === o.id || (i.isMerged && i.orderIds?.includes(o.id))
                      );
                      return (
                        <div
                          key={o.id}
                          className="p-3 flex flex-wrap items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {o.namaPesanan ? `${o.namaPesanan} · ` : ''}
                              {o.items.length} item
                            </p>
                            <p className="text-slate-500 text-[11px] mt-0.5 font-mono">
                              {fmtDateShort(o.tanggal)} &middot; {o.statusPesanan === 'Selesai' || o.statusPesanan === ('Diambil/Dikirim' as any) ? 'Selesai' : 'Proses'} &middot;{' '}
                              <span
                                className={
                                  o.statusPembayaran === 'Lunas'
                                    ? 'text-emerald-600 font-semibold'
                                    : 'text-amber-600 font-semibold'
                                }
                              >
                                {o.statusPembayaran}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {rupiah(o.total)}
                            </span>
                            {inv && (
                              <button
                                onClick={() => {
                                  setSelectedCustomer(null);
                                  setCurrentInvoiceId(inv.id);
                                  setMobileDetailView(true);
                                  setActiveWorkspace('invoice');
                                }}
                                className="p-2 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 cursor-pointer"
                                title="Buka Faktur Resmi"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => setOrderToDelete(o)}
                              className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-rose-600 dark:hover:bg-rose-600 transition-colors cursor-pointer"
                              title="Hapus Pesanan / Faktur Ini"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-800/50 shrink-0">
              <button
                onClick={() => setSelectedCustomer(null)}
                className="px-5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Order Confirmation Modal */}
      {orderToDelete && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center gap-2.5 text-rose-600">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Hapus Pesanan Ini?
                </h3>
                <p className="text-[11px] text-slate-500">Tindakan ini tidak dapat dibatalkan</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Pesanan <strong>{orderToDelete.namaPesanan || 'Tanpa Nama'}</strong> senilai <strong>{rupiah(orderToDelete.total)}</strong> beserta fakturnya akan dihapus permanen.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setOrderToDelete(null)}
                className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  deleteOrder(orderToDelete.id);
                  setOrderToDelete(null);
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
