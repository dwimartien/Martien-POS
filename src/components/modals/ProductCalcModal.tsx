import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, Calculator, List, ListOrdered, AlertTriangle, Sparkles, Building } from 'lucide-react';
import { CartItem, Product } from '../../types';
import { calcSubtotalForType, rupiah, jasaPriceSummary, uid, UNIT_LABEL, getRecentVendors, handleListTextareaKeyDown } from '../../utils/helpers';
import { usePOS } from '../../context/POSContext';

interface ProductCalcModalProps {
  product: Product;
  existingItem?: CartItem | null;
  onClose: () => void;
  onSave: (item: CartItem) => void;
}

export const ProductCalcModal: React.FC<ProductCalcModalProps> = ({
  product,
  existingItem,
  onClose,
  onSave,
}) => {
  const { products, orders, settings, saveProduct, addToast } = usePOS();
  const recentVendors = useMemo(
    () => getRecentVendors(products, orders, settings.customVendors),
    [products, orders, settings.customVendors]
  );
  const [updateMasterCatalog, setUpdateMasterCatalog] = useState(false);

  const isEditing = !!existingItem;
  const isJasa = product.tipeSatuan === 'jasa';
  const isCustom = product.tipeSatuan === 'custom';

  // Dimension inputs
  const [panjang, setPanjang] = useState<string>(existingItem?.detail?.panjang?.toString() || '');
  const [lebar, setLebar] = useState<string>(existingItem?.detail?.lebar?.toString() || '');
  const [panjangCm, setPanjangCm] = useState<string>(existingItem?.detail?.panjangCm?.toString() || '');
  const [lebarCm, setLebarCm] = useState<string>(existingItem?.detail?.lebarCm?.toString() || '');
  const [jumlah, setJumlah] = useState<string>(
    (existingItem?.detail?.jumlah || existingItem?.detail?.jumlahLembar || '1').toString()
  );
  const [hargaManual, setHargaManual] = useState<string>(
    existingItem?.hargaSaatItu !== null && existingItem?.hargaSaatItu !== undefined
      ? existingItem.hargaSaatItu.toString()
      : (product.harga ?? 0).toString()
  );
  const [vendorManual, setVendorManual] = useState<string>(() => {
    if (existingItem) {
      return existingItem.hargaVendorSaatItu !== null &&
        existingItem.hargaVendorSaatItu !== undefined &&
        existingItem.hargaVendorSaatItu > 0
        ? existingItem.hargaVendorSaatItu.toString()
        : '';
    }
    return product.hargaVendor && product.hargaVendor > 0 ? product.hargaVendor.toString() : '';
  });
  const [namaVendor, setNamaVendor] = useState<string>(
    existingItem ? existingItem.namaVendorSaatItu || '' : product.namaVendor || ''
  );
  const [showVendorSection, setShowVendorSection] = useState<boolean>(false);

  // Jasa specific
  const varianList = product.varianList || [];
  const [selectedVarianId, setSelectedVarianId] = useState<string>(
    varianList.find((v) => v.nama === existingItem?.detail?.varianNama)?.id || varianList[0]?.id || ''
  );
  const selectedVarian = varianList.find((v) => v.id === selectedVarianId);
  const [selectedPaketId, setSelectedPaketId] = useState<string>(
    selectedVarian?.paketList?.find((p) => p.nama === existingItem?.detail?.paketNama)?.id ||
      selectedVarian?.paketList?.[0]?.id ||
      ''
  );

  // Roll-width rounding override (undefined = auto, 0 = disabled, >0 = specific roll width in m)
  const [rollWidthOverride, setRollWidthOverride] = useState<number | undefined>(() => {
    if (existingItem?.detail?.rollRoundingDisabled) return 0;
    if (typeof existingItem?.detail?.appliedRollWidth === 'number') {
      return existingItem.detail.appliedRollWidth;
    }
    return undefined;
  });

  // Keterangan note
  const [keterangan, setKeterangan] = useState<string>(existingItem?.keterangan || '');

  // Live preview calculation
  const [calcResult, setCalcResult] = useState<{
    subtotal: number;
    calcText: string;
    minApplied: boolean;
    detail: Record<string, any>;
  }>({
    subtotal: 0,
    calcText: '',
    minApplied: false,
    detail: {},
  });

  useEffect(() => {
    if (isJasa) {
      const paket = selectedVarian?.paketList?.find((p) => p.id === selectedPaketId);
      const parsedQty = parseFloat(jumlah);
      const qty = !isNaN(parsedQty) && parsedQty > 0 ? parsedQty : 0;
      const subtotal = paket && qty > 0 ? Math.round(paket.harga * qty) : 0;
      setCalcResult({
        subtotal,
        calcText: paket
          ? `${selectedVarian?.nama} — ${paket.nama}${qty > 1 ? ` × ${qty}` : ''} @ ${rupiah(paket.harga)}`
          : '',
        minApplied: false,
        detail: {
          varianNama: selectedVarian?.nama || '',
          paketNama: paket?.nama || '',
          jumlah: qty,
        },
      });
      return;
    }

    const parsedHarga = parseFloat(hargaManual);
    const effectiveHarga =
      !isNaN(parsedHarga) && hargaManual.trim() !== '' ? Math.max(0, parsedHarga) : product.harga;
    const effectiveProduct = { ...product, harga: effectiveHarga };
    const { subtotal, detail, calcText, minApplied } = calcSubtotalForType(effectiveProduct, {
      panjang,
      lebar,
      panjangCm,
      lebarCm,
      jumlah,
      hargaManual,
      vendorManual,
      rollWidthOverride,
    });

    setCalcResult({ subtotal, detail, calcText, minApplied });
  }, [
    product,
    panjang,
    lebar,
    panjangCm,
    lebarCm,
    jumlah,
    hargaManual,
    vendorManual,
    rollWidthOverride,
    selectedVarian,
    selectedPaketId,
    isJasa,
  ]);

  const handleInsertBullet = () => {
    setKeterangan((prev) => (prev ? prev + '\n• ' : '• '));
  };

  const handleInsertNumber = () => {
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
  };

  const finishingPresets = useMemo(() => {
    if (product.tipeSatuan === 'm2') {
      return [
        'Mata Ayam 4 Sudut',
        'Mata Ayam Keliling per 1m',
        'Lipat Pas / Press Pinggir',
        'Slongsong Kayu/Bambu',
        'Lebih Bahan Putih 5cm',
      ];
    }
    if (product.tipeSatuan === 'm1' || product.tipeSatuan === 'cm') {
      return [
        'Cutting Kiss-Cut (Setengah Putus)',
        'Cutting Die-Cut (Putus)',
        'Laminasi Glossy',
        'Laminasi Doff',
        'Tanpa Cutting (Lembaran)',
      ];
    }
    if (product.tipeSatuan === 'lembar' || product.tipeSatuan === 'unit') {
      return [
        'Laminasi Glossy',
        'Laminasi Doff',
        'Potong Pas Ukuran',
        'Cutting Sticker Kiss-Cut',
        'Sudut Rounded (Tumpul)',
      ];
    }
    return ['File Siap Cetak', 'Bantu Setting Layout', 'Urgent / Ditunggu'];
  }, [product.tipeSatuan]);

  const handleAppendFinishing = (preset: string) => {
    setKeterangan((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return preset;
      if (trimmed.toLowerCase().includes(preset.toLowerCase())) return prev;
      return `${trimmed}, ${preset}`;
    });
  };

  const handleSave = () => {
    if (calcResult.subtotal <= 0) {
      addToast('Mohon masukkan ukuran, harga, atau jumlah yang valid.', 'error');
      return;
    }

    const parsedVendor = vendorManual.trim() === '' ? 0 : parseFloat(vendorManual);
    const effectiveVendorRate = !isNaN(parsedVendor) ? Math.max(0, parsedVendor) : 0;

    const isVendorItem = isJasa
      ? false
      : effectiveVendorRate > 0 || Boolean(namaVendor.trim());

    // Update master catalog if requested by the user
    const parsedHarga = parseFloat(hargaManual);
    if (updateMasterCatalog && !isNaN(parsedHarga) && parsedHarga > 0 && !isJasa) {
      saveProduct({
        ...product,
        harga: parsedHarga,
        jenisProduksi: isVendorItem ? 'vendor' : 'sendiri',
        hargaVendor: effectiveVendorRate,
        namaVendor: isVendorItem ? (namaVendor.trim() || undefined) : undefined,
      });
    }

    const item: CartItem = {
      id: existingItem?.id || uid(),
      produkId: product.id,
      nama: product.nama,
      keterangan: keterangan.trim(),
      tipeSatuan: product.tipeSatuan,
      detail: calcResult.detail,
      subtotal: calcResult.subtotal,
      hargaSaatItu: isCustom
        ? Math.max(0, parsedHarga || 0)
        : isJasa
        ? selectedVarian?.paketList?.find((p) => p.id === selectedPaketId)?.harga || 0
        : !isNaN(parsedHarga) && hargaManual.trim() !== ''
        ? Math.max(0, parsedHarga)
        : product.harga,
      calcText: calcResult.calcText,
      minApplied: calcResult.minApplied,
      kategoriTipeSaatItu: isJasa ? 'jasa_desain' : product.kategoriTipe || (isVendorItem ? 'paket_cetak' : 'jasa_desain'),
      jenisProduksiSaatItu: isVendorItem ? 'vendor' : 'sendiri',
      namaVendorSaatItu: isVendorItem ? (namaVendor.trim() || undefined) : undefined,
      hargaVendorSaatItu: !isJasa && effectiveVendorRate > 0 ? effectiveVendorRate : null,
      isCombo: false,
      comboComponents: null,
      isCustomItem: false,
    };

    onSave(item);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {product.nama}
            </h3>
            <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-0.5 truncate">
              {UNIT_LABEL[product.tipeSatuan]} &middot; {jasaPriceSummary(product)}
              {product.hargaMinimum ? ` (Min. ${rupiah(product.hargaMinimum)})` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Form */}
        <div className="p-4 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto">
          {/* Dimension Fields Based on Unit Type */}
          {product.tipeSatuan === 'm2' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Panjang (meter)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Contoh: 3"
                    value={panjang}
                    onChange={(e) => setPanjang(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lebar (meter)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Contoh: 1.5"
                    value={lebar}
                    onChange={(e) => setLebar(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah (Pcs)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    placeholder="1"
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                  />
                </div>
              </div>

              {product.enableRollRounding && (product.rollWidths?.length || 0) > 0 && (() => {
                const sortedWidths = Array.from(
                  new Set((product.rollWidths || []).filter((w) => Number.isFinite(w) && w > 0))
                ).sort((a, b) => a - b);
                const pNum = parseFloat(panjang) || 0;
                const lNum = parseFloat(lebar) || 0;
                const maxRoll = sortedWidths[sortedWidths.length - 1] || 0;
                const isOversized = pNum > 0 && lNum > 0 && Math.min(pNum, lNum) > maxRoll;
                const isRounded = Boolean(calcResult.detail?.billedPanjang && calcResult.detail?.billedLebar);

                return (
                  <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-blue-900 dark:text-blue-200">
                        Pembulatan Lebar Bahan Roll
                      </span>
                      {calcResult.detail?.appliedRollWidth && (
                        <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300">
                          Roll terpakai: {calcResult.detail.appliedRollWidth}m
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRollWidthOverride(undefined)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          rollWidthOverride === undefined
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                        }`}
                      >
                        Otomatis
                      </button>
                      {sortedWidths.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setRollWidthOverride(w)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer tabular-nums ${
                            rollWidthOverride === w
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                          }`}
                        >
                          {w}m
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setRollWidthOverride(0)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          rollWidthOverride === 0
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                        }`}
                      >
                        Tanpa Pembulatan
                      </button>
                    </div>

                    {isRounded ? (
                      <p className="text-[11px] text-blue-800 dark:text-blue-300 font-medium">
                        Potong jadi <strong>{pNum}m × {lNum}m</strong> — ditagihkan bahan roll{' '}
                        <strong>
                          {calcResult.detail.billedPanjang}m × {calcResult.detail.billedLebar}m
                        </strong>
                        .
                      </p>
                    ) : isOversized && rollWidthOverride === undefined ? (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                        Ukuran sisi terpendek melebihi lebar roll maksimal ({maxRoll}m), dihitung sesuai ukuran asli (tanpa pembulatan).
                      </p>
                    ) : rollWidthOverride === 0 ? (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Pembulatan bahan dinonaktifkan untuk pesanan ini.
                      </p>
                    ) : null}
                  </div>
                );
              })()}
            </div>
          )}

          {product.tipeSatuan === 'm1' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Panjang (meter lari)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Contoh: 5"
                  value={panjang}
                  onChange={(e) => setPanjang(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jumlah (Pcs / Roll)
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  placeholder="1"
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                />
              </div>
            </div>
          )}

          {product.tipeSatuan === 'cm' && (
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Panjang (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="Contoh: 15"
                    value={panjangCm}
                    onChange={(e) => setPanjangCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lebar (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="Contoh: 8"
                    value={lebarCm}
                    onChange={(e) => setLebarCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah (Pcs)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    placeholder="1"
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white font-mono"
                  />
                </div>
              </div>
          )}

          {(product.tipeSatuan === 'lembar' || product.tipeSatuan === 'unit') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Jumlah {product.tipeSatuan === 'lembar' ? 'Lembar Cetak' : 'Unit/Pcs'}
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                autoFocus
              />
            </div>
          )}

          {isCustom && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Harga Jual Satuan (Rp)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={hargaManual}
                  onChange={(e) => setHargaManual(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jumlah Pesanan
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                />
              </div>
            </div>
          )}

          {isJasa && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Varian Jasa
                </label>
                <select
                  value={selectedVarianId}
                  onChange={(e) => {
                    setSelectedVarianId(e.target.value);
                    const v = varianList.find((item) => item.id === e.target.value);
                    if (v && v.paketList && v.paketList.length > 0) {
                      setSelectedPaketId(v.paketList[0].id);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                >
                  {varianList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Paket Pilihan
                </label>
                <select
                  value={selectedPaketId}
                  onChange={(e) => setSelectedPaketId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                >
                  {selectedVarian?.paketList?.map((pk) => (
                    <option key={pk.id} value={pk.id}>
                      {pk.nama} — {rupiah(pk.harga)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jumlah Pesanan
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                />
              </div>
            </div>
          )}

          {/* Price & Master Catalog Quick Edit (for non-jasa items) */}
          {!isJasa && !isCustom && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  Tarif Jual Satuan ({UNIT_LABEL[product.tipeSatuan]})
                </span>
                <span className="text-[10px] text-slate-400">
                  Tarif Awal: {rupiah(product.harga)}
                </span>
              </div>

              <div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={hargaManual}
                  onChange={(e) => setHargaManual(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono font-bold"
                />
              </div>

              <label className="flex items-center gap-2 pt-0.5 text-[11px] text-blue-700 dark:text-blue-400 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={updateMasterCatalog}
                  onChange={(e) => setUpdateMasterCatalog(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
                <span>Simpan perubahan harga ini secara permanen ke katalog master</span>
              </label>
            </div>
          )}

          {/* Keterangan Note with Finishing Presets & Bullet/Number Buttons */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Keterangan / Spesifikasi (Opsional)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleInsertBullet}
                  className="px-2.5 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <List className="w-3 h-3" />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  onClick={handleInsertNumber}
                  className="px-2.5 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <ListOrdered className="w-3 h-3" />
                  <span>1. 2. 3.</span>
                </button>
              </div>
            </div>

            {finishingPresets.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {finishingPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleAppendFinishing(preset)}
                    className="px-2.5 py-1 text-[10px] font-medium bg-blue-50/70 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 rounded-full transition-colors cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={3}
              placeholder="Contoh: Mata ayam tiap sudut 4 biji, finishing lipat press..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              onKeyDown={(e) => handleListTextareaKeyDown(e, keterangan, setKeterangan)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* Toggleable Optional Vendor & HPP Recording (Always starts collapsed/off) */}
          {!isJasa && (() => {
            const vendorRateVal = parseFloat(vendorManual) || 0;
            const hasVendorSummary = Boolean(namaVendor.trim()) || vendorRateVal > 0;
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
                        {[namaVendor.trim(), vendorRateVal > 0 ? rupiah(vendorRateVal) : ''].filter(Boolean).join(' · ')}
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Nama Vendor (Opsional):
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Ketik atau pilih di bawah..."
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
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Modal Vendor / HPP (Rp):
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={vendorManual}
                          onChange={(e) => setVendorManual(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white font-mono"
                          placeholder="0 jika internal"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {recentVendors.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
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
                      ) : (
                        <span />
                      )}

                      {hasVendorSummary && (
                        <button
                          type="button"
                          onClick={() => {
                            setNamaVendor('');
                            setVendorManual('');
                          }}
                          className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer ml-auto"
                        >
                          Kosongkan
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Real-time Subtotal Breakdown & Profit */}
          <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-950 dark:text-blue-100 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Tagihan Klien (Invoice)
              </span>
              <span className="text-base font-bold tabular-nums text-blue-700 dark:text-blue-300">
                {rupiah(calcResult.subtotal)}
              </span>
            </div>
            {calcResult.calcText && (
              <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80 leading-relaxed font-mono">
                {calcResult.calcText}
              </p>
            )}
            {calcResult.minApplied && (
              <div className="flex items-center gap-1.5 pt-1 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Hasil hitung di bawah minimum ({rupiah(product.hargaMinimum)}), minimum diberlakukan.</span>
              </div>
            )}

            {/* Profit margin estimation */}
            {(() => {
              const parsedV = vendorManual.trim() === '' ? 0 : parseFloat(vendorManual);
              const hv = !isNaN(parsedV) ? Math.max(0, parsedV) : 0;
              const qtyVal = Math.max(0, parseFloat(jumlah) || 0);
              let totalModalVendor = 0;
              if (hv > 0) {
                if (product.tipeSatuan === 'm2') {
                  const billedP = calcResult.detail?.billedPanjang ?? (parseFloat(panjang) || 0);
                  const billedL = calcResult.detail?.billedLebar ?? (parseFloat(lebar) || 0);
                  totalModalVendor = billedP * billedL * qtyVal * hv;
                }
                else if (product.tipeSatuan === 'm1') totalModalVendor = (parseFloat(panjang) || 0) * qtyVal * hv;
                else if (product.tipeSatuan === 'cm') totalModalVendor = (parseFloat(panjangCm) || 0) * (parseFloat(lebarCm) || 0) * qtyVal * hv;
                else totalModalVendor = qtyVal * hv;
              }
              const labaBersih = isJasa ? calcResult.subtotal : Math.max(0, calcResult.subtotal - totalModalVendor);

              return (
                <div className="pt-2 border-t border-blue-200 dark:border-blue-900/60 space-y-1">
                  {totalModalVendor > 0 && (
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span>Estimasi Modal Vendor ({namaVendor || 'Vendor Cetak'}):</span>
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
                      {calcResult.subtotal > 0 && (
                        <span className="text-xs font-semibold ml-1">
                          ({Math.round((labaBersih / calcResult.subtotal) * 100)}%)
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              );
            })()}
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
            className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-sm transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isEditing ? 'Simpan Perubahan' : 'Tambah ke Pesanan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
