import React, { useState } from 'react';
import { X, Check, Receipt, Banknote, Building2, QrCode, Calculator } from 'lucide-react';
import { PaymentMethod, PaymentStatus } from '../../types';
import { rupiah } from '../../utils/helpers';
import { usePOS } from '../../context/POSContext';

interface FinalizeOrderModalProps {
  total: number;
  customerName: string;
  customerPhone: string;
  orderName: string;
  itemCount: number;
  onClose: () => void;
  onConfirm: (
    statusPembayaran: PaymentStatus,
    nominalDP: number,
    metodePembayaran?: PaymentMethod,
    uangDiterima?: number
  ) => void;
}

export const FinalizeOrderModal: React.FC<FinalizeOrderModalProps> = ({
  total,
  customerName,
  customerPhone,
  orderName,
  itemCount,
  onClose,
  onConfirm,
}) => {
  const { addToast } = usePOS();
  const [statusPembayaran, setStatusPembayaran] = useState<PaymentStatus>('Lunas');
  const [metodePembayaran, setMetodePembayaran] = useState<PaymentMethod>('Tunai');
  const [nominalDP, setNominalDP] = useState<string>('');
  const [uangDiterima, setUangDiterima] = useState<string>(total.toString());

  const dpNum = parseFloat(nominalDP) || 0;
  const tagihanSaatIni = statusPembayaran === 'Lunas' ? total : statusPembayaran === 'DP' ? dpNum : 0;
  const diterimaNum = parseFloat(uangDiterima) || 0;
  const kembalian =
    metodePembayaran === 'Tunai' && statusPembayaran !== 'Belum Bayar'
      ? Math.max(0, diterimaNum - tagihanSaatIni)
      : 0;
  const kurangBayar =
    metodePembayaran === 'Tunai' && statusPembayaran !== 'Belum Bayar' && diterimaNum > 0 && diterimaNum < tagihanSaatIni
      ? tagihanSaatIni - diterimaNum
      : 0;

  const sisa =
    statusPembayaran === 'DP'
      ? Math.max(0, total - dpNum)
      : statusPembayaran === 'Belum Bayar'
      ? total
      : 0;

  const handleSelectDPPercent = (pct: number) => {
    const val = Math.round((total * pct) / 100);
    setNominalDP(val.toString());
    if (metodePembayaran === 'Tunai') {
      setUangDiterima(val.toString());
    }
  };

  const quickCashOptions = React.useMemo(() => {
    const target = tagihanSaatIni || total;
    if (target <= 0) return [];
    const options = new Set<number>([target]);
    const round50k = Math.ceil(target / 50000) * 50000;
    const round100k = Math.ceil(target / 100000) * 100000;
    if (round50k > target) options.add(round50k);
    if (round100k > target) options.add(round100k);
    options.add(target + 50000);
    return Array.from(options).slice(0, 4);
  }, [tagihanSaatIni, total]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (statusPembayaran === 'DP' && (total <= 0 || dpNum <= 0 || dpNum >= total)) {
      addToast('Nominal DP harus lebih dari Rp 0 dan kurang dari Total Tagihan.', 'error');
      return;
    }
    if (statusPembayaran !== 'Belum Bayar' && metodePembayaran === 'Tunai' && tagihanSaatIni > 0) {
      if (diterimaNum < tagihanSaatIni) {
        addToast(
          `Uang tunai diterima masih kurang ${rupiah(tagihanSaatIni - diterimaNum)} dari tagihan.`,
          'error'
        );
        return;
      }
    }
    const finalDiterima =
      statusPembayaran === 'Belum Bayar'
        ? undefined
        : metodePembayaran === 'Tunai'
        ? Math.max(tagihanSaatIni, diterimaNum)
        : tagihanSaatIni;
    onConfirm(
      statusPembayaran,
      statusPembayaran === 'DP' ? dpNum : 0,
      statusPembayaran !== 'Belum Bayar' ? metodePembayaran : undefined,
      finalDiterima
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Selesaikan & Buat Invoice
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Konfirmasi status & metode pembayaran pelanggan
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto">
          {/* Summary Box */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Pelanggan:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{customerName}</span>
            </div>
            {customerPhone && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>WhatsApp:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{customerPhone}</span>
              </div>
            )}
            {orderName && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Nama Pesanan:</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{orderName}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
              <span>Jumlah Item:</span>
              <span className="font-semibold">{itemCount} item</span>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-slate-200 dark:border-slate-700 font-bold text-sm">
              <span className="text-slate-900 dark:text-white">Total Tagihan:</span>
              <span className="text-blue-600 dark:text-blue-400 tabular-nums text-base">{rupiah(total)}</span>
            </div>
          </div>

          {/* Payment Status Segmented Control */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Status Pembayaran:
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-full">
              {(['Lunas', 'DP', 'Belum Bayar'] as PaymentStatus[]).map((st) => {
                const disabledZeroTotal = total <= 0 && st !== 'Lunas';
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={disabledZeroTotal}
                    onClick={() => {
                      setStatusPembayaran(st);
                      if (st === 'Lunas') {
                        setUangDiterima(total.toString());
                      } else if (st === 'DP') {
                        const existingDP = parseFloat(nominalDP);
                        const nextDP =
                          !isNaN(existingDP) && existingDP > 0 && existingDP < total
                            ? existingDP
                            : Math.max(1, Math.round(total * 0.5));
                        setNominalDP(nextDP.toString());
                        setUangDiterima(nextDP.toString());
                      }
                    }}
                    className={`py-2 text-xs font-semibold rounded-full transition-all ${
                      disabledZeroTotal ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      statusPembayaran === st
                        ? 'bg-blue-600 text-white shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Method Selector (Shown when Lunas or DP) */}
          {statusPembayaran !== 'Belum Bayar' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Metode Pembayaran:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'Tunai', label: 'Tunai', icon: Banknote },
                    { id: 'Transfer Bank', label: 'Transfer', icon: Building2 },
                    { id: 'QRIS', label: 'QRIS', icon: QrCode },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = metodePembayaran === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMetodePembayaran(m.id);
                        if (m.id === 'Tunai') {
                          setUangDiterima(tagihanSaatIni.toString());
                        }
                      }}
                      className={`py-2.5 px-2.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-blue-600 border-blue-600 text-white font-bold shadow-xs'
                          : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* DP Input field if selected */}
          {statusPembayaran === 'DP' && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 space-y-2.5 animate-in fade-in">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-blue-900 dark:text-blue-300">
                  Nominal DP Diterima (Rp):
                </label>
                <div className="flex items-center gap-1">
                  {[30, 50, 70].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleSelectDPPercent(pct)}
                      className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                    >
                      DP {pct}%
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                step="any"
                min="0"
                max={total - 1}
                placeholder="Masukkan nominal DP..."
                value={nominalDP}
                onChange={(e) => {
                  setNominalDP(e.target.value);
                  if (metodePembayaran === 'Tunai') setUangDiterima(e.target.value);
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white font-mono font-bold"
                autoFocus
              />
              <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 font-medium pt-1 border-t border-blue-200/60 dark:border-blue-800/60">
                <span>Sisa Tagihan (Piutang):</span>
                <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">{rupiah(sisa)}</span>
              </div>
            </div>
          )}

          {/* Cash Change (Kembalian) Calculator when Tunai is selected */}
          {statusPembayaran !== 'Belum Bayar' && metodePembayaran === 'Tunai' && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 space-y-2.5 animate-in fade-in">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Uang Tunai Diterima (Rp):</span>
                </label>
                <button
                  type="button"
                  onClick={() => setUangDiterima(tagihanSaatIni.toString())}
                  className="px-2.5 py-0.5 rounded-full bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/60 text-[10px] font-bold text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                >
                  Uang Pas ({rupiah(tagihanSaatIni)})
                </button>
              </div>
              <input
                type="number"
                step="any"
                min="0"
                value={uangDiterima}
                onChange={(e) => setUangDiterima(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white font-mono font-bold"
              />
              {quickCashOptions.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickCashOptions.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setUangDiterima(amt.toString())}
                      className={`px-3 py-1 text-[10px] font-mono font-bold rounded-full border transition-colors cursor-pointer ${
                        diterimaNum === amt
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-300'
                      }`}
                    >
                      {amt === tagihanSaatIni ? 'Uang Pas' : rupiah(amt)}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-blue-200/70 dark:border-blue-800/60 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {kurangBayar > 0 ? 'Kurang Bayar:' : 'Kembalian Pelanggan:'}
                </span>
                <span
                  className={`text-sm font-extrabold font-mono tabular-nums ${
                    kurangBayar > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {kurangBayar > 0 ? `-${rupiah(kurangBayar)}` : rupiah(kembalian)}
                </span>
              </div>
            </div>
          )}

          </div>

          {/* Footer Buttons */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Cetak & Buat Invoice</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
