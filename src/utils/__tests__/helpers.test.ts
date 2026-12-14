import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDesignAccWhatsAppText,
  buildVendorOrderWhatsAppText,
  calcSubtotalForType,
  calculateCartTotals,
  computeMonthlyMarginSummary,
  computeProjectHourlyRates,
  computeRollRoundedDimensions,
  computeTopProducts,
  DEFAULT_SIGNATURE_STAMP_LAYOUT,
  formatWorkHours,
  getActiveInvoices,
  getInvoicePayment,
  getOrderTaskStats,
  getPendingWorkQueue,
  getProductStartingPrice,
  getSignatureStampLayout,
  handleListTextareaKeyDown,
  itemDetailText,
  itemRollBillingNote,
  itemVendorCost,
  jasaPriceSummary,
  mergeCloudAndLocalData,
  normalizeOrdersAndInvoices,
  normalizeOrderStatus,
  normalizeProducts,
  orderMarginInfo,
  parseFirestoreRestValue,
  parseFirestoreTimestampMs,
  sisaTagihanOf,
  toFirestoreRestFields,
} from '../helpers';
import { CartItem, Invoice, Order, Product, Settings } from '../../types';

const bannerProduct: Product = {
  id: 'p1',
  nama: 'Banner Flexi Outdoor',
  tipeSatuan: 'm2',
  harga: 25000,
  hargaMinimum: 25000,
  kategoriTampilan: 'Banner & Spanduk',
  jenisProduksi: 'vendor',
  namaVendor: 'Subur Printing',
  hargaVendor: 15000,
};

test('calcSubtotalForType calculates dimensional m2 with multi-copy quantity and hargaMinimum', () => {
  // 2m x 1.5m = 3 m2 * 3 pcs = 9 m2 * Rp 25.000 = Rp 225.000
  const res = calcSubtotalForType(bannerProduct, {
    panjang: 2,
    lebar: 1.5,
    jumlah: 3,
  });
  assert.equal(res.subtotal, 225000);
  assert.equal(res.minApplied, false);

  // Small banner 0.5m x 0.5m * 1 pcs = 0.25 m2 * 25.000 = 6.250 -> minimum Rp 25.000 applied
  const minRes = calcSubtotalForType(bannerProduct, {
    panjang: 0.5,
    lebar: 0.5,
    jumlah: 1,
  });
  assert.equal(minRes.subtotal, 25000);
  assert.equal(minRes.minApplied, true);
});

test('calcSubtotalForType calculates m1 and cm with multi-copy quantity', () => {
  const m1Product: Product = {
    ...bannerProduct,
    tipeSatuan: 'm1',
    harga: 40000,
    hargaMinimum: 0,
  };
  // m1: 3m * 2 pcs * Rp 40.000 = Rp 240.000
  const m1Res = calcSubtotalForType(m1Product, {
    panjang: 3,
    jumlah: 2,
  });
  assert.equal(m1Res.subtotal, 240000);

  const cmProduct: Product = {
    ...bannerProduct,
    tipeSatuan: 'cm',
    harga: 150,
    hargaMinimum: 0,
  };
  // cm: 10cm x 10cm = 100 cm2 * 5 pcs = 500 cm2 * Rp 150 = Rp 75.000
  const cmRes = calcSubtotalForType(cmProduct, {
    panjangCm: 10,
    lebarCm: 10,
    jumlah: 5,
  });
  assert.equal(cmRes.subtotal, 75000);
});

test('itemDetailText formats single and multi-copy dimensional items clearly', () => {
  const singleBanner: CartItem = {
    id: '1',
    produkId: 'p1',
    nama: 'Banner Outdoor',
    tipeSatuan: 'm2',
    hargaSaatItu: 25000,
    calcText: '3m × 1m',
    detail: { panjang: 3, lebar: 1, jumlah: 1 },
    subtotal: 75000,
    minApplied: false,
    keterangan: '',
  };
  assert.equal(itemDetailText(singleBanner), '3m × 1m');

  const multiBanner: CartItem = {
    ...singleBanner,
    detail: { panjang: 2, lebar: 1, jumlah: 4 },
    subtotal: 200000,
  };
  assert.equal(itemDetailText(multiBanner), '2m × 1m × 4 pcs');

  const comboBanner: CartItem = {
    ...singleBanner,
    isCombo: true,
    detail: {
      isPerComponent: true,
      summaryText: '3m×1m + 2 unit',
      jumlah: 1,
    },
  };
  assert.equal(itemDetailText(comboBanner), '3m×1m + 2 unit');
});

test('itemVendorCost scales vendor HPP by multi-copy quantity on m2, m1, and cm', () => {
  const vendorBanner: CartItem = {
    id: '1',
    produkId: 'p1',
    nama: 'Banner Flexi',
    tipeSatuan: 'm2',
    hargaSaatItu: 25000,
    hargaVendorSaatItu: 15000,
    jenisProduksiSaatItu: 'vendor',
    namaVendorSaatItu: 'Subur Printing',
    calcText: '2m × 1m × 5 pcs',
    detail: { panjang: 2, lebar: 1, jumlah: 5 }, // 10 m2 total
    subtotal: 250000,
    minApplied: false,
    keterangan: '',
  };
  // 2 * 1 * 5 * 15000 = 150000
  assert.equal(itemVendorCost(vendorBanner), 150000);
});

test('orderMarginInfo accurately accounts for discounts and extra fees', () => {
  const order: Order = {
    id: 'o1',
    tanggal: new Date().toISOString(),
    customer: { nama: 'PT Maju Jaya', noWA: '08123456789' },
    items: [
      {
        id: 'i1',
        produkId: 'p1',
        nama: 'Banner Outdoor',
        tipeSatuan: 'm2',
        hargaSaatItu: 30000,
        hargaVendorSaatItu: 15000,
        jenisProduksiSaatItu: 'vendor',
        namaVendorSaatItu: 'Subur Printing',
        calcText: '2m × 1m × 2 pcs',
        detail: { panjang: 2, lebar: 1, jumlah: 2 }, // 4m2 -> omzet 120.000, vendor 60.000
        subtotal: 120000,
        minApplied: false,
        keterangan: '',
      },
      {
        id: 'i2',
        produkId: 'p2',
        nama: 'Jasa Desain Banner',
        tipeSatuan: 'jasa',
        hargaSaatItu: 50000,
        hargaVendorSaatItu: 0,
        kategoriTipeSaatItu: 'jasa_desain',
        jenisProduksiSaatItu: 'sendiri',
        calcText: '1 paket',
        detail: { jumlah: 1 },
        subtotal: 50000,
        minApplied: false,
        keterangan: '',
      },
    ],
    biayaTambahan: [{ id: 'b1', nama: 'Biaya Pasang', nominal: 30000 }], // +30.000 -> gross 200.000
    diskon: { tipe: 'persen', nilai: 10 }, // -20.000 -> net omzet 180.000
    total: 180000,
    statusPesanan: 'Proses',
    statusPembayaran: 'DP',
    nominalDP: 100000,
    mergedInto: null,
  };

  const margin = orderMarginInfo(order);
  assert.equal(margin.totalOmzet, 180000);
  assert.equal(margin.totalVendorCost, 60000);
  // Net profit = 180.000 omzet - 60.000 vendor cost = 120.000
  assert.equal(margin.total, 120000);
});

test('sisaTagihanOf computes remaining balance for Lunas, DP, and Belum Bayar', () => {
  assert.equal(
    sisaTagihanOf({ statusPembayaran: 'Lunas', nominalDP: 0, total: 150000 }),
    0
  );
  assert.equal(
    sisaTagihanOf({ statusPembayaran: 'DP', nominalDP: 50000, total: 150000 }),
    100000
  );
  assert.equal(
    sisaTagihanOf({ statusPembayaran: 'Belum Bayar', nominalDP: 0, total: 150000 }),
    150000
  );
});

test('getInvoicePayment and normalizeOrdersAndInvoices resolve legacy v1 invoices where total and statusPembayaran live on Order', () => {
  const legacyOrder: Order = {
    id: 'ord-5',
    customer: { nama: 'Anantha Homes', noWA: '0812345678' },
    namaPesanan: 'Cetak Banner',
    items: [
      {
        id: 'it-1',
        produkId: 'p1',
        nama: 'Banner Outdoor',
        tipeSatuan: 'm2',
        detail: { panjang: 3, lebar: 2, jumlah: 1 },
        subtotal: 350000,
        hargaSaatItu: 350000,
        calcText: '3m x 2m',
        minApplied: false,
      },
    ],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan: 'Proses',
    statusPembayaran: 'Lunas',
    nominalDP: 0,
    total: 350000,
    tanggal: '2026-08-04T10:00:00.000Z',
    mergedInto: null,
  };

  // Legacy v1 Invoice object in Firestore (no total or statusPembayaran on Invoice itself)
  const legacyInvoice: Invoice = {
    id: 'inv-5',
    nomorInvoice: 5,
    orderId: 'ord-5',
    isMerged: false,
    tanggal: '2026-08-04T10:00:00.000Z',
  };

  const payment = getInvoicePayment(legacyInvoice, [legacyOrder]);
  assert.equal(payment.total, 350000);
  assert.equal(payment.statusPembayaran, 'Lunas');

  const normalized = normalizeOrdersAndInvoices([legacyOrder], [legacyInvoice]);
  assert.equal(normalized.changed, true);
  assert.equal(normalized.invoices[0].total, 350000);
  assert.equal(normalized.invoices[0].statusPembayaran, 'Lunas');
});

test('jasaPriceSummary and normalizeProducts resolve minimum package price when legacy v1 Jasa Desain product has harga: 0', () => {
  const legacyJasaProduct: Product = {
    id: 'jasa-1',
    nama: 'Jasa Desain Logo & Branding',
    tipeSatuan: 'jasa',
    harga: 0,
    hargaMinimum: 0,
    kategoriTampilan: 'Jasa Desain',
    jenisProduksi: 'sendiri',
    hargaVendor: 0,
    varianList: [
      {
        id: 'v1',
        nama: 'Desain Logo',
        paketList: [
          { id: 'pk1', nama: 'Standar', harga: 150000 },
          { id: 'pk2', nama: 'Premium', harga: 350000 },
        ],
      },
      {
        id: 'v2',
        nama: 'Desain Kemasan',
        paketList: [{ id: 'pk3', nama: 'Basic', harga: 75000 }],
      },
    ],
  };

  assert.equal(getProductStartingPrice(legacyJasaProduct), 75000);
  assert.equal(jasaPriceSummary(legacyJasaProduct), 'Mulai Rp75.000');

  const norm = normalizeProducts([legacyJasaProduct]);
  assert.equal(norm.changed, true);
  assert.equal(norm.products[0].harga, 75000);
});

test('getActiveInvoices hides constituent individual invoices once merged into a merged invoice', () => {
  const o1: Order = {
    id: 'o1',
    customer: { nama: 'Klien A', noWA: '08111' },
    items: [],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan: 'Proses',
    statusPembayaran: 'Belum Bayar',
    nominalDP: 0,
    total: 100000,
    tanggal: '2026-11-01T10:00:00.000Z',
    mergedInto: 'inv-merged',
  };
  const o2: Order = {
    ...o1,
    id: 'o2',
    total: 200000,
    mergedInto: 'inv-merged',
  };
  const o3: Order = {
    ...o1,
    id: 'o3',
    total: 150000,
    mergedInto: null,
  };

  const allInvs: Invoice[] = [
    { id: 'inv-merged', nomorInvoice: 3, isMerged: true, orderIds: ['o1', 'o2'], total: 300000, tanggal: '2026-11-02T10:00:00.000Z' },
    { id: 'inv-1', nomorInvoice: 1, isMerged: false, orderId: 'o1', total: 100000, tanggal: '2026-11-01T10:00:00.000Z' },
    { id: 'inv-2', nomorInvoice: 2, isMerged: false, orderId: 'o2', total: 200000, tanggal: '2026-11-01T11:00:00.000Z' },
    { id: 'inv-4', nomorInvoice: 4, isMerged: false, orderId: 'o3', total: 150000, tanggal: '2026-11-03T10:00:00.000Z' },
  ];

  const active = getActiveInvoices(allInvs, [o1, o2, o3]);
  assert.deepEqual(
    active.map((i) => i.id),
    ['inv-merged', 'inv-4']
  );
});

test('handleListTextareaKeyDown auto-continues bullets and numbers on Enter and exits on empty item', () => {
  // 1. Bullet continuation
  let val = '• Oracal 031 Glossy';
  handleListTextareaKeyDown(
    {
      key: 'Enter',
      currentTarget: { selectionStart: val.length, selectionEnd: val.length } as any,
      preventDefault: () => {},
    },
    val,
    (next) => {
      val = next;
    }
  );
  assert.equal(val, '• Oracal 031 Glossy\n• ');

  // 2. Numbered list continuation
  let numVal = '1. Laminasi Glossy';
  handleListTextareaKeyDown(
    {
      key: 'Enter',
      currentTarget: { selectionStart: numVal.length, selectionEnd: numVal.length } as any,
      preventDefault: () => {},
    },
    numVal,
    (next) => {
      numVal = next;
    }
  );
  assert.equal(numVal, '1. Laminasi Glossy\n2. ');
});

test('normalizeOrderStatus migrates legacy 4-step statuses into Proses or Selesai', () => {
  assert.equal(normalizeOrderStatus('Pesanan Masuk'), 'Proses');
  assert.equal(normalizeOrderStatus('Proses Cetak'), 'Proses');
  assert.equal(normalizeOrderStatus('Proses'), 'Proses');
  assert.equal(normalizeOrderStatus('Selesai'), 'Selesai');
  assert.equal(normalizeOrderStatus('Diambil/Dikirim'), 'Selesai');
  assert.equal(normalizeOrderStatus(undefined), 'Proses');
});

test('calculateCartTotals clamps percentage > 100%, negative discounts, and rounds totals consistently', () => {
  const item: CartItem = {
    id: 'c1',
    produkId: null,
    nama: 'Desain Logo',
    tipeSatuan: 'jasa',
    detail: { jumlah: 1 },
    subtotal: 15555,
    hargaSaatItu: 15555,
    calcText: '1 paket',
    minApplied: false,
  };
  const pct = calculateCartTotals([item], [], { tipe: 'persen', nilai: 12.5 });
  assert.equal(pct.diskonNominal, 1944);
  assert.equal(pct.grandTotal, 13611);

  const over = calculateCartTotals([item], [], { tipe: 'persen', nilai: 150 });
  assert.equal(over.diskonNominal, 15555);
  assert.equal(over.grandTotal, 0);

  const neg = calculateCartTotals([item], [], { tipe: 'nominal', nilai: -5000 });
  assert.equal(neg.diskonNominal, 0);
  assert.equal(neg.grandTotal, 15555);
});

test('parseFirestoreTimestampMs and REST round-trip preserve nested POS objects and timestamps', () => {
  assert.equal(parseFirestoreTimestampMs({ toMillis: () => 1700000000000 }), 1700000000000);
  assert.equal(parseFirestoreTimestampMs({ seconds: 1700000, nanoseconds: 500_000_000 }), 1700000500);
  assert.equal(
    parseFirestoreTimestampMs(undefined, '2026-11-24T10:00:00.000Z'),
    Date.parse('2026-11-24T10:00:00.000Z')
  );

  const samplePayload = {
    deletedIds: ['inv-old'],
    settings: {
      namaUsaha: 'Martien Design',
      nextInvoiceNumber: 12,
      watermarkEnabled: true,
    },
    orders: [
      {
        id: 'o-1',
        total: 150000,
        statusPesanan: 'Selesai',
        items: [{ id: 'i-1', qty: 2.5, note: null }],
      },
    ],
  };

  const fields = toFirestoreRestFields(samplePayload, '2026-11-24T12:34:56.000Z');
  const decoded = parseFirestoreRestValue({ mapValue: { fields } });
  assert.deepEqual(decoded.deletedIds, ['inv-old']);
  assert.equal(decoded.settings.namaUsaha, 'Martien Design');
  assert.equal(decoded.settings.nextInvoiceNumber, 12);
  assert.equal(decoded.settings.watermarkEnabled, true);
  assert.equal(decoded.orders[0].items[0].qty, 2.5);
  assert.equal(decoded.orders[0].items[0].note, null);
  assert.equal(decoded.updatedAt, '2026-11-24T12:34:56.000Z');
});

test('mergeCloudAndLocalData prefers remote updates when local has no pending changes and propagates deletedIds', () => {
  const defaultSettings: Settings = {
    namaUsaha: 'Martien Design',
    alamat: '',
    noWA: '',
    logoSvg: '',
    logoIncludesName: false,
    nextInvoiceNumber: 1,
    nextQuotationNumber: 1,
    categories: [],
    securityPin: '1234',
    bankInfo: '',
    signatureImg: '',
    stampImg: '',
    watermarkEnabled: false,
    watermarkText: '',
  };

  const makeOrder = (id: string, statusPesanan: 'Proses' | 'Selesai', statusPembayaran: 'Belum Bayar' | 'Lunas'): Order => ({
    id,
    customer: { nama: 'Budi', noWA: '0812' },
    items: [],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan,
    statusPembayaran,
    nominalDP: 0,
    total: 100000,
    tanggal: '2026-11-24T08:00:00.000Z',
    mergedInto: null,
  });

  const makeInvoice = (id: string, nomorInvoice: number, orderId: string, statusPembayaran: 'Belum Bayar' | 'Lunas'): Invoice => ({
    id,
    nomorInvoice,
    orderId,
    isMerged: false,
    tanggal: '2026-11-24T08:00:00.000Z',
    statusPembayaran,
    nominalDP: 0,
    total: 100000,
  });

  // Case 1: Desktop updated inv-1 to Lunas/Selesai and deleted inv-2; mobile has stale cache + newer clock timestamp but NO pending local changes
  const mergedOnMobile = mergeCloudAndLocalData(
    {
      products: [bannerProduct],
      orders: [makeOrder('ord-1', 'Selesai', 'Lunas')],
      invoices: [makeInvoice('inv-1', 1, 'ord-1', 'Lunas')],
      quotations: [],
      settings: { ...defaultSettings, nextInvoiceNumber: 3 },
      deletedIds: ['inv-2', 'ord-2'],
    },
    {
      products: [bannerProduct],
      orders: [makeOrder('ord-1', 'Proses', 'Belum Bayar'), makeOrder('ord-2', 'Proses', 'Belum Bayar')],
      invoices: [makeInvoice('inv-1', 1, 'ord-1', 'Belum Bayar'), makeInvoice('inv-2', 2, 'ord-2', 'Belum Bayar')],
      quotations: [],
      settings: { ...defaultSettings, nextInvoiceNumber: 3 },
      deletedIds: [],
      localUpdatedAt: Date.now() + 60_000,
      hasPendingLocalChanges: false,
    },
    {
      remoteTimeMs: Date.now() - 10_000,
      defaultSettings,
      initialProducts: [bannerProduct],
    }
  );

  assert.equal(mergedOnMobile.localIsNewer, false);
  assert.equal(mergedOnMobile.shouldWriteBack, false);
  assert.equal(mergedOnMobile.invoices.length, 1);
  assert.equal(mergedOnMobile.invoices[0].statusPembayaran, 'Lunas');
  assert.equal(mergedOnMobile.orders[0].statusPesanan, 'Selesai');
  assert.deepEqual(mergedOnMobile.deletedIds, ['inv-2', 'ord-2']);

  // Case 2: Mobile made a real offline edit AFTER remote timestamp -> local edit wins & marks write-back needed
  const mergedWithOfflineEdit = mergeCloudAndLocalData(
    {
      products: [bannerProduct],
      orders: [makeOrder('ord-1', 'Proses', 'Belum Bayar')],
      invoices: [makeInvoice('inv-1', 1, 'ord-1', 'Belum Bayar')],
      quotations: [],
      settings: defaultSettings,
      deletedIds: [],
    },
    {
      products: [bannerProduct],
      orders: [makeOrder('ord-1', 'Selesai', 'Lunas')],
      invoices: [makeInvoice('inv-1', 1, 'ord-1', 'Lunas')],
      quotations: [],
      settings: defaultSettings,
      deletedIds: [],
      localUpdatedAt: 2000,
      hasPendingLocalChanges: true,
    },
    {
      remoteTimeMs: 1000,
      defaultSettings,
      initialProducts: [bannerProduct],
    }
  );

  assert.equal(mergedWithOfflineEdit.localIsNewer, true);
  assert.equal(mergedWithOfflineEdit.shouldWriteBack, true);
  assert.equal(mergedWithOfflineEdit.invoices[0].statusPembayaran, 'Lunas');
  assert.equal(mergedWithOfflineEdit.orders[0].statusPesanan, 'Selesai');
});

test('getSignatureStampLayout returns defaults and clamps out-of-bounds transform values', () => {
  const defaults = getSignatureStampLayout(undefined);
  assert.deepEqual(defaults, DEFAULT_SIGNATURE_STAMP_LAYOUT);

  const clamped = getSignatureStampLayout({
    align: 'center',
    stampOnTop: true,
    showOnSuratJalan: true,
    signerLabel: 'Dwi Martien',
    signature: { x: 250, y: -150, scale: 5, rotation: 90, opacity: -1 },
    stamp: { x: -200, y: 120, scale: 0.1, rotation: -90, opacity: 2 },
  });

  assert.equal(clamped.align, 'center');
  assert.equal(clamped.stampOnTop, true);
  assert.equal(clamped.showOnSuratJalan, true);
  assert.equal(clamped.signerLabel, 'Dwi Martien');
  assert.deepEqual(clamped.signature, { x: 90, y: -60, scale: 2, rotation: 45, opacity: 0.1 });
  assert.deepEqual(clamped.stamp, { x: -90, y: 60, scale: 0.4, rotation: -45, opacity: 1 });
});

test('mergeCloudAndLocalData syncs custom signatureStampLayout across devices', () => {
  const defaultSettings: Settings = {
    namaUsaha: 'Martien Design',
    alamat: '',
    noWA: '',
    logoSvg: '',
    logoIncludesName: false,
    nextInvoiceNumber: 1,
    nextQuotationNumber: 1,
    categories: [],
    securityPin: '1234',
    bankInfo: '',
    signatureImg: '',
    stampImg: '',
    signatureStampLayout: DEFAULT_SIGNATURE_STAMP_LAYOUT,
    watermarkEnabled: false,
    watermarkText: '',
  };

  const customRemoteLayout = {
    align: 'center' as const,
    stampOnTop: true,
    showOnSuratJalan: true,
    signerLabel: 'Owner Studio',
    signature: { x: 15, y: 5, scale: 1.2, rotation: 2, opacity: 0.95 },
    stamp: { x: -20, y: -10, scale: 1.1, rotation: -12, opacity: 0.75 },
  };

  const synced = mergeCloudAndLocalData(
    {
      products: [bannerProduct],
      orders: [],
      invoices: [],
      quotations: [],
      settings: { ...defaultSettings, signatureStampLayout: customRemoteLayout },
      deletedIds: [],
    },
    {
      products: [bannerProduct],
      orders: [],
      invoices: [],
      quotations: [],
      settings: defaultSettings,
      deletedIds: [],
      localUpdatedAt: 1000,
      hasPendingLocalChanges: false,
    },
    {
      remoteTimeMs: 5000,
      defaultSettings,
      initialProducts: [bannerProduct],
    }
  );

  assert.deepEqual(synced.settings.signatureStampLayout, customRemoteLayout);
});

test('computeMonthlyMarginSummary groups orders per month newest-first and skips empty merged shells', () => {
  const octOrder: Order = {
    id: 'o-oct',
    customer: { nama: 'Klien Oct', noWA: '0811' },
    items: [
      {
        id: 'i1',
        produkId: 'p1',
        nama: 'Banner',
        tipeSatuan: 'm2',
        hargaSaatItu: 30000,
        hargaVendorSaatItu: 15000,
        jenisProduksiSaatItu: 'vendor',
        calcText: '2m × 1m × 1 pcs',
        detail: { panjang: 2, lebar: 1, jumlah: 1 },
        subtotal: 60000,
        minApplied: false,
      },
    ],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan: 'Selesai',
    statusPembayaran: 'Lunas',
    nominalDP: 0,
    total: 60000,
    tanggal: '2026-10-15T10:00:00.000Z',
    mergedInto: null,
  };

  const novOrder: Order = {
    ...octOrder,
    id: 'o-nov',
    items: [
      {
        id: 'i2',
        produkId: 'p2',
        nama: 'Jasa Desain Logo',
        tipeSatuan: 'jasa',
        hargaSaatItu: 250000,
        hargaVendorSaatItu: 0,
        kategoriTipeSaatItu: 'jasa_desain',
        jenisProduksiSaatItu: 'sendiri',
        calcText: '1 paket',
        detail: { jumlah: 1 },
        subtotal: 250000,
        minApplied: false,
      },
    ],
    total: 250000,
    tanggal: '2026-11-12T10:00:00.000Z',
  };

  const emptyShell: Order = {
    ...novOrder,
    id: 'o-shell',
    items: [],
    biayaTambahan: [],
    total: 0,
    tanggal: '2026-11-20T10:00:00.000Z',
  };

  const summary = computeMonthlyMarginSummary(
    [octOrder, novOrder, emptyShell],
    new Date('2026-11-24T00:00:00.000Z')
  );

  assert.equal(summary.currentMonthKey, '2026-11');
  assert.equal(summary.months.length, 2);
  assert.equal(summary.months[0].monthKey, '2026-11');
  assert.equal(summary.months[0].orderCount, 1);
  assert.equal(summary.months[0].totalOmzet, 250000);
  assert.equal(summary.months[0].totalVendorCost, 0);
  assert.equal(summary.months[0].totalMargin, 250000);
  assert.equal(summary.months[0].marginPercent, 100);

  assert.equal(summary.months[1].monthKey, '2026-10');
  assert.equal(summary.months[1].totalOmzet, 60000);
  assert.equal(summary.months[1].totalVendorCost, 30000);
  assert.equal(summary.months[1].totalMargin, 30000);
  assert.equal(summary.months[1].marginPercent, 50);
});

test('computeTopProducts ranks products by total quantity ordered rather than nominal revenue', () => {
  const highNominalSingleOrder: Order = {
    id: 'o-nom',
    customer: { nama: 'PT Besar', noWA: '0811' },
    items: [
      {
        id: 'i-nom',
        produkId: 'p-brand',
        nama: 'Full Branding Suite',
        tipeSatuan: 'jasa',
        hargaSaatItu: 5000000,
        calcText: '1 paket',
        detail: { jumlah: 1 },
        subtotal: 5000000,
        minApplied: false,
      },
      {
        id: 'i-qty',
        produkId: 'p-feed',
        nama: 'Desain Feed IG',
        tipeSatuan: 'unit',
        hargaSaatItu: 50000,
        calcText: '12 pcs',
        detail: { jumlah: 12 },
        subtotal: 600000,
        minApplied: false,
      },
    ],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan: 'Selesai',
    statusPembayaran: 'Lunas',
    nominalDP: 0,
    total: 5600000,
    tanggal: '2026-11-10T10:00:00.000Z',
    mergedInto: null,
  };

  const top = computeTopProducts([highNominalSingleOrder], 5);
  assert.equal(top[0].nama, 'Desain Feed IG');
  assert.equal(top[0].qty, 12);
  assert.equal(top[1].nama, 'Full Branding Suite');
  assert.equal(top[1].qty, 1);
});

test('getOrderTaskStats and getPendingWorkQueue surface active periodic tasks even on Lunas invoices ordered by urgency', () => {
  const retainerOrder: Order = {
    id: 'ord-ret',
    customer: { nama: 'Klinik Sehat', noWA: '0812' },
    namaPesanan: 'Langganan Sosmed Nov',
    items: [],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan: 'Proses',
    statusPembayaran: 'Lunas',
    nominalDP: 0,
    total: 1500000,
    tanggal: '2026-11-01T08:00:00.000Z',
    mergedInto: null,
    isLangganan: true,
    kuotaLangganan: 12,
    tugasBerkala: [
      {
        id: 't-done',
        judul: 'Feed Opening Bulan',
        status: 'Selesai',
        createdAt: '2026-11-02T08:00:00.000Z',
        completedAt: '2026-11-03T08:00:00.000Z',
      },
      {
        id: 't-later',
        judul: 'Flyer Promo Desember',
        deadline: '2026-11-28',
        status: 'Proses',
        createdAt: '2026-11-20T08:00:00.000Z',
      },
      {
        id: 't-urgent',
        judul: 'Poster Vaksinasi',
        deadline: '2026-11-23',
        status: 'Proses',
        createdAt: '2026-11-19T08:00:00.000Z',
      },
    ],
  };

  const retainerInv: Invoice = {
    id: 'inv-ret',
    nomorInvoice: 21,
    orderId: 'ord-ret',
    isMerged: false,
    tanggal: '2026-11-01T08:00:00.000Z',
    statusPembayaran: 'Lunas',
    nominalDP: 0,
    total: 1500000,
  };

  const stats = getOrderTaskStats(retainerOrder);
  assert.equal(stats.isRetainer, true);
  assert.equal(stats.total, 3);
  assert.equal(stats.done, 1);
  assert.equal(stats.pending, 2);
  assert.equal(stats.kuota, 12);

  const queue = getPendingWorkQueue([retainerInv], [retainerOrder], new Date('2026-11-24T00:00:00.000Z'));
  assert.equal(queue.length, 2);
  // Overdue task (-1 day) comes before upcoming task (+4 days)
  assert.equal(queue[0].taskId, 't-urgent');
  assert.equal(queue[0].daysDiff, -1);
  assert.equal(queue[0].statusPembayaran, 'Lunas');
  assert.equal(queue[1].taskId, 't-later');
  assert.equal(queue[1].daysDiff, 4);
});

test('computeMonthlyMarginSummary, computeProjectHourlyRates, and formatWorkHours evaluate hourly profitability accurately', () => {
  const slowBigOrder: Order = {
    id: 'ord-slow',
    customer: { nama: 'PT Lambat', noWA: '0811' },
    namaPesanan: 'Company Profile 40 Hal',
    items: [
      {
        id: 'i1',
        produkId: 'p1',
        nama: 'Desain Compro',
        tipeSatuan: 'jasa',
        hargaSaatItu: 500000,
        calcText: '1 paket',
        detail: { jumlah: 1 },
        subtotal: 500000,
        minApplied: false,
      },
    ],
    biayaTambahan: [],
    diskon: { tipe: 'nominal', nilai: 0 },
    statusPesanan: 'Selesai',
    statusPembayaran: 'Lunas',
    nominalDP: 0,
    total: 500000,
    tanggal: '2026-11-10T08:00:00.000Z',
    mergedInto: null,
    jamKerja: 20, // Rp 25.000 / jam
  };

  const fastHighMarginOrder: Order = {
    ...slowBigOrder,
    id: 'ord-fast',
    customer: { nama: 'Cafe Cepat', noWA: '0812' },
    namaPesanan: 'Poster Menu Promo',
    items: [
      {
        ...slowBigOrder.items[0],
        id: 'i2',
        nama: 'Desain Poster',
        subtotal: 300000,
      },
    ],
    total: 300000,
    tanggal: '2026-11-12T08:00:00.000Z',
    jamKerja: 2, // Rp 150.000 / jam
  };

  const untrackedOrder: Order = {
    ...slowBigOrder,
    id: 'ord-untracked',
    total: 200000,
    items: [
      {
        ...slowBigOrder.items[0],
        id: 'i3',
        subtotal: 200000,
      },
    ],
    tanggal: '2026-11-15T08:00:00.000Z',
    jamKerja: undefined,
  };

  const summary = computeMonthlyMarginSummary(
    [slowBigOrder, fastHighMarginOrder, untrackedOrder],
    new Date('2026-11-25T00:00:00.000Z')
  );
  const nov = summary.months[0];
  assert.equal(nov.monthKey, '2026-11');
  assert.equal(nov.totalMargin, 1000000);
  assert.equal(nov.totalJamKerja, 22);
  assert.equal(nov.trackedOrderCount, 2);
  // Tracked margin (500k + 300k = 800k) / 22 jam = 36.364 (untracked 200k does not inflate rate)
  assert.equal(nov.avgHourlyRate, Math.round(800000 / 22));

  const ranking = computeProjectHourlyRates(
    [slowBigOrder, fastHighMarginOrder, untrackedOrder],
    '2026-11'
  );
  assert.equal(ranking.untrackedCount, 1);
  assert.equal(ranking.trackedProjects.length, 2);
  assert.equal(ranking.trackedProjects[0].orderId, 'ord-fast');
  assert.equal(ranking.trackedProjects[0].tarifPerJam, 150000);
  assert.equal(ranking.trackedProjects[1].orderId, 'ord-slow');
  assert.equal(ranking.trackedProjects[1].tarifPerJam, 25000);

  assert.equal(formatWorkHours(0), '0 jam');
  assert.equal(formatWorkHours(0.5), '30 mnt');
  assert.equal(formatWorkHours(2), '2 jam');
  assert.equal(formatWorkHours(1.5), '1j 30m');
});

test('buildDesignAccWhatsAppText includes invoice, items, and ACC disclaimer', () => {
  const msg = buildDesignAccWhatsAppText({
    customerName: 'Budi',
    invoiceNumber: 42,
    projectName: 'Kemasan Kopi',
    items: [
      {
        id: 'c1',
        produkId: null,
        nama: 'Desain Pouch 250gr',
        tipeSatuan: 'jasa',
        detail: { varianNama: 'Kemasan', paketNama: '3D Mockup', jumlah: 1 },
        subtotal: 250000,
        hargaSaatItu: 250000,
        calcText: '1 paket',
        minApplied: false,
        keterangan: 'Warna hijau matcha',
      },
    ],
    businessName: 'Martien Design',
  });

  assert.ok(msg.includes('Budi'));
  assert.ok(msg.includes('INV-0042'));
  assert.ok(msg.includes('Kemasan Kopi'));
  assert.ok(msg.includes('Desain Pouch 250gr'));
  assert.ok(msg.includes('ACC'));
  assert.ok(msg.includes('Martien Design'));
});

test('mergeCloudAndLocalData syncs qrisImg and targetTarifPerJam across devices', () => {
  const defaultSettings: Settings = {
    namaUsaha: 'Martien Design',
    alamat: '',
    noWA: '',
    logoSvg: '',
    logoIncludesName: false,
    nextInvoiceNumber: 1,
    nextQuotationNumber: 1,
    categories: [],
    securityPin: '1234',
    bankInfo: '',
    signatureImg: '',
    stampImg: '',
    qrisImg: '',
    targetTarifPerJam: 0,
    watermarkEnabled: false,
    watermarkText: '',
  };

  const synced = mergeCloudAndLocalData(
    {
      products: [bannerProduct],
      orders: [],
      invoices: [],
      quotations: [],
      settings: {
        ...defaultSettings,
        qrisImg: 'data:image/png;base64,QRISDATA',
        targetTarifPerJam: 85000,
      },
      deletedIds: [],
    },
    {
      products: [bannerProduct],
      orders: [],
      invoices: [],
      quotations: [],
      settings: defaultSettings,
      deletedIds: [],
      localUpdatedAt: 1000,
      hasPendingLocalChanges: false,
    },
    {
      remoteTimeMs: 5000,
      defaultSettings,
      initialProducts: [bannerProduct],
    }
  );

  assert.equal(synced.settings.qrisImg, 'data:image/png;base64,QRISDATA');
  assert.equal(synced.settings.targetTarifPerJam, 85000);
});

test('computeRollRoundedDimensions, calcSubtotalForType, itemVendorCost, and itemRollBillingNote handle banner roll-width rounding billed to customer', () => {
  const rollProduct: Product = {
    ...bannerProduct,
    enableRollRounding: true,
    rollWidths: [1, 1.5, 2, 3],
    hargaMinimum: 0,
  };

  // 1. Standard 2.5m x 0.8m -> shorter side 0.8m rounds to 1m roll => billed 2.5m x 1m = 2.5 m2
  const r1 = computeRollRoundedDimensions(2.5, 0.8, rollProduct.rollWidths);
  assert.deepEqual(r1, {
    billedPanjang: 2.5,
    billedLebar: 1,
    appliedRollWidth: 1,
    isRounded: true,
  });

  // 2. Rotated 0.8m x 2.5m -> shorter side 0.8m rounds to 1m roll => billed 1m x 2.5m
  const r2 = computeRollRoundedDimensions(0.8, 2.5, rollProduct.rollWidths);
  assert.deepEqual(r2, {
    billedPanjang: 1,
    billedLebar: 2.5,
    appliedRollWidth: 1,
    isRounded: true,
  });

  // 3. Exact roll match 3m x 1.5m -> no rounding waste
  const r3 = computeRollRoundedDimensions(3, 1.5, rollProduct.rollWidths);
  assert.deepEqual(r3, {
    billedPanjang: 3,
    billedLebar: 1.5,
    appliedRollWidth: 1.5,
    isRounded: false,
  });

  // 4. Oversized banner 4m x 3.5m (> max roll 3m) -> keeps original dimensions
  const r4 = computeRollRoundedDimensions(4, 3.5, rollProduct.rollWidths);
  assert.deepEqual(r4, {
    billedPanjang: 4,
    billedLebar: 3.5,
    appliedRollWidth: null,
    isRounded: false,
  });

  // 5. Customer billing via calcSubtotalForType: 2.5m x 1.2m -> rounds 1.2m to 1.5m roll (3.75 m2 * 25.000 = Rp93.750)
  const billed = calcSubtotalForType(rollProduct, {
    panjang: 2.5,
    lebar: 1.2,
    jumlah: 1,
  });
  assert.equal(billed.subtotal, 93750);
  assert.equal(billed.detail.panjang, 2.5);
  assert.equal(billed.detail.lebar, 1.2);
  assert.equal(billed.detail.billedPanjang, 2.5);
  assert.equal(billed.detail.billedLebar, 1.5);
  assert.equal(billed.detail.appliedRollWidth, 1.5);

  // 6. Override disabled (rollWidthOverride = 0): 2.5m x 1.2m = 3.0 m2 * 25.000 = Rp75.000
  const unrounded = calcSubtotalForType(rollProduct, {
    panjang: 2.5,
    lebar: 1.2,
    jumlah: 1,
    rollWidthOverride: 0,
  });
  assert.equal(unrounded.subtotal, 75000);
  assert.equal(unrounded.detail.rollRoundingDisabled, true);
  assert.equal(unrounded.detail.billedPanjang, undefined);

  // 7. Vendor HPP and document note use billed roll dimensions while itemDetailText keeps actual cut size
  const cartItem: CartItem = {
    id: 'roll-item',
    produkId: rollProduct.id,
    nama: rollProduct.nama,
    tipeSatuan: 'm2',
    detail: billed.detail,
    subtotal: billed.subtotal,
    hargaSaatItu: rollProduct.harga,
    hargaVendorSaatItu: rollProduct.hargaVendor,
    jenisProduksiSaatItu: 'vendor',
    calcText: billed.calcText,
    minApplied: billed.minApplied,
  };
  assert.equal(itemDetailText(cartItem), '2.5m × 1.2m');
  assert.equal(itemRollBillingNote(cartItem), 'Bahan roll: 2.5m × 1.5m');
  // 2.5 * 1.5 * 1 * 15000 = 56250
  assert.equal(itemVendorCost(cartItem), 56250);
});

test('buildVendorOrderWhatsAppText formats print specs and roll info without customer selling prices', () => {
  const txt = buildVendorOrderWhatsAppText({
    invoiceNumber: 52,
    projectName: 'Spanduk Promo Grand Opening',
    deadline: '2026-11-30',
    businessName: 'Martien Design',
    items: [
      {
        id: 'it-1',
        produkId: 'prod-1',
        nama: 'Banner Vinyl 280gr',
        tipeSatuan: 'm2',
        detail: {
          panjang: 2.5,
          lebar: 1.2,
          jumlah: 2,
          billedPanjang: 2.5,
          billedLebar: 1.5,
        },
        subtotal: 187500,
        hargaSaatItu: 25000,
        calcText: '',
        minApplied: false,
        keterangan: 'Mata ayam 4 sudut',
      },
    ],
  });

  assert.match(txt, /INV-0052/);
  assert.match(txt, /Banner Vinyl 280gr/);
  assert.match(txt, /2\.5m × 1\.2m × 2 pcs/);
  assert.match(txt, /Bahan roll: 2\.5m × 1\.5m/);
  assert.match(txt, /Catatan: Mata ayam 4 sudut/);
  assert.doesNotMatch(txt, /187\.500/);
  assert.doesNotMatch(txt, /25\.000/);
});



