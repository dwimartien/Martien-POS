import React, { useState } from 'react';
import { X, Check, PlusCircle } from 'lucide-react';
import { usePOS } from '../../context/POSContext';

interface BiayaTambahanModalProps {
  onClose: () => void;
  onAdd: (nama: string, nominal: number) => void;
}

export const BiayaTambahanModal: React.FC<BiayaTambahanModalProps> = ({ onClose, onAdd }) => {
  const { addToast } = usePOS();
  const [nama, setNama] = useState('');
  const [nominal, setNominal] = useState('');

  const quickPresets = ['Laminasi Dingin / Glossy', 'Finishing Mata Ayam', 'Ongkir Ekspedisi / Kurir', 'Jasa Pasang / Instalasi'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(nominal) || 0;
    if (!nama.trim() || num <= 0) {
      addToast('Mohon isi nama biaya dan nominal dengan benar.', 'error');
      return;
    }
    onAdd(nama.trim(), num);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tambah Biaya Tambahan</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Biaya
            </label>
            <input
              type="text"
              placeholder="Contoh: Biaya Laminasi Glossy"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              autoFocus
            />
          </div>

          <div>
            <span className="block text-[11px] text-slate-500 mb-1">Preset Cepat:</span>
            <div className="flex flex-wrap gap-1">
              {quickPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNama(preset)}
                  className="px-2.5 py-1 text-[10px] font-medium bg-slate-100 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-full transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nominal (Rp)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="0"
              value={nominal}
              onChange={(e) => setNominal(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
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
              <span>Tambah</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
