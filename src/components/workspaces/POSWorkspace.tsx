import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Plus,
  Layers,
  Sparkles,
  Trash2,
  Tag,
  ArrowUpDown,
  ShoppingCart,
  Receipt,
  FileText,
  X,
  Ruler,
  FileSpreadsheet,
  Box,
  Palette,
  Clock,
  PauseCircle,
  PlayCircle,
  Calendar,
  GripVertical,
  Printer,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { CartItem, Product, UnitType } from '../../types';
import {
  calculateCartTotals,
  itemDetailText,
  itemRollBillingNote,
  fmtDateShort,
  rupiah,
  jasaPriceSummary,
  getProductStartingPrice,
  toLocalDateInputValue,
  UNIT_LABEL,
  itemVendorCost,
} from '../../utils/helpers';
import { ProductCalcModal } from '../modals/ProductCalcModal';
import { ComboProductModal } from '../modals/ComboProductModal';
import { CustomItemModal } from '../modals/CustomItemModal';
import { FinalizeOrderModal } from '../modals/FinalizeOrderModal';
import { FinalizeQuotationModal } from '../modals/FinalizeQuotationModal';
import { BiayaTambahanModal } from '../modals/BiayaTambahanModal';
import { DiskonModal } from '../modals/DiskonModal';

export const POSWorkspace: React.FC = () => {
  const {
    products,
    settings,
    cart,
    heldDrafts,
    customers,
    addItemToCart,
    updateCartItem,
    removeCartItem,
    addBiayaTambahan,
    removeBiayaTambahan,
    setDiskon,
    setCustomerInfo,
    setNamaPesanan,
    setEstimasiSelesai,
    setCartRetainer,
    clearCart,
    holdCurrentCart,
    resumeHeldDraft,
    deleteHeldDraft,
    cartEditMode,
    cancelCartEdit,
    saveCartEdit,
    finalizeOrder,
    finalizeQuotation,
    addToast,
  } = usePOS();

  // Filters & Sorting
  const [catalogRole, setCatalogRole] = useState<'semua' | 'jasa_desain' | 'paket_cetak'>('semua');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'price'>('default');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Modals state
  const [calcProduct, setCalcProduct] = useState<Product | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [showComboModal, setShowComboModal] = useState<boolean>(false);
  const [showCustomItemModal, setShowCustomItemModal] = useState<boolean>(false);
  const [showFinalizeOrder, setShowFinalizeOrder] = useState<boolean>(false);
  const [showFinalizeQuo, setShowFinalizeQuo] = useState<boolean>(false);
  const [showBiayaModal, setShowBiayaModal] = useState<boolean>(false);
  const [showDiskonModal, setShowDiskonModal] = useState<boolean>(false);
  const [showMobileCartSheet, setShowMobileCartSheet] = useState<boolean>(false);
  const [showHeldDraftsModal, setShowHeldDraftsModal] = useState<boolean>(false);
  const [confirmClearCart, setConfirmClearCart] = useState<boolean>(false);

  // Mode Komposit & Kanvas Komposit (Drag & Drop, Shift+Klik, Mobile Long-Press)
  const [isCompositeMode, setIsCompositeMode] = useState<boolean>(false);
  const [compositeItems, setCompositeItems] = useState<{ key: string; product: Product }[]>([]);
  const [isDraggingProduct, setIsDraggingProduct] = useState<boolean>(false);
  const [isDropHover, setIsDropHover] = useState<boolean>(false);
  const [isShiftHeld, setIsShiftHeld] = useState<boolean>(false);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  const categories = ['Semua', ...settings.categories];

  const [lastAutoWA, setLastAutoWA] = useState<string>('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftHeld(true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftHeld(false);
    };
    const handleBlur = () => {
      setIsShiftHeld(false);
      setIsDraggingProduct(false);
      setIsDropHover(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const addProductToComposite = (product: Product, activateTapMode: boolean = false) => {
    if (activateTapMode) {
      setIsCompositeMode(true);
    }
    setCompositeItems((prev) => [
      ...prev,
      { key: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, product },
    ]);
    addToast(`"${product.nama}" masuk Kanvas Komposit`, 'info');
  };

  const removeCompositeItem = (key: string) => {
    setCompositeItems((prev) => prev.filter((item) => item.key !== key));
  };

  const clearCompositeCanvas = (exitMode: boolean = false) => {
    setCompositeItems([]);
    if (exitMode) setIsCompositeMode(false);
  };

  const handleDropToComposite = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDropHover(false);
    setIsDraggingProduct(false);
    const prodId = e.dataTransfer.getData('application/x-pos-product-id') || e.dataTransfer.getData('text/plain');
    if (!prodId) return;
    const found = products.find((p) => p.id === prodId);
    if (found) {
      addProductToComposite(found, false);
    }
  };

  const handleCardTouchStart = (product: Product, e: React.TouchEvent) => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
    }
    const touch = e.touches[0];
    if (touch) {
      touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    }
    longPressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = true;
      try {
        navigator.vibrate?.(25);
      } catch {}
      addProductToComposite(product, true);
      longPressTimerRef.current = null;
    }, 420);
  };

  const handleCardTouchMove = (e: React.TouchEvent) => {
    if (!longPressTimerRef.current || !touchStartPosRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (dx > 10 || dy > 10) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCardTouchEnd = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  const handleProductCardClick = (product: Product, e: React.MouseEvent) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (e.shiftKey || isCompositeMode) {
      e.preventDefault();
      addProductToComposite(product, isCompositeMode);
      return;
    }
    setEditingCartItem(null);
    setCalcProduct(product);
  };

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
      const matchCat = selectedCategory === 'Semua' || p.kategoriTampilan === selectedCategory;
      const matchSearch =
        !searchQuery.trim() || p.nama.toLowerCase().includes(searchQuery.toLowerCase());
      const isJasa = p.kategoriTipe === 'jasa_desain' || p.tipeSatuan === 'jasa';
      const isCetak = !isJasa;
      const matchRole =
        catalogRole === 'semua'
          ? true
          : catalogRole === 'jasa_desain'
          ? isJasa
          : isCetak;
      return matchCat && matchSearch && matchRole;
    });

    if (sortBy === 'name') {
      list.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    } else if (sortBy === 'price') {
      list.sort((a, b) => getProductStartingPrice(a) - getProductStartingPrice(b));
    }
    if (sortDir === 'desc') {
      list.reverse();
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy, sortDir, catalogRole]);

  // Product Grouping when default sorting is active
  const groupedProducts = useMemo(() => {
    if (selectedCategory !== 'Semua' || sortBy !== 'default') return null;
    const map: Record<string, Product[]> = {};
    filteredProducts.forEach((p) => {
      const cat = p.kategoriTampilan || 'Lainnya';
      if (!map[cat]) map[cat] = [];
      map[cat].push(p);
    });
    return map;
  }, [filteredProducts, selectedCategory, sortBy]);

  // Financial Calculations (shared rounded & clamped calculation with POSContext)
  const { subtotalItems, totalBiayaTambahan, diskonNominal, grandTotal } = useMemo(
    () => calculateCartTotals(cart.items, cart.biayaTambahan, cart.diskon),
    [cart.items, cart.biayaTambahan, cart.diskon]
  );

  const cartVendorCost = useMemo(() => {
    return cart.items.reduce((s, it) => s + (itemVendorCost(it) || 0), 0);
  }, [cart.items]);
  const cartDesignerProfit = Math.max(0, grandTotal - cartVendorCost);

  const handleCustomerNameChange = (val: string) => {
    setCustomerInfo({ nama: val });
    const normalized = val.trim().toLowerCase();
    const match = normalized
      ? customers.find((c) => c.nama.trim().toLowerCase() === normalized)
      : undefined;
    if (match) {
      if (!cart.customer.noWA || cart.customer.noWA === lastAutoWA) {
        setCustomerInfo({ noWA: match.noWA || '' });
        setLastAutoWA(match.noWA || '');
      }
    } else if (lastAutoWA && cart.customer.noWA === lastAutoWA) {
      setCustomerInfo({ noWA: '' });
      setLastAutoWA('');
    }
  };

  const setDeadlinePreset = (daysFromToday: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    setEstimasiSelesai(toLocalDateInputValue(d));
  };

  const handleOpenEditItem = (item: CartItem) => {
    if (item.isCombo) {
      setEditingCartItem(item);
      setShowComboModal(true);
      return;
    }
    if (item.isCustomItem) {
      setEditingCartItem(item);
      setShowCustomItemModal(true);
      return;
    }
    const originProduct = products.find((p) => p.id === item.produkId);
    if (!originProduct) {
      addToast('Produk asal item ini sudah dihapus, buat ulang melalui custom item', 'error');
      return;
    }
    setCalcProduct(originProduct);
    setEditingCartItem(item);
  };

  const renderProductUnitIcon = (type: UnitType) => {
    switch (type) {
      case 'm2':
      case 'm1':
      case 'cm':
        return <Ruler className="w-5 h-5" />;
      case 'lembar':
        return <FileSpreadsheet className="w-5 h-5" />;
      case 'unit':
        return <Box className="w-5 h-5" />;
      case 'jasa':
        return <Palette className="w-5 h-5" />;
      default:
        return <Sparkles className="w-5 h-5" />;
    }
  };

  const renderCartPanel = (isMobileSheet: boolean = false) => (
    <div className={`flex flex-col h-full min-h-0 bg-white dark:bg-slate-900 ${isMobileSheet ? '' : 'border-l border-slate-200 dark:border-slate-800'}`}>
      {/* Panel Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Pesanan Kasir ({cart.items.length})
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {heldDrafts.length > 0 && !cartEditMode && (
            <button
              type="button"
              onClick={() => setShowHeldDraftsModal(true)}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800 cursor-pointer"
              title="Buka daftar antrean pesanan yang ditahan"
            >
              <Clock className="w-3 h-3" />
              <span>Antrean ({heldDrafts.length})</span>
            </button>
          )}
          {!cartEditMode && cart.items.length > 0 && (
            <button
              type="button"
              onClick={() => holdCurrentCart()}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              title="Simpan sementara keranjang ini untuk melayani pelanggan lain"
            >
              <PauseCircle className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              <span>Tahan</span>
            </button>
          )}
          {cartEditMode ? (
            <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              Mode Revisi
            </span>
          ) : cart.items.length > 0 ? (
            confirmClearCart ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    clearCart();
                    setConfirmClearCart(false);
                    addToast('Keranjang dikosongkan', 'info');
                  }}
                  className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white cursor-pointer"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearCart(false)}
                  className="px-2 py-0.5 text-[10px] font-semibold rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearCart(true)}
                className="px-2.5 py-1 text-[11px] text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-full font-semibold cursor-pointer transition-colors"
              >
                Reset
              </button>
            )
          ) : null}
          {isMobileSheet && (
            <button
              type="button"
              onClick={() => setShowMobileCartSheet(false)}
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 ml-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Middle Container on Mobile Sheet; Split on Desktop */}
      <div className={isMobileSheet ? 'flex-1 min-h-0 overflow-y-auto flex flex-col' : 'flex-1 min-h-0 flex flex-col'}>
      {/* Customer Info & Deadline Form */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2.5 shrink-0">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
            Data Pelanggan & Proyek
          </label>
          <div className="relative">
            <input
              type="text"
              list="customer-suggestions"
              placeholder="Nama pelanggan / instansi (Wajib)..."
              value={cart.customer.nama}
              onChange={(e) => handleCustomerNameChange(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 dark:text-white"
            />
            <datalist id="customer-suggestions">
              {customers.map((c) => (
                <option key={c.nama} value={c.nama}>
                  {c.noWA ? `WA: ${c.noWA}` : ''}
                </option>
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <input
              type="tel"
              placeholder="No. WhatsApp..."
              value={cart.customer.noWA}
              onChange={(e) => setCustomerInfo({ noWA: e.target.value })}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 dark:text-white"
            />
          </div>
          <div>
            <input
              type="text"
              placeholder="Judul proyek (opsional)..."
              value={cart.namaPesanan}
              onChange={(e) => setNamaPesanan(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 dark:text-white"
            />
          </div>
        </div>

        {/* Estimasi Selesai / Deadline Produksi */}
        <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Target Selesai:</span>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setDeadlinePreset(0)}
              className="px-2.5 py-0.5 text-[10px] font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:text-blue-600 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setDeadlinePreset(1)}
              className="px-2.5 py-0.5 text-[10px] font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:text-blue-600 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
            >
              Besok
            </button>
            <button
              type="button"
              onClick={() => setDeadlinePreset(3)}
              className="px-2.5 py-0.5 text-[10px] font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:text-blue-600 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
            >
              +3 Hari
            </button>
            <input
              type="date"
              value={cart.estimasiSelesai || ''}
              onChange={(e) => setEstimasiSelesai(e.target.value)}
              className="px-2.5 py-0.5 text-[10px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Monthly Retainer / Periodic Task Mode Toggle */}
        <div className="pt-1 flex items-center justify-between gap-2 flex-wrap border-t border-slate-200/70 dark:border-slate-700/60">
          <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(cart.isLangganan)}
              onChange={(e) => setCartRetainer({ isLangganan: e.target.checked })}
              className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500"
            />
            <span>Klien Langganan Bulanan (Tugas Berkala)</span>
          </label>
          {cart.isLangganan && (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Kuota/bln:</span>
              <input
                type="number"
                min={0}
                placeholder="Bebas"
                value={cart.kuotaLangganan || ''}
                onChange={(e) =>
                  setCartRetainer({ kuotaLangganan: Math.max(0, parseInt(e.target.value, 10) || 0) })
                }
                className="w-16 px-2 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-700 rounded-lg text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
                title="Kosongkan atau isi 0 jika tanpa batas kuota"
              />
            </div>
          )}
        </div>
      </div>

      {/* Cart Items List */}
      <div className={`${isMobileSheet ? 'p-4' : 'flex-1 p-4 overflow-y-auto'} divide-y divide-slate-100 dark:divide-slate-800 space-y-2`}>
        {cart.items.length === 0 ? (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <ShoppingCart className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 stroke-[1.5]" />
            <p className="text-xs font-semibold">Keranjang Masih Kosong</p>
            <p className="text-[11px] text-slate-400">
              Pilih produk di sebelah kiri untuk menghitung ukuran & harga cetak.
            </p>
          </div>
        ) : (
          <AnimatePresence>
            {cart.items.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="pt-2 first:pt-0 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {item.nama}
                    </span>
                    {item.namaVendorSaatItu && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Printer className="w-2.5 h-2.5 text-slate-500" />
                        <span>{item.namaVendorSaatItu}</span>
                      </span>
                    )}
                    {(item.tipeSatuan === 'jasa' || (item.kategoriTipeSaatItu === 'jasa_desain' && !item.isCustomItem)) && !item.namaVendorSaatItu && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        <Palette className="w-2.5 h-2.5" />
                        <span>Desain</span>
                      </span>
                    )}
                    {item.isCombo && (
                      <span className="px-2 py-0.5 text-[9px] font-bold uppercase rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        Kombinasi
                      </span>
                    )}
                    {item.isCustomItem && (
                      <span className="px-2 py-0.5 text-[9px] font-bold uppercase rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Custom
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {itemDetailText(item)}
                  </p>
                  {(() => {
                    const rollNote = itemRollBillingNote(item);
                    if (!rollNote) return null;
                    return (
                      <p className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold mt-0.5">
                        {rollNote}
                      </p>
                    );
                  })()}
                  {item.keterangan && (
                    <p className="text-[10px] text-slate-600 dark:text-slate-400 italic mt-0.5 whitespace-pre-line line-clamp-2">
                      {item.keterangan}
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {rupiah(item.subtotal)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEditItem(item)}
                      className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => removeCartItem(item.id)}
                      className="p-1 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Hapus item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Cart Additional Fees & Discounts */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-2 text-xs shrink-0">
        {cart.biayaTambahan.map((b) => (
          <div key={b.id} className="flex justify-between items-center text-slate-600 dark:text-slate-400">
            <span>{b.nama}</span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums font-semibold">{rupiah(b.nominal)}</span>
              <button
                onClick={() => removeBiayaTambahan(b.id)}
                className="text-slate-400 hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}

        <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
          <button
            onClick={() => setShowBiayaModal(true)}
            className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-blue-300 text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Biaya Tambahan
          </button>
          <button
            onClick={() => setShowDiskonModal(true)}
            className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-blue-300 text-[11px] font-semibold text-blue-600 dark:text-blue-400 transition-colors cursor-pointer"
          >
            {cart.diskon.nilai > 0
              ? `Diskon: ${cart.diskon.tipe === 'persen' ? `${cart.diskon.nilai}%` : rupiah(cart.diskon.nilai)}`
              : '+ Diskon'}
          </button>
        </div>
      </div>
      </div>

      {/* Cart Summary & Checkout */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900 shrink-0">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Subtotal Item:</span>
            <span className="tabular-nums font-semibold">{rupiah(subtotalItems)}</span>
          </div>
          {totalBiayaTambahan > 0 && (
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Biaya Tambahan:</span>
              <span className="tabular-nums font-semibold">+{rupiah(totalBiayaTambahan)}</span>
            </div>
          )}
          {diskonNominal > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
              <span>Diskon ({cart.diskon.tipe === 'persen' ? `${cart.diskon.nilai}%` : 'Nominal'}):</span>
              <span className="tabular-nums">-{rupiah(diskonNominal)}</span>
            </div>
          )}
          <div className="flex justify-between items-center text-sm font-extrabold text-slate-900 dark:text-white pt-2 border-t border-dashed border-slate-200 dark:border-slate-700">
            <span>Total Tagihan Klien:</span>
            <span className="text-lg text-blue-600 dark:text-blue-400 tabular-nums">
              {rupiah(grandTotal)}
            </span>
          </div>
        </div>

        {/* Freelancer Internal Real-time Profit Estimator */}
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Beban Vendor Cetak (HPP):</span>
            <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
              {cartVendorCost > 0 ? `-${rupiah(cartVendorCost)}` : 'Rp0 (Tanpa Vendor)'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400 pt-1 border-t border-slate-200 dark:border-slate-700">
            <span className="flex items-center gap-1 text-[11px]">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              Laba Bersih Desainer (Net Profit):
            </span>
            <span className="font-mono text-sm font-extrabold tabular-nums">
              {rupiah(cartDesignerProfit)}
            </span>
          </div>
        </div>

        {cartEditMode ? (
          <div className="space-y-2 pt-1">
            <button
              onClick={saveCartEdit}
              disabled={cart.items.length === 0}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm shadow-blue-600/20 transition-colors cursor-pointer"
            >
              Simpan Perubahan Revisi
            </button>
            <button
              onClick={cancelCartEdit}
              className="w-full py-2 rounded-full text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer transition-colors"
            >
              Batalkan Revisi
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => {
                if (!cart.customer.nama.trim()) {
                  addToast('Harap isi Nama Pelanggan terlebih dahulu pada kolom Data Pelanggan.', 'error');
                  return;
                }
                if (cart.items.length === 0) {
                  addToast('Keranjang masih kosong.', 'error');
                  return;
                }
                setShowFinalizeOrder(true);
              }}
              disabled={cart.items.length === 0}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs shadow-sm shadow-blue-600/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Receipt className="w-4 h-4" />
              <span>Buat Invoice</span>
            </button>
            <button
              onClick={() => {
                if (!cart.customer.nama.trim()) {
                  addToast('Harap isi Nama Pelanggan terlebih dahulu pada kolom Data Pelanggan.', 'error');
                  return;
                }
                if (cart.items.length === 0) {
                  addToast('Keranjang masih kosong.', 'error');
                  return;
                }
                setShowFinalizeQuo(true);
              }}
              disabled={cart.items.length === 0}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 hover:border-blue-300 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Quotation</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-screen bg-[#f4f6fa] dark:bg-slate-950">
      {/* Left Column: Product Selection & Catalog */}
      <div className="flex-1 p-4 sm:p-6 pb-40 lg:pb-6 space-y-5 overflow-y-auto max-w-5xl">
        {/* Mobile Revision Mode Banner */}
        {cartEditMode && (
          <div className="lg:hidden p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 shadow-xs flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                Mode Revisi {cartEditMode.type === 'order' ? 'Invoice' : 'Quotation'} Aktif
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Ubah item lalu simpan perubahan di keranjang
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={cancelCartEdit}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => setShowMobileCartSheet(true)}
                className="px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </div>
        )}

        {/* Quick Launch Action Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              if (isCompositeMode || compositeItems.length > 0) {
                clearCompositeCanvas(true);
              } else {
                setIsCompositeMode(true);
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDropHover(true);
            }}
            onDragLeave={() => setIsDropHover(false)}
            onDrop={handleDropToComposite}
            className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-full border text-xs font-bold transition-all shadow-xs group cursor-pointer ${
              isCompositeMode || compositeItems.length > 0 || isDropHover
                ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border-slate-200/90 dark:border-slate-800 hover:border-blue-300 text-slate-800 dark:text-slate-100'
            }`}
            title={
              isCompositeMode || compositeItems.length > 0
                ? 'Klik untuk menonaktifkan Mode Komposit & menutup kanvas'
                : 'Aktifkan Mode Komposit atau seret kartu produk ke sini'
            }
          >
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 ${
                isCompositeMode || compositeItems.length > 0 || isDropHover
                  ? 'bg-white text-blue-600'
                  : 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">
              {isCompositeMode || compositeItems.length > 0
                ? `Mode Komposit (${compositeItems.length})`
                : '+ Mode Komposit'}
            </span>
          </button>

          <button
            onClick={() => {
              setEditingCartItem(null);
              setShowCustomItemModal(true);
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-blue-300 text-slate-800 dark:text-slate-100 text-xs font-bold transition-all shadow-xs group cursor-pointer"
          >
            <div className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">+ Item Custom</span>
          </button>

          <button
            onClick={() => setShowHeldDraftsModal(true)}
            className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 hover:border-blue-300 text-slate-800 dark:text-slate-100 text-xs font-bold transition-all shadow-xs group cursor-pointer"
          >
            <div className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">Draft Antrean ({heldDrafts.length})</span>
          </button>
        </div>

        {/* Kanvas Komposit Sticky Dropzone */}
        {(isCompositeMode || compositeItems.length > 0 || isDraggingProduct) && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDropHover(true);
            }}
            onDragLeave={() => setIsDropHover(false)}
            onDrop={handleDropToComposite}
            className={`sticky top-[68px] z-20 rounded-2xl border-2 p-3 sm:p-4 transition-all shadow-md backdrop-blur-md space-y-3 ${
              isDropHover
                ? 'border-blue-500 bg-blue-50/95 dark:bg-blue-950/90 scale-[1.01]'
                : 'border-dashed border-blue-300 dark:border-blue-700 bg-white/95 dark:bg-slate-900/95'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Kanvas Komposit</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/70 text-blue-700 dark:text-blue-300 text-[10px] font-mono tabular-nums">
                      {compositeItems.length} layer
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {isDraggingProduct
                      ? 'Lepas kartu produk di sini untuk menambahkan ke layer komposit'
                      : 'Seret kartu produk ke sini, tahan Shift+Klik (desktop), atau ketuk kartu di bawah'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {compositeItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearCompositeCanvas(false)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => clearCompositeCanvas(true)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={compositeItems.length < 2}
                  onClick={() => {
                    setEditingCartItem(null);
                    setShowComboModal(true);
                  }}
                  className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                >
                  {compositeItems.length < 2
                    ? `Pilih ${2 - compositeItems.length} Layer Lagi`
                    : `Atur & Gabung (${compositeItems.length})`}
                </button>
              </div>
            </div>

            {compositeItems.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                {compositeItems.map((entry, idx) => (
                  <span
                    key={entry.key}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-900 dark:text-blue-200"
                  >
                    <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400">
                      #{idx + 1}
                    </span>
                    <span className="truncate max-w-[160px]">{entry.product.nama}</span>
                    <button
                      type="button"
                      onClick={() => removeCompositeItem(entry.key)}
                      className="p-0.5 rounded-full hover:bg-blue-200/70 dark:hover:bg-blue-800 text-blue-600 dark:text-blue-300 cursor-pointer"
                      title="Hapus layer ini"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Segmented Catalog Filter: Semua | Jasa Desain | Paket Cetak */}
        <div className="grid grid-cols-3 sm:inline-flex p-1 bg-white dark:bg-slate-900 rounded-full border border-slate-200/80 dark:border-slate-800 w-full sm:w-auto gap-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setCatalogRole('semua')}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer truncate ${
              catalogRole === 'semua'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Semua ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setCatalogRole('jasa_desain')}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer truncate ${
              catalogRole === 'jasa_desain'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Jasa Desain</span>
          </button>
          <button
            type="button"
            onClick={() => setCatalogRole('paket_cetak')}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer truncate ${
              catalogRole === 'paket_cetak'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400'
            }`}
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Produk &amp; Cetak</span>
          </button>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari produk cetak, spanduk, stiker, jasa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-full focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white shadow-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
              Urutkan:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="flex-1 sm:flex-initial px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-full focus:outline-none dark:text-white shadow-xs cursor-pointer"
            >
              <option value="default">Default (Kategori)</option>
              <option value="name">Nama Produk</option>
              <option value="price">Harga</option>
            </select>
            <button
              onClick={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="p-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 shadow-xs cursor-pointer"
              title="Ganti Urutan Naik/Turun"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Products Grid Display */}
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <Search className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-sm font-semibold">Produk tidak ditemukan</p>
            <p className="text-xs text-slate-400 mt-1">Coba kata kunci pencarian atau kategori lain.</p>
          </div>
        ) : groupedProducts ? (
          // Grouped Display by Category
          <div className="space-y-6">
            {Object.entries(groupedProducts).map(([categoryName, items]) => (
              <div key={categoryName} className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <Tag className="w-3.5 h-3.5 text-blue-600" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {categoryName}
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono">({items.length})</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {items.map((product) => {
                    const compCount = compositeItems.filter((c) => c.product.id === product.id).length;
                    const showCompositeHighlight = isShiftHeld || isCompositeMode || compCount > 0;
                    return (
                      <div
                        key={product.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-pos-product-id', product.id);
                          e.dataTransfer.setData('text/plain', product.id);
                          e.dataTransfer.effectAllowed = 'copy';
                          setIsDraggingProduct(true);
                        }}
                        onDragEnd={() => {
                          setIsDraggingProduct(false);
                          setIsDropHover(false);
                        }}
                        onTouchStart={(e) => handleCardTouchStart(product, e)}
                        onTouchMove={handleCardTouchMove}
                        onTouchEnd={handleCardTouchEnd}
                        onTouchCancel={handleCardTouchEnd}
                        onClick={(e) => handleProductCardClick(product, e)}
                        className={`p-4 rounded-3xl bg-white dark:bg-slate-900 border shadow-xs hover:shadow-md cursor-pointer transition-all transform hover:-translate-y-0.5 flex flex-col justify-between group relative select-none ${
                          compCount > 0
                            ? 'border-blue-600 ring-2 ring-blue-600/20 dark:border-blue-500'
                            : showCompositeHighlight
                            ? 'border-blue-300 dark:border-blue-700 hover:border-blue-500'
                            : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 dark:hover:shadow-blue-950/20'
                        }`}
                      >
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                          {compCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-mono font-bold shadow-xs">
                              {compCount}× Layer
                            </span>
                          )}
                          {compCount === 0 && isShiftHeld && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700 text-[9px] font-bold">
                              +Layer
                            </span>
                          )}
                          {compCount === 0 && !isShiftHeld && product.jenisProduksi === 'vendor' && (
                            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              Vendor
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                              {renderProductUnitIcon(product.tipeSatuan)}
                            </div>
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 dark:text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {product.nama}
                          </h4>
                          <p className="text-[11px] text-slate-400 mt-1 font-medium">
                            {UNIT_LABEL[product.tipeSatuan]}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                          <div
                            className={`w-full px-3 py-1.5 rounded-full flex items-center justify-between gap-2 transition-all bg-blue-600 group-hover:bg-blue-700 text-white shadow-xs ${
                              isCompositeMode || isShiftHeld
                                ? 'ring-2 ring-blue-200 dark:ring-blue-800'
                                : ''
                            }`}
                          >
                            <span className="text-[11px] font-bold tabular-nums truncate">
                              {jasaPriceSummary(product)}
                            </span>
                            {isCompositeMode || isShiftHeld ? (
                              <Layers className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          // Flat Grid Display
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredProducts.map((product) => {
              const compCount = compositeItems.filter((c) => c.product.id === product.id).length;
              const showCompositeHighlight = isShiftHeld || isCompositeMode || compCount > 0;
              return (
                <div
                  key={product.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-pos-product-id', product.id);
                    e.dataTransfer.setData('text/plain', product.id);
                    e.dataTransfer.effectAllowed = 'copy';
                    setIsDraggingProduct(true);
                  }}
                  onDragEnd={() => {
                    setIsDraggingProduct(false);
                    setIsDropHover(false);
                  }}
                  onTouchStart={(e) => handleCardTouchStart(product, e)}
                  onTouchMove={handleCardTouchMove}
                  onTouchEnd={handleCardTouchEnd}
                  onTouchCancel={handleCardTouchEnd}
                  onClick={(e) => handleProductCardClick(product, e)}
                  className={`p-4 rounded-3xl bg-white dark:bg-slate-900 border shadow-xs hover:shadow-md cursor-pointer transition-all transform hover:-translate-y-0.5 flex flex-col justify-between group relative select-none ${
                    compCount > 0
                      ? 'border-blue-600 ring-2 ring-blue-600/20 dark:border-blue-500'
                      : showCompositeHighlight
                      ? 'border-blue-300 dark:border-blue-700 hover:border-blue-500'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 dark:hover:shadow-blue-950/20'
                  }`}
                >
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                    {compCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-mono font-bold shadow-xs">
                        {compCount}× Layer
                      </span>
                    )}
                    {compCount === 0 && isShiftHeld && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700 text-[9px] font-bold">
                        +Layer
                      </span>
                    )}
                    {compCount === 0 && !isShiftHeld && product.jenisProduksi === 'vendor' && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        Vendor
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                        {renderProductUnitIcon(product.tipeSatuan)}
                      </div>
                      <GripVertical className="w-3.5 h-3.5 text-slate-300 dark:text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {product.nama}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-1 font-medium">
                      {UNIT_LABEL[product.tipeSatuan]}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    <div
                      className={`w-full px-3 py-1.5 rounded-full flex items-center justify-between gap-2 transition-all bg-blue-600 group-hover:bg-blue-700 text-white shadow-xs ${
                        isCompositeMode || isShiftHeld
                          ? 'ring-2 ring-blue-200 dark:ring-blue-800'
                          : ''
                      }`}
                    >
                      <span className="text-[11px] font-bold tabular-nums truncate">
                        {jasaPriceSummary(product)}
                      </span>
                      {isCompositeMode || isShiftHeld ? (
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Column: Sticky Cart Panel (Desktop) */}
      <aside className="hidden lg:block w-96 shrink-0 h-[calc(100vh-61px)] sticky top-[61px] shadow-sm">
        {renderCartPanel(false)}
      </aside>

      {/* Mobile Floating Cart Summary Bar */}
      <div className="no-print lg:hidden fixed bottom-[70px] left-3 right-3 z-30 pl-4 pr-2.5 py-2 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-900 dark:text-white shadow-[0_8px_28px_rgba(15,23,42,0.12)] dark:shadow-2xl flex items-center justify-between border border-slate-200/90 dark:border-slate-700">
        <div className="min-w-0 pr-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
            {cart.items.length === 0
              ? 'Keranjang kosong'
              : `${cart.items.length} item · ${cart.customer.nama || 'Pelanggan baru'}`}
          </p>
          <p className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">{rupiah(grandTotal)}</p>
        </div>
        <button
          onClick={() => setShowMobileCartSheet(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-md shadow-blue-600/20 shrink-0 cursor-pointer"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Lihat Keranjang</span>
        </button>
      </div>

      {/* Mobile Bottom Sheet for Cart */}
      {showMobileCartSheet && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end justify-center"
          onClick={() => setShowMobileCartSheet(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl max-h-[88vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2.5 shrink-0" />
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{renderCartPanel(true)}</div>
          </div>
        </div>
      )}

      {/* Held Drafts Queue Modal */}
      {showHeldDraftsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setShowHeldDraftsModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Antrean Draft Pesanan Kasir ({heldDrafts.length})
                </h3>
              </div>
              <button
                onClick={() => setShowHeldDraftsModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 max-h-[65vh] overflow-y-auto space-y-2.5">
              {heldDrafts.length === 0 ? (
                <div className="py-8 text-center text-slate-400 space-y-1.5">
                  <PauseCircle className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 stroke-[1.5]" />
                  <p className="text-xs font-semibold">Belum Ada Draft Antrean</p>
                  <p className="text-[11px] text-slate-400">
                    Gunakan tombol "Tahan" di keranjang untuk menyimpan pesanan sementara saat melayani pelanggan lain.
                  </p>
                </div>
              ) : (
                heldDrafts.map((d) => {
                  const sub = d.items.reduce((s, i) => s + i.subtotal, 0);
                  return (
                    <div
                      key={d.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {d.namaPesanan || 'Draft Pesanan'} — {d.customer.nama}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {d.items.length} item · {rupiah(sub)} · {fmtDateShort(d.savedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            resumeHeldDraft(d.id);
                            setShowHeldDraftsModal(false);
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Muat</span>
                        </button>
                        <button
                          onClick={() => deleteHeldDraft(d.id)}
                          className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Hapus draft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Calculation Modal */}
      {calcProduct && (
        <ProductCalcModal
          product={calcProduct}
          existingItem={editingCartItem}
          onClose={() => {
            setCalcProduct(null);
            setEditingCartItem(null);
          }}
          onSave={(item) => {
            if (editingCartItem) {
              updateCartItem(item);
            } else {
              addItemToCart(item);
            }
            setCalcProduct(null);
            setEditingCartItem(null);
          }}
        />
      )}

      {/* Combo Modal */}
      {showComboModal && (
        <ComboProductModal
          products={products}
          existingItem={editingCartItem}
          initialProducts={!editingCartItem ? compositeItems.map((c) => c.product) : undefined}
          onClose={() => {
            setShowComboModal(false);
            setEditingCartItem(null);
          }}
          onSave={(item) => {
            if (editingCartItem) {
              updateCartItem(item);
            } else {
              addItemToCart(item);
              clearCompositeCanvas(true);
            }
            setShowComboModal(false);
            setEditingCartItem(null);
          }}
        />
      )}

      {/* Custom Item Modal */}
      {showCustomItemModal && (
        <CustomItemModal
          existingItem={editingCartItem}
          onClose={() => {
            setShowCustomItemModal(false);
            setEditingCartItem(null);
          }}
          onSave={(item) => {
            if (editingCartItem) {
              updateCartItem(item);
            } else {
              addItemToCart(item);
            }
            setShowCustomItemModal(false);
            setEditingCartItem(null);
          }}
        />
      )}

      {/* Finalize Order Modal */}
      {showFinalizeOrder && (
        <FinalizeOrderModal
          total={grandTotal}
          customerName={cart.customer.nama}
          customerPhone={cart.customer.noWA}
          orderName={cart.namaPesanan}
          itemCount={cart.items.length}
          onClose={() => setShowFinalizeOrder(false)}
          onConfirm={(status, dp, metodePembayaran, uangDiterima) => {
            finalizeOrder(status, dp, metodePembayaran, uangDiterima);
            setShowFinalizeOrder(false);
            setShowMobileCartSheet(false);
          }}
        />
      )}

      {/* Finalize Quotation Modal */}
      {showFinalizeQuo && (
        <FinalizeQuotationModal
          total={grandTotal}
          customerName={cart.customer.nama}
          customerPhone={cart.customer.noWA}
          orderName={cart.namaPesanan}
          itemCount={cart.items.length}
          onClose={() => setShowFinalizeQuo(false)}
          onConfirm={(berlakuHingga) => {
            finalizeQuotation(berlakuHingga);
            setShowFinalizeQuo(false);
            setShowMobileCartSheet(false);
          }}
        />
      )}

      {/* Biaya Tambahan Modal */}
      {showBiayaModal && (
        <BiayaTambahanModal
          onClose={() => setShowBiayaModal(false)}
          onAdd={(nama, nominal) => addBiayaTambahan(nama, nominal)}
        />
      )}

      {/* Diskon Modal */}
      {showDiskonModal && (
        <DiskonModal
          currentDiskon={cart.diskon}
          onClose={() => setShowDiskonModal(false)}
          onSave={(d) => setDiskon(d)}
        />
      )}
    </div>
  );
};
