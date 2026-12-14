import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Check,
  Plus,
  Trash2,
  Layers,
  Calculator,
  List,
  ListOrdered,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { CartItem, ComboComponent, Product, UnitType } from '../../types';
import {
  rupiah,
  uid,
  UNIT_LABEL,
  jasaPriceSummary,
  getProductStartingPrice,
  handleListTextareaKeyDown,
  computeRollRoundedDimensions,
} from '../../utils/helpers';

interface ComboProductModalProps {
  products: Product[];
  existingItem?: CartItem | null;
  initialProducts?: Product[];
  onClose: () => void;
  onSave: (item: CartItem) => void;
}

interface ComboSlot {
  slotId: string;
  product: Product;
  customHarga: string;
  customVendor: string;
  panjang: string;
  lebar: string;
  panjangCm: string;
  lebarCm: string;
  jumlah: string;
  varianId: string;
  paketId: string;
}

function normalizeUnit(u: any): UnitType {
  const lower = String(u || 'unit').trim().toLowerCase();
  if (lower === 'm2' || lower === 'm²') return 'm2';
  if (lower === 'm1' || lower === 'meter') return 'm1';
  if (lower === 'cm' || lower === 'cm2' || lower === 'cm²') return 'cm';
  if (lower === 'lembar') return 'lembar';
  if (lower === 'custom') return 'custom';
  if (lower === 'jasa') return 'jasa';
  return 'unit';
}

function slotNeedsDimensions(unit: UnitType): boolean {
  return unit === 'm2' || unit === 'm1' || unit === 'cm';
}

export const ComboProductModal: React.FC<ComboProductModalProps> = ({
  products,
  existingItem,
  initialProducts,
  onClose,
  onSave,
}) => {
  const isEditing = !!existingItem;

  const [slots, setSlots] = useState<ComboSlot[]>(() => {
    if (existingItem && existingItem.isCombo && existingItem.comboComponents?.length) {
      return existingItem.comboComponents.map((c) => {
        const matched = products.find((p) => p.id === c.produkId);
        const unit = normalizeUnit(matched?.tipeSatuan || c.tipeSatuan);
        const product: Product = matched
          ? { ...matched, tipeSatuan: unit }
          : {
              id: c.produkId || uid(),
              nama: c.nama,
              tipeSatuan: unit,
              harga: c.harga || 0,
              hargaMinimum: c.hargaMinimum || 0,
              kategoriTampilan: 'Umum',
              jenisProduksi: c.jenisProduksi || 'sendiri',
              namaVendor: c.namaVendor,
              hargaVendor: c.hargaVendor || 0,
            };

        const d = c.detail || existingItem.detail || {};
        const firstVarian = product.varianList?.[0];
        const matchedVarian =
          product.varianList?.find((v) => v.nama === c.varianNama) || firstVarian;
        const matchedPaket =
          matchedVarian?.paketList?.find((pk) => pk.nama === c.paketNama) ||
          matchedVarian?.paketList?.[0];

        return {
          slotId: uid(),
          product,
          customHarga: String(c.harga ?? matchedPaket?.harga ?? product.harga ?? 0),
          customVendor: String(c.hargaVendor ?? product.hargaVendor ?? 0),
          panjang: d.panjang !== undefined ? String(d.panjang) : '',
          lebar: d.lebar !== undefined ? String(d.lebar) : '',
          panjangCm: d.panjangCm !== undefined ? String(d.panjangCm) : '',
          lebarCm: d.lebarCm !== undefined ? String(d.lebarCm) : '',
          jumlah: String(d.jumlah ?? d.jumlahLembar ?? '1'),
          varianId: matchedVarian?.id || '',
          paketId: matchedPaket?.id || '',
        };
      });
    }
    if (initialProducts && initialProducts.length > 0) {
      return initialProducts.map((product) => {
        const unit = normalizeUnit(product.tipeSatuan);
        const firstVarian = product.varianList?.[0];
        const firstPaket = firstVarian?.paketList?.[0];
        const initialPrice =
          unit === 'jasa'
            ? firstPaket?.harga || getProductStartingPrice(product)
            : product.harga || 0;
        return {
          slotId: uid(),
          product: { ...product, tipeSatuan: unit },
          customHarga: String(initialPrice),
          customVendor: String(product.hargaVendor || 0),
          panjang: '',
          lebar: '',
          panjangCm: '',
          lebarCm: '',
          jumlah: '1',
          varianId: firstVarian?.id || '',
          paketId: firstPaket?.id || '',
        };
      });
    }
    return [];
  });

  // Shared Dimensions (when all components share a dimensional/same unit and per-component mode is off)
  const [sharedPanjang, setSharedPanjang] = useState<string>(
    existingItem?.detail?.panjang !== undefined ? String(existingItem.detail.panjang) : ''
  );
  const [sharedLebar, setSharedLebar] = useState<string>(
    existingItem?.detail?.lebar !== undefined ? String(existingItem.detail.lebar) : ''
  );
  const [sharedPanjangCm, setSharedPanjangCm] = useState<string>(
    existingItem?.detail?.panjangCm !== undefined ? String(existingItem.detail.panjangCm) : ''
  );
  const [sharedLebarCm, setSharedLebarCm] = useState<string>(
    existingItem?.detail?.lebarCm !== undefined ? String(existingItem.detail.lebarCm) : ''
  );
  const [sharedJumlah, setSharedJumlah] = useState<string>(
    String(existingItem?.detail?.jumlah || existingItem?.detail?.jumlahLembar || '1')
  );

  // Detect if all slots share the exact same unit (excluding custom/jasa)
  const distinctUnits = useMemo(() => {
    const s = new Set<UnitType>();
    slots.forEach((sl) => s.add(normalizeUnit(sl.product.tipeSatuan)));
    return Array.from(s);
  }, [slots]);

  const sharedUnit: UnitType | null =
    distinctUnits.length === 1 &&
    ['m2', 'm1', 'cm', 'lembar', 'unit'].includes(distinctUnits[0])
      ? distinctUnits[0]
      : null;

  const [forcePerComponentSizing, setForcePerComponentSizing] = useState<boolean>(() => {
    if (existingItem?.comboComponents?.some((c) => Boolean(c.detail))) {
      const units = new Set(existingItem.comboComponents.map((c) => normalizeUnit(c.tipeSatuan)));
      return units.size > 1 || Boolean(existingItem.detail?.isPerComponent);
    }
    return false;
  });

  const isPerComponentMode = !sharedUnit || forcePerComponentSizing;

  // Custom naming & note
  const [customName, setCustomName] = useState<string>(existingItem?.nama || '');
  const [isNameManuallyEdited, setIsNameManuallyEdited] = useState<boolean>(!!existingItem);
  const [keterangan, setKeterangan] = useState<string>(existingItem?.keterangan || '');

  // Inline product picker state
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showPicker, setShowPicker] = useState<boolean>(
    () => !existingItem && (!initialProducts || initialProducts.length < 2)
  );

  useEffect(() => {
    if (!isNameManuallyEdited && slots.length > 0) {
      setCustomName(slots.map((s) => s.product.nama).join(' + '));
    }
  }, [slots, isNameManuallyEdited]);

  const groupedEligibleProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (q && !p.nama.toLowerCase().includes(q) && !(p.kategoriTampilan || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    const groups: Record<string, Product[]> = {};
    filtered.forEach((p) => {
      const cat = p.kategoriTampilan || 'Umum';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(p);
    });
    return Object.entries(groups);
  }, [products, searchTerm]);

  const handleAddComponent = (product: Product) => {
    const unit = normalizeUnit(product.tipeSatuan);
    const firstVarian = product.varianList?.[0];
    const firstPaket = firstVarian?.paketList?.[0];
    const initialPrice = unit === 'jasa' ? firstPaket?.harga || getProductStartingPrice(product) : product.harga || 0;

    const newSlot: ComboSlot = {
      slotId: uid(),
      product: { ...product, tipeSatuan: unit },
      customHarga: String(initialPrice),
      customVendor: String(product.hargaVendor || 0),
      panjang: sharedPanjang || '',
      lebar: sharedLebar || '',
      panjangCm: sharedPanjangCm || '',
      lebarCm: sharedLebarCm || '',
      jumlah: sharedJumlah || '1',
      varianId: firstVarian?.id || '',
      paketId: firstPaket?.id || '',
    };

    setSlots((prev) => {
      const next = [...prev, newSlot];
      if (next.length >= 2) {
        setShowPicker(false);
      }
      return next;
    });
    setSearchTerm('');
  };

  const handleRemoveComponent = (slotId: string) => {
    setSlots((prev) => {
      const next = prev.filter((s) => s.slotId !== slotId);
      if (next.length < 2) {
        setShowPicker(true);
      }
      return next;
    });
  };

  const updateSlot = (slotId: string, patch: Partial<ComboSlot>) => {
    setSlots((prev) => prev.map((s) => (s.slotId === slotId ? { ...s, ...patch } : s)));
  };

  // Calculate subtotal for each component
  const calculatedComponents = useMemo<ComboComponent[]>(() => {
    if (slots.length === 0) return [];

    return slots.map((slot) => {
      const p = slot.product;
      const unit = normalizeUnit(p.tipeSatuan);
      const unitPrice = Math.max(0, parseFloat(slot.customHarga) || 0);
      const hv = Math.max(0, parseFloat(slot.customVendor) || 0);

      const pVal = Math.max(0, parseFloat(isPerComponentMode ? slot.panjang : sharedPanjang) || 0);
      const lVal = Math.max(0, parseFloat(isPerComponentMode ? slot.lebar : sharedLebar) || 0);
      const pCmVal = Math.max(0, parseFloat(isPerComponentMode ? slot.panjangCm : sharedPanjangCm) || 0);
      const lCmVal = Math.max(0, parseFloat(isPerComponentMode ? slot.lebarCm : sharedLebarCm) || 0);
      const qtyRaw = parseFloat(isPerComponentMode ? slot.jumlah : sharedJumlah);
      const qty = isNaN(qtyRaw) || qtyRaw <= 0 ? 0 : qtyRaw;

      let raw = 0;
      let vendorCost: number | null = null;
      const compDetail: Record<string, any> = {};
      let varianNama: string | undefined;
      let paketNama: string | undefined;

      if (unit === 'm2') {
        const rollRes =
          p.enableRollRounding && (p.rollWidths?.length || 0) > 0
            ? computeRollRoundedDimensions(pVal, lVal, p.rollWidths)
            : { billedPanjang: pVal, billedLebar: lVal, appliedRollWidth: null, isRounded: false };
        const area = rollRes.billedPanjang * rollRes.billedLebar * qty;
        raw = area * unitPrice;
        if (p.jenisProduksi === 'vendor' || hv > 0) vendorCost = area * hv;
        compDetail.panjang = pVal;
        compDetail.lebar = lVal;
        compDetail.jumlah = qty;
        if (rollRes.isRounded) {
          compDetail.billedPanjang = rollRes.billedPanjang;
          compDetail.billedLebar = rollRes.billedLebar;
          compDetail.appliedRollWidth = rollRes.appliedRollWidth;
        }
      } else if (unit === 'm1') {
        const len = pVal * qty;
        raw = len * unitPrice;
        if (p.jenisProduksi === 'vendor' || hv > 0) vendorCost = len * hv;
        compDetail.panjang = pVal;
        compDetail.jumlah = qty;
      } else if (unit === 'cm') {
        const areaCm = pCmVal * lCmVal * qty;
        raw = areaCm * unitPrice;
        if (p.jenisProduksi === 'vendor' || hv > 0) vendorCost = areaCm * hv;
        compDetail.panjangCm = pCmVal;
        compDetail.lebarCm = lCmVal;
        compDetail.jumlah = qty;
      } else if (unit === 'lembar') {
        raw = qty * unitPrice;
        if (p.jenisProduksi === 'vendor' || hv > 0) vendorCost = qty * hv;
        compDetail.jumlahLembar = qty;
      } else if (unit === 'unit') {
        raw = qty * unitPrice;
        if (p.jenisProduksi === 'vendor' || hv > 0) vendorCost = qty * hv;
        compDetail.jumlah = qty;
      } else if (unit === 'jasa') {
        const varian = p.varianList?.find((v) => v.id === slot.varianId);
        const paket = varian?.paketList?.find((pk) => pk.id === slot.paketId);
        const effectiveRate = paket ? paket.harga : unitPrice;
        const jRaw = parseFloat(slot.jumlah);
        const jQty = isNaN(jRaw) || jRaw <= 0 ? 0 : jRaw;
        raw = jQty * effectiveRate;
        vendorCost = 0;
        varianNama = varian?.nama;
        paketNama = paket?.nama;
        compDetail.varianNama = varianNama || '';
        compDetail.paketNama = paketNama || '';
        compDetail.jumlah = jQty;
      } else {
        // custom
        const cRaw = parseFloat(slot.jumlah);
        const cQty = isNaN(cRaw) || cRaw <= 0 ? 0 : cRaw;
        raw = cQty * unitPrice;
        if (hv > 0) vendorCost = cQty * hv;
        compDetail.jumlah = cQty;
      }

      let subtotal = Math.round(raw);
      let minApplied = false;
      if (
        ['m2', 'm1', 'cm', 'lembar'].includes(unit) &&
        p.hargaMinimum &&
        p.hargaMinimum > 0 &&
        raw > 0 &&
        raw < p.hargaMinimum
      ) {
        subtotal = p.hargaMinimum;
        minApplied = true;
      }

      return {
        produkId: p.id,
        nama: p.nama,
        tipeSatuan: unit,
        harga: unitPrice,
        hargaMinimum: p.hargaMinimum || 0,
        jenisProduksi: p.jenisProduksi,
        namaVendor: p.namaVendor,
        hargaVendor: hv,
        subtotal,
        raw,
        minApplied,
        vendorCost,
        detail: compDetail,
        varianNama,
        paketNama,
      };
    });
  }, [slots, isPerComponentMode, sharedPanjang, sharedLebar, sharedPanjangCm, sharedLebarCm, sharedJumlah]);

  const totalCombo = calculatedComponents.reduce((s, c) => s + c.subtotal, 0);

  const missingDimensionHint = useMemo(() => {
    if (slots.length < 2) return 'Pilih minimal 2 produk untuk digabungkan.';
    if (totalCombo <= 0) {
      const needsDim = slots.some((s) => slotNeedsDimensions(normalizeUnit(s.product.tipeSatuan)));
      if (needsDim) {
        return 'Isi ukuran (Panjang / Lebar) dan jumlah pada kolom ukuran agar harga terhitung otomatis.';
      }
      return 'Pastikan harga & jumlah produk lebih dari 0.';
    }
    return '';
  }, [slots, totalCombo]);

  const handleSave = () => {
    if (slots.length < 2 || totalCombo <= 0) return;

    let itemDetail: Record<string, any> = {};
    let mainUnit: UnitType = sharedUnit || calculatedComponents[0]?.tipeSatuan || 'unit';

    if (!isPerComponentMode && sharedUnit) {
      const qty = Math.max(1, parseFloat(sharedJumlah) || 1);
      if (sharedUnit === 'm2') {
        itemDetail = { panjang: parseFloat(sharedPanjang) || 0, lebar: parseFloat(sharedLebar) || 0, jumlah: qty };
      } else if (sharedUnit === 'm1') {
        itemDetail = { panjang: parseFloat(sharedPanjang) || 0, jumlah: qty };
      } else if (sharedUnit === 'cm') {
        itemDetail = { panjangCm: parseFloat(sharedPanjangCm) || 0, lebarCm: parseFloat(sharedLebarCm) || 0, jumlah: qty };
      } else if (sharedUnit === 'lembar') {
        itemDetail = { jumlahLembar: parseFloat(sharedJumlah) || 0 };
      } else if (sharedUnit === 'unit') {
        itemDetail = { jumlah: parseFloat(sharedJumlah) || 0 };
      }
    } else {
      // Build concise readable summary across heterogeneous components
      const parts = calculatedComponents.map((c) => {
        const d = c.detail || {};
        const qSuf = d.jumlah && d.jumlah > 1 ? ` × ${d.jumlah}` : '';
        if (c.tipeSatuan === 'm2') return `${d.panjang || 0}m×${d.lebar || 0}m${qSuf}`;
        if (c.tipeSatuan === 'm1') return `${d.panjang || 0}m${qSuf}`;
        if (c.tipeSatuan === 'cm') return `${d.panjangCm || 0}cm×${d.lebarCm || 0}cm${qSuf}`;
        if (c.tipeSatuan === 'lembar') return `${d.jumlahLembar || 0} lbr`;
        if (c.tipeSatuan === 'unit') return `${d.jumlah || 0} unit`;
        if (c.tipeSatuan === 'jasa') return `${c.paketNama || 'Desain'}${qSuf}`;
        return `${d.jumlah || 1}×`;
      });
      itemDetail = {
        isPerComponent: true,
        summaryText: parts.join(' + '),
        jumlah: 1,
      };
      // Inherit first dimensional unit if shared length/width exists for compatibility
      const firstDimComp = calculatedComponents.find((c) => c.detail?.panjang || c.detail?.panjangCm);
      if (firstDimComp?.detail) {
        itemDetail = { ...firstDimComp.detail, ...itemDetail };
      }
    }

    const totalVendorCost = calculatedComponents.reduce((s, c) => s + (c.vendorCost || 0), 0);
    const hasVendor = calculatedComponents.some((c) => c.jenisProduksi === 'vendor' || (c.vendorCost || 0) > 0);
    const primaryVendorName = calculatedComponents.find((c) => c.namaVendor)?.namaVendor;

    const item: CartItem = {
      id: existingItem?.id || uid(),
      produkId: null,
      nama: customName.trim() || slots.map((s) => s.product.nama).join(' + '),
      keterangan: keterangan.trim(),
      tipeSatuan: mainUnit,
      detail: itemDetail,
      subtotal: totalCombo,
      hargaSaatItu: null,
      calcText: `Kombinasi ${slots.length} produk`,
      minApplied: calculatedComponents.some((c) => c.minApplied),
      jenisProduksiSaatItu: hasVendor ? 'vendor' : 'sendiri',
      namaVendorSaatItu: primaryVendorName,
      hargaVendorSaatItu: totalVendorCost > 0 ? totalVendorCost : null,
      isCombo: true,
      comboComponents: calculatedComponents,
      isCustomItem: false,
    };

    onSave(item);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Sticky Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isEditing ? 'Edit Komposit Produk' : 'Komposit Produk (Gabung Layer)'}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Gabungkan 2+ layer produk (desain, cetak, ukuran, finishing) ke 1 baris invoice
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto">
          {/* Selected Component Slots */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Susunan Layer Komposit ({slots.length}/2+):
              </label>
              <div className="flex items-center gap-2">
                {sharedUnit && slots.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setForcePerComponentSizing((prev) => !prev)}
                    className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                      forcePerComponentSizing
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                    title="Aktifkan jika tiap layer punya ukuran/qty berbeda"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>{forcePerComponentSizing ? 'Satukan Ukuran' : 'Ukuran Terpisah'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPicker((prev) => !prev)}
                  className="flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold border border-blue-200 dark:border-blue-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showPicker ? 'Tutup Daftar' : 'Tambah Layer'}</span>
                </button>
              </div>
            </div>

            {slots.map((slot, idx) => {
              const p = slot.product;
              const unit = normalizeUnit(p.tipeSatuan);
              const calcComp = calculatedComponents[idx];

              return (
                <div
                  key={slot.slotId}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {idx + 1}. {p.nama}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
                          {UNIT_LABEL[unit]}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 tabular-nums">
                        Tarif: {rupiah(parseFloat(slot.customHarga) || 0)}
                        {p.hargaMinimum ? ` · Min. ${rupiah(p.hargaMinimum)}` : ''}
                        {calcComp && (
                          <span className="ml-2 font-bold text-blue-600 dark:text-blue-400">
                            → Subtotal: {rupiah(calcComp.subtotal)}
                          </span>
                        )}
                      </p>
                      {calcComp?.detail?.billedPanjang && calcComp?.detail?.billedLebar && (
                        <p className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 mt-0.5">
                          Pembulatan bahan roll: {calcComp.detail.billedPanjang}m × {calcComp.detail.billedLebar}m
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveComponent(slot.slotId)}
                      className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
                      title="Hapus komponen"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Per-component inputs shown whenever mixed units OR user toggled separate sizing OR custom/jasa */}
                  {(isPerComponentMode || unit === 'custom' || unit === 'jasa') && (
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2">
                      {unit === 'm2' && (
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Panjang (m)</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0"
                              value={slot.panjang}
                              onChange={(e) => updateSlot(slot.slotId, { panjang: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Lebar (m)</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0"
                              value={slot.lebar}
                              onChange={(e) => updateSlot(slot.slotId, { lebar: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Jumlah (Pcs)</span>
                            <input
                              type="number"
                              step="1"
                              min="1"
                              value={slot.jumlah}
                              onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {unit === 'm1' && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Panjang (meter)</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0"
                              value={slot.panjang}
                              onChange={(e) => updateSlot(slot.slotId, { panjang: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Jumlah (Pcs)</span>
                            <input
                              type="number"
                              step="1"
                              min="1"
                              value={slot.jumlah}
                              onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {unit === 'cm' && (
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Panjang (cm)</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              placeholder="0"
                              value={slot.panjangCm}
                              onChange={(e) => updateSlot(slot.slotId, { panjangCm: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Lebar (cm)</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              placeholder="0"
                              value={slot.lebarCm}
                              onChange={(e) => updateSlot(slot.slotId, { lebarCm: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Jumlah (Pcs)</span>
                            <input
                              type="number"
                              step="1"
                              min="1"
                              value={slot.jumlah}
                              onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {(unit === 'lembar' || unit === 'unit') && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              Jumlah {unit === 'lembar' ? 'Lembar' : 'Unit / Pcs'}
                            </span>
                            <input
                              type="number"
                              step="1"
                              min="1"
                              value={slot.jumlah}
                              onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Harga Satuan (Rp)</span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={slot.customHarga}
                              onChange={(e) => updateSlot(slot.slotId, { customHarga: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {unit === 'custom' && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Harga Satuan (Rp)</span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="0"
                              value={slot.customHarga}
                              onChange={(e) => updateSlot(slot.slotId, { customHarga: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Jumlah</span>
                            <input
                              type="number"
                              step="1"
                              min="1"
                              value={slot.jumlah}
                              onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {unit === 'jasa' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {p.varianList && p.varianList.length > 0 ? (
                            <>
                              <div>
                                <span className="text-[10px] text-slate-500 block mb-0.5">Varian</span>
                                <select
                                  value={slot.varianId}
                                  onChange={(e) => {
                                    const v = p.varianList?.find((x) => x.id === e.target.value);
                                    const firstPk = v?.paketList?.[0];
                                    updateSlot(slot.slotId, {
                                      varianId: e.target.value,
                                      paketId: firstPk?.id || '',
                                      customHarga: String(firstPk?.harga ?? slot.customHarga),
                                    });
                                  }}
                                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white"
                                >
                                  {p.varianList.map((v) => (
                                    <option key={v.id} value={v.id}>
                                      {v.nama}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-500 block mb-0.5">Paket</span>
                                <select
                                  value={slot.paketId}
                                  onChange={(e) => {
                                    const v = p.varianList?.find((x) => x.id === slot.varianId);
                                    const pk = v?.paketList?.find((x) => x.id === e.target.value);
                                    updateSlot(slot.slotId, {
                                      paketId: e.target.value,
                                      customHarga: String(pk?.harga ?? slot.customHarga),
                                    });
                                  }}
                                  className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white"
                                >
                                  {p.varianList
                                    .find((v) => v.id === slot.varianId)
                                    ?.paketList?.map((pk) => (
                                      <option key={pk.id} value={pk.id}>
                                        {pk.nama} ({rupiah(pk.harga)})
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-500 block mb-0.5">Jumlah</span>
                                <input
                                  type="number"
                                  step="1"
                                  min="1"
                                  value={slot.jumlah}
                                  onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                                />
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <span className="text-[10px] text-slate-500 block mb-0.5">Tarif Jasa (Rp)</span>
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={slot.customHarga}
                                  onChange={(e) => updateSlot(slot.slotId, { customHarga: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                                />
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-500 block mb-0.5">Jumlah</span>
                                <input
                                  type="number"
                                  step="1"
                                  min="1"
                                  value={slot.jumlah}
                                  onChange={(e) => updateSlot(slot.slotId, { jumlah: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                                />
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Inline Non-Overlapping Product Picker */}
            {showPicker && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-blue-300 dark:border-blue-800 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={
                      slots.length === 0
                        ? 'Cari & pilih produk ke-1 dari katalog...'
                        : `Cari & pilih produk ke-${slots.length + 1} untuk digabung...`
                    }
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-blue-500 focus:outline-none dark:text-white"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg">
                  {groupedEligibleProducts.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-500">
                      Tidak ada produk yang cocok dengan "{searchTerm}".
                    </div>
                  ) : (
                    groupedEligibleProducts.map(([catName, catProducts]) => (
                      <div key={catName}>
                        <div className="sticky top-0 z-10 px-3 py-1 bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                          {catName} ({catProducts.length})
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
                          {catProducts.map((p) => {
                            const u = normalizeUnit(p.tipeSatuan);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handleAddComponent(p)}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-blue-900/30 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                                    {p.nama}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {UNIT_LABEL[u]}
                                  </span>
                                </div>
                                <span className="text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] shrink-0">
                                  {jasaPriceSummary(p)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Shared Dimension Input (Shown cleanly whenever components share 1 unit and not in separate mode) */}
          {!isPerComponentMode && sharedUnit && (
            <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 space-y-3">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Ukuran / Kuantitas Bersama ({UNIT_LABEL[sharedUnit]}):
              </label>

              {sharedUnit === 'm2' && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Panjang (m)</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={sharedPanjang}
                        onChange={(e) => setSharedPanjang(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                        placeholder="Contoh: 3"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Lebar (m)</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={sharedLebar}
                        onChange={(e) => setSharedLebar(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                        placeholder="Contoh: 1.5"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Jumlah (Pcs)</span>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={sharedJumlah}
                        onChange={(e) => setSharedJumlah(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                      />
                    </div>
                  </div>
              )}

              {sharedUnit === 'm1' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Panjang (m)</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={sharedPanjang}
                      onChange={(e) => setSharedPanjang(e.target.value)}
                      placeholder="Contoh: 2.5"
                      className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Jumlah (Pcs)</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={sharedJumlah}
                      onChange={(e) => setSharedJumlah(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                    />
                  </div>
                </div>
              )}

              {sharedUnit === 'cm' && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Panjang (cm)</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={sharedPanjangCm}
                        onChange={(e) => setSharedPanjangCm(e.target.value)}
                        placeholder="Contoh: 50"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Lebar (cm)</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={sharedLebarCm}
                        onChange={(e) => setSharedLebarCm(e.target.value)}
                        placeholder="Contoh: 30"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Jumlah (Pcs)</span>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={sharedJumlah}
                        onChange={(e) => setSharedJumlah(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                      />
                    </div>
                  </div>
              )}

              {(sharedUnit === 'lembar' || sharedUnit === 'unit') && (
                <div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                    Jumlah {sharedUnit === 'lembar' ? 'Lembar' : 'Unit'}
                  </span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={sharedJumlah}
                    onChange={(e) => setSharedJumlah(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                  />
                </div>
              )}
            </div>
          )}

          {/* Custom Name Override */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Baris Tampilan di Invoice:
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value);
                setIsNameManuallyEdited(true);
              }}
              placeholder="Otomatis dari gabungan nama produk..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* Keterangan */}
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
              placeholder="Contoh: Termasuk pasang mata ayam, finishing keliling..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              onKeyDown={(e) => handleListTextareaKeyDown(e, keterangan, setKeterangan)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          {/* Subtotal Preview */}
          <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-950 dark:text-blue-100 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Subtotal Kombinasi
              </span>
              <span className="text-base font-bold tabular-nums text-blue-700 dark:text-blue-300">
                {rupiah(totalCombo)}
              </span>
            </div>
            {missingDimensionHint && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                {missingDimensionHint}
              </p>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/90 dark:bg-slate-900/95 shrink-0">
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
            disabled={slots.length < 2 || totalCombo <= 0}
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
