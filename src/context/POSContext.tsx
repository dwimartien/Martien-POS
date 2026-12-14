import React, { createContext, useContext, useEffect, useState, useMemo, useRef } from 'react';
import {
  ActiveWorkspace,
  BiayaTambahan,
  CartItem,
  Customer,
  CustomerSummary,
  Diskon,
  HeldCartDraft,
  Invoice,
  Order,
  PaymentMethod,
  PaymentStatus,
  Product,
  Quotation,
  RetainerTask,
  Settings,
} from '../types';
import {
  calculateCartTotals,
  cleanFirestoreData,
  DEFAULT_SIGNATURE_STAMP_LAYOUT,
  getActiveInvoices,
  getSignatureStampLayout,
  mergeCloudAndLocalData,
  normalizeOrdersAndInvoices,
  normalizeOrderStatus,
  normalizeProducts,
  parseFirestoreRestValue,
  parseFirestoreTimestampMs,
  toFirestoreRestFields,
  uid,
} from '../utils/helpers';

const POS_LAST_UPDATED_KEY = 'pos_last_updated';
const POS_PENDING_SYNC_KEY = 'pos_pending_sync';
const POS_DELETED_IDS_KEY = 'pos_deleted_ids';
const POS_REST_REFRESH_KEY = 'pos_fb_refresh_token';
const POS_REST_META_KEY = 'pos_fb_rest_meta';

declare global {
  interface Window {
    firebase?: any;
  }
}

export const DEFAULT_SETTINGS: Settings = {
  namaUsaha: 'Martien Design',
  alamat: 'Jl. Percetakan Grafika Mandiri No. 12',
  noWA: '081234567890',
  logoSvg: '',
  logoIncludesName: false,
  nextInvoiceNumber: 1,
  nextQuotationNumber: 1,
  categories: ['Banner & Spanduk', 'Cetak Dokumen', 'Kartu Nama', 'Stiker', 'Jasa Desain'],
  securityPin: '1234',
  bankInfo: 'BCA 1234567890 a/n Martien Design\nBRI 0987654321 a/n Dwi Martien\nKonfirmasi bukti transfer ke nomor WhatsApp usaha.',
  signatureImg: '',
  stampImg: '',
  qrisImg: '',
  targetTarifPerJam: 0,
  signatureStampLayout: DEFAULT_SIGNATURE_STAMP_LAYOUT,
  watermarkEnabled: false,
  watermarkText: 'MARTIEN DESIGN',
  customVendors: ['Subur Printing', 'Snapy', 'Primagraphia', 'Bintang Grafika', 'Bintang Sempurna'],
  enableSpkDocument: false,
  enableSuratJalanDocument: false,
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-banner-vinyl',
    nama: 'Banner Vinyl Outdoor (280gr)',
    tipeSatuan: 'm2',
    harga: 25000,
    hargaMinimum: 50000,
    kategoriTampilan: 'Banner & Spanduk',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
  },
  {
    id: 'prod-banner-korchin',
    nama: 'Banner Korchin Semi-Glossy (380gr)',
    tipeSatuan: 'm2',
    harga: 40000,
    hargaMinimum: 60000,
    kategoriTampilan: 'Banner & Spanduk',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
  },
  {
    id: 'prod-a3-bontak',
    nama: 'Cetak A3+ Stiker Bontak / Cromo',
    tipeSatuan: 'lembar',
    harga: 5000,
    hargaMinimum: 0,
    kategoriTampilan: 'Cetak Dokumen',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
  },
  {
    id: 'prod-a3-vinyl',
    nama: 'Cetak A3+ Stiker Vinyl Waterproof',
    tipeSatuan: 'lembar',
    harga: 9000,
    hargaMinimum: 0,
    kategoriTampilan: 'Cetak Dokumen',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
  },
  {
    id: 'prod-kartu-nama',
    nama: 'Kartu Nama Eksklusif (1 Box / 100 Pcs)',
    tipeSatuan: 'unit',
    harga: 35000,
    hargaMinimum: 0,
    kategoriTampilan: 'Kartu Nama',
    jenisProduksi: 'vendor',
    hargaVendor: 25000,
  },
  {
    id: 'prod-stiker-meteran',
    nama: 'Stiker Vinyl Meteran (Lebar 100cm)',
    tipeSatuan: 'm1',
    harga: 25000,
    hargaMinimum: 25000,
    kategoriTampilan: 'Stiker',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
  },
  {
    id: 'prod-cutting-sticker',
    nama: 'Cutting Stiker Oracal Presisi',
    tipeSatuan: 'cm',
    harga: 50,
    hargaMinimum: 15000,
    kategoriTampilan: 'Stiker',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
  },
  {
    id: 'prod-jasa-logo',
    nama: 'Jasa Desain Identitas Brand & Logo',
    tipeSatuan: 'jasa',
    harga: 150000,
    kategoriTampilan: 'Jasa Desain',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
    varianList: [
      {
        id: 'var-logo',
        nama: 'Desain Logo Profesional',
        paketList: [
          { id: 'pk-basic', nama: 'Paket Basic (1 Konsep, Revisi 2x)', harga: 150000 },
          { id: 'pk-standard', nama: 'Paket Standard (3 Konsep, Revisi 5x, File Master)', harga: 300000 },
          { id: 'pk-premium', nama: 'Paket Premium (Full Brand Guidelines + Kartu Nama)', harga: 600000 },
        ],
      },
      {
        id: 'var-kemasan',
        nama: 'Desain Label & Kemasan Produk',
        paketList: [
          { id: 'pk-label-simple', nama: 'Label Simple 2D', harga: 100000 },
          { id: 'pk-label-3d', nama: 'Label + 3D Mockup Box', harga: 250000 },
        ],
      },
    ],
  },
];

export interface CartDraft {
  customer: Customer;
  namaPesanan: string;
  estimasiSelesai?: string;
  items: CartItem[];
  biayaTambahan: BiayaTambahan[];
  diskon: Diskon;
  isLangganan?: boolean;
  kuotaLangganan?: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  type?: 'success' | 'error' | 'info';
}

interface POSContextType {
  products: Product[];
  orders: Order[];
  invoices: Invoice[];
  quotations: Quotation[];
  settings: Settings;
  cart: CartDraft;
  heldDrafts: HeldCartDraft[];
  activeWorkspace: ActiveWorkspace;
  setActiveWorkspace: (ws: ActiveWorkspace) => void;
  currentInvoiceId: string | null;
  setCurrentInvoiceId: (id: string | null) => void;
  currentQuotationId: string | null;
  setCurrentQuotationId: (id: string | null) => void;
  mobileDetailView: boolean;
  setMobileDetailView: (val: boolean) => void;
  cartEditMode: { type: 'order' | 'quotation'; id: string; invoiceId?: string; mergedOrderIds?: string[] } | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  fbSyncStatus: 'off' | 'connecting' | 'synced' | 'error';
  fbConnectionMode: 'none' | 'google' | 'token';
  fbLastSyncedAt: number | null;
  fbUser: any;
  fbAuthDomain: string;
  changeFbAuthDomain: (domain: string) => void;
  fbAuthError: { code: string; message: string; domain?: string } | null;
  clearFbAuthError: () => void;
  loginGoogle: () => Promise<void>;
  logoutGoogle: () => Promise<void>;
  pullFromCloudNow: (customUid?: string) => Promise<boolean>;
  syncNow: () => Promise<boolean>;
  connectWithCloudToken: (rawTokenOrJson: string) => Promise<boolean>;
  toasts: ToastMessage[];
  addToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;

  // Cart operations
  addItemToCart: (item: CartItem) => void;
  updateCartItem: (item: CartItem) => void;
  removeCartItem: (id: string) => void;
  addBiayaTambahan: (nama: string, nominal: number) => void;
  removeBiayaTambahan: (id: string) => void;
  setDiskon: (diskon: Diskon) => void;
  setCustomerInfo: (cust: Partial<Customer>) => void;
  setNamaPesanan: (nama: string) => void;
  setEstimasiSelesai: (dateStr: string) => void;
  setCartRetainer: (patch: { isLangganan?: boolean; kuotaLangganan?: number }) => void;
  clearCart: () => void;
  holdCurrentCart: () => boolean;
  resumeHeldDraft: (draftId: string) => void;
  deleteHeldDraft: (draftId: string) => void;
  startEditOrder: (invoice: Invoice) => void;
  startEditQuotation: (quotation: Quotation) => void;
  cancelCartEdit: () => void;
  saveCartEdit: () => void;

  // Product CRUD
  saveProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;

  // Order & Invoice Operations
  finalizeOrder: (
    statusPembayaran: PaymentStatus,
    nominalDP: number,
    metodePembayaran?: PaymentMethod,
    uangDiterima?: number
  ) => string;
  finalizeQuotation: (berlakuHingga?: string) => string;
  updateOrderStatus: (orderId: string, status: Order['statusPesanan']) => void;
  updateOrderWorkHours: (
    orderId: string,
    jamKerja: number,
    options?: { silentToast?: boolean }
  ) => void;
  updateOrderRetainerConfig: (
    orderId: string,
    patch: { isLangganan?: boolean; kuotaLangganan?: number; showTasksOnInvoice?: boolean }
  ) => void;
  addRetainerTask: (
    orderId: string,
    task: { judul: string; deadline?: string; catatan?: string }
  ) => void;
  toggleRetainerTaskStatus: (orderId: string, taskId: string) => void;
  deleteRetainerTask: (orderId: string, taskId: string) => void;
  duplicateRetainerInvoice: (invoiceId: string) => string | null;
  updatePaymentStatus: (
    invoiceId: string,
    status: PaymentStatus,
    nominalDP?: number,
    metodePembayaran?: PaymentMethod,
    uangDiterima?: number
  ) => void;
  deleteOrder: (orderId: string) => void;
  deleteInvoice: (invoiceId: string) => void;
  deleteInvoices: (invoiceIds: string[]) => void;
  mergeOrders: (orderIds: string[]) => string | null;
  undoMergeInvoice: (invoiceId: string) => void;
  convertQuotationToInvoice: (quotationId: string) => string;
  deleteQuotation: (quotationId: string) => void;

  // Settings
  updateSettings: (newSettings: Partial<Settings>, options?: { silentToast?: boolean }) => void;
  resetAllData: () => void;
  importBackupData: (data: any) => boolean;

  // Customer Analytics
  customers: CustomerSummary[];
}

const POSContext = createContext<POSContextType | undefined>(undefined);

export const POSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('products');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizeProducts(parsed).products;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return INITIAL_PRODUCTS;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const savedOrders = localStorage.getItem('orders');
      const savedInvoices = localStorage.getItem('invoices');
      const parsedOrders = savedOrders ? JSON.parse(savedOrders) : [];
      const parsedInvoices = savedInvoices ? JSON.parse(savedInvoices) : [];
      if (Array.isArray(parsedOrders)) {
        return normalizeOrdersAndInvoices(
          parsedOrders,
          Array.isArray(parsedInvoices) ? parsedInvoices : []
        ).orders;
      }
    } catch (e) {}
    return [];
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    try {
      const savedOrders = localStorage.getItem('orders');
      const savedInvoices = localStorage.getItem('invoices');
      const parsedOrders = savedOrders ? JSON.parse(savedOrders) : [];
      const parsedInvoices = savedInvoices ? JSON.parse(savedInvoices) : [];
      if (Array.isArray(parsedInvoices)) {
        return normalizeOrdersAndInvoices(
          Array.isArray(parsedOrders) ? parsedOrders : [],
          parsedInvoices
        ).invoices;
      }
    } catch (e) {}
    return [];
  });

  // Ensure any legacy v1 invoice (where total / statusPembayaran lived only on Order) is hydrated
  useEffect(() => {
    if (invoices.length === 0 || orders.length === 0) return;
    const { orders: normOrd, invoices: normInv, changed } = normalizeOrdersAndInvoices(orders, invoices);
    if (changed) {
      setOrders(normOrd);
      setInvoices(normInv);
    }
  }, [orders, invoices]);

  // Ensure any legacy v1 Jasa Desain product (where harga was saved as 0 and packages live in varianList) is hydrated
  useEffect(() => {
    if (products.length === 0) return;
    const { products: normProd, changed } = normalizeProducts(products);
    if (changed) {
      setProducts(normProd);
    }
  }, [products]);

  const [quotations, setQuotations] = useState<Quotation[]>(() => {
    try {
      const saved = localStorage.getItem('quotations');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          signatureStampLayout: getSignatureStampLayout(parsed?.signatureStampLayout),
        };
      }
    } catch (e) {}
    return DEFAULT_SETTINGS;
  });

  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspace>(() => {
    try {
      const saved = localStorage.getItem('currentPage') as ActiveWorkspace;
      if (saved) return saved;
    } catch (e) {}
    return 'dashboard';
  });

  const [currentInvoiceId, setCurrentInvoiceId] = useState<string | null>(null);
  const [currentQuotationId, setCurrentQuotationId] = useState<string | null>(null);
  const [mobileDetailView, setMobileDetailView] = useState<boolean>(false);

  const [cart, setCart] = useState<CartDraft>({
    customer: { nama: '', noWA: '' },
    namaPesanan: '',
    estimasiSelesai: '',
    items: [],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    isLangganan: false,
    kuotaLangganan: 0,
  });

  const [heldDrafts, setHeldDrafts] = useState<HeldCartDraft[]>(() => {
    try {
      const saved = localStorage.getItem('heldDrafts');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  const [cartEditMode, setCartEditMode] = useState<{
    type: 'order' | 'quotation';
    id: string;
    invoiceId?: string;
    mergedOrderIds?: string[];
  } | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [fbSyncStatus, setFbSyncStatus] = useState<'off' | 'connecting' | 'synced' | 'error'>('off');
  const [fbConnectionMode, setFbConnectionMode] = useState<'none' | 'google' | 'token'>('none');
  const [fbLastSyncedAt, setFbLastSyncedAt] = useState<number | null>(null);
  const [fbUser, setFbUser] = useState<any>(null);
  const [fbAuthDomain, setFbAuthDomain] = useState<string>(() => {
    return localStorage.getItem('pos_fb_auth_domain') || 'pos-martien-design.web.app';
  });
  const [fbAuthError, setFbAuthError] = useState<{ code: string; message: string; domain?: string } | null>(null);

  const isCloudHydratedRef = useRef<boolean>(false);
  const suppressNextPushRef = useRef<boolean>(false);
  const localRevisionRef = useRef<number>(0);
  const lastStartedPushRevRef = useRef<number>(0);
  const isPushingRef = useRef<boolean>(false);
  const queuedPushRef = useRef<boolean>(false);
  const lastRemoteUpdateTimeRef = useRef<number>(0);
  const lastPushErrorToastAtRef = useRef<number>(0);
  const fbUserRef = useRef<any>(null);
  const restSessionRef = useRef<{
    uid: string;
    email: string;
    displayName: string;
    refreshToken: string;
    idToken: string;
    expiresAt: number;
  } | null>(null);

  const latestStateRef = useRef({
    products,
    orders,
    invoices,
    quotations,
    settings,
  });
  latestStateRef.current = { products, orders, invoices, quotations, settings };
  fbUserRef.current = fbUser;

  const clearFbAuthError = () => setFbAuthError(null);

  const addToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = uid();
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('theme', next);
    addToast(next === 'dark' ? 'Mode Gelap (Dark Mode) aktif' : 'Mode Terang (Light Mode) aktif', 'info');
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [theme]);

  // Persist local state to localStorage without bumping pos_last_updated (only genuine mutations bump pos_last_updated)
  useEffect(() => {
    try {
      localStorage.setItem('products', JSON.stringify(products));
      localStorage.setItem('orders', JSON.stringify(orders));
      localStorage.setItem('invoices', JSON.stringify(invoices));
      localStorage.setItem('quotations', JSON.stringify(quotations));
      localStorage.setItem('settings', JSON.stringify(settings));
      localStorage.setItem('heldDrafts', JSON.stringify(heldDrafts));
      localStorage.setItem('currentPage', activeWorkspace);
    } catch (e) {
      console.error('LocalStorage persist error', e);
    }
  }, [products, orders, invoices, quotations, settings, heldDrafts, activeWorkspace]);

  // Firebase Setup & Sync (Project: pos-martien-design)
  const FIREBASE_CONFIG = useMemo(
    () => ({
      apiKey: 'AIzaSyCd7ENEDoa2mXSMMtEs0VL4Ikh6XLjjnGE',
      authDomain: fbAuthDomain,
      projectId: 'pos-martien-design',
      storageBucket: 'pos-martien-design.firebasestorage.app',
      messagingSenderId: '263293279248',
      appId: '1:263293279248:web:178b13c3a2db5644423e95',
    }),
    [fbAuthDomain]
  );

  const changeFbAuthDomain = (domain: string) => {
    const clean = domain.trim();
    if (!clean) return;
    setFbAuthDomain(clean);
    localStorage.setItem('pos_fb_auth_domain', clean);
    try {
      if (window.firebase && window.firebase.apps && window.firebase.apps.length > 0) {
        Promise.all(window.firebase.apps.map((app: any) => app.delete())).then(() => {
          window.firebase.initializeApp({
            ...FIREBASE_CONFIG,
            authDomain: clean,
          });
        });
      }
    } catch (e) {
      console.error('Re-init Firebase domain error', e);
    }
    addToast(`Auth Domain diubah ke: ${clean}`);
  };

  const getDeletedIds = (): string[] => {
    try {
      const raw = JSON.parse(localStorage.getItem(POS_DELETED_IDS_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string' && Boolean(x)) : [];
    } catch (e) {
      return [];
    }
  };

  const recordDeletedIds = (ids: string[]) => {
    try {
      const existing = getDeletedIds();
      const merged = Array.from(new Set([...existing, ...ids.filter(Boolean)])).slice(-500);
      localStorage.setItem(POS_DELETED_IDS_KEY, JSON.stringify(merged));
    } catch (e) {}
  };

  const markLocalMutation = (
    patch?: Partial<{
      products: Product[];
      orders: Order[];
      invoices: Invoice[];
      quotations: Quotation[];
      settings: Settings;
    }>
  ) => {
    localRevisionRef.current += 1;
    if (patch) {
      latestStateRef.current = {
        ...latestStateRef.current,
        ...patch,
      };
      try {
        if (patch.products !== undefined) localStorage.setItem('products', JSON.stringify(patch.products));
        if (patch.orders !== undefined) localStorage.setItem('orders', JSON.stringify(patch.orders));
        if (patch.invoices !== undefined) localStorage.setItem('invoices', JSON.stringify(patch.invoices));
        if (patch.quotations !== undefined) localStorage.setItem('quotations', JSON.stringify(patch.quotations));
        if (patch.settings !== undefined) localStorage.setItem('settings', JSON.stringify(patch.settings));
      } catch (e) {
        console.error('LocalStorage immediate persist error', e);
      }
    }
    try {
      localStorage.setItem(POS_LAST_UPDATED_KEY, String(Date.now()));
      localStorage.setItem(POS_PENDING_SYNC_KEY, '1');
    } catch (e) {}
  };

  const ensureValidRestToken = async (
    forceRefresh = false
  ): Promise<{ idToken: string; uid: string } | null> => {
    let session = restSessionRef.current;
    if (!session) {
      const savedRefresh = localStorage.getItem(POS_REST_REFRESH_KEY) || '';
      if (!savedRefresh) return null;
      let savedMeta: any = {};
      try {
        savedMeta = JSON.parse(localStorage.getItem(POS_REST_META_KEY) || '{}');
      } catch (e) {}
      session = {
        uid: savedMeta.uid || '',
        email: savedMeta.email || '',
        displayName: savedMeta.displayName || '',
        refreshToken: savedRefresh,
        idToken: '',
        expiresAt: 0,
      };
      restSessionRef.current = session;
    }

    if (!forceRefresh && session.idToken && session.uid && Date.now() < session.expiresAt - 120_000) {
      return { idToken: session.idToken, uid: session.uid };
    }

    if (!session.refreshToken) {
      return session.idToken && session.uid ? { idToken: session.idToken, uid: session.uid } : null;
    }

    const tokenRes = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_CONFIG.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}`,
      }
    );
    const tokenData = await tokenRes.json();
    if (tokenData.id_token && tokenData.user_id) {
      const nextRefresh = tokenData.refresh_token || session.refreshToken;
      const expiresInMs = (Number(tokenData.expires_in) || 3600) * 1000;
      restSessionRef.current = {
        ...session,
        uid: tokenData.user_id,
        refreshToken: nextRefresh,
        idToken: tokenData.id_token,
        expiresAt: Date.now() + expiresInMs,
      };
      localStorage.setItem(POS_REST_REFRESH_KEY, nextRefresh);
      localStorage.setItem(
        POS_REST_META_KEY,
        JSON.stringify({
          uid: tokenData.user_id,
          email: restSessionRef.current.email,
          displayName: restSessionRef.current.displayName,
        })
      );
      return { idToken: tokenData.id_token, uid: tokenData.user_id };
    }

    const errMsg = String(tokenData.error?.message || '');
    if (
      errMsg.includes('INVALID_REFRESH_TOKEN') ||
      errMsg.includes('TOKEN_EXPIRED') ||
      errMsg.includes('USER_DISABLED')
    ) {
      localStorage.removeItem(POS_REST_REFRESH_KEY);
      localStorage.removeItem(POS_REST_META_KEY);
      restSessionRef.current = null;
    }
    throw new Error(errMsg || 'Gagal memperbarui sesi token cloud');
  };

  const readFirestoreDocViaRest = async (
    targetUid: string,
    idToken: string
  ): Promise<{ exists: boolean; data?: any; remoteTimeMs: number }> => {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/kasirPercetakan/${encodeURIComponent(targetUid)}`;
    let docRes = await fetch(docUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (docRes.status === 401) {
      const refreshed = await ensureValidRestToken(true);
      if (refreshed) {
        docRes = await fetch(docUrl, {
          headers: { Authorization: `Bearer ${refreshed.idToken}` },
        });
      }
    }
    if (docRes.status === 404) {
      return { exists: false, remoteTimeMs: 0 };
    }
    const docJson = await docRes.json();
    if (!docRes.ok || docJson.error) {
      throw new Error(docJson.error?.message || 'Gagal membaca koleksi kasirPercetakan');
    }
    const remoteData = parseFirestoreRestValue({ mapValue: { fields: docJson.fields || {} } });
    const remoteTimeMs = parseFirestoreTimestampMs(remoteData?.updatedAt, docJson.updateTime);
    return { exists: true, data: remoteData, remoteTimeMs };
  };

  const writeFirestoreDocViaRest = async (
    targetUid: string,
    idToken: string,
    payload: Record<string, any>,
    keepalive = false
  ): Promise<number> => {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/kasirPercetakan/${encodeURIComponent(targetUid)}`;
    const nowIso = new Date().toISOString();
    const body = JSON.stringify({
      fields: toFirestoreRestFields(payload, nowIso),
    });

    let res = await fetch(docUrl, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body,
      keepalive,
    });

    if (res.status === 401) {
      const refreshed = await ensureValidRestToken(true);
      if (refreshed) {
        res = await fetch(docUrl, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${refreshed.idToken}`,
          },
          body,
          keepalive,
        });
      }
    }

    const resJson = await res.json().catch(() => ({}));
    if (!res.ok || resJson.error) {
      throw new Error(resJson.error?.message || `Firestore REST write failed (${res.status})`);
    }
    const serverMs = parseFirestoreTimestampMs(undefined, resJson.updateTime) || Date.now();
    lastRemoteUpdateTimeRef.current = Math.max(lastRemoteUpdateTimeRef.current, serverMs);
    return serverMs;
  };

  const pushToFirebaseNow = async (opts?: {
    immediateToastOnError?: boolean;
    keepalive?: boolean;
  }): Promise<boolean> => {
    const activeSdkUser = window.firebase?.auth?.()?.currentUser;
    const targetUid = activeSdkUser?.uid || restSessionRef.current?.uid || fbUserRef.current?.uid;
    if (!targetUid || !isCloudHydratedRef.current) return false;

    if (isPushingRef.current) {
      queuedPushRef.current = true;
      return true;
    }

    isPushingRef.current = true;
    const pushingRev = localRevisionRef.current;
    lastStartedPushRevRef.current = pushingRev;

    try {
      const snapState = latestStateRef.current;
      const cleanPayload = cleanFirestoreData({
        products: snapState.products,
        orders: snapState.orders,
        invoices: snapState.invoices,
        quotations: snapState.quotations,
        settings: snapState.settings,
        deletedIds: getDeletedIds(),
      });

      if (activeSdkUser && activeSdkUser.uid === targetUid && window.firebase) {
        const db = window.firebase.firestore();
        await db
          .collection('kasirPercetakan')
          .doc(targetUid)
          .set({
            ...cleanPayload,
            updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
          });
      } else if (restSessionRef.current || localStorage.getItem(POS_REST_REFRESH_KEY)) {
        const authTokens = await ensureValidRestToken();
        if (!authTokens) {
          throw new Error('Sesi token cloud berakhir. Hubungkan ulang di Pengaturan.');
        }
        await writeFirestoreDocViaRest(authTokens.uid, authTokens.idToken, cleanPayload, Boolean(opts?.keepalive));
      } else {
        throw new Error('Akun Google belum login di SDK ataupun Token Cloud.');
      }

      if (localRevisionRef.current === pushingRev) {
        localStorage.setItem(POS_PENDING_SYNC_KEY, '0');
      }
      setFbLastSyncedAt(Date.now());
      setFbSyncStatus('synced');
      return true;
    } catch (e: any) {
      console.error('Firebase sync error:', e);
      setFbSyncStatus('error');
      const now = Date.now();
      if (opts?.immediateToastOnError || now - lastPushErrorToastAtRef.current > 15000) {
        lastPushErrorToastAtRef.current = now;
        addToast(
          'Perubahan belum tersimpan ke database Cloud. Periksa koneksi atau login ulang di Pengaturan.',
          'error'
        );
      }
      return false;
    } finally {
      isPushingRef.current = false;
      if (queuedPushRef.current || localRevisionRef.current > pushingRev) {
        queuedPushRef.current = false;
        void pushToFirebaseNow();
      }
    }
  };

  // Helper to merge & hydrate remote Firestore document into local state losslessly
  const hydrateAndMergeRemoteDoc = async (
    remote: any,
    options?: {
      remoteTimeMs?: number;
      forceRemoteAuthority?: boolean;
      writeBackTarget?: { type: 'sdk'; docRef: any } | { type: 'rest'; uid: string; idToken: string } | null;
    }
  ) => {
    const readLocalArray = <T,>(key: string, fallback: T[]): T[] => {
      try {
        const s = localStorage.getItem(key);
        const parsed = s ? JSON.parse(s) : null;
        return Array.isArray(parsed) ? parsed : fallback;
      } catch (e) {
        return fallback;
      }
    };
    const readLocalSettings = (): Settings => {
      try {
        const s = localStorage.getItem('settings');
        if (s) {
          const parsed = JSON.parse(s);
          return {
            ...DEFAULT_SETTINGS,
            ...parsed,
            signatureStampLayout: getSignatureStampLayout(parsed?.signatureStampLayout),
          };
        }
        return DEFAULT_SETTINGS;
      } catch (e) {
        return DEFAULT_SETTINGS;
      }
    };

    const localProducts = readLocalArray<Product>('products', []);
    const localOrders = readLocalArray<Order>('orders', []);
    const localInvoices = readLocalArray<Invoice>('invoices', []);
    const localQuotations = readLocalArray<Quotation>('quotations', []);
    const localSettings = readLocalSettings();
    const localDeletedIds = getDeletedIds();
    const localTime = parseInt(localStorage.getItem(POS_LAST_UPDATED_KEY) || '0', 10) || 0;
    const hasPendingLocalChanges = localStorage.getItem(POS_PENDING_SYNC_KEY) === '1';

    const remoteTimeMs =
      options?.remoteTimeMs !== undefined
        ? options.remoteTimeMs
        : parseFirestoreTimestampMs(remote?.updatedAt);

    if (remoteTimeMs > 0) {
      lastRemoteUpdateTimeRef.current = Math.max(lastRemoteUpdateTimeRef.current, remoteTimeMs);
    }

    const merged = mergeCloudAndLocalData(
      remote || {},
      {
        products: localProducts,
        orders: localOrders,
        invoices: localInvoices,
        quotations: localQuotations,
        settings: localSettings,
        deletedIds: localDeletedIds,
        localUpdatedAt: localTime,
        hasPendingLocalChanges,
      },
      {
        remoteTimeMs,
        defaultSettings: DEFAULT_SETTINGS,
        initialProducts: INITIAL_PRODUCTS,
        forceRemoteAuthority: options?.forceRemoteAuthority,
      }
    );

    // Prevent the reactive push useEffect from echoing remote data back to Firestore
    suppressNextPushRef.current = true;
    latestStateRef.current = {
      products: merged.products,
      orders: merged.orders,
      invoices: merged.invoices,
      quotations: merged.quotations,
      settings: merged.settings,
    };

    setProducts(merged.products);
    setOrders(merged.orders);
    setInvoices(merged.invoices);
    setQuotations(merged.quotations);
    setSettings(merged.settings);
    setCurrentInvoiceId((prev) =>
      prev && merged.invoices.some((i) => i.id === prev) ? prev : merged.invoices[0]?.id || null
    );
    setCurrentQuotationId((prev) =>
      prev && merged.quotations.some((q) => q.id === prev) ? prev : merged.quotations[0]?.id || null
    );

    try {
      localStorage.setItem('products', JSON.stringify(merged.products));
      localStorage.setItem('orders', JSON.stringify(merged.orders));
      localStorage.setItem('invoices', JSON.stringify(merged.invoices));
      localStorage.setItem('quotations', JSON.stringify(merged.quotations));
      localStorage.setItem('settings', JSON.stringify(merged.settings));
      localStorage.setItem(POS_DELETED_IDS_KEY, JSON.stringify(merged.deletedIds));
      if (!merged.shouldWriteBack) {
        localStorage.setItem(POS_PENDING_SYNC_KEY, '0');
        localStorage.setItem(POS_LAST_UPDATED_KEY, String(remoteTimeMs || Date.now()));
      }
    } catch (e) {
      console.error('LocalStorage hydrate write error', e);
    }

    // Mark hydrated BEFORE write-back so subsequent mutations can push immediately
    isCloudHydratedRef.current = true;

    if (merged.shouldWriteBack && options?.writeBackTarget) {
      const cleanPayload = cleanFirestoreData({
        products: merged.products,
        orders: merged.orders,
        invoices: merged.invoices,
        quotations: merged.quotations,
        settings: merged.settings,
        deletedIds: merged.deletedIds,
      });

      try {
        if (options.writeBackTarget.type === 'sdk' && window.firebase) {
          await options.writeBackTarget.docRef.set({
            ...cleanPayload,
            updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
          });
          localStorage.setItem(POS_PENDING_SYNC_KEY, '0');
          lastStartedPushRevRef.current = localRevisionRef.current;
        } else if (options.writeBackTarget.type === 'rest') {
          await writeFirestoreDocViaRest(
            options.writeBackTarget.uid,
            options.writeBackTarget.idToken,
            cleanPayload
          );
          localStorage.setItem(POS_PENDING_SYNC_KEY, '0');
          lastStartedPushRevRef.current = localRevisionRef.current;
        }
      } catch (writeErr) {
        console.error('Firestore write-back after merge failed:', writeErr);
      }
    }

    setFbLastSyncedAt(Date.now());

    return {
      invoiceCount: merged.invoices.length,
      orderCount: merged.orders.length,
      quotationCount: merged.quotations.length,
    };
  };

  const pullRestCloudSilently = async (showErrorToast = false): Promise<boolean> => {
    try {
      const tokens = await ensureValidRestToken();
      if (!tokens) return false;

      // Flush unsynced local mutations before pulling remote state so local edits are never overwritten
      if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current) {
        await pushToFirebaseNow();
      }

      const remoteDoc = await readFirestoreDocViaRest(tokens.uid, tokens.idToken);
      if (remoteDoc.exists) {
        // If already hydrated and remote timestamp hasn't moved forward and no pending changes, skip re-render
        if (
          isCloudHydratedRef.current &&
          remoteDoc.remoteTimeMs > 0 &&
          remoteDoc.remoteTimeMs <= lastRemoteUpdateTimeRef.current &&
          localStorage.getItem(POS_PENDING_SYNC_KEY) !== '1'
        ) {
          setFbSyncStatus('synced');
          return true;
        }
        await hydrateAndMergeRemoteDoc(remoteDoc.data, {
          remoteTimeMs: remoteDoc.remoteTimeMs,
          forceRemoteAuthority: localStorage.getItem(POS_PENDING_SYNC_KEY) !== '1',
          writeBackTarget: { type: 'rest', uid: tokens.uid, idToken: tokens.idToken },
        });
      } else {
        const snapState = latestStateRef.current;
        await writeFirestoreDocViaRest(tokens.uid, tokens.idToken, {
          ...snapState,
          deletedIds: getDeletedIds(),
        });
        isCloudHydratedRef.current = true;
      }
      setFbSyncStatus('synced');
      return true;
    } catch (err: any) {
      console.error('REST cloud sync error:', err);
      setFbSyncStatus('error');
      if (showErrorToast) {
        addToast('Gagal sinkron Cloud: ' + (err?.message || 'Periksa sesi Token Cloud'), 'error');
      }
      return false;
    }
  };

  const pullFromCloudNow = async (customUid?: string): Promise<boolean> => {
    try {
      const activeSdkUser = window.firebase?.auth?.()?.currentUser;
      const targetUid = customUid?.trim() || activeSdkUser?.uid || restSessionRef.current?.uid || fbUser?.uid;

      // If connected via REST token (and no custom UID override), use REST API directly
      if (!customUid?.trim() && !activeSdkUser && (restSessionRef.current || localStorage.getItem(POS_REST_REFRESH_KEY))) {
        setFbSyncStatus('connecting');
        const tokens = await ensureValidRestToken();
        if (!tokens) {
          setFbSyncStatus('error');
          addToast('Sesi Token Cloud berakhir. Silakan tempel ulang Token di Pengaturan.', 'error');
          return false;
        }
        if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current) {
          await pushToFirebaseNow();
        }
        const remoteDoc = await readFirestoreDocViaRest(tokens.uid, tokens.idToken);
        if (remoteDoc.exists) {
          const stats = await hydrateAndMergeRemoteDoc(remoteDoc.data, {
            remoteTimeMs: remoteDoc.remoteTimeMs,
            writeBackTarget: { type: 'rest', uid: tokens.uid, idToken: tokens.idToken },
          });
          setFbSyncStatus('synced');
          addToast(
            `Tersinkron! ${stats.invoiceCount} faktur & ${stats.orderCount} pesanan dimuat dari Firebase Cloud.`
          );
          return true;
        } else {
          await writeFirestoreDocViaRest(tokens.uid, tokens.idToken, {
            ...latestStateRef.current,
            deletedIds: getDeletedIds(),
          });
          isCloudHydratedRef.current = true;
          setFbSyncStatus('synced');
          addToast('Data lokal berhasil diunggah ke Firebase Cloud!');
          return true;
        }
      }

      if (!window.firebase) {
        addToast('Firebase SDK belum termuat di browser', 'error');
        return false;
      }
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(FIREBASE_CONFIG);
      }
      const db = window.firebase.firestore();
      setFbSyncStatus('connecting');

      if (targetUid) {
        if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current && activeSdkUser?.uid === targetUid) {
          await pushToFirebaseNow();
        }
        const docRef = db.collection('kasirPercetakan').doc(targetUid);
        const snap = await docRef.get();
        if (snap.exists) {
          const data = snap.data();
          const stats = await hydrateAndMergeRemoteDoc(data, {
            remoteTimeMs: parseFirestoreTimestampMs(data?.updatedAt),
            writeBackTarget: activeSdkUser?.uid === targetUid ? { type: 'sdk', docRef } : null,
          });
          setFbSyncStatus('synced');
          addToast(
            `Berhasil memuat ${stats.invoiceCount} faktur & ${stats.orderCount} pesanan dari Firebase!`
          );
          return true;
        } else {
          addToast(`Dokumen cloud untuk UID "${targetUid}" belum ditemukan di koleksi kasirPercetakan.`, 'info');
          setFbSyncStatus(fbUser ? 'synced' : 'off');
          return false;
        }
      }

      const colSnap = await db.collection('kasirPercetakan').limit(5).get();
      if (!colSnap.empty) {
        let totalInv = 0;
        let totalOrd = 0;
        for (const docSnap of colSnap.docs) {
          const data = docSnap.data();
          const stats = await hydrateAndMergeRemoteDoc(data, {
            remoteTimeMs: parseFirestoreTimestampMs(data?.updatedAt),
          });
          totalInv = stats.invoiceCount;
          totalOrd = stats.orderCount;
        }
        setFbSyncStatus('synced');
        addToast(`Berhasil memuat ${totalInv} faktur & ${totalOrd} pesanan dari Cloud!`);
        return true;
      } else {
        addToast('Tidak ada dokumen yang ditemukan di koleksi kasirPercetakan.', 'info');
        setFbSyncStatus('off');
        return false;
      }
    } catch (err: any) {
      console.error('Manual cloud pull failed:', err);
      setFbSyncStatus('error');
      addToast(
        'Gagal menarik data Cloud: Pastikan Anda sudah Login Google atau Token Cloud masih berlaku.',
        'error'
      );
      return false;
    }
  };

  const syncNow = async (): Promise<boolean> => {
    if (!fbUserRef.current) {
      addToast('Tersimpan di perangkat ini. Masuk Google di Pengaturan agar sinkron antar perangkat.', 'info');
      return false;
    }
    setFbSyncStatus('connecting');
    const pushed = await pushToFirebaseNow({ immediateToastOnError: true });
    const pulled = await pullFromCloudNow();
    return pushed && pulled;
  };

  // Connect & pull directly from Firestore REST API using Refresh Token, ID Token, or JSON from pos-martien-design.web.app (Bypasses Authorized Domains!)
  const connectWithCloudToken = async (rawTokenOrJson: string): Promise<boolean> => {
    const trimmed = rawTokenOrJson.trim();
    if (!trimmed) return false;
    setFbSyncStatus('connecting');
    try {
      let refreshToken = '';
      let idToken = '';
      let expiresInSec = 3600;
      let userId = '';
      let email = '';
      let displayName = '';

      if (trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        // Check if it's a direct POS backup JSON (contains invoices/orders/products)
        if (Array.isArray(parsed.invoices) || Array.isArray(parsed.orders) || Array.isArray(parsed.products)) {
          const stats = await hydrateAndMergeRemoteDoc(parsed, {
            remoteTimeMs: parseFirestoreTimestampMs(parsed.updatedAt || parsed.exportedAt),
          });
          setFbSyncStatus(fbUserRef.current ? 'synced' : 'off');
          addToast(`Berhasil memuat ${stats.invoiceCount} faktur & ${stats.orderCount} pesanan!`);
          return true;
        }
        // Check if it's a Firebase Auth user JSON from IndexedDB / pos-martien-design.web.app
        refreshToken = parsed.stsTokenManager?.refreshToken || parsed.refreshToken || '';
        idToken = parsed.stsTokenManager?.accessToken || parsed.idToken || '';
        userId = parsed.uid || parsed.localId || parsed.user_id || '';
        email = parsed.email || '';
        displayName = parsed.displayName || '';
      } else {
        refreshToken = trimmed;
      }

      // Exchange refreshToken via securetoken.googleapis.com (works from ANY domain!)
      if (refreshToken) {
        const tokenRes = await fetch(
          `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_CONFIG.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
          }
        );
        const tokenData = await tokenRes.json();
        if (tokenData.id_token && tokenData.user_id) {
          idToken = tokenData.id_token;
          userId = tokenData.user_id;
          expiresInSec = Number(tokenData.expires_in) || 3600;
          refreshToken = tokenData.refresh_token || refreshToken;
          localStorage.setItem(POS_REST_REFRESH_KEY, refreshToken);
        } else if (!idToken) {
          throw new Error(tokenData.error?.message || 'Token tidak valid atau sudah kedaluwarsa');
        }
      }

      // Lookup user info if email/userId is still unknown
      if (idToken && (!userId || !email)) {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_CONFIG.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          }
        );
        const lookupData = await lookupRes.json();
        const u = lookupData.users?.[0];
        if (u) {
          userId = userId || u.localId;
          email = u.email || email;
          displayName = u.displayName || displayName;
        }
      }

      if (!idToken || !userId) {
        throw new Error('Tidak dapat menemukan UID atau Token yang valid');
      }

      const sessionMeta = {
        uid: userId,
        email: email || 'Akun Cloud',
        displayName: displayName || email || 'Akun Cloud Terhubung',
      };
      restSessionRef.current = {
        ...sessionMeta,
        refreshToken,
        idToken,
        expiresAt: Date.now() + expiresInSec * 1000,
      };
      localStorage.setItem(POS_REST_META_KEY, JSON.stringify(sessionMeta));
      if (refreshToken) {
        localStorage.setItem(POS_REST_REFRESH_KEY, refreshToken);
      }

      const remoteDoc = await readFirestoreDocViaRest(userId, idToken);
      let stats = {
        invoiceCount: latestStateRef.current.invoices.length,
        orderCount: latestStateRef.current.orders.length,
        quotationCount: latestStateRef.current.quotations.length,
      };

      if (remoteDoc.exists) {
        stats = await hydrateAndMergeRemoteDoc(remoteDoc.data, {
          remoteTimeMs: remoteDoc.remoteTimeMs,
          writeBackTarget: { type: 'rest', uid: userId, idToken },
        });
      } else {
        await writeFirestoreDocViaRest(userId, idToken, {
          ...latestStateRef.current,
          deletedIds: getDeletedIds(),
        });
        isCloudHydratedRef.current = true;
      }

      setFbUser(sessionMeta);
      setFbConnectionMode('token');
      setFbAuthError(null);
      setFbSyncStatus('synced');
      addToast(
        `Terhubung! ${stats.invoiceCount} faktur & ${stats.orderCount} pesanan tersinkron dengan Firebase Cloud.`
      );
      return true;
    } catch (err: any) {
      console.error('Cloud token connect failed:', err);
      setFbSyncStatus('error');
      addToast('Gagal memuat dari Token/JSON: ' + (err.message || 'Periksa kembali input Anda'), 'error');
      return false;
    }
  };

  useEffect(() => {
    let isDisposed = false;
    let unsubscribeSnapshot: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;

    const restoreSavedRestSession = async () => {
      const savedRefresh = localStorage.getItem(POS_REST_REFRESH_KEY);
      if (!savedRefresh || isDisposed) {
        if (!isDisposed) {
          isCloudHydratedRef.current = false;
          setFbUser(null);
          setFbConnectionMode('none');
          setFbSyncStatus('off');
        }
        return;
      }

      setFbSyncStatus('connecting');
      try {
        const tokens = await ensureValidRestToken();
        if (!tokens || isDisposed) {
          setFbUser(null);
          setFbConnectionMode('none');
          setFbSyncStatus('off');
          return;
        }
        let meta: any = {};
        try {
          meta = JSON.parse(localStorage.getItem(POS_REST_META_KEY) || '{}');
        } catch (e) {}

        const userObj = {
          uid: tokens.uid,
          email: meta.email || 'Akun Cloud',
          displayName: meta.displayName || meta.email || 'Akun Cloud Terhubung',
        };
        restSessionRef.current = {
          ...(restSessionRef.current || {
            refreshToken: savedRefresh,
            idToken: tokens.idToken,
            expiresAt: Date.now() + 3000_000,
          }),
          ...userObj,
        };

        const remoteDoc = await readFirestoreDocViaRest(tokens.uid, tokens.idToken);
        if (isDisposed) return;

        if (remoteDoc.exists) {
          await hydrateAndMergeRemoteDoc(remoteDoc.data, {
            remoteTimeMs: remoteDoc.remoteTimeMs,
            writeBackTarget: { type: 'rest', uid: tokens.uid, idToken: tokens.idToken },
          });
        } else {
          await writeFirestoreDocViaRest(tokens.uid, tokens.idToken, {
            ...latestStateRef.current,
            deletedIds: getDeletedIds(),
          });
          isCloudHydratedRef.current = true;
        }

        if (!isDisposed) {
          setFbUser(userObj);
          setFbConnectionMode('token');
          setFbAuthError(null);
          setFbSyncStatus('synced');
        }
      } catch (err) {
        console.error('Failed to restore REST cloud session:', err);
        if (!isDisposed) {
          setFbSyncStatus('error');
        }
      }
    };

    if (!window.firebase || !FIREBASE_CONFIG.apiKey) {
      void restoreSavedRestSession();
      return () => {
        isDisposed = true;
      };
    }

    try {
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(FIREBASE_CONFIG);
      }
      const auth = window.firebase.auth();
      const db = window.firebase.firestore();

      unsubscribeAuth = auth.onAuthStateChanged(async (user: any) => {
        if (unsubscribeSnapshot) {
          unsubscribeSnapshot();
          unsubscribeSnapshot = null;
        }

        if (user) {
          restSessionRef.current = null;
          isCloudHydratedRef.current = false;
          setFbUser(user);
          setFbConnectionMode('google');
          setFbAuthError(null);
          setFbSyncStatus('connecting');
          try {
            const docRef = db.collection('kasirPercetakan').doc(user.uid);
            const snap = await docRef.get();
            if (isDisposed) return;

            if (snap.exists) {
              const data = snap.data();
              const stats = await hydrateAndMergeRemoteDoc(data, {
                remoteTimeMs: parseFirestoreTimestampMs(data?.updatedAt),
                writeBackTarget: { type: 'sdk', docRef },
              });
              addToast(
                `Tersinkron! ${stats.invoiceCount} faktur & ${stats.orderCount} pesanan dimuat dari akun ${user.email || 'Google'}.`
              );
            } else {
              const snapState = latestStateRef.current;
              const cleanInitialPayload = cleanFirestoreData({
                products: snapState.products.length > 0 ? snapState.products : INITIAL_PRODUCTS,
                orders: snapState.orders,
                invoices: snapState.invoices,
                quotations: snapState.quotations,
                settings: snapState.settings,
                deletedIds: getDeletedIds(),
              });
              await docRef.set({
                ...cleanInitialPayload,
                updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
              });
              localStorage.setItem(POS_PENDING_SYNC_KEY, '0');
              isCloudHydratedRef.current = true;
            }
            setFbLastSyncedAt(Date.now());
            setFbSyncStatus('synced');

            // Attach live onSnapshot listener so updates made on another device arrive immediately
            unsubscribeSnapshot = docRef.onSnapshot(
              (liveSnap: any) => {
                if (isDisposed || !liveSnap.exists) return;
                if (liveSnap.metadata?.hasPendingWrites) return;
                const liveData = liveSnap.data();
                const remoteMs = parseFirestoreTimestampMs(liveData?.updatedAt);
                if (remoteMs > 0 && remoteMs <= lastRemoteUpdateTimeRef.current) return;
                if (remoteMs > 0) lastRemoteUpdateTimeRef.current = remoteMs;

                const hasPending = localStorage.getItem(POS_PENDING_SYNC_KEY) === '1';
                void hydrateAndMergeRemoteDoc(liveData, {
                  remoteTimeMs: remoteMs,
                  forceRemoteAuthority: !hasPending,
                  writeBackTarget: hasPending ? { type: 'sdk', docRef } : null,
                });
              },
              (snapErr: any) => {
                console.error('Firestore realtime onSnapshot error:', snapErr);
                setFbSyncStatus('error');
              }
            );
          } catch (e) {
            console.error('Firebase pull/merge failed', e);
            isCloudHydratedRef.current = true;
            setFbSyncStatus('error');
          }
        } else {
          await restoreSavedRestSession();
        }
      });
    } catch (err) {
      console.error('Firebase init error', err);
      void restoreSavedRestSession();
    }

    return () => {
      isDisposed = true;
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [FIREBASE_CONFIG]);

  // Safety-net debounced push (immediate pushes already fire on mutations, this catches any remaining state sync)
  useEffect(() => {
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }
    if (
      fbUser &&
      isCloudHydratedRef.current &&
      localRevisionRef.current > lastStartedPushRevRef.current
    ) {
      const timer = setTimeout(() => {
        void pushToFirebaseNow();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [products, orders, invoices, quotations, settings, fbUser]);

  // Background polling for REST-token sessions + visibility/focus flush & refresh for mobile/desktop
  useEffect(() => {
    if (!fbUser) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current) {
          void pushToFirebaseNow({ keepalive: true });
        }
      } else if (document.visibilityState === 'visible') {
        if (fbConnectionMode === 'token') {
          void pullRestCloudSilently(false);
        } else if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current) {
          void pushToFirebaseNow();
        }
      }
    };

    const handleFocus = () => {
      if (fbConnectionMode === 'token') {
        void pullRestCloudSilently(false);
      } else if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current) {
        void pushToFirebaseNow();
      }
    };

    const handlePageHide = () => {
      if (localStorage.getItem(POS_PENDING_SYNC_KEY) === '1' && isCloudHydratedRef.current) {
        void pushToFirebaseNow({ keepalive: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);

    let pollTimer: number | null = null;
    if (fbConnectionMode === 'token') {
      pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void pullRestCloudSilently(false);
        }
      }, 10000);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [fbUser, fbConnectionMode]);

  const loginGoogle = async () => {
    if (!window.firebase) {
      addToast('Firebase SDK tidak tersedia di browser ini', 'error');
      return;
    }
    try {
      setFbAuthError(null);
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await window.firebase.auth().signInWithPopup(provider);
      addToast('Berhasil masuk dengan Google');
    } catch (err: any) {
      console.error('Google login failed', err);
      const code = err?.code || '';
      const currentDomain = window.location.hostname;
      if (code === 'auth/unauthorized-domain' || (err?.message && err.message.includes('unauthorized-domain'))) {
        setFbAuthError({
          code: 'auth/unauthorized-domain',
          message: `Domain aplikasi ini (${currentDomain}) belum didaftarkan di Authorized Domains pada Firebase Console (proyek: pos-martien-design).`,
          domain: currentDomain,
        });
        setActiveWorkspace('pengaturan');
        addToast(`Domain ${currentDomain} perlu ditambahkan ke Authorized Domains di Firebase Console`, 'error');
      } else {
        setFbAuthError({
          code: code || 'auth/error',
          message: err?.message || 'Gagal masuk dengan Google',
          domain: currentDomain,
        });
        addToast('Gagal masuk Google: ' + (err.message || 'Coba lagi'), 'error');
      }
    }
  };

  const logoutGoogle = async () => {
    try {
      isCloudHydratedRef.current = false;
      restSessionRef.current = null;
      lastRemoteUpdateTimeRef.current = 0;
      localStorage.removeItem(POS_REST_REFRESH_KEY);
      localStorage.removeItem(POS_REST_META_KEY);
      if (window.firebase?.auth) {
        await window.firebase.auth().signOut();
      }
      setFbUser(null);
      setFbConnectionMode('none');
      setFbLastSyncedAt(null);
      setFbSyncStatus('off');
      addToast('Berhasil keluar akun');
    } catch (err: any) {
      console.error(err);
    }
  };

  // Cart Handlers
  const addItemToCart = (item: CartItem) => {
    setCart((prev) => ({
      ...prev,
      items: [...prev.items, item],
    }));
    addToast(`${item.nama} ditambahkan ke pesanan`);
  };

  const updateCartItem = (updatedItem: CartItem) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === updatedItem.id ? updatedItem : i)),
    }));
    addToast('Item pesanan diperbarui');
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
    }));
    addToast('Item dihapus dari pesanan');
  };

  const addBiayaTambahan = (nama: string, nominal: number) => {
    setCart((prev) => ({
      ...prev,
      biayaTambahan: [...prev.biayaTambahan, { id: uid(), nama, nominal }],
    }));
    addToast(`Biaya "${nama}" ditambahkan`);
  };

  const removeBiayaTambahan = (id: string) => {
    setCart((prev) => ({
      ...prev,
      biayaTambahan: prev.biayaTambahan.filter((b) => b.id !== id),
    }));
  };

  const setDiskon = (diskon: Diskon) => {
    setCart((prev) => ({ ...prev, diskon }));
    addToast('Diskon diperbarui');
  };

  const setCustomerInfo = (cust: Partial<Customer>) => {
    setCart((prev) => ({
      ...prev,
      customer: { ...prev.customer, ...cust },
    }));
  };

  const setNamaPesanan = (namaPesanan: string) => {
    setCart((prev) => ({ ...prev, namaPesanan }));
  };

  const setEstimasiSelesai = (estimasiSelesai: string) => {
    setCart((prev) => ({ ...prev, estimasiSelesai }));
  };

  const setCartRetainer = (patch: { isLangganan?: boolean; kuotaLangganan?: number }) => {
    setCart((prev) => ({ ...prev, ...patch }));
  };

  const clearCart = () => {
    setCart({
      customer: { nama: '', noWA: '' },
      namaPesanan: '',
      estimasiSelesai: '',
      items: [],
      biayaTambahan: [],
      diskon: { tipe: 'nominal', nilai: 0 },
      isLangganan: false,
      kuotaLangganan: 0,
    });
    setCartEditMode(null);
  };

  const holdCurrentCart = (): boolean => {
    if (cart.items.length === 0) {
      addToast('Keranjang masih kosong, tambahkan produk terlebih dahulu', 'error');
      return false;
    }
    const newDraft: HeldCartDraft = {
      id: uid(),
      savedAt: new Date().toISOString(),
      customer: {
        nama: cart.customer.nama.trim() || 'Pelanggan Antrean',
        noWA: cart.customer.noWA.trim(),
      },
      namaPesanan: cart.namaPesanan.trim() || `Draft #${heldDrafts.length + 1}`,
      estimasiSelesai: cart.estimasiSelesai || '',
      items: cart.items.map((i) => ({ ...i })),
      biayaTambahan: cart.biayaTambahan.map((b) => ({ ...b })),
      diskon: { ...cart.diskon },
      isLangganan: Boolean(cart.isLangganan),
      kuotaLangganan: Number(cart.kuotaLangganan) || 0,
    };
    setHeldDrafts((prev) => [newDraft, ...prev]);
    clearCart();
    addToast(`Pesanan "${newDraft.namaPesanan}" disimpan ke Draft Antrean Kasir`, 'info');
    return true;
  };

  const resumeHeldDraft = (draftId: string) => {
    if (cartEditMode) {
      addToast('Selesaikan atau batalkan Mode Revisi terlebih dahulu sebelum memuat draft antrean.', 'error');
      return;
    }
    const target = heldDrafts.find((d) => d.id === draftId);
    if (!target) return;

    const displacedDraft: HeldCartDraft | null =
      cart.items.length > 0
        ? {
            id: uid(),
            savedAt: new Date().toISOString(),
            customer: {
              nama: cart.customer.nama.trim() || 'Pelanggan Antrean',
              noWA: cart.customer.noWA.trim(),
            },
            namaPesanan: cart.namaPesanan.trim() || `Draft #${heldDrafts.length + 1}`,
            estimasiSelesai: cart.estimasiSelesai || '',
            items: cart.items.map((i) => ({ ...i })),
            biayaTambahan: cart.biayaTambahan.map((b) => ({ ...b })),
            diskon: { ...cart.diskon },
            isLangganan: Boolean(cart.isLangganan),
            kuotaLangganan: Number(cart.kuotaLangganan) || 0,
          }
        : null;

    setCart({
      customer: { ...target.customer },
      namaPesanan: target.namaPesanan || '',
      estimasiSelesai: target.estimasiSelesai || '',
      items: target.items.map((i) => ({ ...i })),
      biayaTambahan: target.biayaTambahan.map((b) => ({ ...b })),
      diskon: { ...target.diskon },
      isLangganan: Boolean(target.isLangganan),
      kuotaLangganan: Number(target.kuotaLangganan) || 0,
    });
    setCartEditMode(null);
    setHeldDrafts((prev) => {
      const remaining = prev.filter((d) => d.id !== draftId);
      return displacedDraft ? [displacedDraft, ...remaining] : remaining;
    });
    addToast(
      displacedDraft
        ? `Keranjang aktif disimpan ke antrean; draft "${target.namaPesanan || target.customer.nama}" dimuat`
        : `Draft "${target.namaPesanan || target.customer.nama}" dimuat kembali ke kasir`
    );
  };

  const deleteHeldDraft = (draftId: string) => {
    setHeldDrafts((prev) => prev.filter((d) => d.id !== draftId));
    addToast('Draft antrean dihapus', 'info');
  };

  // Edit Invoice or Quotation into Cart
  const startEditOrder = (invoice: Invoice) => {
    let orderToEdit: Order | undefined;
    let mergedOrderIds: string[] | undefined;

    if (invoice.isMerged) {
      const mergedOrders = (invoice.orderIds || []).map((id) => orders.find((o) => o.id === id)).filter(Boolean) as Order[];
      if (mergedOrders.length === 0) return;
      const primary = mergedOrders[0];
      const combinedItems: CartItem[] = [];
      const combinedBiaya: BiayaTambahan[] = [];
      mergedOrders.forEach((o) => {
        combinedItems.push(...o.items.map((i) => ({ ...i, id: uid() })));
        combinedBiaya.push(...(o.biayaTambahan || []).map((b) => ({ ...b, id: uid() })));
      });
      orderToEdit = {
        ...primary,
        items: combinedItems,
        biayaTambahan: combinedBiaya,
        diskon: primary.diskon || { tipe: 'nominal', nilai: 0 },
      };
      mergedOrderIds = mergedOrders.map((o) => o.id);
    } else {
      orderToEdit = orders.find((o) => o.id === invoice.orderId);
    }

    if (!orderToEdit) return;

    setCart({
      customer: { ...orderToEdit.customer },
      namaPesanan: orderToEdit.namaPesanan || '',
      estimasiSelesai: orderToEdit.estimasiSelesai || invoice.estimasiSelesai || '',
      items: orderToEdit.items.map((i) => ({ ...i })),
      biayaTambahan: orderToEdit.biayaTambahan.map((b) => ({ ...b })),
      diskon: { ...orderToEdit.diskon },
      isLangganan: Boolean(orderToEdit.isLangganan),
      kuotaLangganan: Number(orderToEdit.kuotaLangganan) || 0,
    });

    setCartEditMode({
      type: 'order',
      id: orderToEdit.id,
      invoiceId: invoice.id,
      mergedOrderIds,
    });
    setActiveWorkspace('kasir');
    addToast('Mode edit invoice aktif');
  };

  const startEditQuotation = (quotation: Quotation) => {
    setCart({
      customer: { ...quotation.customer },
      namaPesanan: quotation.namaPesanan || '',
      estimasiSelesai: '',
      items: quotation.items.map((i) => ({ ...i })),
      biayaTambahan: quotation.biayaTambahan.map((b) => ({ ...b })),
      diskon: { ...quotation.diskon },
      isLangganan: false,
      kuotaLangganan: 0,
    });
    setCartEditMode({
      type: 'quotation',
      id: quotation.id,
    });
    setActiveWorkspace('kasir');
    addToast('Mode edit quotation aktif');
  };

  const cancelCartEdit = () => {
    clearCart();
    addToast('Batal mengedit');
  };

  const calculateCartTotal = (c: CartDraft) => {
    return calculateCartTotals(c.items, c.biayaTambahan, c.diskon).grandTotal;
  };

  const saveCartEdit = () => {
    if (!cartEditMode) return;
    if (!cart.customer.nama.trim()) {
      addToast('Nama pelanggan wajib diisi sebelum menyimpan revisi.', 'error');
      return;
    }
    if (cart.items.length === 0) {
      addToast('Keranjang revisi tidak boleh kosong.', 'error');
      return;
    }
    const total = calculateCartTotal(cart);
    const currOrders = latestStateRef.current.orders;
    const currInvoices = latestStateRef.current.invoices;
    const currQuotations = latestStateRef.current.quotations;

    if (cartEditMode.type === 'order') {
      const orderId = cartEditMode.id;
      const targetInvoice = cartEditMode.invoiceId
        ? currInvoices.find((inv) => inv.id === cartEditMode.invoiceId)
        : undefined;
      const targetOrder = currOrders.find((o) => o.id === orderId);
      const prevStatus: PaymentStatus =
        targetInvoice?.statusPembayaran || targetOrder?.statusPembayaran || 'Belum Bayar';
      const prevDP =
        prevStatus === 'DP'
          ? Math.max(Number(targetInvoice?.nominalDP) || 0, Number(targetOrder?.nominalDP) || 0)
          : 0;

      const nextStatus: PaymentStatus =
        prevStatus === 'DP' && prevDP >= total && total > 0 ? 'Lunas' : prevStatus;
      const nextDP = nextStatus === 'DP' ? Math.min(prevDP, total) : 0;

      const nextOrders: Order[] = currOrders.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            customer: { nama: cart.customer.nama.trim(), noWA: cart.customer.noWA.trim() },
            namaPesanan: cart.namaPesanan.trim(),
            estimasiSelesai: cart.estimasiSelesai || undefined,
            items: [...cart.items],
            biayaTambahan: [...cart.biayaTambahan],
            diskon: { ...cart.diskon },
            total,
            statusPembayaran: nextStatus,
            nominalDP: nextDP,
            isLangganan: Boolean(cart.isLangganan || (o.tugasBerkala && o.tugasBerkala.length > 0)),
            kuotaLangganan: Number(cart.kuotaLangganan) || 0,
          };
        }
        if (cartEditMode.mergedOrderIds && cartEditMode.mergedOrderIds.includes(o.id) && o.id !== orderId) {
          return {
            ...o,
            items: [],
            biayaTambahan: [],
            diskon: { tipe: 'nominal' as const, nilai: 0 },
            total: 0,
            statusPembayaran: nextStatus,
            nominalDP: 0,
          };
        }
        return o;
      });

      const nextInvoices = cartEditMode.invoiceId
        ? currInvoices.map((inv) => {
            if (inv.id === cartEditMode.invoiceId) {
              return {
                ...inv,
                estimasiSelesai: cart.estimasiSelesai || undefined,
                total,
                statusPembayaran: nextStatus,
                nominalDP: nextDP,
              };
            }
            return inv;
          })
        : currInvoices;

      setOrders(nextOrders);
      setInvoices(nextInvoices);
      markLocalMutation({ orders: nextOrders, invoices: nextInvoices });
      void pushToFirebaseNow();

      if (cartEditMode.invoiceId) {
        setCurrentInvoiceId(cartEditMode.invoiceId);
        setMobileDetailView(true);
        setActiveWorkspace('invoice');
      }
      addToast('Invoice berhasil diperbarui');
    } else {
      const quotationId = cartEditMode.id;
      const nextQuotations = currQuotations.map((q) => {
        if (q.id === quotationId) {
          return {
            ...q,
            customer: { nama: cart.customer.nama.trim(), noWA: cart.customer.noWA.trim() },
            namaPesanan: cart.namaPesanan.trim(),
            items: [...cart.items],
            biayaTambahan: [...cart.biayaTambahan],
            diskon: { ...cart.diskon },
            total,
          };
        }
        return q;
      });
      setQuotations(nextQuotations);
      markLocalMutation({ quotations: nextQuotations });
      void pushToFirebaseNow();

      setCurrentQuotationId(quotationId);
      setMobileDetailView(true);
      setActiveWorkspace('quotation');
      addToast('Quotation berhasil diperbarui');
    }
    clearCart();
  };

  // Product CRUD
  const saveProduct = (product: Product) => {
    const currProducts = latestStateRef.current.products;
    const exists = currProducts.some((p) => p.id === product.id);
    const updated = exists
      ? currProducts.map((p) => (p.id === product.id ? product : p))
      : [...currProducts, product];
    setProducts(updated);
    markLocalMutation({ products: updated });
    void pushToFirebaseNow();
    addToast(`Produk "${product.nama}" berhasil disimpan`);
  };

  const deleteProduct = (id: string) => {
    recordDeletedIds([id]);
    const updated = latestStateRef.current.products.filter((p) => p.id !== id);
    setProducts(updated);
    markLocalMutation({ products: updated });
    void pushToFirebaseNow();
    addToast('Produk dihapus');
  };

  // Finalize Order -> Invoice
  const finalizeOrder = (
    statusPembayaran: PaymentStatus,
    nominalDP: number,
    metodePembayaran?: PaymentMethod,
    uangDiterima?: number
  ): string => {
    const total = calculateCartTotal(cart);
    const newOrderId = uid();
    const newInvoiceId = uid();
    const currOrders = latestStateRef.current.orders;
    const currInvoices = latestStateRef.current.invoices;
    const currSettings = latestStateRef.current.settings;

    const newOrder: Order = {
      id: newOrderId,
      customer: { ...cart.customer },
      namaPesanan: cart.namaPesanan.trim(),
      estimasiSelesai: cart.estimasiSelesai || undefined,
      items: [...cart.items],
      biayaTambahan: [...cart.biayaTambahan],
      diskon: { ...cart.diskon },
      statusPesanan: 'Proses',
      statusPembayaran,
      metodePembayaran: statusPembayaran !== 'Belum Bayar' ? metodePembayaran || 'Tunai' : undefined,
      nominalDP: statusPembayaran === 'DP' ? nominalDP : 0,
      uangDiterima: statusPembayaran !== 'Belum Bayar' ? uangDiterima : undefined,
      total,
      tanggal: new Date().toISOString(),
      mergedInto: null,
      isLangganan: Boolean(cart.isLangganan),
      kuotaLangganan: Number(cart.kuotaLangganan) || 0,
      tugasBerkala: [],
      showTasksOnInvoice: false,
    };

    const newInvoice: Invoice = {
      id: newInvoiceId,
      nomorInvoice: currSettings.nextInvoiceNumber,
      orderId: newOrderId,
      isMerged: false,
      tanggal: new Date().toISOString(),
      estimasiSelesai: cart.estimasiSelesai || undefined,
      statusPembayaran,
      metodePembayaran: statusPembayaran !== 'Belum Bayar' ? metodePembayaran || 'Tunai' : undefined,
      nominalDP: statusPembayaran === 'DP' ? nominalDP : 0,
      uangDiterima: statusPembayaran !== 'Belum Bayar' ? uangDiterima : undefined,
      total,
    };

    const updatedOrders = [newOrder, ...currOrders];
    const updatedInvoices = [newInvoice, ...currInvoices];
    const updatedSettings = { ...currSettings, nextInvoiceNumber: currSettings.nextInvoiceNumber + 1 };

    setOrders(updatedOrders);
    setInvoices(updatedInvoices);
    setSettings(updatedSettings);
    markLocalMutation({
      orders: updatedOrders,
      invoices: updatedInvoices,
      settings: updatedSettings,
    });
    void pushToFirebaseNow({ immediateToastOnError: true });

    clearCart();
    setCurrentInvoiceId(newInvoiceId);
    setMobileDetailView(true);
    setActiveWorkspace('invoice');
    addToast(`Invoice INV-${String(currSettings.nextInvoiceNumber).padStart(4, '0')} berhasil dibuat`);
    return newInvoiceId;
  };

  // Finalize Quotation
  const finalizeQuotation = (berlakuHingga?: string): string => {
    const total = calculateCartTotal(cart);
    const newQuotationId = uid();
    const currQuotations = latestStateRef.current.quotations;
    const currSettings = latestStateRef.current.settings;

    const newQuo: Quotation = {
      id: newQuotationId,
      nomorQuotation: currSettings.nextQuotationNumber,
      customer: { ...cart.customer },
      namaPesanan: cart.namaPesanan.trim(),
      items: [...cart.items],
      biayaTambahan: [...cart.biayaTambahan],
      diskon: { ...cart.diskon },
      total,
      berlakuHingga: berlakuHingga || '',
      status: 'Draft',
      convertedInvoiceId: null,
      tanggal: new Date().toISOString(),
    };

    const updatedQuotations = [newQuo, ...currQuotations];
    const updatedSettings = { ...currSettings, nextQuotationNumber: currSettings.nextQuotationNumber + 1 };

    setQuotations(updatedQuotations);
    setSettings(updatedSettings);
    markLocalMutation({
      quotations: updatedQuotations,
      settings: updatedSettings,
    });
    void pushToFirebaseNow({ immediateToastOnError: true });

    clearCart();
    setCurrentQuotationId(newQuotationId);
    setMobileDetailView(true);
    setActiveWorkspace('quotation');
    addToast(`Quotation QUO-${String(currSettings.nextQuotationNumber).padStart(4, '0')} berhasil dibuat`);
    return newQuotationId;
  };

  const updateOrderStatus = (orderId: string, status: Order['statusPesanan']) => {
    const nextOrders = latestStateRef.current.orders.map((o) =>
      o.id === orderId ? { ...o, statusPesanan: status } : o
    );
    setOrders(nextOrders);
    markLocalMutation({ orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
    addToast(`Status pesanan diubah ke "${status}"`);
  };

  const updateOrderWorkHours = (
    orderId: string,
    jamKerja: number,
    options?: { silentToast?: boolean }
  ) => {
    const clamped = Math.max(0, Math.round((Number(jamKerja) || 0) * 100) / 100);
    const nextOrders = latestStateRef.current.orders.map((o) =>
      o.id === orderId ? { ...o, jamKerja: clamped > 0 ? clamped : 0 } : o
    );
    setOrders(nextOrders);
    markLocalMutation({ orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
    if (!options?.silentToast) {
      addToast(
        clamped > 0
          ? `Durasi kerja pesanan disimpan (${clamped} jam)`
          : 'Catatan jam kerja direset ke 0 jam'
      );
    }
  };

  const updateOrderRetainerConfig = (
    orderId: string,
    patch: { isLangganan?: boolean; kuotaLangganan?: number; showTasksOnInvoice?: boolean }
  ) => {
    const nextOrders = latestStateRef.current.orders.map((o) =>
      o.id === orderId ? { ...o, ...patch } : o
    );
    setOrders(nextOrders);
    markLocalMutation({ orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
  };

  const addRetainerTask = (
    orderId: string,
    task: { judul: string; deadline?: string; catatan?: string }
  ) => {
    const cleanJudul = task.judul.trim();
    if (!cleanJudul) return;
    const newTask: RetainerTask = {
      id: uid(),
      judul: cleanJudul,
      deadline: task.deadline?.trim() || undefined,
      catatan: task.catatan?.trim() || undefined,
      status: 'Proses',
      createdAt: new Date().toISOString(),
    };
    const nextOrders = latestStateRef.current.orders.map((o) => {
      if (o.id !== orderId) return o;
      const existing = Array.isArray(o.tugasBerkala) ? o.tugasBerkala : [];
      return {
        ...o,
        isLangganan: true,
        statusPesanan: 'Proses' as const,
        tugasBerkala: [newTask, ...existing],
      };
    });
    setOrders(nextOrders);
    markLocalMutation({ orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
    addToast(`Tugas "${cleanJudul}" ditambahkan & antrean diaktifkan`);
  };

  const toggleRetainerTaskStatus = (orderId: string, taskId: string) => {
    let toggledTo: 'Proses' | 'Selesai' = 'Selesai';
    const nextOrders = latestStateRef.current.orders.map((o) => {
      if (o.id !== orderId) return o;
      const existing = Array.isArray(o.tugasBerkala) ? o.tugasBerkala : [];
      const updatedTasks: RetainerTask[] = existing.map((t) => {
        if (t.id !== taskId) return t;
        const nextStatus: 'Proses' | 'Selesai' =
          normalizeOrderStatus(t.status) === 'Selesai' ? 'Proses' : 'Selesai';
        toggledTo = nextStatus;
        return {
          ...t,
          status: nextStatus,
          completedAt: nextStatus === 'Selesai' ? new Date().toISOString() : undefined,
        };
      });
      const hasPending = updatedTasks.some((t) => normalizeOrderStatus(t.status) === 'Proses');
      return {
        ...o,
        tugasBerkala: updatedTasks,
        statusPesanan: updatedTasks.length > 0 ? (hasPending ? ('Proses' as const) : ('Selesai' as const)) : o.statusPesanan,
      };
    });
    setOrders(nextOrders);
    markLocalMutation({ orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
    addToast(toggledTo === 'Selesai' ? 'Tugas ditandai selesai' : 'Tugas dibuka kembali ke Proses');
  };

  const deleteRetainerTask = (orderId: string, taskId: string) => {
    const nextOrders = latestStateRef.current.orders.map((o) => {
      if (o.id !== orderId) return o;
      const existing = Array.isArray(o.tugasBerkala) ? o.tugasBerkala : [];
      const updatedTasks = existing.filter((t) => t.id !== taskId);
      const hasPending = updatedTasks.some((t) => normalizeOrderStatus(t.status) === 'Proses');
      return {
        ...o,
        tugasBerkala: updatedTasks,
        statusPesanan:
          updatedTasks.length > 0
            ? hasPending
              ? ('Proses' as const)
              : ('Selesai' as const)
            : o.statusPesanan,
      };
    });
    setOrders(nextOrders);
    markLocalMutation({ orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
    addToast('Tugas dihapus dari daftar', 'info');
  };

  const duplicateRetainerInvoice = (invoiceId: string): string | null => {
    const currInvoices = latestStateRef.current.invoices;
    const currOrders = latestStateRef.current.orders;
    const currSettings = latestStateRef.current.settings;
    const sourceInv = currInvoices.find((i) => i.id === invoiceId);
    if (!sourceInv) return null;

    const sourceOrders = sourceInv.isMerged
      ? ((sourceInv.orderIds || []).map((id) => currOrders.find((o) => o.id === id)).filter(Boolean) as Order[])
      : ([currOrders.find((o) => o.id === sourceInv.orderId)].filter(Boolean) as Order[]);
    const primary = sourceOrders[0];
    if (!primary) return null;

    const combinedItems = sourceOrders.flatMap((o) => (o.items || []).map((it) => ({ ...it, id: uid() })));
    const combinedFees = sourceOrders.flatMap((o) => (o.biayaTambahan || []).map((b) => ({ ...b, id: uid() })));
    const total = calculateCartTotals(combinedItems, combinedFees, primary.diskon).grandTotal;

    const newOrderId = uid();
    const newInvoiceId = uid();
    const nowIso = new Date().toISOString();
    const monthLabel = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

    const newOrder: Order = {
      id: newOrderId,
      customer: { ...primary.customer },
      namaPesanan: `Langganan Desain (${monthLabel})`,
      items: combinedItems,
      biayaTambahan: combinedFees,
      diskon: { ...(primary.diskon || { tipe: 'nominal', nilai: 0 }) },
      statusPesanan: 'Proses',
      statusPembayaran: 'Belum Bayar',
      nominalDP: 0,
      total,
      tanggal: nowIso,
      mergedInto: null,
      isLangganan: true,
      kuotaLangganan: Number(primary.kuotaLangganan) || 0,
      tugasBerkala: [],
      showTasksOnInvoice: Boolean(primary.showTasksOnInvoice),
    };

    const newInvoice: Invoice = {
      id: newInvoiceId,
      nomorInvoice: currSettings.nextInvoiceNumber,
      orderId: newOrderId,
      isMerged: false,
      tanggal: nowIso,
      statusPembayaran: 'Belum Bayar',
      nominalDP: 0,
      total,
    };

    const updatedOrders = [newOrder, ...currOrders];
    const updatedInvoices = [newInvoice, ...currInvoices];
    const updatedSettings = {
      ...currSettings,
      nextInvoiceNumber: currSettings.nextInvoiceNumber + 1,
    };

    setOrders(updatedOrders);
    setInvoices(updatedInvoices);
    setSettings(updatedSettings);
    markLocalMutation({
      orders: updatedOrders,
      invoices: updatedInvoices,
      settings: updatedSettings,
    });
    void pushToFirebaseNow({ immediateToastOnError: true });

    setCurrentInvoiceId(newInvoiceId);
    setMobileDetailView(true);
    setActiveWorkspace('invoice');
    addToast(
      `Invoice langganan baru INV-${String(currSettings.nextInvoiceNumber).padStart(4, '0')} berhasil dibuat`
    );
    return newInvoiceId;
  };

  const updatePaymentStatus = (
    invoiceId: string,
    status: PaymentStatus,
    nominalDP: number = 0,
    metodePembayaran?: PaymentMethod,
    uangDiterima?: number
  ) => {
    const currInvoices = latestStateRef.current.invoices;
    const currOrders = latestStateRef.current.orders;
    const inv = currInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;

    const effectiveDP = status === 'DP' ? nominalDP : 0;
    const effectiveMethod = status !== 'Belum Bayar' ? metodePembayaran || inv.metodePembayaran || 'Tunai' : undefined;

    const nextInvoices = currInvoices.map((i) =>
      i.id === invoiceId
        ? {
            ...i,
            statusPembayaran: status,
            nominalDP: effectiveDP,
            metodePembayaran: effectiveMethod,
            uangDiterima: status !== 'Belum Bayar' ? uangDiterima ?? i.uangDiterima : undefined,
          }
        : i
    );

    let nextOrders = currOrders;
    if (inv.isMerged && inv.orderIds && inv.orderIds.length > 0) {
      const mergedIdSet = new Set(inv.orderIds);
      const targetOrders = currOrders.filter((o) => mergedIdSet.has(o.id));
      const totalMerged = targetOrders.reduce((s, o) => s + (o.total || 0), 0);
      let remainingDP = effectiveDP;

      nextOrders = currOrders.map((o) => {
        if (!mergedIdSet.has(o.id)) return o;
        if (status === 'Lunas') {
          return {
            ...o,
            statusPembayaran: 'Lunas',
            nominalDP: 0,
            metodePembayaran: effectiveMethod,
            uangDiterima: uangDiterima ?? o.uangDiterima,
          };
        }
        if (status === 'Belum Bayar') {
          return {
            ...o,
            statusPembayaran: 'Belum Bayar',
            nominalDP: 0,
            metodePembayaran: undefined,
          };
        }
        const share =
          totalMerged > 0
            ? Math.min(o.total || 0, Math.round((effectiveDP * (o.total || 0)) / totalMerged))
            : Math.min(remainingDP, o.total || 0);
        remainingDP = Math.max(0, remainingDP - share);
        return {
          ...o,
          statusPembayaran: share >= (o.total || 0) && (o.total || 0) > 0 ? 'Lunas' : share > 0 ? 'DP' : 'Belum Bayar',
          nominalDP: share,
          metodePembayaran: effectiveMethod,
        };
      });
    } else if (inv.orderId) {
      nextOrders = currOrders.map((o) =>
        o.id === inv.orderId
          ? {
              ...o,
              statusPembayaran: status,
              nominalDP: effectiveDP,
              metodePembayaran: effectiveMethod,
              uangDiterima: status !== 'Belum Bayar' ? uangDiterima ?? o.uangDiterima : undefined,
            }
          : o
      );
    }

    setInvoices(nextInvoices);
    setOrders(nextOrders);
    markLocalMutation({ invoices: nextInvoices, orders: nextOrders });
    void pushToFirebaseNow({ immediateToastOnError: true });
    addToast(`Status pembayaran diperbarui ke "${status}"${effectiveMethod ? ` (${effectiveMethod})` : ''}`);
  };

  const deleteOrder = (orderId: string) => {
    const currInvoices = latestStateRef.current.invoices;
    const currOrders = latestStateRef.current.orders;
    const removedInvIds = currInvoices
      .filter((i) => i.orderId === orderId || (i.isMerged && i.orderIds?.includes(orderId)))
      .map((i) => i.id);
    recordDeletedIds([orderId, ...removedInvIds]);
    const nextInvoices = currInvoices.filter(
      (i) => i.orderId !== orderId && !(i.isMerged && i.orderIds?.includes(orderId))
    );
    const nextOrders = currOrders.filter((o) => o.id !== orderId);
    setInvoices(nextInvoices);
    setOrders(nextOrders);
    markLocalMutation({ invoices: nextInvoices, orders: nextOrders });
    void pushToFirebaseNow();
    addToast('Riwayat pesanan dihapus');
  };

  const deleteInvoice = (invoiceId: string) => {
    const currInvoices = latestStateRef.current.invoices;
    const currOrders = latestStateRef.current.orders;
    const inv = currInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;

    let nextOrders = currOrders;
    let nextInvoices = currInvoices;

    if (inv.isMerged) {
      const mergedOrderIds = inv.orderIds || [];
      const orderIdSet = new Set(mergedOrderIds);
      const childInvoiceIds = currInvoices
        .filter((i) => !i.isMerged && i.orderId && orderIdSet.has(i.orderId))
        .map((i) => i.id);
      recordDeletedIds([invoiceId, ...mergedOrderIds, ...childInvoiceIds]);
      nextOrders = currOrders.filter((o) => !orderIdSet.has(o.id));
      nextInvoices = currInvoices.filter(
        (i) => i.id !== invoiceId && !(i.orderId && orderIdSet.has(i.orderId))
      );
    } else {
      recordDeletedIds([invoiceId, ...(inv.orderId ? [inv.orderId] : [])]);
      if (inv.orderId) {
        nextOrders = currOrders.filter((o) => o.id !== inv.orderId);
      }
      nextInvoices = currInvoices.filter((i) => i.id !== invoiceId);
    }

    setOrders(nextOrders);
    setInvoices(nextInvoices);
    markLocalMutation({ orders: nextOrders, invoices: nextInvoices });
    void pushToFirebaseNow();

    if (currentInvoiceId === invoiceId) {
      setCurrentInvoiceId(null);
    }
    addToast(`Invoice INV-${String(inv.nomorInvoice).padStart(4, '0')} berhasil dihapus`);
  };

  const deleteInvoices = (invoiceIds: string[]) => {
    if (!invoiceIds || invoiceIds.length === 0) return;
    const currInvoices = latestStateRef.current.invoices;
    const currOrders = latestStateRef.current.orders;
    const idsSet = new Set(invoiceIds);
    const targetInvs = currInvoices.filter((i) => idsSet.has(i.id));
    if (targetInvs.length === 0) return;

    const orderIdsToRemove = new Set<string>();
    targetInvs.forEach((inv) => {
      if (inv.isMerged && inv.orderIds) {
        inv.orderIds.forEach((oid) => orderIdsToRemove.add(oid));
      } else if (!inv.isMerged && inv.orderId) {
        orderIdsToRemove.add(inv.orderId);
      }
    });

    const childInvIds = currInvoices
      .filter((i) => !i.isMerged && i.orderId && orderIdsToRemove.has(i.orderId))
      .map((i) => i.id);
    childInvIds.forEach((cid) => idsSet.add(cid));

    recordDeletedIds([...Array.from(idsSet), ...Array.from(orderIdsToRemove)]);

    const nextOrders = currOrders
      .filter((o) => !orderIdsToRemove.has(o.id))
      .map((o) => (o.mergedInto && idsSet.has(o.mergedInto) ? { ...o, mergedInto: null } : o));
    const nextInvoices = currInvoices.filter((i) => !idsSet.has(i.id));

    setOrders(nextOrders);
    setInvoices(nextInvoices);
    markLocalMutation({ orders: nextOrders, invoices: nextInvoices });
    void pushToFirebaseNow();

    if (currentInvoiceId && idsSet.has(currentInvoiceId)) {
      setCurrentInvoiceId(null);
    }
    addToast(`${targetInvs.length} faktur berhasil dihapus`);
  };

  const mergeOrders = (orderIds: string[]): string | null => {
    const uniqueOrderIds = Array.from(new Set(orderIds));
    if (uniqueOrderIds.length < 2) return null;
    const currOrders = latestStateRef.current.orders;
    const currInvoices = latestStateRef.current.invoices;
    const currSettings = latestStateRef.current.settings;

    const targetOrders = uniqueOrderIds
      .map((id) => currOrders.find((o) => o.id === id))
      .filter((o): o is Order => Boolean(o));
    if (targetOrders.length < 2) {
      addToast('Pilih minimal 2 pesanan untuk digabungkan', 'error');
      return null;
    }

    const grandTotal = targetOrders.reduce((s, o) => s + (o.total || 0), 0);
    const existingPaid = targetOrders.reduce((s, o) => {
      if (o.statusPembayaran === 'Lunas') return s + (o.total || 0);
      if (o.statusPembayaran === 'DP') return s + (o.nominalDP || 0);
      return s;
    }, 0);

    const mergedStatus: PaymentStatus =
      existingPaid >= grandTotal && grandTotal > 0
        ? 'Lunas'
        : existingPaid > 0
        ? 'DP'
        : 'Belum Bayar';
    const mergedDP = mergedStatus === 'DP' ? existingPaid : 0;

    const newInvoiceId = uid();

    const newInvoice: Invoice = {
      id: newInvoiceId,
      nomorInvoice: currSettings.nextInvoiceNumber,
      isMerged: true,
      orderIds: targetOrders.map((o) => o.id),
      tanggal: new Date().toISOString(),
      statusPembayaran: mergedStatus,
      nominalDP: mergedDP,
      total: grandTotal,
    };

    const targetIdSet = new Set(targetOrders.map((o) => o.id));
    const supersededMergedInvIds = currInvoices
      .filter((i) => i.isMerged && (i.orderIds || []).some((oid) => targetIdSet.has(oid)))
      .map((i) => i.id);
    if (supersededMergedInvIds.length > 0) {
      recordDeletedIds(supersededMergedInvIds);
    }

    const nextOrders = currOrders.map((o) =>
      targetIdSet.has(o.id) ? { ...o, mergedInto: newInvoiceId } : o
    );
    const nextInvoices = [
      newInvoice,
      ...currInvoices.filter((i) => !supersededMergedInvIds.includes(i.id)),
    ];
    const nextSettings = { ...currSettings, nextInvoiceNumber: currSettings.nextInvoiceNumber + 1 };

    setOrders(nextOrders);
    setInvoices(nextInvoices);
    setSettings(nextSettings);
    markLocalMutation({ orders: nextOrders, invoices: nextInvoices, settings: nextSettings });
    void pushToFirebaseNow();

    setCurrentInvoiceId(newInvoiceId);
    setMobileDetailView(true);
    setActiveWorkspace('invoice');
    addToast(
      `Invoice digabungkan menjadi INV-${String(currSettings.nextInvoiceNumber).padStart(4, '0')}`
    );
    return newInvoiceId;
  };

  const undoMergeInvoice = (invoiceId: string) => {
    const currOrders = latestStateRef.current.orders;
    const currInvoices = latestStateRef.current.invoices;
    const inv = currInvoices.find((i) => i.id === invoiceId);
    if (!inv || !inv.isMerged) return;

    const restoredOrderIds = new Set(inv.orderIds || []);
    const firstRestoredInv = currInvoices.find(
      (i) => !i.isMerged && i.orderId && restoredOrderIds.has(i.orderId)
    );

    recordDeletedIds([invoiceId]);
    const nextOrders = currOrders.map((o) =>
      o.mergedInto === invoiceId || restoredOrderIds.has(o.id)
        ? { ...o, mergedInto: null }
        : o
    );
    const nextInvoices = currInvoices.filter((i) => i.id !== invoiceId);

    setOrders(nextOrders);
    setInvoices(nextInvoices);
    markLocalMutation({ orders: nextOrders, invoices: nextInvoices });
    void pushToFirebaseNow();

    setCurrentInvoiceId(firstRestoredInv ? firstRestoredInv.id : null);
    addToast('Penggabungan invoice dibatalkan, faktur asli dipulihkan');
    setMobileDetailView(Boolean(firstRestoredInv));
    setActiveWorkspace('invoice');
  };

  const convertQuotationToInvoice = (quotationId: string): string => {
    const currOrders = latestStateRef.current.orders;
    const currInvoices = latestStateRef.current.invoices;
    const currQuotations = latestStateRef.current.quotations;
    const currSettings = latestStateRef.current.settings;

    const quo = currQuotations.find((q) => q.id === quotationId);
    if (!quo) return '';

    if (quo.status === 'Dikonversi' && quo.convertedInvoiceId) {
      const existingInv = currInvoices.find((i) => i.id === quo.convertedInvoiceId);
      if (existingInv) {
        setCurrentInvoiceId(existingInv.id);
        setMobileDetailView(true);
        setActiveWorkspace('invoice');
        addToast('Quotation ini sudah pernah dikonversi ke Invoice', 'info');
        return existingInv.id;
      }
    }

    const newOrderId = uid();
    const newInvoiceId = uid();

    const newOrder: Order = {
      id: newOrderId,
      customer: { ...quo.customer },
      namaPesanan: quo.namaPesanan || '',
      items: quo.items.map((i) => ({ ...i })),
      biayaTambahan: [...quo.biayaTambahan],
      diskon: { ...quo.diskon },
      statusPesanan: 'Proses',
      statusPembayaran: 'Belum Bayar',
      nominalDP: 0,
      total: quo.total,
      tanggal: new Date().toISOString(),
      mergedInto: null,
    };

    const newInvoice: Invoice = {
      id: newInvoiceId,
      nomorInvoice: currSettings.nextInvoiceNumber,
      orderId: newOrderId,
      isMerged: false,
      tanggal: new Date().toISOString(),
      statusPembayaran: 'Belum Bayar',
      nominalDP: 0,
      total: quo.total,
    };

    const updatedOrders = [newOrder, ...currOrders];
    const updatedInvoices = [newInvoice, ...currInvoices];
    const updatedQuotations = currQuotations.map((q) =>
      q.id === quotationId ? { ...q, status: 'Dikonversi' as const, convertedInvoiceId: newInvoiceId } : q
    );
    const updatedSettings = { ...currSettings, nextInvoiceNumber: currSettings.nextInvoiceNumber + 1 };

    setOrders(updatedOrders);
    setInvoices(updatedInvoices);
    setQuotations(updatedQuotations);
    setSettings(updatedSettings);
    markLocalMutation({
      orders: updatedOrders,
      invoices: updatedInvoices,
      quotations: updatedQuotations,
      settings: updatedSettings,
    });
    void pushToFirebaseNow({ immediateToastOnError: true });

    setCurrentInvoiceId(newInvoiceId);
    setMobileDetailView(true);
    setActiveWorkspace('invoice');
    addToast('Quotation berhasil dikonversi ke Invoice');
    return newInvoiceId;
  };

  const deleteQuotation = (quotationId: string) => {
    recordDeletedIds([quotationId]);
    const nextQuotations = latestStateRef.current.quotations.filter((q) => q.id !== quotationId);
    setQuotations(nextQuotations);
    markLocalMutation({ quotations: nextQuotations });
    void pushToFirebaseNow();
    if (currentQuotationId === quotationId) setCurrentQuotationId(null);
    addToast('Quotation dihapus');
  };

  const updateSettings = (
    newSettings: Partial<Settings>,
    options?: { silentToast?: boolean }
  ) => {
    const merged: Settings = {
      ...latestStateRef.current.settings,
      ...newSettings,
      ...(newSettings.signatureStampLayout !== undefined
        ? { signatureStampLayout: getSignatureStampLayout(newSettings.signatureStampLayout) }
        : {}),
    };
    setSettings(merged);
    markLocalMutation({ settings: merged });
    void pushToFirebaseNow();
    if (!options?.silentToast) {
      addToast('Pengaturan disimpan');
    }
  };

  const resetAllData = () => {
    const keysToClear = [
      'products',
      'orders',
      'invoices',
      'quotations',
      'settings',
      'heldDrafts',
      POS_DELETED_IDS_KEY,
      POS_LAST_UPDATED_KEY,
      POS_PENDING_SYNC_KEY,
    ];
    keysToClear.forEach((k) => localStorage.removeItem(k));
    setProducts(INITIAL_PRODUCTS);
    setOrders([]);
    setInvoices([]);
    setQuotations([]);
    setHeldDrafts([]);
    setSettings(DEFAULT_SETTINGS);
    markLocalMutation({
      products: INITIAL_PRODUCTS,
      orders: [],
      invoices: [],
      quotations: [],
      settings: DEFAULT_SETTINGS,
    });
    void pushToFirebaseNow();
    clearCart();
    addToast('Semua data berhasil direset ke pengaturan awal');
    setActiveWorkspace('kasir');
  };

  const importBackupData = (data: any): boolean => {
    if (!data || typeof data !== 'object') return false;
    const curr = latestStateRef.current;
    const nextProducts = Array.isArray(data.products) ? data.products : curr.products;
    const incomingOrders = Array.isArray(data.orders) ? data.orders : curr.orders;
    const incomingInvoices = Array.isArray(data.invoices) ? data.invoices : curr.invoices;
    const { orders: normOrders, invoices: normInvoices } = normalizeOrdersAndInvoices(
      incomingOrders,
      incomingInvoices
    );
    const nextOrders = Array.isArray(data.orders) ? normOrders : curr.orders;
    const nextInvoices = Array.isArray(data.invoices) ? normInvoices : curr.invoices;
    const nextQuotations = Array.isArray(data.quotations) ? data.quotations : curr.quotations;
    const nextSettings: Settings = data.settings
      ? {
          ...DEFAULT_SETTINGS,
          ...data.settings,
          signatureStampLayout: getSignatureStampLayout(data.settings?.signatureStampLayout),
        }
      : curr.settings;

    setProducts(nextProducts);
    setOrders(nextOrders);
    setInvoices(nextInvoices);
    setQuotations(nextQuotations);
    if (Array.isArray(data.heldDrafts)) setHeldDrafts(data.heldDrafts);
    setSettings(nextSettings);

    markLocalMutation({
      products: nextProducts,
      orders: nextOrders,
      invoices: nextInvoices,
      quotations: nextQuotations,
      settings: nextSettings,
    });
    void pushToFirebaseNow();

    addToast('Data backup berhasil diimpor');
    return true;
  };

  // Customers Summary Analytics
  const customers = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();
    orders.forEach((o) => {
      const key = (o.customer.noWA || '').trim() || `nama:${(o.customer.nama || '').trim().toLowerCase()}`;
      if (!key.replace('nama:', '').trim()) return;

      if (!map.has(key)) {
        map.set(key, {
          nama: o.customer.nama,
          noWA: o.customer.noWA,
          totalOrder: 0,
          totalOmzet: 0,
          lastTanggal: o.tanggal,
          orders: [],
        });
      }

      const item = map.get(key)!;
      item.totalOrder += 1;
      item.totalOmzet += o.total || 0;
      item.orders.push(o);
      if (new Date(o.tanggal) > new Date(item.lastTanggal)) {
        item.lastTanggal = o.tanggal;
        item.nama = o.customer.nama;
        item.noWA = o.customer.noWA;
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastTanggal).getTime() - new Date(a.lastTanggal).getTime()
    );
  }, [orders]);

  const activeInvoices = useMemo(
    () => getActiveInvoices(invoices, orders),
    [invoices, orders]
  );

  return (
    <POSContext.Provider
      value={{
        products,
        orders,
        invoices: activeInvoices,
        quotations,
        settings,
        cart,
        heldDrafts,
        activeWorkspace,
        setActiveWorkspace,
        currentInvoiceId,
        setCurrentInvoiceId,
        currentQuotationId,
        setCurrentQuotationId,
        mobileDetailView,
        setMobileDetailView,
        cartEditMode,
        theme,
        toggleTheme,
        fbSyncStatus,
        fbConnectionMode,
        fbLastSyncedAt,
        fbUser,
        fbAuthDomain,
        changeFbAuthDomain,
        fbAuthError,
        clearFbAuthError,
        loginGoogle,
        logoutGoogle,
        pullFromCloudNow,
        syncNow,
        connectWithCloudToken,
        toasts,
        addToast,
        removeToast,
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
        startEditOrder,
        startEditQuotation,
        cancelCartEdit,
        saveCartEdit,
        saveProduct,
        deleteProduct,
        finalizeOrder,
        finalizeQuotation,
        updateOrderStatus,
        updateOrderWorkHours,
        updateOrderRetainerConfig,
        addRetainerTask,
        toggleRetainerTaskStatus,
        deleteRetainerTask,
        duplicateRetainerInvoice,
        updatePaymentStatus,
        deleteOrder,
        deleteInvoice,
        deleteInvoices,
        mergeOrders,
        undoMergeInvoice,
        convertQuotationToInvoice,
        deleteQuotation,
        updateSettings,
        resetAllData,
        importBackupData,
        customers,
      }}
    >
      {children}
    </POSContext.Provider>
  );
};

export const usePOS = () => {
  const context = useContext(POSContext);
  if (!context) throw new Error('usePOS must be used within a POSProvider');
  return context;
};
