import html2canvas from 'html2canvas';
import * as htmlToImage from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  BiayaTambahan,
  CartItem,
  Diskon,
  Invoice,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  Quotation,
  Settings,
  SignatureStampItemLayout,
  SignatureStampLayout,
  UnitType,
} from '../types';

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function rupiah(n: number | string | undefined | null): string {
  const num = Number(n) || 0;
  return 'Rp' + Math.round(num).toLocaleString('id-ID');
}

export function getProductStartingPrice(p: Product | null | undefined): number {
  if (!p) return 0;
  if (p.tipeSatuan === 'jasa') {
    const allHarga = (p.varianList || [])
      .flatMap((v) => (v.paketList || []).map((pk) => Number(pk.harga) || 0))
      .filter((h) => h > 0);
    if (allHarga.length > 0) {
      return Math.min(...allHarga);
    }
  }
  return Number(p.harga) || 0;
}

export function jasaPriceSummary(p: Product | null | undefined): string {
  if (!p) return 'Rp0';
  if (p.tipeSatuan === 'jasa') {
    const min = getProductStartingPrice(p);
    if (min <= 0) return 'Belum ada paket';
    return `Mulai ${rupiah(min)}`;
  }
  return rupiah(p.harga);
}

export function normalizeProducts(rawProducts: Product[]): { products: Product[]; changed: boolean } {
  let changed = false;
  const normalized = (rawProducts || []).map((p) => {
    if (p && p.tipeSatuan === 'jasa') {
      const minPrice = getProductStartingPrice(p);
      const currentHarga = Number(p.harga) || 0;
      if (minPrice > 0 && currentHarga !== minPrice) {
        changed = true;
        return {
          ...p,
          harga: minPrice,
          kategoriTipe: p.kategoriTipe || 'jasa_desain',
        };
      }
    }
    return p;
  });
  return { products: normalized, changed };
}

export function fmtDate(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return (
    d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  );
}

export function fmtDateShort(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function toLocalDateInputValue(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Automatically continues bullet points (`• ` or `- `) and numbered lists (`1. `, `2. `, ...)
 * when the user presses Enter inside a specification/keterangan textarea.
 * Pressing Enter on an empty bullet/number line removes the empty marker and exits list mode.
 */
export function handleListTextareaKeyDown(
  e: {
    key: string;
    shiftKey?: boolean;
    nativeEvent?: { isComposing?: boolean };
    currentTarget: HTMLTextAreaElement;
    preventDefault: () => void;
  },
  value: string,
  onChange: (nextVal: string) => void
): void {
  if (e.key !== 'Enter' || e.nativeEvent?.isComposing) return;

  const target = e.currentTarget;
  const start = target.selectionStart ?? value.length;
  const end = target.selectionEnd ?? value.length;

  const beforeCursor = value.slice(0, start);
  const afterCursor = value.slice(end);
  const lastNewlineIdx = beforeCursor.lastIndexOf('\n');
  const currentLine = beforeCursor.slice(lastNewlineIdx + 1);
  const restOfCurrentLine = afterCursor.split('\n')[0] || '';

  const scheduleCursor = (newPos: number) => {
    const fn = () => {
      try {
        target.selectionStart = target.selectionEnd = newPos;
      } catch {}
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(fn);
    } else {
      setTimeout(fn, 0);
    }
  };

  // 1. Check bullet pattern: "• ", "- ", or "* "
  const bulletMatch = currentLine.match(/^(\s*(?:•|-|\*)\s+)(.*)$/);
  if (bulletMatch) {
    e.preventDefault();
    const prefix = bulletMatch[1];
    const lineContent = bulletMatch[2];

    if (lineContent.trim() === '' && restOfCurrentLine.trim() === '') {
      // Empty bullet line -> remove bullet prefix to exit list mode
      const nextBefore = beforeCursor.slice(0, lastNewlineIdx + 1);
      const nextValue = nextBefore + afterCursor;
      onChange(nextValue);
      scheduleCursor(nextBefore.length);
      return;
    }

    const insert = `\n${prefix}`;
    const nextValue = beforeCursor + insert + afterCursor;
    onChange(nextValue);
    scheduleCursor(start + insert.length);
    return;
  }

  // 2. Check numbered list pattern: "1. ", "2. ", etc.
  const numMatch = currentLine.match(/^(\s*)(\d+)(\.\s+)(.*)$/);
  if (numMatch) {
    e.preventDefault();
    const indent = numMatch[1];
    const currentNum = parseInt(numMatch[2], 10);
    const sep = numMatch[3];
    const lineContent = numMatch[4];

    if (lineContent.trim() === '' && restOfCurrentLine.trim() === '') {
      // Empty numbered line -> remove number prefix to exit list mode
      const nextBefore = beforeCursor.slice(0, lastNewlineIdx + 1);
      const nextValue = nextBefore + afterCursor;
      onChange(nextValue);
      scheduleCursor(nextBefore.length);
      return;
    }

    const insert = `\n${indent}${currentNum + 1}${sep}`;
    const nextValue = beforeCursor + insert + afterCursor;
    onChange(nextValue);
    scheduleCursor(start + insert.length);
  }
}

export const UNIT_LABEL: Record<UnitType, string> = {
  m2: 'Per m²',
  m1: 'Per meter',
  cm: 'Per cm²',
  lembar: 'Per lembar',
  unit: 'Per unit',
  custom: 'Custom / Borongan',
  jasa: 'Jasa Desain',
};

export const UNIT_DESCRIPTION: Record<UnitType, string> = {
  m2: 'Input dimensi cetak (panjang × lebar) dalam meter',
  m1: 'Input panjang cetak dalam meter',
  cm: 'Input dimensi cetak (panjang × lebar) dalam centimeter',
  lembar: 'Input jumlah cetak per lembar',
  unit: 'Input jumlah unit/pcs',
  custom: 'Harga dan modal vendor ditentukan manual per transaksi',
  jasa: 'Memiliki pilihan varian dan tier paket harga',
};

export const STATUS_PESANAN_LIST = ['Proses', 'Selesai'] as const;

export function normalizeOrderStatus(rawStatus: unknown): OrderStatus {
  const s = String(rawStatus || '').trim();
  if (s === 'Selesai' || s === 'Diambil/Dikirim') return 'Selesai';
  return 'Proses';
}

export function computeRollRoundedDimensions(
  panjang: number,
  lebar: number,
  rollWidths?: number[],
  overrideRollWidth?: number | null
): {
  billedPanjang: number;
  billedLebar: number;
  appliedRollWidth: number | null;
  isRounded: boolean;
} {
  const p = Math.max(0, Number(panjang) || 0);
  const l = Math.max(0, Number(lebar) || 0);
  const validWidths = Array.from(
    new Set(
      (rollWidths || [])
        .map((w) => Number(w))
        .filter((w) => Number.isFinite(w) && w > 0)
    )
  ).sort((a, b) => a - b);

  if (p <= 0 || l <= 0 || validWidths.length === 0 || overrideRollWidth === 0) {
    return { billedPanjang: p, billedLebar: l, appliedRollWidth: null, isRounded: false };
  }

  const shortSide = Math.min(p, l);

  if (typeof overrideRollWidth === 'number' && Number.isFinite(overrideRollWidth) && overrideRollWidth > 0) {
    const isRounded = overrideRollWidth > shortSide + 1e-9;
    if (!isRounded) {
      return { billedPanjang: p, billedLebar: l, appliedRollWidth: overrideRollWidth, isRounded: false };
    }
    return {
      billedPanjang: p <= l ? overrideRollWidth : p,
      billedLebar: p <= l ? l : overrideRollWidth,
      appliedRollWidth: overrideRollWidth,
      isRounded: true,
    };
  }

  const matchedWidth = validWidths.find((w) => w >= shortSide - 1e-9);
  if (matchedWidth === undefined) {
    return { billedPanjang: p, billedLebar: l, appliedRollWidth: null, isRounded: false };
  }

  const isRounded = matchedWidth > shortSide + 1e-9;
  if (!isRounded) {
    return { billedPanjang: p, billedLebar: l, appliedRollWidth: matchedWidth, isRounded: false };
  }

  return {
    billedPanjang: p <= l ? matchedWidth : p,
    billedLebar: p <= l ? l : matchedWidth,
    appliedRollWidth: matchedWidth,
    isRounded: true,
  };
}

export function itemRollBillingNote(item: CartItem): string | null {
  if (!item) return null;
  if (item.isCombo && item.comboComponents?.length) {
    const parts = item.comboComponents
      .filter((c) => c.detail?.billedPanjang && c.detail?.billedLebar)
      .map((c) => `${c.detail!.billedPanjang}m × ${c.detail!.billedLebar}m`);
    return parts.length > 0 ? `Bahan roll: ${parts.join(', ')}` : null;
  }
  if (item.detail?.billedPanjang && item.detail?.billedLebar) {
    return `Bahan roll: ${item.detail.billedPanjang}m × ${item.detail.billedLebar}m`;
  }
  return null;
}

export function calcSubtotalForType(
  p: Product,
  vals: Record<string, any>
): { subtotal: number; detail: Record<string, any>; calcText: string; minApplied: boolean; raw: number } {
  const harga =
    p.tipeSatuan === 'custom' && vals.hargaManual !== undefined
      ? Math.max(0, parseFloat(vals.hargaManual) || 0)
      : Math.max(0, p.harga || 0);
  const hargaMinimum = p.hargaMinimum || 0;
  let raw = 0;
  let detail: Record<string, any> = {};
  let calcText = '';

  const parseQty = (rawVal: any, fallback: number): number => {
    if (rawVal === undefined || rawVal === null) return fallback;
    const n = parseFloat(String(rawVal));
    if (isNaN(n) || n <= 0) return 0;
    return n;
  };

  if (p.tipeSatuan === 'm2') {
    const panjang = Math.max(0, parseFloat(vals.panjang) || 0);
    const lebar = Math.max(0, parseFloat(vals.lebar) || 0);
    const jumlah = parseQty(vals.jumlah, 1);
    const rollRes =
      p.enableRollRounding && (p.rollWidths?.length || 0) > 0
        ? computeRollRoundedDimensions(panjang, lebar, p.rollWidths, vals.rollWidthOverride)
        : { billedPanjang: panjang, billedLebar: lebar, appliedRollWidth: null, isRounded: false };
    const areaPerPcs = rollRes.billedPanjang * rollRes.billedLebar;
    const totalArea = areaPerPcs * jumlah;
    raw = totalArea * harga;
    detail = {
      panjang,
      lebar,
      jumlah,
      ...(rollRes.isRounded
        ? {
            billedPanjang: rollRes.billedPanjang,
            billedLebar: rollRes.billedLebar,
            appliedRollWidth: rollRes.appliedRollWidth,
          }
        : {}),
      ...(vals.rollWidthOverride === 0 ? { rollRoundingDisabled: true } : {}),
    };
    if (rollRes.isRounded) {
      calcText =
        jumlah > 1
          ? `${panjang}m × ${lebar}m × ${jumlah} pcs (bahan ${rollRes.billedPanjang}m × ${rollRes.billedLebar}m = ${totalArea.toLocaleString('id-ID')}m²) × ${rupiah(harga)}`
          : `${panjang}m × ${lebar}m (bahan roll ${rollRes.billedPanjang}m × ${rollRes.billedLebar}m = ${areaPerPcs.toLocaleString('id-ID')}m²) × ${rupiah(harga)}`;
    } else {
      calcText =
        jumlah > 1
          ? `${panjang}m × ${lebar}m × ${jumlah} pcs = ${totalArea.toLocaleString('id-ID')}m² × ${rupiah(harga)}`
          : `${panjang}m × ${lebar}m = ${areaPerPcs.toLocaleString('id-ID')}m² × ${rupiah(harga)}`;
    }
  } else if (p.tipeSatuan === 'm1') {
    const panjang = Math.max(0, parseFloat(vals.panjang) || 0);
    const jumlah = parseQty(vals.jumlah, 1);
    const totalPanjang = panjang * jumlah;
    raw = totalPanjang * harga;
    detail = { panjang, jumlah };
    calcText =
      jumlah > 1
        ? `${panjang}m × ${jumlah} pcs = ${totalPanjang.toLocaleString('id-ID')}m × ${rupiah(harga)}`
        : `${panjang}m × ${rupiah(harga)}`;
  } else if (p.tipeSatuan === 'cm') {
    const panjangCm = Math.max(0, parseFloat(vals.panjangCm) || 0);
    const lebarCm = Math.max(0, parseFloat(vals.lebarCm) || 0);
    const jumlah = parseQty(vals.jumlah, 1);
    const areaPerPcs = panjangCm * lebarCm;
    const totalArea = areaPerPcs * jumlah;
    raw = totalArea * harga;
    detail = { panjangCm, lebarCm, jumlah };
    calcText =
      jumlah > 1
        ? `${panjangCm}cm × ${lebarCm}cm × ${jumlah} pcs = ${totalArea.toLocaleString('id-ID')}cm² × ${rupiah(harga)}`
        : `${panjangCm}cm × ${lebarCm}cm = ${areaPerPcs.toLocaleString('id-ID')}cm² × ${rupiah(harga)}`;
  } else if (p.tipeSatuan === 'lembar') {
    const jumlah = parseQty(vals.jumlah, 0);
    raw = jumlah * harga;
    detail = { jumlahLembar: jumlah };
    calcText = `${jumlah} lembar × ${rupiah(harga)}`;
  } else if (p.tipeSatuan === 'unit') {
    const jumlah = parseQty(vals.jumlah, 0);
    raw = jumlah * harga;
    detail = { jumlah };
    calcText = `${jumlah} unit × ${rupiah(harga)}`;
  } else {
    // custom
    const jumlah = parseQty(vals.jumlah, 1);
    raw = jumlah * harga;
    detail = { jumlah };
    calcText = jumlah > 1 ? `${jumlah} × ${rupiah(harga)}` : `${rupiah(harga)}`;
  }

  let subtotal = Math.round(raw);
  let minApplied = false;
  if (['m2', 'm1', 'cm', 'lembar'].includes(p.tipeSatuan) && hargaMinimum > 0 && raw > 0 && raw < hargaMinimum) {
    subtotal = hargaMinimum;
    minApplied = true;
  }

  return { subtotal, detail, calcText, minApplied, raw };
}

export function itemDetailText(item: CartItem): string {
  if (!item.detail) return '-';
  if (item.detail.summaryText) return String(item.detail.summaryText);
  const qtySuffix = item.detail.jumlah && item.detail.jumlah > 1 ? ` × ${item.detail.jumlah} pcs` : '';
  if (item.tipeSatuan === 'm2') return `${item.detail.panjang}m × ${item.detail.lebar}m${qtySuffix}`;
  if (item.tipeSatuan === 'm1') return `${item.detail.panjang}m${qtySuffix}`;
  if (item.tipeSatuan === 'cm') return `${item.detail.panjangCm}cm × ${item.detail.lebarCm}cm${qtySuffix}`;
  if (item.tipeSatuan === 'lembar') return `${item.detail.jumlahLembar} lembar`;
  if (item.tipeSatuan === 'unit') return `${item.detail.jumlah} unit`;
  if (item.tipeSatuan === 'jasa') {
    return `${item.detail.varianNama || ''} — ${item.detail.paketNama || ''}${
      item.detail.jumlah > 1 ? ` × ${item.detail.jumlah}` : ''
    }`;
  }
  return item.detail.jumlah && item.detail.jumlah > 1 ? `${item.detail.jumlah}×` : `1×`;
}

export function itemDisplayNamePlain(item: CartItem): string {
  const ket = (item.keterangan || '').trim();
  return ket ? `${item.nama} (${ket})` : item.nama;
}

export function sisaTagihanOf(payment: { statusPembayaran: PaymentStatus; nominalDP?: number; total?: number }): number {
  if (payment.statusPembayaran === 'DP') {
    return Math.max(0, (payment.total || 0) - (payment.nominalDP || 0));
  }
  if (payment.statusPembayaran === 'Belum Bayar') {
    return payment.total || 0;
  }
  return 0;
}

export function calculateCartTotals(
  items: CartItem[] = [],
  biayaTambahan: BiayaTambahan[] = [],
  diskon?: Diskon | null
): {
  subtotalItems: number;
  totalBiayaTambahan: number;
  baseTotal: number;
  diskonNominal: number;
  grandTotal: number;
} {
  const subtotalItems = (items || []).reduce((s, i: any) => s + (Number(i?.subtotal) || 0), 0);
  const totalBiayaTambahan = (biayaTambahan || []).reduce((s, b: any) => s + (Number(b?.nominal) || 0), 0);
  const baseTotal = Math.max(0, subtotalItems + totalBiayaTambahan);
  const rawDiscVal = Math.max(0, Number(diskon?.nilai) || 0);
  const diskonNominal =
    diskon && rawDiscVal > 0 && baseTotal > 0
      ? diskon.tipe === 'persen'
        ? Math.round((baseTotal * Math.min(rawDiscVal, 100)) / 100)
        : Math.min(Math.round(rawDiscVal), baseTotal)
      : 0;
  const grandTotal = Math.max(0, Math.round(baseTotal - diskonNominal));
  return { subtotalItems, totalBiayaTambahan, baseTotal, diskonNominal, grandTotal };
}

export function computeOrderTotal(order: Partial<Order> | null | undefined): number {
  if (!order) return 0;
  const explicitTotal = Number(order.total);
  if (explicitTotal > 0) return Math.round(explicitTotal);
  return calculateCartTotals(
    order.items || [],
    order.biayaTambahan || [],
    order.diskon || { tipe: 'nominal', nilai: 0 }
  ).grandTotal;
}

export function getInvoiceOrders(invoice: Invoice | null | undefined, allOrders: Order[]): Order[] {
  if (!invoice) return [];
  if (invoice.isMerged) {
    return (invoice.orderIds || [])
      .map((id) => allOrders.find((o) => o.id === id))
      .filter(Boolean) as Order[];
  }
  const o = allOrders.find((x) => x.id === invoice.orderId);
  return o ? [o] : [];
}

/**
 * Filters out individual invoices whose orders have been merged into an active merged invoice,
 * so merged invoices genuinely replace their constituent individual invoices instead of duplicating them.
 */
export function getActiveInvoices(allInvoices: Invoice[], allOrders: Order[]): Invoice[] {
  const mergedOrderIdSet = new Set<string>();
  const mergedInvoiceIdSet = new Set<string>();

  (allInvoices || []).forEach((inv) => {
    if (inv && inv.isMerged) {
      mergedInvoiceIdSet.add(inv.id);
      (inv.orderIds || []).forEach((oid) => {
        if (oid) mergedOrderIdSet.add(oid);
      });
    }
  });

  return (allInvoices || []).filter((inv) => {
    if (!inv) return false;
    if (!inv.isMerged && inv.orderId) {
      if (mergedOrderIdSet.has(inv.orderId)) return false;
      const linkedOrder = (allOrders || []).find((o) => o.id === inv.orderId);
      if (linkedOrder?.mergedInto && mergedInvoiceIdSet.has(linkedOrder.mergedInto)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Resolves payment status, nominalDP, and total for an Invoice.
 * Supports original v1 Firestore schema where non-merged invoices stored
 * { id, nomorInvoice, orderId, isMerged: false, tanggal } and kept
 * statusPembayaran, nominalDP, and total on the linked Order object.
 */
export function getInvoicePayment(
  invoice: Invoice | null | undefined,
  allOrders: Order[]
): {
  statusPembayaran: PaymentStatus;
  nominalDP: number;
  total: number;
  metodePembayaran?: PaymentMethod;
} {
  if (!invoice) {
    return { statusPembayaran: 'Belum Bayar', nominalDP: 0, total: 0 };
  }
  const linkedOrders = getInvoiceOrders(invoice, allOrders);
  const ordersTotal = linkedOrders.reduce((s, o) => s + computeOrderTotal(o), 0);
  const primaryOrder = linkedOrders[0];

  if (invoice.isMerged) {
    const mergedDP =
      invoice.nominalDP !== undefined && invoice.nominalDP !== null
        ? Number(invoice.nominalDP) || 0
        : linkedOrders.reduce((s, o) => {
            if (o.statusPembayaran === 'Lunas') return s + computeOrderTotal(o);
            if (o.statusPembayaran === 'DP') return s + (Number(o.nominalDP) || 0);
            return s;
          }, 0);
    return {
      statusPembayaran: invoice.statusPembayaran || primaryOrder?.statusPembayaran || 'Belum Bayar',
      nominalDP: mergedDP,
      total: Number(invoice.total) > 0 ? Number(invoice.total) : ordersTotal,
      metodePembayaran: invoice.metodePembayaran || primaryOrder?.metodePembayaran,
    };
  }

  const statusPembayaran: PaymentStatus =
    invoice.statusPembayaran || primaryOrder?.statusPembayaran || 'Belum Bayar';
  const nominalDP =
    invoice.nominalDP !== undefined && invoice.nominalDP !== null && Number(invoice.nominalDP) > 0
      ? Number(invoice.nominalDP)
      : Number(primaryOrder?.nominalDP) || 0;
  const total =
    Number(invoice.total) > 0 ? Number(invoice.total) : primaryOrder ? computeOrderTotal(primaryOrder) : 0;

  return {
    statusPembayaran,
    nominalDP,
    total,
    metodePembayaran: invoice.metodePembayaran || primaryOrder?.metodePembayaran,
  };
}

export function normalizeOrdersAndInvoices(
  rawOrders: Order[],
  rawInvoices: Invoice[]
): { orders: Order[]; invoices: Invoice[]; changed: boolean } {
  let changed = false;

  const normalizedOrders: Order[] = (rawOrders || []).map((o) => {
    const computedTotal = computeOrderTotal(o);
    const currentTotal = Number(o.total) || 0;
    const statusPembayaran: PaymentStatus = o.statusPembayaran || 'Belum Bayar';
    const statusPesanan: OrderStatus = normalizeOrderStatus(o.statusPesanan);
    const nominalDP = Number(o.nominalDP) || 0;
    if (
      currentTotal !== computedTotal ||
      !o.statusPembayaran ||
      o.statusPesanan !== statusPesanan
    ) {
      changed = true;
      return {
        ...o,
        total: computedTotal,
        statusPembayaran,
        statusPesanan,
        nominalDP,
      };
    }
    return o;
  });

  const normalizedInvoices: Invoice[] = (rawInvoices || []).map((inv) => {
    const payment = getInvoicePayment(inv, normalizedOrders);
    const invTotal = Number(inv.total) || 0;
    if (
      invTotal !== payment.total ||
      inv.statusPembayaran !== payment.statusPembayaran ||
      (inv.nominalDP || 0) !== payment.nominalDP
    ) {
      changed = true;
      const nextInv: Invoice = {
        ...inv,
        total: payment.total,
        statusPembayaran: payment.statusPembayaran,
        nominalDP: payment.nominalDP,
      };
      const method = inv.metodePembayaran || payment.metodePembayaran;
      if (method) {
        nextInv.metodePembayaran = method;
      }
      return nextInv;
    }
    return inv;
  });

  return { orders: normalizedOrders, invoices: normalizedInvoices, changed };
}

/**
 * Strips all `undefined` fields recursively so Firebase Firestore `.set()` never
 * throws `FirebaseError: Unsupported field value: undefined`.
 */
export function cleanFirestoreData<T>(data: T): T {
  if (data === undefined || data === null) return data;
  return JSON.parse(JSON.stringify(data));
}

export function parseFirestoreTimestampMs(rawUpdatedAt: any, fallbackIso?: string): number {
  if (rawUpdatedAt) {
    if (typeof rawUpdatedAt.toMillis === 'function') {
      const ms = Number(rawUpdatedAt.toMillis());
      if (Number.isFinite(ms)) return ms;
    }
    if (typeof rawUpdatedAt === 'number' && Number.isFinite(rawUpdatedAt)) {
      return rawUpdatedAt;
    }
    if (typeof rawUpdatedAt === 'string') {
      const parsed = Date.parse(rawUpdatedAt);
      if (Number.isFinite(parsed)) return parsed;
    }
    if (typeof rawUpdatedAt === 'object' && typeof rawUpdatedAt.seconds === 'number') {
      return rawUpdatedAt.seconds * 1000 + Math.floor((rawUpdatedAt.nanoseconds || 0) / 1e6);
    }
  }
  if (fallbackIso) {
    const parsedFallback = Date.parse(fallbackIso);
    if (Number.isFinite(parsedFallback)) return parsedFallback;
  }
  return 0;
}

export function parseFirestoreRestValue(valObj: any): any {
  if (!valObj || typeof valObj !== 'object') return valObj;
  if ('stringValue' in valObj) return valObj.stringValue;
  if ('integerValue' in valObj) return Number(valObj.integerValue);
  if ('doubleValue' in valObj) return Number(valObj.doubleValue);
  if ('booleanValue' in valObj) return Boolean(valObj.booleanValue);
  if ('nullValue' in valObj) return null;
  if ('timestampValue' in valObj) return valObj.timestampValue;
  if ('arrayValue' in valObj) {
    return (valObj.arrayValue?.values || []).map(parseFirestoreRestValue);
  }
  if ('mapValue' in valObj) {
    const fields = valObj.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const k of Object.keys(fields)) {
      out[k] = parseFirestoreRestValue(fields[k]);
    }
    return out;
  }
  return valObj;
}

export function toFirestoreRestValue(val: any): Record<string, any> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { doubleValue: 0 };
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((item) => item !== undefined).map((item) => toFirestoreRestValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const key of Object.keys(val)) {
      const v = val[key];
      if (v !== undefined) {
        fields[key] = toFirestoreRestValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function toFirestoreRestFields(
  payload: Record<string, any>,
  updatedAtIso?: string
): Record<string, any> {
  const cleaned = cleanFirestoreData(payload) || {};
  const fields: Record<string, any> = {};
  for (const key of Object.keys(cleaned)) {
    if (cleaned[key] !== undefined) {
      fields[key] = toFirestoreRestValue(cleaned[key]);
    }
  }
  if (updatedAtIso) {
    fields.updatedAt = { timestampValue: updatedAtIso };
  }
  return fields;
}

export interface LocalCloudSyncState {
  products: Product[];
  orders: Order[];
  invoices: Invoice[];
  quotations: Quotation[];
  settings: Settings;
  deletedIds: string[];
  localUpdatedAt: number;
  hasPendingLocalChanges: boolean;
}

export interface MergeCloudLocalOptions {
  remoteTimeMs: number;
  defaultSettings: Settings;
  initialProducts: Product[];
  forceRemoteAuthority?: boolean;
}

export interface MergeCloudLocalResult {
  products: Product[];
  orders: Order[];
  invoices: Invoice[];
  quotations: Quotation[];
  settings: Settings;
  deletedIds: string[];
  localIsNewer: boolean;
  shouldWriteBack: boolean;
}

export function mergeCloudAndLocalData(
  remote: any,
  local: LocalCloudSyncState,
  options: MergeCloudLocalOptions
): MergeCloudLocalResult {
  const remoteDeletedIds: string[] = Array.isArray(remote?.deletedIds)
    ? remote.deletedIds.filter((id: any) => typeof id === 'string' && Boolean(id))
    : [];
  const localDeletedIds: string[] = Array.isArray(local.deletedIds)
    ? local.deletedIds.filter((id) => typeof id === 'string' && Boolean(id))
    : [];

  const mergedDeletedIds = Array.from(new Set([...remoteDeletedIds, ...localDeletedIds])).slice(-500);
  const deletedSet = new Set<string>(mergedDeletedIds);

  const localIsNewer = options.forceRemoteAuthority
    ? false
    : local.hasPendingLocalChanges
    ? local.localUpdatedAt > options.remoteTimeMs
    : false;

  const mergeById = <T extends { id: string }>(remoteList: T[], localList: T[]): T[] => {
    const map = new Map<string, T>();
    const first = localIsNewer ? remoteList : localList;
    const second = localIsNewer ? localList : remoteList;
    (first || []).forEach((item) => {
      if (item && item.id && !deletedSet.has(item.id)) map.set(item.id, item);
    });
    (second || []).forEach((item) => {
      if (item && item.id && !deletedSet.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  };

  const remoteProducts: Product[] = Array.isArray(remote?.products) ? remote.products : [];
  const remoteOrders: Order[] = Array.isArray(remote?.orders) ? remote.orders : [];
  const remoteInvoices: Invoice[] = Array.isArray(remote?.invoices) ? remote.invoices : [];
  const remoteQuotations: Quotation[] = Array.isArray(remote?.quotations) ? remote.quotations : [];

  const rawMergedProducts: Product[] =
    remoteProducts.length > 0
      ? mergeById<Product>(remoteProducts, local.products)
      : local.products.length > 0
      ? local.products.filter((p) => p && p.id && !deletedSet.has(p.id))
      : options.initialProducts;
  const { products: mergedProducts } = normalizeProducts(rawMergedProducts);

  const rawMergedOrders: Order[] = mergeById<Order>(remoteOrders, local.orders).sort(
    (a, b) => new Date(b.tanggal || 0).getTime() - new Date(a.tanggal || 0).getTime()
  );

  const rawMergedInvoices: Invoice[] = mergeById<Invoice>(remoteInvoices, local.invoices).sort((a, b) => {
    const numDiff = (b.nomorInvoice || 0) - (a.nomorInvoice || 0);
    if (numDiff !== 0) return numDiff;
    return new Date(b.tanggal || 0).getTime() - new Date(a.tanggal || 0).getTime();
  });

  const { orders: mergedOrders, invoices: mergedInvoices } = normalizeOrdersAndInvoices(
    rawMergedOrders,
    rawMergedInvoices
  );

  const mergedQuotations: Quotation[] = mergeById<Quotation>(remoteQuotations, local.quotations).sort(
    (a, b) => (b.nomorQuotation || 0) - (a.nomorQuotation || 0)
  );

  const maxInvNum = mergedInvoices.reduce((m, inv) => Math.max(m, (inv.nomorInvoice || 0) + 1), 1);
  const maxQuoNum = mergedQuotations.reduce((m, q) => Math.max(m, (q.nomorQuotation || 0) + 1), 1);

  const rSet = remote?.settings || {};
  const lSet = local.settings || options.defaultSettings;
  const winningLayoutRaw = localIsNewer
    ? lSet.signatureStampLayout ?? rSet.signatureStampLayout ?? options.defaultSettings.signatureStampLayout
    : rSet.signatureStampLayout ?? lSet.signatureStampLayout ?? options.defaultSettings.signatureStampLayout;
  const mergedSettings: Settings = localIsNewer
    ? {
        ...options.defaultSettings,
        ...rSet,
        ...lSet,
        logoSvg: lSet.logoSvg || rSet.logoSvg || '',
        signatureImg: lSet.signatureImg || rSet.signatureImg || '',
        stampImg: lSet.stampImg || rSet.stampImg || '',
        qrisImg: lSet.qrisImg !== undefined ? lSet.qrisImg : rSet.qrisImg || '',
        targetTarifPerJam: Number(lSet.targetTarifPerJam ?? rSet.targetTarifPerJam ?? 0) || 0,
        signatureStampLayout: getSignatureStampLayout(winningLayoutRaw),
        nextInvoiceNumber: Math.max(rSet.nextInvoiceNumber || 1, lSet.nextInvoiceNumber || 1, maxInvNum),
        nextQuotationNumber: Math.max(rSet.nextQuotationNumber || 1, lSet.nextQuotationNumber || 1, maxQuoNum),
      }
    : {
        ...options.defaultSettings,
        ...lSet,
        ...rSet,
        logoSvg: rSet.logoSvg || lSet.logoSvg || '',
        signatureImg: rSet.signatureImg || lSet.signatureImg || '',
        stampImg: rSet.stampImg || lSet.stampImg || '',
        qrisImg: rSet.qrisImg !== undefined ? rSet.qrisImg : lSet.qrisImg || '',
        targetTarifPerJam: Number(rSet.targetTarifPerJam ?? lSet.targetTarifPerJam ?? 0) || 0,
        signatureStampLayout: getSignatureStampLayout(winningLayoutRaw),
        nextInvoiceNumber: Math.max(rSet.nextInvoiceNumber || 1, lSet.nextInvoiceNumber || 1, maxInvNum),
        nextQuotationNumber: Math.max(rSet.nextQuotationNumber || 1, lSet.nextQuotationNumber || 1, maxQuoNum),
      };

  const remoteOrdIds = new Set(remoteOrders.map((o) => o?.id).filter(Boolean));
  const remoteInvIds = new Set(remoteInvoices.map((i) => i?.id).filter(Boolean));
  const remoteQuoIds = new Set(remoteQuotations.map((q) => q?.id).filter(Boolean));
  const remoteProdIds = new Set(remoteProducts.map((p) => p?.id).filter(Boolean));
  const remoteDelSet = new Set(remoteDeletedIds);

  const hasLocalOnlyItems =
    local.orders.some((o) => o?.id && !deletedSet.has(o.id) && !remoteOrdIds.has(o.id)) ||
    local.invoices.some((i) => i?.id && !deletedSet.has(i.id) && !remoteInvIds.has(i.id)) ||
    local.quotations.some((q) => q?.id && !deletedSet.has(q.id) && !remoteQuoIds.has(q.id)) ||
    (remoteProducts.length === 0 && local.products.length > 0) ||
    local.products.some((p) => p?.id && !deletedSet.has(p.id) && !remoteProdIds.has(p.id));

  const hasNewDeletedIds = localDeletedIds.some((id) => !remoteDelSet.has(id));

  const shouldWriteBack = Boolean(local.hasPendingLocalChanges || hasLocalOnlyItems || hasNewDeletedIds);

  return {
    products: mergedProducts,
    orders: mergedOrders,
    invoices: mergedInvoices,
    quotations: mergedQuotations,
    settings: mergedSettings,
    deletedIds: mergedDeletedIds,
    localIsNewer,
    shouldWriteBack,
  };
}

export const DEFAULT_SIGNATURE_STAMP_LAYOUT: SignatureStampLayout = {
  align: 'right',
  stampOnTop: false,
  showOnSuratJalan: false,
  signerLabel: '',
  signature: {
    x: 8,
    y: 0,
    scale: 1,
    rotation: 0,
    opacity: 1,
  },
  stamp: {
    x: -34,
    y: -4,
    scale: 1,
    rotation: -6,
    opacity: 0.85,
  },
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeItemLayout(
  raw: Partial<SignatureStampItemLayout> | null | undefined,
  fallback: SignatureStampItemLayout
): SignatureStampItemLayout {
  return {
    x: Math.round(clampNum(raw?.x, -90, 90, fallback.x)),
    y: Math.round(clampNum(raw?.y, -60, 60, fallback.y)),
    scale: Number(clampNum(raw?.scale, 0.4, 2.0, fallback.scale).toFixed(2)),
    rotation: Math.round(clampNum(raw?.rotation, -45, 45, fallback.rotation)),
    opacity: Number(clampNum(raw?.opacity, 0.1, 1.0, fallback.opacity).toFixed(2)),
  };
}

export function getSignatureStampLayout(
  raw?: Partial<SignatureStampLayout> | null
): SignatureStampLayout {
  const align =
    raw?.align === 'left' || raw?.align === 'center' || raw?.align === 'right'
      ? raw.align
      : DEFAULT_SIGNATURE_STAMP_LAYOUT.align;
  return {
    align,
    stampOnTop:
      typeof raw?.stampOnTop === 'boolean'
        ? raw.stampOnTop
        : DEFAULT_SIGNATURE_STAMP_LAYOUT.stampOnTop,
    showOnSuratJalan:
      typeof raw?.showOnSuratJalan === 'boolean'
        ? raw.showOnSuratJalan
        : Boolean(DEFAULT_SIGNATURE_STAMP_LAYOUT.showOnSuratJalan),
    signerLabel:
      typeof raw?.signerLabel === 'string'
        ? raw.signerLabel
        : DEFAULT_SIGNATURE_STAMP_LAYOUT.signerLabel,
    signature: normalizeItemLayout(raw?.signature, DEFAULT_SIGNATURE_STAMP_LAYOUT.signature),
    stamp: normalizeItemLayout(raw?.stamp, DEFAULT_SIGNATURE_STAMP_LAYOUT.stamp),
  };
}

export const DEFAULT_PRINT_VENDORS = [
  'Subur Printing',
  'Snapy',
  'Primagraphia',
  'Bintang Grafika',
  'Bintang Sempurna',
  'Gading Murni',
  'Vendor Cetak Lokal',
];

export function getRecentVendors(
  products: Product[] = [],
  orders: Order[] = [],
  customVendors?: string[]
): string[] {
  const baseList = customVendors && customVendors.length > 0 ? customVendors : DEFAULT_PRINT_VENDORS;
  const set = new Set<string>(baseList);
  products.forEach((p) => {
    if (p.namaVendor?.trim()) set.add(p.namaVendor.trim());
  });
  orders.forEach((o) => {
    (o.items || []).forEach((item) => {
      if (item.namaVendorSaatItu?.trim()) set.add(item.namaVendorSaatItu.trim());
    });
  });
  return Array.from(set);
}

export function itemVendorCost(item: CartItem): number | null {
  if (item.isCombo) {
    const costs = (item.comboComponents || [])
      .map((c) => c.vendorCost)
      .filter((v): v is number => v !== null && v !== undefined);
    if (costs.length === 0) return null;
    return costs.reduce((s, v) => s + v, 0);
  }
  // Jasa desain murni tidak memiliki modal vendor (100% margin kreatif)
  if (item.tipeSatuan === 'jasa' || item.kategoriTipeSaatItu === 'jasa_desain') return 0;
  if (item.hargaVendorSaatItu === null || item.hargaVendorSaatItu === undefined) return null;
  const hv = item.hargaVendorSaatItu;
  const qty = Math.max(1, Number(item.detail?.jumlah) || 1);
  if (item.tipeSatuan === 'm2') {
    const billedP = Number(item.detail?.billedPanjang ?? item.detail?.panjang) || 0;
    const billedL = Number(item.detail?.billedLebar ?? item.detail?.lebar) || 0;
    return billedP * billedL * qty * hv;
  }
  if (item.tipeSatuan === 'm1') return (item.detail.panjang || 0) * qty * hv;
  if (item.tipeSatuan === 'cm') return (item.detail.panjangCm || 0) * (item.detail.lebarCm || 0) * qty * hv;
  if (item.tipeSatuan === 'lembar') return (item.detail.jumlahLembar || 0) * hv;
  if (item.tipeSatuan === 'unit') return (item.detail.jumlah || 0) * hv;
  return qty * hv;
}

export function itemMargin(item: CartItem): number | null {
  const cost = itemVendorCost(item);
  if (cost === null) return null;
  return item.subtotal - cost;
}

export interface OrderMarginBreakdown {
  total: number;
  totalVendorCost: number;
  totalOmzet: number;
  hasVendorItem: boolean;
  hasNonVendorItem: boolean;
  vendorDetails: Record<string, { totalCost: number; itemCount: number }>;
}

export function orderMarginInfo(order: Order): OrderMarginBreakdown {
  let totalMargin = 0;
  let totalVendorCost = 0;
  let itemsOmzet = 0;
  let hasVendorItem = false;
  let hasNonVendorItem = false;
  const vendorDetails: Record<string, { totalCost: number; itemCount: number }> = {};

  (order.items || []).forEach((item) => {
    const sub = item.subtotal || 0;
    itemsOmzet += sub;
    const cost = itemVendorCost(item);

    if (cost === null) {
      hasNonVendorItem = true;
      totalMargin += sub;
    } else {
      hasVendorItem = true;
      totalVendorCost += cost;
      totalMargin += Math.max(0, sub - cost);

      const vName = (item.namaVendorSaatItu || 'Vendor Rekanan').trim();
      if (!vendorDetails[vName]) {
        vendorDetails[vName] = { totalCost: 0, itemCount: 0 };
      }
      vendorDetails[vName].totalCost += cost;
      vendorDetails[vName].itemCount += 1;
    }
  });

  const extraFees = (order.biayaTambahan || []).reduce((s, b) => s + (b.nominal || 0), 0);
  const baseBeforeDiskon = itemsOmzet + extraFees;
  let potongan = 0;
  if (order.diskon && order.diskon.nilai > 0 && baseBeforeDiskon > 0) {
    potongan =
      order.diskon.tipe === 'persen'
        ? Math.round((baseBeforeDiskon * order.diskon.nilai) / 100)
        : order.diskon.nilai;
  }

  const totalOmzet = Math.max(0, baseBeforeDiskon - potongan);
  const effectiveMargin = Math.max(0, totalMargin + extraFees - potongan);

  return {
    total: effectiveMargin,
    totalVendorCost,
    totalOmzet,
    hasVendorItem,
    hasNonVendorItem,
    vendorDetails,
  };
}

export interface MonthlyMarginItem {
  monthKey: string;
  label: string;
  orderCount: number;
  totalOmzet: number;
  totalVendorCost: number;
  totalMargin: number;
  marginPercent: number;
  totalJamKerja: number;
  trackedOrderCount: number;
  trackedMargin: number;
  avgHourlyRate: number;
}

export function formatMonthKeyLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = parseInt(match[1], 10);
  const monthIdx = parseInt(match[2], 10) - 1;
  const d = new Date(year, monthIdx, 1);
  if (isNaN(d.getTime())) return monthKey;
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export function getMonthKeyFromDate(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (!d || isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

export function computeMonthlyMarginSummary(
  orders: Order[],
  referenceDate: Date = new Date()
): {
  currentMonthKey: string;
  months: MonthlyMarginItem[];
} {
  const currentMonthKey = getMonthKeyFromDate(referenceDate);
  const map = new Map<
    string,
    {
      orderCount: number;
      totalOmzet: number;
      totalVendorCost: number;
      totalMargin: number;
      totalJamKerja: number;
      trackedOrderCount: number;
      trackedMargin: number;
    }
  >();

  (orders || []).forEach((o) => {
    if (!o) return;
    const isEmptyMergedShell =
      (o.items?.length || 0) === 0 &&
      (o.biayaTambahan?.length || 0) === 0 &&
      (Number(o.total) || 0) === 0;
    if (isEmptyMergedShell) return;

    const key = getMonthKeyFromDate(o.tanggal) || currentMonthKey;
    if (!key) return;
    const info = orderMarginInfo(o);
    const hours = Math.max(0, Number(o.jamKerja) || 0);
    const existing = map.get(key) || {
      orderCount: 0,
      totalOmzet: 0,
      totalVendorCost: 0,
      totalMargin: 0,
      totalJamKerja: 0,
      trackedOrderCount: 0,
      trackedMargin: 0,
    };
    existing.orderCount += 1;
    existing.totalOmzet += info.totalOmzet;
    existing.totalVendorCost += info.totalVendorCost;
    existing.totalMargin += info.total;
    if (hours > 0) {
      existing.totalJamKerja += hours;
      existing.trackedOrderCount += 1;
      existing.trackedMargin += info.total;
    }
    map.set(key, existing);
  });

  const months: MonthlyMarginItem[] = Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([monthKey, val]) => {
      const totalJamKerja = Number(val.totalJamKerja.toFixed(2));
      return {
        monthKey,
        label: formatMonthKeyLabel(monthKey),
        orderCount: val.orderCount,
        totalOmzet: val.totalOmzet,
        totalVendorCost: val.totalVendorCost,
        totalMargin: val.totalMargin,
        marginPercent:
          val.totalOmzet > 0 ? Math.round((val.totalMargin / val.totalOmzet) * 100) : 0,
        totalJamKerja,
        trackedOrderCount: val.trackedOrderCount,
        trackedMargin: val.trackedMargin,
        avgHourlyRate: totalJamKerja > 0 ? Math.round(val.trackedMargin / totalJamKerja) : 0,
      };
    });

  return { currentMonthKey, months };
}

export interface ProjectHourlyRateItem {
  orderId: string;
  namaPesanan: string;
  customerNama: string;
  tanggal: string;
  totalOmzet: number;
  margin: number;
  jamKerja: number;
  tarifPerJam: number;
}

export function computeProjectHourlyRates(
  orders: Order[],
  monthKey?: string
): {
  trackedProjects: ProjectHourlyRateItem[];
  untrackedCount: number;
} {
  const trackedProjects: ProjectHourlyRateItem[] = [];
  let untrackedCount = 0;

  (orders || []).forEach((o) => {
    if (!o) return;
    const isEmptyMergedShell =
      (o.items?.length || 0) === 0 &&
      (o.biayaTambahan?.length || 0) === 0 &&
      (Number(o.total) || 0) === 0;
    if (isEmptyMergedShell) return;

    if (monthKey) {
      const oKey = getMonthKeyFromDate(o.tanggal);
      if (oKey !== monthKey) return;
    }

    const hours = Number(o.jamKerja) || 0;
    if (hours <= 0) {
      untrackedCount += 1;
      return;
    }

    const info = orderMarginInfo(o);
    const firstItemName = o.items?.[0]?.nama || 'Pesanan';
    const extraCount = (o.items?.length || 0) > 1 ? ` (+${o.items.length - 1})` : '';
    const roundedHours = Number(hours.toFixed(2));

    trackedProjects.push({
      orderId: o.id,
      namaPesanan: o.namaPesanan?.trim() || `${firstItemName}${extraCount}`,
      customerNama: o.customer?.nama || 'Pelanggan Umum',
      tanggal: o.tanggal,
      totalOmzet: info.totalOmzet,
      margin: info.total,
      jamKerja: roundedHours,
      tarifPerJam: Math.round(info.total / roundedHours),
    });
  });

  trackedProjects.sort((a, b) => {
    if (b.tarifPerJam !== a.tarifPerJam) return b.tarifPerJam - a.tarifPerJam;
    return b.margin - a.margin;
  });

  return { trackedProjects, untrackedCount };
}

export function formatWorkHours(hours: number): string {
  const h = Math.max(0, Number(hours) || 0);
  if (h === 0) return '0 jam';
  const totalMinutes = Math.round(h * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const remMins = totalMinutes % 60;
  if (wholeHours === 0) return `${remMins} mnt`;
  if (remMins === 0) return `${wholeHours} jam`;
  return `${wholeHours}j ${remMins}m`;
}

export function buildDesignAccWhatsAppText(params: {
  customerName: string;
  invoiceNumber: number;
  projectName?: string;
  items: CartItem[];
  businessName: string;
}): string {
  const invNumStr = `INV-${String(params.invoiceNumber).padStart(4, '0')}`;
  const itemLines = (params.items || [])
    .slice(0, 8)
    .map((it) => {
      const detail = itemDetailText(it);
      const spec = detail && detail !== '-' ? ` (${detail})` : '';
      const ket = it.keterangan?.trim() ? ` — ${it.keterangan.trim().replace(/\s+/g, ' ')}` : '';
      return `• ${it.nama}${spec}${ket}`;
    });

  if ((params.items || []).length > 8) {
    itemLines.push(`• ...dan ${params.items.length - 8} item lainnya`);
  }

  return [
    `Halo *${params.customerName}*,`,
    `Berikut kami kirimkan preview final desain untuk pesanan *${invNumStr}*${params.projectName ? ` (*${params.projectName}*)` : ''}:`,
    ...(itemLines.length > 0 ? ['\n*Rincian Spesifikasi:*', ...itemLines] : []),
    `\nMohon dicek kembali dengan teliti *teks, ejaan, angka, ukuran, warna, dan tata letak* pada desain terlampir.`,
    `Jika semuanya sudah sesuai, silakan balas pesan ini dengan ketik *"ACC"* agar kami dapat memproses file final / melanjutkan ke tahap cetak.`,
    `\n⚠️ *Catatan Penting:* Kesalahan ketik atau detail yang terlewat setelah konfirmasi ACC berada di luar tanggung jawab kami, dan perubahan setelah ACC / naik cetak akan dikenakan biaya revisi tambahan.`,
    `\nTerima kasih,\n*${params.businessName || 'Martien Design'}*`,
  ].join('\n');
}

export function buildVendorOrderWhatsAppText(params: {
  invoiceNumber: number;
  projectName?: string;
  deadline?: string;
  items: CartItem[];
  businessName: string;
}): string {
  const invNumStr = `INV-${String(params.invoiceNumber).padStart(4, '0')}`;
  const itemLines = (params.items || []).map((it, idx) => {
    const detail = itemDetailText(it);
    const rollNote = itemRollBillingNote(it);
    const specParts: string[] = [];
    if (detail && detail !== '-') specParts.push(detail);
    if (rollNote) specParts.push(rollNote);
    const specStr = specParts.length > 0 ? ` — ${specParts.join(' · ')}` : '';
    const ket = it.keterangan?.trim()
      ? `\n   Catatan: ${it.keterangan.trim().replace(/\n+/g, ', ')}`
      : '';
    return `${idx + 1}. *${it.nama}*${specStr}${ket}`;
  });

  return [
    `Halo Admin, titip order cetak dari *${params.businessName || 'Martien Design'}*`,
    `Ref: *${invNumStr}*${params.projectName ? ` (${params.projectName})` : ''}`,
    ...(params.deadline ? [`Target Selesai: *${fmtDateShort(params.deadline)}*`] : []),
    ...(itemLines.length > 0 ? ['\n*Rincian Order Cetak:*', ...itemLines] : []),
    `\nMohon konfirmasinya jika file sudah diterima & siap proses. Terima kasih!`,
  ].join('\n');
}

export interface TopProductItem {
  nama: string;
  qty: number;
  orderCount: number;
  omzet: number;
}

export function computeTopProducts(orders: Order[], limit: number = 5): TopProductItem[] {
  const tally: Record<string, TopProductItem> = {};
  (orders || []).forEach((o) => {
    (o.items || []).forEach((item) => {
      if (!item?.nama) return;
      const key = item.nama;
      if (!tally[key]) {
        tally[key] = { nama: item.nama, qty: 0, orderCount: 0, omzet: 0 };
      }
      const rawQty = Number(item.detail?.jumlah) || Number(item.detail?.jumlahLembar) || 1;
      const qty = Math.max(1, rawQty);
      tally[key].qty += qty;
      tally[key].orderCount += 1;
      tally[key].omzet += Number(item.subtotal) || 0;
    });
  });

  return Object.values(tally)
    .sort((a, b) => {
      if (b.qty !== a.qty) return b.qty - a.qty;
      if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
      return b.omzet - a.omzet;
    })
    .slice(0, limit);
}

export interface OrderTaskStats {
  isRetainer: boolean;
  total: number;
  pending: number;
  done: number;
  kuota: number;
}

export function getOrderTaskStats(order: Order | null | undefined): OrderTaskStats {
  const tasks = Array.isArray(order?.tugasBerkala) ? order!.tugasBerkala! : [];
  const pending = tasks.filter((t) => normalizeOrderStatus(t.status) === 'Proses').length;
  const done = tasks.filter((t) => normalizeOrderStatus(t.status) === 'Selesai').length;
  return {
    isRetainer: Boolean(order?.isLangganan || tasks.length > 0),
    total: tasks.length,
    pending,
    done,
    kuota: Number(order?.kuotaLangganan) || 0,
  };
}

export function getDeadlineDaysDiff(
  deadlineStr?: string,
  referenceDate: Date = new Date()
): number | null {
  if (!deadlineStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadlineStr.trim());
  if (!match) return null;
  const targetUtc = Date.UTC(
    parseInt(match[1], 10),
    parseInt(match[2], 10) - 1,
    parseInt(match[3], 10)
  );
  const todayUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

export interface PendingWorkItem {
  key: string;
  kind: 'retainer_task' | 'order';
  invoiceId: string;
  nomorInvoice: number;
  orderId: string;
  taskId?: string;
  customerNama: string;
  title: string;
  subtitle: string;
  catatan?: string;
  deadline?: string;
  daysDiff: number | null;
  isLangganan: boolean;
  statusPembayaran: PaymentStatus;
  createdAt: string;
}

export function getPendingWorkQueue(
  invoices: Invoice[],
  orders: Order[],
  referenceDate: Date = new Date()
): PendingWorkItem[] {
  const activeInvs = getActiveInvoices(invoices, orders);
  const queue: PendingWorkItem[] = [];

  activeInvs.forEach((inv) => {
    const linkedOrders = getInvoiceOrders(inv, orders);
    const payment = getInvoicePayment(inv, orders);

    linkedOrders.forEach((order) => {
      if (!order) return;
      const tasks = Array.isArray(order.tugasBerkala) ? order.tugasBerkala : [];
      const isRetainer = Boolean(order.isLangganan || tasks.length > 0);

      if (tasks.length > 0) {
        tasks.forEach((task) => {
          if (normalizeOrderStatus(task.status) !== 'Proses') return;
          const deadline = task.deadline || order.estimasiSelesai;
          queue.push({
            key: `task:${order.id}:${task.id}`,
            kind: 'retainer_task',
            invoiceId: inv.id,
            nomorInvoice: inv.nomorInvoice,
            orderId: order.id,
            taskId: task.id,
            customerNama: order.customer?.nama || 'Pelanggan Umum',
            title: task.judul,
            subtitle: order.namaPesanan || 'Langganan Desain Berkala',
            catatan: task.catatan,
            deadline,
            daysDiff: getDeadlineDaysDiff(deadline, referenceDate),
            isLangganan: true,
            statusPembayaran: payment.statusPembayaran,
            createdAt: task.createdAt || order.tanggal,
          });
        });
      } else if (normalizeOrderStatus(order.statusPesanan) === 'Proses') {
        const deadline = order.estimasiSelesai || inv.estimasiSelesai;
        const firstItemName = order.items?.[0]?.nama || 'Pesanan';
        const extraCount = (order.items?.length || 0) > 1 ? ` (+${order.items.length - 1} item)` : '';
        queue.push({
          key: `order:${order.id}`,
          kind: 'order',
          invoiceId: inv.id,
          nomorInvoice: inv.nomorInvoice,
          orderId: order.id,
          customerNama: order.customer?.nama || 'Pelanggan Umum',
          title: order.namaPesanan?.trim() || `${firstItemName}${extraCount}`,
          subtitle: isRetainer
            ? 'Langganan Bulanan (Belum ada sub-tugas)'
            : `${order.items?.length || 0} item`,
          deadline,
          daysDiff: getDeadlineDaysDiff(deadline, referenceDate),
          isLangganan: isRetainer,
          statusPembayaran: payment.statusPembayaran,
          createdAt: order.tanggal,
        });
      }
    });
  });

  return queue.sort((a, b) => {
    const aHasDeadline = a.daysDiff !== null;
    const bHasDeadline = b.daysDiff !== null;
    if (aHasDeadline && bHasDeadline) {
      if (a.daysDiff! !== b.daysDiff!) return a.daysDiff! - b.daysDiff!;
    } else if (aHasDeadline !== bHasDeadline) {
      return aHasDeadline ? -1 : 1;
    }
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });
}

async function withExportClone<T>(
  elementId: string,
  task: (targetNode: HTMLElement) => Promise<T>
): Promise<T | null> {
  const source = document.getElementById(elementId);
  if (!source) return null;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.width = '760px';
  wrapper.style.zIndex = '-1';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.backgroundColor = '#ffffff';

  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.classList.add('pdf-export-flat');
  clone.style.width = '760px';
  clone.style.minWidth = '760px';
  clone.style.maxWidth = '760px';
  clone.style.margin = '0';
  clone.style.transform = 'none';
  clone.style.boxSizing = 'border-box';
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    const imgs = Array.from(clone.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.onload = res;
          img.onerror = res;
        });
      })
    );
    // Force layout flush so scrollHeight/offsetHeight match full 760px desktop height
    void clone.offsetHeight;
    return await task(clone);
  } finally {
    if (wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
}

export async function captureDocCanvas(elementId: string = 'print-area'): Promise<HTMLCanvasElement | null> {
  try {
    return await withExportClone(elementId, async (node) => {
      const noPrintFilter = (el: any) => !el?.classList?.contains?.('no-print');
      const exportWidth = 760;
      const exportHeight = Math.ceil(node.scrollHeight || node.offsetHeight);
      try {
        return await htmlToImage.toCanvas(node, {
          width: exportWidth,
          height: exportHeight,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
          filter: noPrintFilter,
        });
      } catch (renderErr) {
        console.warn('htmlToImage toCanvas encountered an issue, trying fallback', renderErr);
      }

      return await html2canvas(node, {
        scale: 2,
        width: exportWidth,
        height: exportHeight,
        windowWidth: 1280,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        ignoreElements: (el) => el.classList.contains('no-print'),
      });
    });
  } catch (err) {
    console.error('Failed to capture canvas', err);
    return null;
  }
}

export function canvasToFlattenedPdfDoc(canvas: HTMLCanvasElement): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 24;
  const marginY = 24;
  const availW = pageW - marginX * 2;
  const availH = pageH - marginY * 2;

  const heightAtFullWidth = canvas.height * (availW / canvas.width);

  if (heightAtFullWidth <= availH * 1.5) {
    // Single page fit with proportional centering
    const fitScale = Math.min(availW / canvas.width, availH / canvas.height);
    const imgW = canvas.width * fitScale;
    const imgH = canvas.height * fitScale;
    const x = (pageW - imgW) / 2;
    const y = marginY;
    // Embed as raster PNG/JPEG: strictly flattens digital signatures and stamps into bitmap pixels
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.96), 'JPEG', x, y, imgW, imgH);
  } else {
    // Multi-page sliced raster
    const imgW = availW;
    const scale = canvas.width / imgW;
    const pageHpx = availH * scale;
    let renderedPx = 0;
    let first = true;
    while (renderedPx < canvas.height) {
      const sliceHpx = Math.min(pageHpx, canvas.height - renderedPx);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceHpx;
      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceHpx);
        ctx.drawImage(canvas, 0, renderedPx, canvas.width, sliceHpx, 0, 0, canvas.width, sliceHpx);
      }
      if (!first) pdf.addPage();
      pdf.addImage(sliceCanvas.toDataURL('image/jpeg', 0.96), 'JPEG', marginX, marginY, imgW, sliceHpx / scale);
      renderedPx += sliceHpx;
      first = false;
    }
  }
  return pdf;
}

export async function downloadPdfFromCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const pdf = canvasToFlattenedPdfDoc(canvas);
  pdf.save(filename);
}

export async function downloadDocJpg(elementId: string = 'print-area', filename: string): Promise<boolean> {
  try {
    const dataUrl = await withExportClone(elementId, async (node) => {
      const exportWidth = 760;
      const exportHeight = Math.ceil(node.scrollHeight || node.offsetHeight);
      try {
        return await htmlToImage.toJpeg(node, {
          width: exportWidth,
          height: exportHeight,
          quality: 0.95,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
          filter: (el: any) => !el?.classList?.contains?.('no-print'),
        });
      } catch (e) {
        console.warn('htmlToImage toJpeg failed, using html2canvas fallback', e);
        const canvas = await html2canvas(node, {
          scale: 2,
          width: exportWidth,
          height: exportHeight,
          windowWidth: 1280,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
        });
        return canvas.toDataURL('image/jpeg', 0.95);
      }
    });

    if (!dataUrl) return false;

    const link = document.createElement('a');
    link.download = filename.endsWith('.jpg') || filename.endsWith('.jpeg') ? filename : `${filename}.jpg`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch (err) {
    console.error('Failed to download JPG', err);
    return false;
  }
}

export async function copyDocImageToClipboard(elementId: string = 'print-area'): Promise<{ success: boolean; blob?: Blob; message?: string }> {
  try {
    const blob = await withExportClone(elementId, async (node) => {
      const exportWidth = 760;
      const exportHeight = Math.ceil(node.scrollHeight || node.offsetHeight);
      try {
        return await htmlToImage.toBlob(node, {
          width: exportWidth,
          height: exportHeight,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
          filter: (el: any) => !el?.classList?.contains?.('no-print'),
        });
      } catch (e) {
        console.warn('htmlToImage toBlob failed, using html2canvas fallback', e);
        const canvas = await html2canvas(node, {
          scale: 2,
          width: exportWidth,
          height: exportHeight,
          windowWidth: 1280,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
        });
        return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      }
    });

    if (!blob) {
      return { success: false, message: 'Gagal membuat gambar dokumen' };
    }

    // Try navigator.clipboard.write
    if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
      try {
        const item = new (window as any).ClipboardItem({ 'image/png': blob });
        await navigator.clipboard.write([item]);
        return { success: true, blob, message: 'Gambar berhasil disalin ke clipboard! Siap di-paste ke WhatsApp atau chat.' };
      } catch (clipErr: any) {
        console.warn('ClipboardItem write blocked by browser permissions', clipErr);
        return {
          success: false,
          blob,
          message: 'Clipboard browser diblokir atau dalam iframe. Menampilkan gambar untuk disalin manual.',
        };
      }
    }

    return {
      success: false,
      blob,
      message: 'Browser tidak mendukung salin gambar otomatis ke clipboard.',
    };
  } catch (err: any) {
    console.error('Error copying image to clipboard', err);
    return { success: false, message: err?.message || 'Gagal menyalin gambar' };
  }
}

export async function printPdfFromCanvas(canvas: HTMLCanvasElement): Promise<void> {
  const pdf = canvasToFlattenedPdfDoc(canvas);
  pdf.autoPrint();
  const blobUrl = URL.createObjectURL(pdf.output('blob'));
  const win = window.open(blobUrl, '_blank');
  if (!win) {
    window.print();
  }
}
