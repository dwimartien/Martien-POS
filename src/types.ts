export type UnitType = 'm2' | 'm1' | 'cm' | 'lembar' | 'unit' | 'custom' | 'jasa';
export type ProductionType = 'sendiri' | 'vendor';
export type OrderStatus = 'Proses' | 'Selesai';
export type PaymentStatus = 'Belum Bayar' | 'DP' | 'Lunas';
export type PaymentMethod = 'Tunai' | 'Transfer Bank' | 'QRIS';
export type QuotationStatus = 'Draft' | 'Dikonversi';

export type ProductCatalogType = 'jasa_desain' | 'paket_cetak';

export interface PaketJasa {
  id: string;
  nama: string;
  harga: number;
}

export interface VarianJasa {
  id: string;
  nama: string;
  paketList: PaketJasa[];
}

export interface Product {
  id: string;
  nama: string;
  tipeSatuan: UnitType;
  harga: number;
  hargaMinimum?: number;
  kategoriTampilan: string;
  jenisProduksi: ProductionType;
  kategoriTipe?: ProductCatalogType;
  namaVendor?: string;
  hargaVendor?: number;
  varianList?: VarianJasa[];
  enableRollRounding?: boolean;
  rollWidths?: number[];
}

export interface ComboComponent {
  produkId: string;
  nama: string;
  tipeSatuan: UnitType;
  harga: number;
  hargaMinimum: number;
  jenisProduksi: ProductionType;
  namaVendor?: string;
  hargaVendor: number;
  subtotal: number;
  raw: number;
  minApplied: boolean;
  vendorCost: number | null;
  detail?: Record<string, any>;
  varianNama?: string;
  paketNama?: string;
}

export interface CartItem {
  id: string;
  produkId: string | null;
  nama: string;
  keterangan?: string;
  tipeSatuan: UnitType;
  detail: Record<string, any>;
  subtotal: number;
  hargaSaatItu: number | null;
  calcText: string;
  minApplied: boolean;
  kategoriTipeSaatItu?: ProductCatalogType;
  jenisProduksiSaatItu?: ProductionType;
  namaVendorSaatItu?: string;
  hargaVendorSaatItu?: number | null;
  isCombo?: boolean;
  comboComponents?: ComboComponent[] | null;
  isCustomItem?: boolean;
}

export interface BiayaTambahan {
  id: string;
  nama: string;
  nominal: number;
}

export interface Diskon {
  tipe: 'nominal' | 'persen';
  nilai: number;
}

export interface Customer {
  nama: string;
  noWA: string;
}

export interface RetainerTask {
  id: string;
  judul: string;
  catatan?: string;
  deadline?: string;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
}

export interface Order {
  id: string;
  customer: Customer;
  namaPesanan?: string;
  estimasiSelesai?: string;
  items: CartItem[];
  biayaTambahan: BiayaTambahan[];
  diskon: Diskon;
  statusPesanan: OrderStatus;
  statusPembayaran: PaymentStatus;
  metodePembayaran?: PaymentMethod;
  nominalDP: number;
  uangDiterima?: number;
  total: number;
  tanggal: string;
  mergedInto: string | null;
  isLangganan?: boolean;
  kuotaLangganan?: number;
  tugasBerkala?: RetainerTask[];
  showTasksOnInvoice?: boolean;
  jamKerja?: number;
}

export interface HeldCartDraft {
  id: string;
  savedAt: string;
  customer: Customer;
  namaPesanan?: string;
  estimasiSelesai?: string;
  items: CartItem[];
  biayaTambahan: BiayaTambahan[];
  diskon: Diskon;
  isLangganan?: boolean;
  kuotaLangganan?: number;
}

export interface Invoice {
  id: string;
  nomorInvoice: number;
  orderId?: string;
  isMerged: boolean;
  orderIds?: string[];
  tanggal: string;
  estimasiSelesai?: string;
  statusPembayaran?: PaymentStatus;
  metodePembayaran?: PaymentMethod;
  nominalDP?: number;
  uangDiterima?: number;
  total?: number;
}

export interface Quotation {
  id: string;
  nomorQuotation: number;
  customer: Customer;
  namaPesanan?: string;
  items: CartItem[];
  biayaTambahan: BiayaTambahan[];
  diskon: Diskon;
  total: number;
  berlakuHingga?: string;
  status: QuotationStatus;
  convertedInvoiceId?: string | null;
  tanggal: string;
}

export interface SignatureStampItemLayout {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface SignatureStampLayout {
  align: 'left' | 'center' | 'right';
  stampOnTop: boolean;
  showOnSuratJalan?: boolean;
  signerLabel?: string;
  signature: SignatureStampItemLayout;
  stamp: SignatureStampItemLayout;
}

export interface Settings {
  namaUsaha: string;
  alamat: string;
  noWA: string;
  logoSvg: string;
  logoIncludesName: boolean;
  nextInvoiceNumber: number;
  nextQuotationNumber: number;
  categories: string[];
  securityPin: string;
  bankInfo: string;
  signatureImg: string;
  stampImg: string;
  qrisImg?: string;
  targetTarifPerJam?: number;
  signatureStampLayout?: SignatureStampLayout;
  watermarkEnabled: boolean;
  watermarkText: string;
  customVendors?: string[];
  enableSpkDocument?: boolean;
  enableSuratJalanDocument?: boolean;
}

export interface CustomerSummary {
  nama: string;
  noWA: string;
  totalOrder: number;
  totalOmzet: number;
  lastTanggal: string;
  orders: Order[];
}

export type ActiveWorkspace = 
  | 'dashboard' 
  | 'kasir' 
  | 'produk' 
  | 'invoice' 
  | 'quotation' 
  | 'pelanggan' 
  | 'piutang' 
  | 'pengaturan';
