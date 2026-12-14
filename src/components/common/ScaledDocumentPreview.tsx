import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface ScaledDocumentPreviewProps {
  children: React.ReactNode;
  docWidth?: number;
}

/**
 * Keeps print-ready documents (Invoice, SPK, Surat Jalan, Quotation) at their exact
 * canonical desktop width (760px) and aspect ratio across all viewports.
 * On narrow screens (< 760px), proportionally scales the document down to fit cleanly
 * without collapsing columns or stretching vertically, while offering a 100% zoom/pan toggle.
 */
export const ScaledDocumentPreview: React.FC<ScaledDocumentPreviewProps> = ({
  children,
  docWidth = 760,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(docWidth);
  const [contentHeight, setContentHeight] = useState<number>(0);
  const [panMode, setPanMode] = useState<boolean>(false);

  useEffect(() => {
    const outer = outerRef.current;
    const content = contentRef.current;
    if (!outer || !content) return;

    const updateSizes = () => {
      const w = outer.clientWidth;
      if (w > 0) setContainerWidth(w);
      const h = content.offsetHeight;
      if (h > 0) setContentHeight(h);
    };

    updateSizes();

    const ro = new ResizeObserver(() => {
      updateSizes();
    });
    ro.observe(outer);
    ro.observe(content);

    return () => ro.disconnect();
  }, []);

  const isNarrow = containerWidth > 0 && containerWidth < docWidth;
  const scale = isNarrow && !panMode ? containerWidth / docWidth : 1;

  return (
    <div className="w-full flex flex-col items-center space-y-2.5">
      {isNarrow && (
        <div className="no-print w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] shadow-2xs">
          <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
            {panMode
              ? 'Tampilan 100% (geser horizontal untuk baca detail)'
              : `Pratinjau rasio asli (${Math.round(scale * 100)}%)`}
          </span>
          <button
            type="button"
            onClick={() => setPanMode((p) => !p)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold shrink-0 cursor-pointer transition-colors"
          >
            {panMode ? (
              <>
                <Minimize2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                <span>Paskan Layar</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                <span>Zoom 100%</span>
              </>
            )}
          </button>
        </div>
      )}

      <div
        ref={outerRef}
        className={`w-full ${
          isNarrow
            ? panMode
              ? 'overflow-x-auto pb-2 block'
              : 'overflow-hidden block'
            : 'flex justify-center'
        }`}
        style={
          isNarrow && !panMode && contentHeight > 0
            ? { height: `${Math.ceil(contentHeight * scale)}px` }
            : undefined
        }
      >
        <div
          ref={contentRef}
          style={{
            width: `${docWidth}px`,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top left',
          }}
          className="shrink-0"
        >
          {children}
        </div>
      </div>
    </div>
  );
};
