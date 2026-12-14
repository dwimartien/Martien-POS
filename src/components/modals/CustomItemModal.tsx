import React, { useState, useMemo } from 'react';
import { X, Check, Sparkles, Calculator, Building, List, ListOrdered } from 'lucide-react';
import { CartItem } from '../../types';
import { rupiah, uid, getRecentVendors, handleListTextareaKeyDown } from '../../utils/helpers';
import { usePOS } from '../../context/POSContext';

interface CustomItemModalProps {
  existingItem?: CartItem | null;
  onClose: () => void;
  onSave: (item: CartItem) => void;
}

export const CustomItemModal: React.FC<CustomItemModalProps> = ({
  existingItem,
  onClose,
  onSave,
}) => {
  const { products, orders, settings, addToast } = usePOS();
  const recentVendors = useMemo(
    () => getRecentVendors(products, orders, settings.customVendors),
    [products, orders, settings.customVendors]
  );

  const isEditing = !!existingItem;

  const [nama, setNama] = useState<string>(existingItem?.nama || '');
  const [harga, setHarga] = useState<string>(
    (existingItem?.hargaSaatItu || '').toString()
  );
  const [jumlah, setJumlah] = useState<string>(
    (existingItem?.detail?.jumlah || '1').toString()
  );
  const [namaVendor, setNamaVendor] = useState<string>(
    existingItem?.namaVendorSaatItu || ''
  );
  const [vendorCost, setVendorCost] = useState<string>(
    existingItem?.hargaVendorSaatItu && existingItem.hargaVendorSaatItu > 0
      ? existingItem.hargaVendorSaatItu.toString()
      : ''
  );
  const [showVendorSection, setShowVendorSection] = useState<boolean>(false);
  const [keterangan, setKeterangan] = useState<string>(existingItem?.keterangan || '');

  const parsedHarga = parseFloat(harga);
  const hargaNum = !isNaN(parsedHarga) && parsedHarga > 0 ? parsedHarga : 0;
  const parsedJumlah = parseFloat(jumlah);
  const jumlahNum = !isNaN(parsedJumlah) && parsedJumlah > 0 ? parsedJumlah : 0;
  const subtotal = Math.round(hargaNum * jumlahNum);
  const parsedVendor = parseFloat(vendorCost);
  const vCost = !isNaN(parsedVendor) && parsedVendor > 0 ? parsedVendor : 0;
  const totalModalVendor = Math.round(vCost * jumlahNum);
  const labaBersih = Math.max(0, subtotal - totalModalVendor);

  const handleSave = () => {
    if (!nama.trim()) {
      addToast('Nama item custom wajib diisi.', 'error');
      return;
    }
    if (hargaNum <= 0 || jumlahNum <= 0) {
      addToast('Harga dan jumlah item wajib lebih besar dari 0.', 'error');
      return;
    }

    const item: CartItem = {
      id: existingItem?.id || uid(),
      produkId: null,
      nama: nama.trim(),
      keterangan: keterangan.trim(),
      tipeSatuan: 'custom',
      detail: { jumlah: jumlahNum },
      subtotal,
      hargaSaatItu: hargaNum,
      calcText: jumlahNum > 1 ? `${jumlahNum} × ${rupiah(hargaNum)} (custom)` : `${rupiah(hargaNum)} (custom)`,
      minApplied: false,
      kategoriTipeSaatItu: vCost > 0 || Boolean(namaVendor.trim()) ? 'paket_cetak' : undefined,
      jenisProduksiSaatItu: vCost > 0 || Boolean(namaVendor.trim()) ? 'vendor' : 'sendiri',
      namaVendorSaatItu: vCost > 0 || Boolean(namaVendor.trim()) ? (namaVendor.trim() || undefined) : undefined,
      hargaVendorSaatItu: vCost > 0 ? vCost : null,
      isCombo: false,
      comboComponents: null,
      isCustomItem: true,
    };

    onSave(item);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isEditing ? 'Edit Item Custom' : 'Tambah Item Custom'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Untuk pesanan khusus di luar katalog produk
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

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 flex-1 min-h-0 overflow-y-auto">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Item Custom:
            </label>
            <input
              type="text"
              placeholder="Contoh: Cetak Undangan Hardcover Gold Foil"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Harga Jual Satuan (Rp):
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0"
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Jumlah Pesanan:
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          {/* Toggleable Optional Vendor & HPP Section (Always starts collapsed/off) */}
          {(() => {
            const hasVendorSummary = Boolean(namaVendor.trim()) || vCost > 0;
            return (
              <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showVendorSection}
                  onClick={() => setShowVendorSection((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Building className={`w-3.5 h-3.5 shrink-0 ${showVendorSection ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      Catat Vendor &amp; HPP (Opsional)
                    </span>
                    {!showVendorSection && hasVendorSummary && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800 truncate max-w-[150px]">
                        {[namaVendor.trim(), vCost > 0 ? rupiah(vCost) : ''].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      showVendorSection ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        showVendorSection ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>

                {showVendorSection && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nama Vendor Percetakan (Opsional):
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Contoh: Subur Printing, Snapy, Primagraphia..."
                          value={namaVendor}
                          onChange={(e) => setNamaVendor(e.target.value)}
                          className="w-full px-3 py-1.5 pr-7 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                        />
                        {namaVendor && (
                          <button
                            type="button"
                            onClick={() => setNamaVendor('')}
                            title="Hapus pilihan vendor"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {recentVendors.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {recentVendors.slice(0, 5).map((v) => {
                            const active = namaVendor === v;
                            return (
                              <button
                                type="button"
                                key={v}
                                onClick={() => setNamaVendor(active ? '' : v)}
                                title={active ? 'Klik lagi untuk membatalkan pilihan' : `Pilih ${v}`}
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-medium rounded-full border transition-all cursor-pointer ${
                                  active
                                    ? 'bg-blue-600 border-blue-600 text-white font-bold'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-blue-300'
                                }`}
                              >
                                <span>{v}</span>
                                {active && <X className="w-2.5 h-2.5 opacity-80" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Biaya Vendor / Modal Satuan (Rp, opsional):
                        </label>
                        {hasVendorSummary && (
                          <button
                            type="button"
                            onClick={() => {
                              setNamaVendor('');
                              setVendorCost('');
                            }}
                            className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
                          >
                            Kosongkan
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="0 jika jasa desain murni / diproduksi sendiri"
                        value={vendorCost}
                        onChange={(e) => setVendorCost(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none dark:text-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Keterangan Item (Opsional):
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setKeterangan((prev) => (prev ? prev + '\n• ' : '• '))}
                  className="px-2.5 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <List className="w-3 h-3" />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const lines = keterangan.split('\n');
                    let nextNum = 1;
                    for (let i = lines.length - 1; i >= 0; i--) {
                      const m = lines[i].match(/^(\d+)\.\s/);
                      if (m) {
                        nextNum = parseInt(m[1], 10) + 1;
                        break;
                      }
                    }
                    setKeterangan((prev) => (prev ? `${prev}\n${nextNum}. ` : `${nextNum}. `));
                  }}
                  className="px-2.5 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <ListOrdered className="w-3 h-3" />
                  <span>1. 2. 3.</span>
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="Contoh: Termasuk tali pita, plastik opp, dan stiker segel..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              onKeyDown={(e) => handleListTextareaKeyDown(e, keterangan, setKeterangan)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* Subtotal & Profit Preview */}
          <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-950 dark:text-blue-100 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Tagihan Klien (Invoice)
              </span>
              <span className="text-base font-bold tabular-nums text-blue-700 dark:text-blue-300">
                {rupiah(subtotal)}
              </span>
            </div>

            <div className="pt-2 border-t border-blue-200/80 dark:border-blue-800 space-y-1">
              {totalModalVendor > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Modal Vendor ({namaVendor || 'Vendor Cetak'}):</span>
                  <span className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    -{rupiah(totalModalVendor)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Estimasi Laba Bersih Freelancer:
                </span>
                <span className="font-mono text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {rupiah(labaBersih)}
                  {subtotal > 0 && (
                    <span className="text-xs font-semibold ml-1">
                      ({Math.round((labaBersih / subtotal) * 100)}%)
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!nama.trim() || subtotal <= 0}
            className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-sm transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isEditing ? 'Simpan Perubahan' : 'Tambah ke Pesanan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
