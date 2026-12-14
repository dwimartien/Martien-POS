import React, { useState } from 'react';
import { X, Check, Percent } from 'lucide-react';
import { Diskon } from '../../types';

interface DiskonModalProps {
  currentDiskon: Diskon;
  onClose: () => void;
  onSave: (diskon: Diskon) => void;
}

export const DiskonModal: React.FC<DiskonModalProps> = ({ currentDiskon, onClose, onSave }) => {
  const [tipe, setTipe] = useState<'nominal' | 'persen'>(currentDiskon.tipe);
  const [nilai, setNilai] = useState<string>((currentDiskon.nilai || '').toString());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = parseFloat(nilai) || 0;
    const clamped =
      tipe === 'persen' ? Math.min(100, Math.max(0, raw)) : Math.max(0, Math.round(raw));
    onSave({ tipe, nilai: clamped });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Percent className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Atur Diskon Pesanan</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Jenis Diskon:
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-full">
              <button
                type="button"
                onClick={() => setTipe('nominal')}
                className={`py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  tipe === 'nominal'
                    ? 'bg-blue-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Nominal (Rp)
              </button>
              <button
                type="button"
                onClick={() => setTipe('persen')}
                className={`py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  tipe === 'persen'
                    ? 'bg-blue-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Persen (%)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nilai Diskon {tipe === 'persen' ? '(0 - 100%)' : '(Rp)'}:
            </label>
            <input
              type="number"
              min="0"
              max={tipe === 'persen' ? 100 : undefined}
              step="any"
              placeholder="0"
              value={nilai}
              onChange={(e) => setNilai(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
              autoFocus
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex items-center gap-1 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Terapkan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
