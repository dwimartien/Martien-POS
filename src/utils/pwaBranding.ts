let activeManifestBlobUrl: string | null = null;
let lastBrandingSignature = '';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function renderLogoPngDataUrl(
  logoSrc: string,
  size: number,
  options?: { maskable?: boolean; solidBg?: string }
): Promise<string> {
  const img = await loadImage(logoSrc);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const maskable = Boolean(options?.maskable);
  if (options?.solidBg || maskable) {
    ctx.fillStyle = options?.solidBg || '#ffffff';
    ctx.fillRect(0, 0, size, size);
  }

  const paddingRatio = maskable ? 0.14 : 0.06;
  const maxBox = size * (1 - paddingRatio * 2);
  const srcW = Math.max(1, img.naturalWidth || img.width || size);
  const srcH = Math.max(1, img.naturalHeight || img.height || size);
  const scale = Math.min(maxBox / srcW, maxBox / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  return canvas.toDataURL('image/png');
}

function upsertHeadLink(rel: string, href: string, attrs?: Record<string, string>) {
  if (typeof document === 'undefined') return;
  let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
  if (attrs) {
    Object.entries(attrs).forEach(([k, v]) => link!.setAttribute(k, v));
  }
}

function upsertMetaName(name: string, content: string) {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = name;
    document.head.appendChild(meta);
  }
  meta.content = content;
}

function buildShortName(namaUsaha?: string): string {
  const clean = (namaUsaha || '').trim();
  if (!clean) return 'POS Martien';
  if (clean.length <= 12) return clean;
  const firstWord = clean.split(/\s+/)[0] || clean;
  if (firstWord.length >= 3 && firstWord.length <= 12) return firstWord;
  return clean.slice(0, 12).trim();
}

export async function syncDynamicPwaBranding(settings: {
  logoSvg?: string;
  namaUsaha?: string;
}): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const businessName = (settings.namaUsaha || '').trim() || 'Martien Design';
  const appTitle = businessName.toLowerCase().startsWith('pos ')
    ? businessName
    : `POS ${businessName}`;
  const shortName = buildShortName(businessName);
  const logoSrc = (settings.logoSvg || '').trim();

  const signature = `${appTitle}::${logoSrc.slice(0, 80)}::${logoSrc.length}`;
  if (signature === lastBrandingSignature) return;
  lastBrandingSignature = signature;

  document.title = appTitle;
  upsertMetaName('apple-mobile-web-app-title', shortName);

  const origin = window.location.origin;

  if (!logoSrc) {
    upsertHeadLink('icon', '/icon.svg', { type: 'image/svg+xml' });
    upsertHeadLink('apple-touch-icon', '/apple-touch-icon.png');
    if (activeManifestBlobUrl) {
      URL.revokeObjectURL(activeManifestBlobUrl);
      activeManifestBlobUrl = null;
    }
    if (businessName === 'Martien Design') {
      upsertHeadLink('manifest', '/manifest.webmanifest');
      return;
    }

    const customNameManifest = {
      id: `${origin}/`,
      name: appTitle,
      short_name: shortName,
      description: `Aplikasi kasir & invoice profesional untuk ${businessName}`,
      theme_color: '#1e3a8a',
      background_color: '#0f172a',
      display: 'standalone',
      orientation: 'portrait-primary',
      start_url: `${origin}/`,
      scope: `${origin}/`,
      icons: [
        { src: `${origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `${origin}/pwa-512x512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: `${origin}/pwa-maskable-512x512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    };
    const blob = new Blob([JSON.stringify(customNameManifest)], {
      type: 'application/manifest+json',
    });
    activeManifestBlobUrl = URL.createObjectURL(blob);
    upsertHeadLink('manifest', activeManifestBlobUrl);
    return;
  }

  try {
    const [faviconPng, applePng, icon192, icon512, maskable512] = await Promise.all([
      renderLogoPngDataUrl(logoSrc, 64),
      renderLogoPngDataUrl(logoSrc, 180, { maskable: true, solidBg: '#ffffff' }),
      renderLogoPngDataUrl(logoSrc, 192, { solidBg: '#ffffff' }),
      renderLogoPngDataUrl(logoSrc, 512, { solidBg: '#ffffff' }),
      renderLogoPngDataUrl(logoSrc, 512, { maskable: true, solidBg: '#ffffff' }),
    ]);

    if (faviconPng) {
      upsertHeadLink('icon', faviconPng, { type: 'image/png' });
      upsertHeadLink('shortcut icon', faviconPng, { type: 'image/png' });
    }
    if (applePng) {
      upsertHeadLink('apple-touch-icon', applePng);
    }

    if (icon192 && icon512) {
      const dynamicManifest = {
        id: `${origin}/`,
        name: appTitle,
        short_name: shortName,
        description: `Aplikasi kasir & invoice profesional untuk ${businessName}`,
        theme_color: '#1e3a8a',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: `${origin}/`,
        scope: `${origin}/`,
        icons: [
          { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: maskable512 || icon512,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      };
      if (activeManifestBlobUrl) {
        URL.revokeObjectURL(activeManifestBlobUrl);
      }
      const blob = new Blob([JSON.stringify(dynamicManifest)], {
        type: 'application/manifest+json',
      });
      activeManifestBlobUrl = URL.createObjectURL(blob);
      upsertHeadLink('manifest', activeManifestBlobUrl);
    }
  } catch (err) {
    console.warn('Gagal merender logo ke ikon PWA dinamis, fallback ke ikon default', err);
  }
}

export function lockMobilePortraitOrientation(): void {
  if (typeof window === 'undefined') return;
  const isTouchOrStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    window.matchMedia('(max-width: 1024px) and (pointer: coarse)').matches;

  if (!isTouchOrStandalone) return;

  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      orientation.lock('portrait-primary').catch(() => {});
    }
  } catch {
    // Ignore on browsers that restrict orientation.lock outside fullscreen/standalone
  }
}
