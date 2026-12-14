import React, { useState } from 'react';
import { X, Check, FileText } from 'lucide-react';
import { rupiah, toLocalDateInputValue } from '../../utils/helpers';

interface FinalizeQuotationModalProps {
  total: number;
  customerName: string;
  customerPhone: string;
  orderName: string;
  itemCount: number;
  onClose: () => void;
  onConfirm: (berlakuHingga?: string) => void;
}

export const FinalizeQuotationModal: React.FC<FinalizeQuotationModalProps> = ({
  total,
  customerName,
  customerPhone,
  orderName,
  itemCount,
  onClose,
  onConfirm,
}) => {
  // Default to 14 days from today
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 14);
  const [berlakuHingga, setBerlakuHingga] = useState<string>(
    toLocalDateInputValue(defaultDate)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(berlakuHingga);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Buat Surat Penawaran (Quotation)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Dokumen estimasi biaya resmi untuk calon klien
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
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Ditujukan kepada:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{customerName}</span>
            </div>
            {customerPhone && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Kontak:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{customerPhone}</span>
              </div>
            )}
            {orderName && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Perihal Proyek:</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{orderName}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
              <span>Total Item:</span>
              <span className="font-semibold">{itemCount} item penawaran</span>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-slate-200 dark:border-slate-700 font-bold text-sm">
              <span className="text-slate-900 dark:text-white">Total Estimasi:</span>
              <span className="text-blue-600 dark:text-blue-400 tabular-nums text-base">{rupiah(total)}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Masa Berlaku Penawaran (Hingga):
            </label>
            <input
              type="date"
              value={berlakuHingga}
              onChange={(e) => setBerlakuHingga(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Setelah disetujui klien, quotation dapat langsung dikonversi menjadi invoice hanya dalam 1 klik.
            </p>
          </div>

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
              <span>Buat Quotation Resmi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
