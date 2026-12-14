import React, { useState, useMemo } from 'react';
import {
  Download,
  Printer,
  Share2,
  Edit2,
  FileText,
  Search,
  CheckCircle2,
  Receipt,
  Trash2,
  ArrowRight,
  AlertCircle,
  Image as ImageIcon,
  Copy,
  Check,
  X,
  ArrowLeft,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { Quotation } from '../../types';
import { ScaledDocumentPreview } from '../common/ScaledDocumentPreview';
import { DocumentSignatureBlock } from '../common/DocumentSignatureBlock';
import {
  captureDocCanvas,
  downloadPdfFromCanvas,
  downloadDocJpg,
  copyDocImageToClipboard,
  fmtDate,
  fmtDateShort,
  itemDetailText,
  itemRollBillingNote,
  printPdfFromCanvas,
  rupiah,
} from '../../utils/helpers';

export const QuotationWorkspace: React.FC = () => {
  const {
    quotations,
    currentQuotationId,
    setCurrentQuotationId,
    settings,
    convertQuotationToInvoice,
    deleteQuotation,
    startEditQuotation,
    addToast,
    setActiveWorkspace,
    mobileDetailView,
    setMobileDetailView,
  } = usePOS();

  const [filterStatus, setFilterStatus] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Export & Modal State
  const [quotationToDelete, setQuotationToDelete] = useState<Quotation | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  // Active Quotation
  const activeQuotation = useMemo(() => {
    if (currentQuotationId) {
      const found = quotations.find((q) => q.id === currentQuotationId);
      if (found) return found;
    }
    return quotations.length > 0 ? quotations[0] : null;
  }, [quotations, currentQuotationId]);

  // Filtered Quotation List
  const filteredList = useMemo(() => {
    return quotations.filter((q) => {
      const matchFilter = filterStatus === 'Semua' || q.status === filterStatus;
      const term = searchQuery.trim().toLowerCase();
      if (!term) return matchFilter;

      const num = `quo-${String(q.nomorQuotation).padStart(4, '0')}`;
      const cust = (q.customer.nama || '').toLowerCase();
      return matchFilter && (num.includes(term) || cust.includes(term));
    });
  }, [quotations, filterStatus, searchQuery]);

  const handleDownloadPDF = async () => {
    if (!activeQuotation || isExporting) return;
    setIsExporting(true);
    addToast('Menyiapkan dokumen Quotation PDF (tanda tangan aman)...');
    try {
      const canvas = await captureDocCanvas('print-area');
      if (!canvas) {
        addToast('Gagal memproses dokumen untuk PDF', 'error');
        return;
      }
      const filename = `Quotation-QUO-${String(activeQuotation.nomorQuotation).padStart(4, '0')}.pdf`;
      await downloadPdfFromCanvas(canvas, filename);
      addToast('PDF Quotation berhasil diunduh!');
    } catch (err: any) {
      console.error('PDF error', err);
      addToast('Gagal mengunduh PDF: ' + (err.message || 'Coba lagi'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadJPG = async () => {
    if (!activeQuotation || isExporting) return;
    setIsExporting(true);
    addToast('Membuat gambar Quotation JPG...');
    try {
      const filename = `Quotation-QUO-${String(activeQuotation.nomorQuotation).padStart(4, '0')}.jpg`;
      const ok = await downloadDocJpg('print-area', filename);
      if (ok) {
        addToast('Gambar JPG Quotation berhasil diunduh!');
      } else {
        addToast('Gagal membuat file JPG', 'error');
      }
    } catch (err: any) {
      console.error('JPG error', err);
      addToast('Gagal mengunduh JPG', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!activeQuotation || isExporting) return;
    setIsExporting(true);
    addToast('Menyalin gambar penawaran ke clipboard...');
    try {
      const res = await copyDocImageToClipboard('print-area');
      if (res.success) {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
        addToast('Gambar Quotation berhasil disalin! Silakan paste (Ctrl+V) ke WhatsApp.');
      } else if (res.blob) {
        const url = URL.createObjectURL(res.blob);
        setPreviewImageModal(url);
        addToast('Jendela gambar dibuka. Anda dapat klik kanan lalu "Salin Gambar".');
      } else {
        addToast(res.message || 'Gagal menyalin gambar', 'error');
      }
    } catch (err: any) {
      console.error('Copy error', err);
      addToast('Gagal menyalin gambar', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = async () => {
    const canvas = await captureDocCanvas('print-area');
    if (canvas) {
      await printPdfFromCanvas(canvas);
    } else {
      window.print();
    }
  };

  const handleShareWA = () => {
    if (!activeQuotation) return;
    const phone = (activeQuotation.customer.noWA || '').replace(/[^0-9]/g, '').replace(/^0/, '62');

    const lines = [
      `Halo *${activeQuotation.customer.nama}*, berikut surat penawaran harga (Quotation) dari *${settings.namaUsaha}*.`,
      `📄 No. Penawaran: *QUO-${String(activeQuotation.nomorQuotation).padStart(4, '0')}*`,
      `📅 Berlaku Hingga: *${activeQuotation.berlakuHingga ? fmtDateShort(activeQuotation.berlakuHingga) : '14 hari kedepan'}*`,
      `💰 Total Estimasi: *${rupiah(activeQuotation.total)}*`,
      `\nRincian selengkapnya terdapat pada dokumen terlampir. Jika penawaran ini disetujui, kami siap memproses cetak.`,
      `\nTerima kasih.`,
    ];

    const text = encodeURIComponent(lines.join('\n'));
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  return (
    <div className="p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl mx-auto space-y-5">
      {/* Mobile Back Button when viewing a Quotation detail */}
      {mobileDetailView && (
        <div className="no-print lg:hidden">
          <button
            type="button"
            onClick={() => setMobileDetailView(false)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs active:scale-95 transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Kembali ke Daftar Penawaran</span>
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className={`items-center justify-between gap-4 ${mobileDetailView ? 'hidden lg:flex' : 'flex'}`}>
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Surat Penawaran (Quotation)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Estimasi biaya formal untuk klien, dapat dikonversi ke invoice dalam 1 klik
          </p>
        </div>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: List of Quotations */}
        <div className={`no-print lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 shadow-xs space-y-3.5 ${mobileDetailView ? 'hidden lg:block' : 'block'}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Daftar Penawaran ({quotations.length})
            </h3>
            <span className="text-[11px] text-slate-400">Pilih untuk melihat</span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari penawaran / klien..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full focus:outline-none dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {['Semua', 'Draft', 'Dikonversi'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  filterStatus === st
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
            {filteredList.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">Belum ada penawaran.</p>
            ) : (
              filteredList.map((q) => {
                const isSelected = activeQuotation?.id === q.id;
                return (
                  <div
                    key={q.id}
                    onClick={() => {
                      setCurrentQuotationId(q.id);
                      setMobileDetailView(true);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`p-3 rounded-xl cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-white font-mono">
                        QUO-{String(q.nomorQuotation).padStart(4, '0')}
                      </span>
                      <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {rupiah(q.total)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                      <span className="truncate max-w-[140px] font-medium text-slate-700 dark:text-slate-300">
                        {q.customer.nama}
                      </span>
                      <span>{fmtDateShort(q.tanggal)}</span>
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          q.status === 'Dikonversi'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        }`}
                      >
                        {q.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuotationToDelete(q);
                          setShowDeleteModal(true);
                        }}
                        className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-rose-600 dark:hover:bg-rose-600 transition-all cursor-pointer"
                        title={`Hapus Quotation QUO-${String(q.nomorQuotation).padStart(4, '0')}`}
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

        {/* Right Column: Printable Document Card & Document Actions */}
        <div className={`lg:col-span-8 flex-col items-center w-full ${mobileDetailView ? 'flex' : 'hidden lg:flex'}`}>
          {!activeQuotation ? (
            <div className="w-full p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              <FileText className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold">Tidak ada penawaran yang dipilih</p>
              <button
                onClick={() => setActiveWorkspace('kasir')}
                className="mt-4 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-xs cursor-pointer"
              >
                Buat Penawaran di Kasir
              </button>
            </div>
          ) : (
            <>
              <ScaledDocumentPreview docWidth={760}>
              <div
                id="print-area"
                className="invoice-card relative w-[760px] box-border bg-white text-slate-900 border border-slate-200 rounded-3xl p-12 shadow-xl overflow-hidden font-sans select-text"
              >
              {/* Optional Translucent Watermark */}
              {settings.watermarkEnabled && (
                <div className="doc-watermark pointer-events-none absolute inset-0 z-0 overflow-hidden select-none opacity-4">
                  <div className="absolute inset-0 flex items-center justify-center rotate-[-30deg]">
                    <span className="text-7xl font-extrabold uppercase tracking-widest text-slate-900/10 whitespace-nowrap">
                      {settings.watermarkText || settings.namaUsaha || 'MARTIEN DESIGN'}
                    </span>
                  </div>
                </div>
              )}

              {/* Document Header */}
              <div className="doc-header-flex relative z-10 flex flex-row items-start justify-between gap-6 pb-6 border-b-2 border-slate-900">
                <div className="space-y-1">
                  {settings.logoSvg ? (
                    <img
                      src={settings.logoSvg}
                      alt={settings.namaUsaha}
                      className="max-h-12 w-auto object-contain mb-2"
                    />
                  ) : null}
                  {(!settings.logoSvg || !settings.logoIncludesName) && (
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                      {settings.namaUsaha || 'Martien Design'}
                    </h1>
                  )}
                  <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
                    {settings.alamat || 'Layanan Percetakan Digital & Desain Kreatif'}
                  </p>
                  {settings.noWA && (
                    <p className="text-xs text-slate-700 font-semibold font-mono">
                      WhatsApp: {settings.noWA}
                    </p>
                  )}
                </div>

                <div className="doc-text-right text-right space-y-1 shrink-0">
                  <div className="text-xl font-black text-slate-900 tracking-wider uppercase">
                    QUOTATION
                  </div>
                  <div className="text-sm font-bold font-mono text-indigo-700">
                    QUO-{String(activeQuotation.nomorQuotation).padStart(4, '0')}
                  </div>
                  <p className="text-xs text-slate-500 font-mono">
                    Tanggal: {fmtDate(activeQuotation.tanggal)}
                  </p>
                </div>
              </div>

              {/* Client & Expiry Grid */}
              <div className="doc-grid-2 relative z-10 grid grid-cols-2 gap-6 py-6 border-b border-slate-200 text-xs">
                <div>
                  <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block mb-1">
                    Kepada Calon Klien:
                  </span>
                  <div className="font-bold text-sm text-slate-900">{activeQuotation.customer.nama}</div>
                  {activeQuotation.customer.noWA && (
                    <div className="text-slate-600 font-mono mt-0.5">
                      WA: {activeQuotation.customer.noWA}
                    </div>
                  )}
                  {activeQuotation.namaPesanan && (
                    <div className="text-slate-700 font-medium mt-1">
                      Perihal: {activeQuotation.namaPesanan}
                    </div>
                  )}
                </div>

                <div className="doc-text-right text-right space-y-1">
                  <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block mb-1">
                    Masa Berlaku Penawaran:
                  </span>
                  <div className="font-bold text-slate-900 font-mono text-xs">
                    {activeQuotation.berlakuHingga ? fmtDateShort(activeQuotation.berlakuHingga) : '14 Hari'}
                  </div>
                  <div className="pt-1">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                        activeQuotation.status === 'Dikonversi'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-indigo-100 text-indigo-800 border border-indigo-300'
                      }`}
                    >
                      {activeQuotation.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="relative z-10 py-6 space-y-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-900 text-[10px] uppercase tracking-wider font-extrabold text-slate-700">
                      <th className="py-2.5">Rincian Item / Pekerjaan</th>
                      <th className="py-2.5 text-right">Spesifikasi</th>
                      <th className="py-2.5 text-right">Estimasi Biaya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeQuotation.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-2">
                          <span className="font-bold text-slate-900 block">{it.nama}</span>
                          {it.keterangan && (
                            <span className="text-[11px] text-slate-500 whitespace-pre-line block mt-0.5">
                              {it.keterangan}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right text-slate-600 font-medium">
                          {itemDetailText(it)}
                          {(() => {
                            const rollNote = itemRollBillingNote(it);
                            if (!rollNote) return null;
                            return (
                              <span className="block text-[10px] text-blue-700 font-medium mt-0.5">
                                {rollNote}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-3 text-right font-extrabold text-slate-900 tabular-nums">
                          {rupiah(it.subtotal)}
                        </td>
                      </tr>
                    ))}
                    {activeQuotation.biayaTambahan.map((b, idx) => (
                      <tr key={idx} className="text-slate-600">
                        <td className="py-2 italic">{b.nama}</td>
                        <td className="py-2 text-right text-slate-400">-</td>
                        <td className="py-2 text-right font-semibold tabular-nums">
                          {rupiah(b.nominal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Subtotal & Grand Total */}
                <div className="pt-4 border-t-2 border-slate-900 flex justify-end">
                  <div className="doc-totals-box w-72 space-y-2 text-xs">
                    {activeQuotation.diskon.nilai > 0 && (() => {
                      const rawSubtotal =
                        activeQuotation.items.reduce((acc, it) => acc + (it.subtotal || 0), 0) +
                        activeQuotation.biayaTambahan.reduce((acc, b) => acc + (b.nominal || 0), 0);
                      const discNominal =
                        activeQuotation.diskon.tipe === 'persen'
                          ? (rawSubtotal * Math.min(activeQuotation.diskon.nilai, 100)) / 100
                          : Math.min(activeQuotation.diskon.nilai, rawSubtotal);
                      return (
                        <>
                          <div className="flex justify-between text-slate-600">
                            <span>Subtotal:</span>
                            <span className="font-semibold tabular-nums">{rupiah(rawSubtotal)}</span>
                          </div>
                          <div className="flex justify-between text-emerald-700">
                            <span>
                              Diskon Khusus
                              {activeQuotation.diskon.tipe === 'persen'
                                ? ` (${activeQuotation.diskon.nilai}%)`
                                : ''}
                              :
                            </span>
                            <span className="font-semibold tabular-nums">-{rupiah(discNominal)}</span>
                          </div>
                        </>
                      );
                    })()}
                    <div className="flex justify-between text-slate-900 font-extrabold text-base pt-1 border-t border-slate-200">
                      <span>Total Estimasi:</span>
                      <span className="text-indigo-600 tabular-nums">{rupiah(activeQuotation.total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bank & Signature */}
              <div className="doc-grid-2 relative z-10 pt-8 mt-6 border-t border-slate-200 grid grid-cols-2 gap-6 text-xs">
                <div className="space-y-1.5">
                  <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block">
                    Informasi Rekening Resmi:
                  </span>
                  {settings.bankInfo ? (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 whitespace-pre-line leading-relaxed font-medium">
                      {settings.bankInfo}
                    </div>
                  ) : null}
                </div>

                <DocumentSignatureBlock
                  namaUsaha={settings.namaUsaha}
                  signatureImg={settings.signatureImg}
                  stampImg={settings.stampImg}
                  layout={settings.signatureStampLayout}
                  headingText="Hormat Kami,"
                  defaultSignerLabel="( Estimator / Penanggung Jawab )"
                />
              </div>

              <div className="text-center text-[10px] text-slate-400 pt-8 mt-8 border-t border-slate-100">
                Penawaran ini bersifat sementara dan mengikat selama masa berlaku di atas.
              </div>
            </div>
            </ScaledDocumentPreview>

            {/* Document Actions Toolbar directly below the quotation preview */}
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full max-w-[760px] mt-4 p-3.5 sm:p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Aksi Dokumen:</span>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  QUO-{String(activeQuotation.nomorQuotation).padStart(4, '0')}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleDownloadPDF}
                  disabled={isExporting}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer shadow-xs"
                  title="Unduh Surat Penawaran format PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  onClick={handleDownloadJPG}
                  disabled={isExporting}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer shadow-xs"
                  title="Unduh Surat Penawaran format JPG"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>Unduh JPG</span>
                </button>
                <button
                  onClick={handleCopyImage}
                  disabled={isExporting}
                  className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer border ${
                    isCopied
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 shadow-xs'
                  }`}
                  title="Salin gambar penawaran ke clipboard"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-blue-600" />}
                  <span>{isCopied ? 'Tersalin!' : 'Salin Gambar'}</span>
                </button>
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  <span>Cetak</span>
                </button>
                <button
                  onClick={handleShareWA}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Kirim WA</span>
                </button>
                {activeQuotation.status !== 'Dikonversi' && (
                  <>
                    <button
                      onClick={() => startEditQuotation(activeQuotation)}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Revisi</span>
                    </button>
                    <button
                      onClick={() => convertQuotationToInvoice(activeQuotation.id)}
                      className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xs cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Jadikan Invoice</span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => {
                    setQuotationToDelete(activeQuotation);
                    setShowDeleteModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xs cursor-pointer"
                  title="Hapus Penawaran Ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Penawaran</span>
                </button>
              </div>
            </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (quotationToDelete || activeQuotation) && (() => {
        const target = quotationToDelete || activeQuotation!;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center gap-2.5 text-rose-600">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Hapus Penawaran Ini?
                  </h3>
                  <p className="text-[11px] text-slate-500">Tindakan ini tidak dapat dibatalkan</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">No. Penawaran:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    QUO-{String(target.nomorQuotation).padStart(4, '0')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Klien:</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[170px]">
                    {target.customer.nama}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimasi Total:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {rupiah(target.total)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status:</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {target.status}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Surat penawaran harga ini akan dihapus permanen dari daftar Quotation.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setQuotationToDelete(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    const deletedActive = activeQuotation?.id === target.id;
                    deleteQuotation(target.id);
                    setShowDeleteModal(false);
                    setQuotationToDelete(null);
                    if (deletedActive) {
                      setMobileDetailView(false);
                    }
                  }}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow-xs cursor-pointer"
                >
                  Ya, Hapus Permanen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Image Preview & Copy Modal (Fallback when browser restricts automated clipboard) */}
      {previewImageModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-600">
                <ImageIcon className="w-5 h-5" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Pratinjau Gambar Penawaran (Quotation)
                </h3>
              </div>
              <button
                onClick={() => setPreviewImageModal(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex flex-col items-center gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Klik kanan gambar di bawah dan pilih <strong>"Salin Gambar"</strong> atau gunakan tombol unduh di bawah:
              </p>
              <img
                src={previewImageModal}
                alt="Quotation Preview"
                className="max-h-[60vh] w-auto border border-slate-200 dark:border-slate-700 rounded-xl shadow-md object-contain"
              />
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-800/50">
              <a
                href={previewImageModal}
                download={activeQuotation ? `Quotation-QUO-${String(activeQuotation.nomorQuotation).padStart(4, '0')}.png` : 'quotation.png'}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Gambar</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewImageModal(null)}
                className="px-4 py-2 text-xs font-semibold rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
