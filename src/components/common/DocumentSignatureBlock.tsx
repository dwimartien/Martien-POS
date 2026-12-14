import React, { useRef } from 'react';
import { SignatureStampLayout } from '../../types';
import { getSignatureStampLayout } from '../../utils/helpers';

interface DocumentSignatureBlockProps {
  namaUsaha: string;
  signatureImg?: string;
  stampImg?: string;
  layout?: Partial<SignatureStampLayout> | null;
  headingText?: string;
  defaultSignerLabel?: string;
  forceAlign?: 'left' | 'center' | 'right';
  interactive?: boolean;
  activeTarget?: 'signature' | 'stamp';
  onSelectTarget?: (target: 'signature' | 'stamp') => void;
  onDragTarget?: (target: 'signature' | 'stamp', nextX: number, nextY: number) => void;
  onDragEnd?: () => void;
}

export const DocumentSignatureBlock: React.FC<DocumentSignatureBlockProps> = ({
  namaUsaha,
  signatureImg,
  stampImg,
  layout,
  headingText = 'Hormat Kami,',
  defaultSignerLabel = '( Penanggung Jawab )',
  forceAlign,
  interactive = false,
  activeTarget,
  onSelectTarget,
  onDragTarget,
  onDragEnd,
}) => {
  const cfg = getSignatureStampLayout(layout);
  const effectiveAlign = forceAlign || cfg.align;

  const alignWrapperClass =
    effectiveAlign === 'left'
      ? 'text-left items-start'
      : effectiveAlign === 'center'
      ? 'text-center items-center'
      : 'text-right items-end';

  const stageSelfClass =
    effectiveAlign === 'left'
      ? 'self-start'
      : effectiveAlign === 'center'
      ? 'self-center'
      : 'self-end';

  const dragRef = useRef<{
    target: 'signature' | 'stamp';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLElement>,
    target: 'signature' | 'stamp'
  ) => {
    if (!interactive) return;
    e.preventDefault();
    e.stopPropagation();
    onSelectTarget?.(target);
    const current = target === 'signature' ? cfg.signature : cfg.stamp;
    dragRef.current = {
      target,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: current.x,
      origY: current.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!interactive || !dragRef.current) return;
    const { target, startClientX, startClientY, origX, origY } = dragRef.current;
    const dx = e.clientX - startClientX;
    const dy = e.clientY - startClientY;
    const nextX = Math.max(-90, Math.min(90, Math.round(origX + dx)));
    const nextY = Math.max(-60, Math.min(60, Math.round(origY + dy)));
    onDragTarget?.(target, nextX, nextY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!interactive || !dragRef.current) return;
    dragRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    onDragEnd?.();
  };

  const signerCaption = cfg.signerLabel?.trim()
    ? cfg.signerLabel.trim()
    : defaultSignerLabel;

  const hasSig = Boolean(signatureImg);
  const hasStamp = Boolean(stampImg);

  return (
    <div className={`flex flex-col justify-between ${alignWrapperClass}`}>
      <div>
        <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px] block mb-1">
          {headingText}
        </span>
        <span className="font-bold text-slate-900">{namaUsaha}</span>
      </div>

      <div
        className={`relative my-2.5 w-[192px] h-[88px] flex items-center justify-center overflow-visible ${stageSelfClass} ${
          interactive
            ? 'rounded-xl border border-dashed border-slate-300 bg-slate-50/40'
            : ''
        }`}
      >
        {interactive && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-25">
            <div className="w-full border-t border-dashed border-slate-300" />
            <div className="h-full border-l border-dashed border-slate-300 absolute" />
          </div>
        )}

        {(hasSig || interactive) && (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{ zIndex: cfg.stampOnTop ? 10 : 20 }}
          >
            {hasSig ? (
              <img
                src={signatureImg}
                alt="Tanda Tangan"
                draggable={false}
                onPointerDown={(e) => handlePointerDown(e, 'signature')}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`max-h-[64px] max-w-[150px] object-contain select-none ${
                  interactive
                    ? `pointer-events-auto touch-none cursor-grab active:cursor-grabbing rounded transition-shadow ${
                        activeTarget === 'signature'
                          ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white'
                          : 'hover:ring-1 hover:ring-blue-300'
                      }`
                    : 'pointer-events-none'
                }`}
                style={{
                  transform: `translate(${cfg.signature.x}px, ${cfg.signature.y}px) rotate(${cfg.signature.rotation}deg) scale(${cfg.signature.scale})`,
                  opacity: cfg.signature.opacity,
                }}
              />
            ) : (
              <div
                onPointerDown={(e) => handlePointerDown(e, 'signature')}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`pointer-events-auto touch-none cursor-grab active:cursor-grabbing px-3 py-1.5 rounded-lg border border-dashed text-[10px] font-bold select-none ${
                  activeTarget === 'signature'
                    ? 'border-blue-500 bg-blue-50/80 text-blue-700'
                    : 'border-slate-300 bg-white/70 text-slate-400'
                }`}
                style={{
                  transform: `translate(${cfg.signature.x}px, ${cfg.signature.y}px) rotate(${cfg.signature.rotation}deg) scale(${cfg.signature.scale})`,
                  opacity: cfg.signature.opacity,
                }}
              >
                Area TTD
              </div>
            )}
          </div>
        )}

        {(hasStamp || interactive) && (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{ zIndex: cfg.stampOnTop ? 20 : 10 }}
          >
            {hasStamp ? (
              <img
                src={stampImg}
                alt="Stempel"
                draggable={false}
                onPointerDown={(e) => handlePointerDown(e, 'stamp')}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`max-h-[76px] max-w-[76px] object-contain select-none ${
                  interactive
                    ? `pointer-events-auto touch-none cursor-grab active:cursor-grabbing rounded-full transition-shadow ${
                        activeTarget === 'stamp'
                          ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white'
                          : 'hover:ring-1 hover:ring-blue-300'
                      }`
                    : 'pointer-events-none'
                }`}
                style={{
                  transform: `translate(${cfg.stamp.x}px, ${cfg.stamp.y}px) rotate(${cfg.stamp.rotation}deg) scale(${cfg.stamp.scale})`,
                  opacity: cfg.stamp.opacity,
                }}
              />
            ) : (
              <div
                onPointerDown={(e) => handlePointerDown(e, 'stamp')}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`pointer-events-auto touch-none cursor-grab active:cursor-grabbing w-14 h-14 rounded-full border-2 border-dashed flex items-center justify-center text-[9px] font-bold select-none ${
                  activeTarget === 'stamp'
                    ? 'border-blue-500 bg-blue-50/80 text-blue-700'
                    : 'border-slate-300 bg-white/70 text-slate-400'
                }`}
                style={{
                  transform: `translate(${cfg.stamp.x}px, ${cfg.stamp.y}px) rotate(${cfg.stamp.rotation}deg) scale(${cfg.stamp.scale})`,
                  opacity: cfg.stamp.opacity,
                }}
              >
                Stempel
              </div>
            )}
          </div>
        )}

        {!hasSig && !hasStamp && !interactive && (
          <div className="w-36 border-b border-slate-400 h-10" />
        )}
      </div>

      <span className="text-[11px] text-slate-500 font-semibold">{signerCaption}</span>
    </div>
  );
};
