import React, { useState } from 'react';
import {
  Package,
  Plus,
  Search,
  Settings as SettingsIcon,
  Trash2,
  Edit2,
  Lock,
  Unlock,
  Ruler,
  FileSpreadsheet,
  Box,
  Palette,
  Sparkles,
  Tag,
  Check,
  X,
  Building,
  Printer,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { Product, UnitType, VarianJasa, PaketJasa, ProductCatalogType } from '../../types';
import { rupiah, jasaPriceSummary, uid, UNIT_DESCRIPTION, UNIT_LABEL, getRecentVendors } from '../../utils/helpers';
import { PinPromptModal } from '../modals/PinPromptModal';

export const ProductWorkspace: React.FC = () => {
  const { products, orders, settings, saveProduct, deleteProduct, updateSettings, addToast } = usePOS();

  const [catalogFilter, setCatalogFilter] = useState<'semua' | 'jasa_desain' | 'paket_cetak'>('semua');
  const [selectedCat, setSelectedCat] = useState('Semua');
  const [search, setSearch] = useState('');
  const [showCatManage, setShowCatManage] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [showVendorManage, setShowVendorManage] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');

  // Product Edit/Add Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPriceUnlocked, setIsPriceUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form State for Product Modal
  const [formNama, setFormNama] = useState('');
  const [formTipeSatuan, setFormTipeSatuan] = useState<UnitType>('m2');
  const [formKategori, setFormKategori] = useState('');
  const [formKategoriTipe, setFormKategoriTipe] = useState<ProductCatalogType>('paket_cetak');
  const [formJenisProduksi, setFormJenisProduksi] = useState<'sendiri' | 'vendor'>('vendor');
  const [formNamaVendor, setFormNamaVendor] = useState('');
  const [formHarga, setFormHarga] = useState('');
  const [formHargaMin, setFormHargaMin] = useState('');
  const [formHargaVendor, setFormHargaVendor] = useState('');
  const [formVarianList, setFormVarianList] = useState<VarianJasa[]>([]);
  const [formEnableRollRounding, setFormEnableRollRounding] = useState(false);
  const [formRollWidths, setFormRollWidths] = useState<number[]>([1, 1.5, 2, 3.2]);
  const [newRollWidthInput, setNewRollWidthInput] = useState('');

  const categories = ['Semua', ...settings.categories];
  const recentVendors = React.useMemo(
    () => getRecentVendors(products, orders, settings.customVendors),
    [products, orders, settings.customVendors]
  );

  const filteredProducts = products.filter((p) => {
    const matchCat = selectedCat === 'Semua' || p.kategoriTampilan === selectedCat;
    const matchSearch = !search.trim() || p.nama.toLowerCase().includes(search.toLowerCase());
    const isJasa = p.kategoriTipe === 'jasa_desain' || p.tipeSatuan === 'jasa';
    const isCetak = !isJasa;
    const matchRole =
      catalogFilter === 'semua'
        ? true
        : catalogFilter === 'jasa_desain'
        ? isJasa
        : isCetak;
    return matchCat && matchSearch && matchRole;
  });

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setFormNama('');
    setFormTipeSatuan('m2');
    setFormKategori(settings.categories[0] || 'Umum');
    setFormKategoriTipe('paket_cetak');
    setFormJenisProduksi('vendor');
    setFormNamaVendor('');
    setFormHarga('');
    setFormHargaMin('');
    setFormHargaVendor('');
    setFormVarianList([
      {
        id: uid(),
        nama: 'Varian Standar',
        paketList: [{ id: uid(), nama: 'Paket Basic', harga: 50000 }],
      },
    ]);
    setFormEnableRollRounding(false);
    setFormRollWidths([1, 1.5, 2, 3.2]);
    setNewRollWidthInput('');
    setIsPriceUnlocked(true); // new product starts with price editable
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormNama(p.nama);
    setFormTipeSatuan(p.tipeSatuan);
    setFormKategori(p.kategoriTampilan);
    setFormKategoriTipe(p.kategoriTipe || (p.tipeSatuan === 'jasa' ? 'jasa_desain' : 'paket_cetak'));
    setFormJenisProduksi(p.jenisProduksi);
    setFormNamaVendor(p.namaVendor || '');
    setFormHarga((p.harga || 0).toString());
    setFormHargaMin((p.hargaMinimum || '').toString());
    setFormHargaVendor((p.hargaVendor || '').toString());
    setFormVarianList(p.varianList ? JSON.parse(JSON.stringify(p.varianList)) : []);
    setFormEnableRollRounding(Boolean(p.enableRollRounding));
    setFormRollWidths(
      p.rollWidths && p.rollWidths.length > 0 ? [...p.rollWidths].sort((a, b) => a - b) : [1, 1.5, 2, 3.2]
    );
    setNewRollWidthInput('');
    setIsPriceUnlocked(true); // Always unlocked for freelancer to edit without obstacle
    setIsModalOpen(true);
  };

  const handleAddRollWidth = () => {
    const val = parseFloat(newRollWidthInput.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) {
      addToast('Masukkan lebar bahan yang valid dalam meter (misal: 1.5).', 'error');
      return;
    }
    const roundedVal = Number(val.toFixed(2));
    if (formRollWidths.some((w) => Math.abs(w - roundedVal) < 1e-6)) {
      addToast(`Lebar ${roundedVal}m sudah ada di daftar.`, 'info');
      setNewRollWidthInput('');
      return;
    }
    setFormRollWidths((prev) => [...prev, roundedVal].sort((a, b) => a - b));
    setNewRollWidthInput('');
  };

  const handleTogglePresetRollWidth = (width: number) => {
    setFormRollWidths((prev) => {
      if (prev.some((w) => Math.abs(w - width) < 1e-6)) {
        return prev.filter((w) => Math.abs(w - width) >= 1e-6);
      }
      return [...prev, width].sort((a, b) => a - b);
    });
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNama.trim()) {
      addToast('Nama produk wajib diisi.', 'error');
      return;
    }

    if (formTipeSatuan === 'jasa') {
      const cleaned = formVarianList
        .map((v) => ({
          ...v,
          nama: v.nama.trim(),
          paketList: v.paketList.filter((pk) => pk.nama.trim() && pk.harga > 0),
        }))
        .filter((v) => v.nama && v.paketList.length > 0);

      if (cleaned.length === 0) {
        addToast('Produk jasa desain minimal harus memiliki 1 varian dan 1 paket harga yang valid.', 'error');
        return;
      }

      const minPrice = Math.min(...cleaned.flatMap((v) => v.paketList.map((pk) => pk.harga)));

      const p: Product = {
        id: editingProduct?.id || uid(),
        nama: formNama.trim(),
        tipeSatuan: 'jasa',
        harga: minPrice,
        hargaMinimum: 0,
        kategoriTampilan: formKategori,
        kategoriTipe: 'jasa_desain',
        jenisProduksi: 'sendiri',
        hargaVendor: 0,
        varianList: cleaned,
      };

      saveProduct(p);
      setIsModalOpen(false);
      return;
    }

    const hargaNum = parseFloat(formHarga) || 0;
    if (formTipeSatuan !== 'custom' && hargaNum <= 0) {
      addToast('Harga produk wajib diisi lebih dari 0.', 'error');
      return;
    }

    if (formTipeSatuan === 'm2' && formEnableRollRounding && formRollWidths.length === 0) {
      addToast('Tambahkan minimal 1 lebar bahan roll (meter) jika pembulatan diaktifkan.', 'error');
      return;
    }

    const p: Product = {
      id: editingProduct?.id || uid(),
      nama: formNama.trim(),
      tipeSatuan: formTipeSatuan,
      harga: hargaNum,
      hargaMinimum: parseFloat(formHargaMin) || 0,
      kategoriTampilan: formKategori,
      kategoriTipe: formKategoriTipe,
      jenisProduksi: formJenisProduksi,
      namaVendor: formJenisProduksi === 'vendor' ? (formNamaVendor.trim() || undefined) : undefined,
      hargaVendor: parseFloat(formHargaVendor) || 0,
      ...(formTipeSatuan === 'm2' && formEnableRollRounding
        ? {
            enableRollRounding: true,
            rollWidths: [...formRollWidths].sort((a, b) => a - b),
          }
        : {
            enableRollRounding: false,
            rollWidths: undefined,
          }),
    };

    saveProduct(p);
    setIsModalOpen(false);
  };

  // Category Management Handlers
  const handleAddCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (settings.categories.includes(trimmed)) {
      addToast('Kategori sudah ada', 'error');
      return;
    }
    updateSettings({ categories: [...settings.categories, trimmed] });
    setNewCatName('');
  };

  const handleRemoveCategory = (cat: string) => {
    updateSettings({ categories: settings.categories.filter((c) => c !== cat) });
    if (selectedCat === cat) setSelectedCat('Semua');
    addToast(`Kategori "${cat}" dihapus`);
  };

  const handleAddVendor = () => {
    const trimmed = newVendorName.trim();
    if (!trimmed) return;
    const currentList =
      settings.customVendors && settings.customVendors.length > 0
        ? settings.customVendors
        : recentVendors;
    if (currentList.some((v) => v.toLowerCase() === trimmed.toLowerCase())) {
      addToast('Vendor tersebut sudah ada di daftar', 'error');
      return;
    }
    updateSettings({ customVendors: [...currentList, trimmed] });
    setNewVendorName('');
    addToast(`Vendor "${trimmed}" berhasil ditambahkan ke daftar`);
  };

  const handleRemoveVendor = (vendorName: string) => {
    const currentList =
      settings.customVendors && settings.customVendors.length > 0
        ? settings.customVendors
        : recentVendors;
    const updated = currentList.filter((v) => v !== vendorName);
    updateSettings({ customVendors: updated });
    addToast(`Vendor "${vendorName}" dihapus dari daftar pilihan`);
  };

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Katalog & Tarif Produk</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daftar harga cetak per meter, lembar, stiker, jasa kreatif, dan rekanan vendor
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setShowVendorManage((prev) => !prev);
              setShowCatManage(false);
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
              showVendorManage
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
            title="Kelola nama-nama vendor percetakan rekanan"
          >
            <Building className={`w-4 h-4 ${showVendorManage ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
            <span>Kelola Vendor</span>
          </button>
          <button
            onClick={() => {
              setShowCatManage((prev) => !prev);
              setShowVendorManage(false);
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
              showCatManage
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            <SettingsIcon className={`w-4 h-4 ${showCatManage ? 'text-white' : 'text-slate-500'}`} />
            <span>Kelola Kategori</span>
          </button>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* Vendor Partners Management Drawer */}
      {showVendorManage && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Daftar Rekanan Vendor Percetakan</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Kelola daftar nama percetakan pihak ketiga untuk auto-suggest saat input produk atau kasir
              </p>
            </div>
            <button onClick={() => setShowVendorManage(false)} className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {recentVendors.map((v) => (
              <div
                key={v}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                <span className="text-slate-800 dark:text-slate-200 font-semibold">{v}</span>
                <button
                  onClick={() => handleRemoveVendor(v)}
                  className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  title={`Hapus "${v}" dari daftar cepat`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 max-w-md pt-1">
            <input
              type="text"
              placeholder="Ketik nama vendor percetakan baru (misal: Subur, Snapy, Mitra Grafika)..."
              value={newVendorName}
              onChange={(e) => setNewVendorName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddVendor();
                }
              }}
              className="flex-1 px-4 py-2 sm:py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full focus:border-blue-500 focus:outline-none dark:text-white"
            />
            <button
              onClick={handleAddVendor}
              className="px-4 py-2 sm:py-1.5 text-xs font-bold rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-2xs shrink-0 cursor-pointer"
            >
              Tambah Vendor
            </button>
          </div>
        </div>
      )}

      {/* Category Management Drawer */}
      {showCatManage && (
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-blue-600" />
              <span>Daftar Kategori Produk</span>
            </h3>
            <button onClick={() => setShowCatManage(false)} className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {settings.categories.map((c) => (
              <div
                key={c}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                <span className="text-slate-800 dark:text-slate-200">{c}</span>
                <button
                  onClick={() => handleRemoveCategory(c)}
                  className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  title="Hapus Kategori"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 max-w-md pt-2">
            <input
              type="text"
              placeholder="Nama kategori baru..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="flex-1 px-4 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full focus:border-blue-500 focus:outline-none dark:text-white"
            />
            <button
              onClick={handleAddCategory}
              className="px-4 py-1.5 text-xs font-bold rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Tambah
            </button>
          </div>
        </div>
      )}

      {/* Segmented Catalog Filter: Jasa Desain vs Paket Cetak */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:inline-flex p-1 bg-white dark:bg-slate-900 rounded-full border border-slate-200/80 dark:border-slate-800 gap-1 w-full sm:w-auto shadow-2xs">
          <button
            type="button"
            onClick={() => setCatalogFilter('semua')}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold transition-all truncate cursor-pointer ${
              catalogFilter === 'semua'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Semua ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setCatalogFilter('jasa_desain')}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 truncate cursor-pointer ${
              catalogFilter === 'jasa_desain'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Jasa Desain</span>
          </button>
          <button
            type="button"
            onClick={() => setCatalogFilter('paket_cetak')}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 truncate cursor-pointer ${
              catalogFilter === 'paket_cetak'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400'
            }`}
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Paket Cetak</span>
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Menampilkan <span className="font-bold text-slate-800 dark:text-slate-200">{filteredProducts.length}</span> item
        </p>
      </div>

      {/* Search and Category Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama produk atau layanan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-full focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCat(c)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCat === c
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-blue-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Product List Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredProducts.map((p) => {
          const isJasa = p.kategoriTipe === 'jasa_desain' || p.tipeSatuan === 'jasa';
          const isVendor = p.jenisProduksi === 'vendor';
          const marginEst = isVendor && p.hargaVendor ? Math.max(0, p.harga - p.hargaVendor) : null;
          const marginPct = isVendor && p.hargaVendor && p.harga > 0 ? Math.round((marginEst! / p.harga) * 100) : null;

          return (
            <div
              key={p.id}
              className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col justify-between hover:shadow-[0_8px_24px_rgba(37,99,235,0.08)] transition-all relative group"
            >
              {isJasa ? (
                <span className="absolute top-4 right-4 inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  <Palette className="w-3 h-3 shrink-0" />
                  <span>Jasa Desain</span>
                </span>
              ) : isVendor ? (
                <span className="absolute top-4 right-4 inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 max-w-[130px] truncate" title={p.namaVendor || 'Vendor Rekanan'}>
                  <Printer className="w-3 h-3 shrink-0 text-slate-500" />
                  <span className="truncate">{p.namaVendor || 'Vendor Cetak'}</span>
                </span>
              ) : (
                <span className="absolute top-4 right-4 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  Internal
                </span>
              )}

              <div>
                <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                  {p.tipeSatuan === 'm2' || p.tipeSatuan === 'm1' || p.tipeSatuan === 'cm' ? (
                    <Ruler className="w-5 h-5" />
                  ) : p.tipeSatuan === 'lembar' ? (
                    <FileSpreadsheet className="w-5 h-5" />
                  ) : p.tipeSatuan === 'unit' ? (
                    <Box className="w-5 h-5" />
                  ) : p.tipeSatuan === 'jasa' ? (
                    <Palette className="w-5 h-5" />
                  ) : (
                    <Sparkles className="w-5 h-5" />
                  )}
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {p.nama}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {UNIT_LABEL[p.tipeSatuan]} &middot; {p.kategoriTampilan}
                </p>
                {p.hargaMinimum ? (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                    Min. tagihan {rupiah(p.hargaMinimum)}
                  </p>
                ) : null}
                {p.tipeSatuan === 'm2' && p.enableRollRounding && p.rollWidths && p.rollWidths.length > 0 && (
                  <span className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 text-[10px] font-semibold">
                    Roll: {p.rollWidths.map((w) => `${w}m`).join(', ')}
                  </span>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block uppercase font-medium mb-1">Harga Klien</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200/80 dark:border-blue-800 text-xs font-extrabold text-blue-600 dark:text-blue-300 tabular-nums">
                    {jasaPriceSummary(p)}
                  </span>
                  {marginEst !== null && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono mt-0.5 truncate">
                      HPP: {rupiah(p.hargaVendor)} &middot; <span className="text-emerald-600 dark:text-emerald-400 font-bold">Laba {rupiah(marginEst)} ({marginPct}%)</span>
                    </span>
                  )}
                  {isJasa && (
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 block font-semibold mt-0.5">
                      100% Laba Bersih
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleOpenEditModal(p)}
                    className="p-1.5 rounded-full text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Edit Produk"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {confirmDeleteId === p.id ? (
                    <button
                      onClick={() => {
                        deleteProduct(p.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Hapus?
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Hapus Produk"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Product Edit / Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Data Produk' : 'Tambah Produk Baru'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Banner Vinyl Outdoor"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipe Satuan
                  </label>
                  <select
                    value={formTipeSatuan}
                    onChange={(e) => setFormTipeSatuan(e.target.value as UnitType)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  >
                    <option value="m2">Per Meter Persegi (m²) — Banner / Spanduk</option>
                    <option value="m1">Per Meter Lari (m¹) — Stiker Meteran</option>
                    <option value="cm">Per cm² — Cutting Stiker</option>
                    <option value="lembar">Per Lembar — Dokumen A3/A4</option>
                    <option value="unit">Per Unit / Pcs — Kartu Nama / Merchandise</option>
                    <option value="custom">Custom / Borongan — Diisi saat order</option>
                    <option value="jasa">Jasa Desain — Memiliki Varian & Paket</option>
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {UNIT_DESCRIPTION[formTipeSatuan]}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori Tampilan
                  </label>
                  <select
                    value={formKategori}
                    onChange={(e) => setFormKategori(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  >
                    {settings.categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formTipeSatuan !== 'jasa' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Klasifikasi Layanan & Produksi
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                    <button
                      type="button"
                      onClick={() => {
                        setFormJenisProduksi('sendiri');
                        setFormKategoriTipe('jasa_desain');
                      }}
                      className={`py-2 px-3 text-xs rounded-full transition-all text-center cursor-pointer ${
                        formJenisProduksi === 'sendiri' && formKategoriTipe === 'jasa_desain'
                          ? 'bg-blue-600 text-white shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 shrink-0" />
                        <span>Jasa Desain Murni</span>
                      </span>
                      <span className="block text-[10px] font-normal opacity-80">100% Margin Kreatif</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormJenisProduksi('vendor');
                        setFormKategoriTipe('paket_cetak');
                      }}
                      className={`py-2 px-3 text-xs rounded-full transition-all text-center cursor-pointer ${
                        formJenisProduksi === 'vendor' || formKategoriTipe === 'paket_cetak'
                          ? 'bg-blue-600 text-white shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <Printer className="w-3.5 h-3.5 shrink-0" />
                        <span>Paket Cetak (Vendor)</span>
                      </span>
                      <span className="block text-[10px] font-normal opacity-80">Cetak luar + HPP Modal</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Price Section with PIN Lock for security */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Pengaturan Harga & Modal
                  </span>
                  {!isPriceUnlocked && editingProduct ? (
                    <button
                      type="button"
                      onClick={() => setShowPinModal(true)}
                      className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Buka Kunci PIN</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Unlock className="w-3 h-3" /> Terbuka
                    </span>
                  )}
                </div>

                {formTipeSatuan === 'jasa' ? (
                  <div className="space-y-3">
                    <p className="text-[11px] text-slate-500">
                      Kelola varian dan paket harga jasa desain:
                    </p>
                    {formVarianList.map((varian, vi) => (
                      <div
                        key={varian.id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            placeholder="Nama Varian (mis. Desain Logo)"
                            value={varian.nama}
                            disabled={!isPriceUnlocked}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormVarianList((prev) =>
                                prev.map((v, i) => (i === vi ? { ...v, nama: val } : v))
                              );
                            }}
                            className="flex-1 px-2.5 py-1 text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white"
                          />
                          <button
                            type="button"
                            disabled={!isPriceUnlocked}
                            onClick={() =>
                              setFormVarianList((prev) => prev.filter((_, i) => i !== vi))
                            }
                            className="text-slate-400 hover:text-rose-500 disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="space-y-1.5 pl-1 sm:pl-2">
                          {varian.paketList.map((pk, pi) => (
                            <div key={pk.id} className="flex items-center gap-1.5 sm:gap-2">
                              <input
                                type="text"
                                placeholder="Nama Paket (Basic, Pro, dll)"
                                value={pk.nama}
                                disabled={!isPriceUnlocked}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormVarianList((prev) =>
                                    prev.map((v, i) =>
                                      i === vi
                                        ? {
                                            ...v,
                                            paketList: v.paketList.map((pitem, pidx) =>
                                              pidx === pi ? { ...pitem, nama: val } : pitem
                                            ),
                                          }
                                        : v
                                    )
                                  );
                                }}
                                className="flex-1 min-w-0 px-2 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white"
                              />
                              <input
                                type="number"
                                placeholder="Harga (Rp)"
                                value={pk.harga || ''}
                                disabled={!isPriceUnlocked}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  setFormVarianList((prev) =>
                                    prev.map((v, i) =>
                                      i === vi
                                        ? {
                                            ...v,
                                            paketList: v.paketList.map((pitem, pidx) =>
                                              pidx === pi ? { ...pitem, harga: val } : pitem
                                            ),
                                          }
                                        : v
                                    )
                                  );
                                }}
                                className="w-24 sm:w-28 shrink-0 px-2 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg dark:text-white font-mono"
                              />
                              <button
                                type="button"
                                disabled={!isPriceUnlocked}
                                onClick={() =>
                                  setFormVarianList((prev) =>
                                    prev.map((v, i) =>
                                      i === vi
                                        ? {
                                            ...v,
                                            paketList: v.paketList.filter((_, pidx) => pidx !== pi),
                                          }
                                        : v
                                    )
                                  )
                                }
                                className="shrink-0 p-1 text-slate-400 hover:text-rose-500 disabled:opacity-40 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            disabled={!isPriceUnlocked}
                            onClick={() =>
                              setFormVarianList((prev) =>
                                prev.map((v, i) =>
                                  i === vi
                                    ? {
                                        ...v,
                                        paketList: [
                                          ...v.paketList,
                                          { id: uid(), nama: 'Paket Baru', harga: 50000 },
                                        ],
                                      }
                                    : v
                                )
                              )
                            }
                            className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-40"
                          >
                            + Tambah Paket
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={!isPriceUnlocked}
                      onClick={() =>
                        setFormVarianList((prev) => [
                          ...prev,
                          {
                            id: uid(),
                            nama: 'Varian Baru',
                            paketList: [{ id: uid(), nama: 'Paket Standar', harga: 75000 }],
                          },
                        ])
                      }
                      className="px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-100 disabled:opacity-40 cursor-pointer"
                    >
                      + Tambah Varian Jasa
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Harga Jual Satuan (Rp)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          disabled={!isPriceUnlocked}
                          value={formHarga}
                          onChange={(e) => setFormHarga(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white disabled:opacity-60 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Harga Minimum (Rp, opsional)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          disabled={!isPriceUnlocked}
                          value={formHargaMin}
                          onChange={(e) => setFormHargaMin(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white disabled:opacity-60 font-mono"
                          placeholder="0 jika tanpa batas minimum"
                        />
                      </div>
                    </div>

                    {(formJenisProduksi === 'vendor' || formKategoriTipe === 'paket_cetak') && (
                      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Nama Percetakan / Vendor Rekanan (Opsional)
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              disabled={!isPriceUnlocked}
                              value={formNamaVendor}
                              onChange={(e) => setFormNamaVendor(e.target.value)}
                              className="w-full px-3 py-2 pr-8 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white disabled:opacity-60"
                              placeholder="Kosongkan atau pilih di bawah..."
                            />
                            {formNamaVendor && isPriceUnlocked && (
                              <button
                                type="button"
                                onClick={() => setFormNamaVendor('')}
                                title="Hapus pilihan vendor"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {recentVendors.length > 0 && isPriceUnlocked && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {recentVendors.slice(0, 6).map((v) => {
                                const active = formNamaVendor === v;
                                return (
                                  <button
                                    type="button"
                                    key={v}
                                    onClick={() => setFormNamaVendor(active ? '' : v)}
                                    title={active ? 'Klik lagi untuk membatalkan pilihan' : `Pilih ${v}`}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-full border transition-all cursor-pointer ${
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
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Harga Modal dari Vendor (HPP Cetak per satuan)
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            disabled={!isPriceUnlocked}
                            value={formHargaVendor}
                            onChange={(e) => setFormHargaVendor(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white disabled:opacity-60 font-mono"
                            placeholder="Masukkan modal vendor..."
                          />
                        </div>

                        {/* Real-time Profit Calculation */}
                        <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-950 dark:text-emerald-100">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-emerald-900 dark:text-emerald-300">
                              Estimasi Laba Bersih Anda:
                            </span>
                            <span className="font-extrabold text-emerald-700 dark:text-emerald-400 font-mono text-sm">
                              {rupiah(Math.max(0, (parseFloat(formHarga) || 0) - (parseFloat(formHargaVendor) || 0)))}
                              {parseFloat(formHarga) > 0 && (
                                <span className="text-xs font-bold ml-1">
                                  ({Math.round((Math.max(0, (parseFloat(formHarga) || 0) - (parseFloat(formHargaVendor) || 0)) / (parseFloat(formHarga) || 1)) * 100)}%)
                                </span>
                              )}
                            </span>
                          </div>
                          <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 mt-1">
                            Klien ditagih {rupiah(parseFloat(formHarga) || 0)}, dipotong HPP cetak {rupiah(parseFloat(formHargaVendor) || 0)} ke {formNamaVendor || 'vendor'}.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {formTipeSatuan === 'm2' && (
                <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formEnableRollRounding}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormEnableRollRounding(checked);
                        if (checked && formRollWidths.length === 0) {
                          setFormRollWidths([1, 1.5, 2, 3.2]);
                        }
                      }}
                      className="mt-0.5 w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">
                        Aktifkan Pembulatan ke Lebar Bahan (Roll)
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        Sisi terpendek banner otomatis dibulatkan naik ke lebar bahan terdekat &amp; dibebankan ke tagihan pelanggan.
                      </span>
                    </div>
                  </label>

                  {formEnableRollRounding && (
                    <div className="space-y-3 pt-2 border-t border-blue-200/70 dark:border-blue-800/60">
                      <div>
                        <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Daftar Lebar Bahan Tersedia (meter):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {formRollWidths.length === 0 ? (
                            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                              Belum ada lebar bahan. Tambahkan minimal 1 ukuran.
                            </span>
                          ) : (
                            formRollWidths.map((w) => (
                              <span
                                key={w}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600 text-white text-xs font-bold shadow-2xs"
                              >
                                <span>{w} m</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormRollWidths((prev) => prev.filter((item) => item !== w))
                                  }
                                  className="p-0.5 rounded-full hover:bg-blue-700 text-blue-100 hover:text-white cursor-pointer"
                                  title={`Hapus lebar ${w}m`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0.1"
                          placeholder="Ketik lebar bahan, misal: 1.05 atau 2.2"
                          value={newRollWidthInput}
                          onChange={(e) => setNewRollWidthInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddRollWidth();
                            }
                          }}
                          className="flex-1 px-3.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={handleAddRollWidth}
                          className="px-4 py-1.5 text-xs font-bold rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-2xs shrink-0 cursor-pointer"
                        >
                          + Tambah
                        </button>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          Pilihan Cepat Standar Percetakan:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {[1, 1.5, 2, 2.5, 3, 3.2].map((preset) => {
                            const selected = formRollWidths.some((w) => Math.abs(w - preset) < 1e-6);
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => handleTogglePresetRollWidth(preset)}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-blue-100 dark:bg-blue-900/70 border-blue-400 text-blue-700 dark:text-blue-200'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                                }`}
                              >
                                {selected ? `✓ ${preset}m` : `+ ${preset}m`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-full cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-sm cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Produk</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PIN Prompt Modal for unlocking price editing */}
      {showPinModal && (
        <PinPromptModal
          title="Buka Kunci Edit Harga"
          description="Masukkan PIN keamanan untuk mengubah harga jual produk atau modal vendor."
          onSuccess={() => {
            setIsPriceUnlocked(true);
            addToast('Kunci harga terbuka untuk diedit');
          }}
          onClose={() => setShowPinModal(false)}
        />
      )}
    </div>
  );
};
