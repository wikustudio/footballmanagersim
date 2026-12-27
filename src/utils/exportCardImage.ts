import * as htmlToImage from 'html-to-image';

const TRANSPARENT_PNG_PLACEHOLDER =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const KNOWN_NON_CORS_HOST = /wikimedia\.org|wikipedia\.org/i;

const isSameOriginUrl = (url: string): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
};

const fetchProxyAsDataUrl = async (url: string, timeoutMs = 4500): Promise<string | null> => {
  if (typeof window === 'undefined' || !url || !KNOWN_NON_CORS_HOST.test(url)) return null;
  const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(url)}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(proxyUrl, {
      credentials: 'omit',
      signal: controller?.signal,
    });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    if (!blob || blob.size === 0 || !blob.type.startsWith('image/')) {
      return null;
    }
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result;
        resolve(typeof res === 'string' && res.startsWith('data:') ? res : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const fetchAsDataUrl = async (url: string, timeoutMs = 4000): Promise<string | null> => {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  if (KNOWN_NON_CORS_HOST.test(url)) {
    return fetchProxyAsDataUrl(url, timeoutMs);
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      signal: controller?.signal,
    });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    if (!blob || blob.size === 0 || (!blob.type.startsWith('image/') && !/\.(png|jpe?g|svg|webp|gif)(\?|$)/i.test(url))) {
      return null;
    }
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result;
        resolve(typeof res === 'string' && res.startsWith('data:') ? res : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export interface ExportCardImageOptions {
  backgroundColor?: string;
  expandScrollable?: boolean;
  filter?: (node: HTMLElement) => boolean;
}

/**
 * Exports a DOM card element to a PNG Blob, embedding real club/trophy logos
 * via the same-origin /api/image-proxy (with clean SVG fallbacks if offline).
 */
export const exportElementToPngBlob = async (
  element: HTMLElement,
  options: ExportCardImageOptions = {}
): Promise<Blob> => {
  const { backgroundColor = '#FAF9F6', expandScrollable = false, filter } = options;

  const originalOverflow = element.style.overflow;
  const originalMaxHeight = element.style.maxHeight;
  const originalHeight = element.style.height;
  const hadOverflowAuto = element.classList.contains('overflow-y-auto');
  const hadOverscrollContain = element.classList.contains('overscroll-contain');

  const restoredImgs: Array<{ img: HTMLImageElement; src: string | null; srcset: string | null; opacity: string }> = [];

  try {
    if (expandScrollable) {
      element.classList.remove('overflow-y-auto', 'overscroll-contain');
      element.style.overflow = 'visible';
      element.style.maxHeight = 'none';
      element.style.height = 'auto';
    }

    // Pre-inline all remote images inside the capture target as data URIs
    // (proxying Wikimedia hosts via /api/image-proxy, or swapping to inline SVG fallbacks).
    const imgs = Array.from(element.querySelectorAll('img'));
    await Promise.all(
      imgs.map(async (img) => {
        const rawSrc = img.getAttribute('src') || img.currentSrc || '';
        if (!rawSrc || rawSrc.startsWith('data:') || rawSrc.startsWith('blob:') || isSameOriginUrl(rawSrc)) {
          return;
        }

        const corsAlt = img.getAttribute('data-export-cors-src') || '';
        const svgFallback = img.getAttribute('data-export-fallback') || '';

        let dataUrl: string | null = await fetchAsDataUrl(rawSrc);
        if (!dataUrl && corsAlt) {
          dataUrl = corsAlt.startsWith('data:image/') ? corsAlt : await fetchAsDataUrl(corsAlt);
        }
        if (!dataUrl && svgFallback.startsWith('data:image/')) {
          dataUrl = svgFallback;
        }

        restoredImgs.push({
          img,
          src: img.getAttribute('src'),
          srcset: img.getAttribute('srcset'),
          opacity: img.style.opacity,
        });
        if (img.hasAttribute('srcset')) {
          img.removeAttribute('srcset');
        }
        img.setAttribute('src', dataUrl || TRANSPARENT_PNG_PLACEHOLDER);
        if (dataUrl && img.classList.contains('opacity-0')) {
          img.style.opacity = '1';
        }
      })
    );

    const pixelRatio = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 2);
    const baseOpts = {
      quality: 1.0,
      backgroundColor,
      pixelRatio,
      cacheBust: false,
      skipAutoScale: true,
      imagePlaceholder: TRANSPARENT_PNG_PLACEHOLDER,
      style: { transform: 'scale(1)', transformOrigin: 'top left' },
      filter: filter || (() => true),
    };

    try {
      const blob = await htmlToImage.toBlob(element, baseOpts);
      if (blob) return blob;
    } catch (firstErr) {
      console.warn('Primary image export attempt failed, retrying without font embedding', firstErr);
    }

    const fallbackBlob = await htmlToImage.toBlob(element, {
      ...baseOpts,
      skipFonts: true,
    });
    if (!fallbackBlob) {
      throw new Error('Failed to create image blob');
    }
    return fallbackBlob;
  } finally {
    for (const entry of restoredImgs) {
      if (entry.src === null) entry.img.removeAttribute('src');
      else entry.img.setAttribute('src', entry.src);
      if (entry.srcset === null) entry.img.removeAttribute('srcset');
      else entry.img.setAttribute('srcset', entry.srcset);
      entry.img.style.opacity = entry.opacity;
    }
    if (expandScrollable) {
      if (hadOverflowAuto) element.classList.add('overflow-y-auto');
      if (hadOverscrollContain) element.classList.add('overscroll-contain');
      element.style.overflow = originalOverflow;
      element.style.maxHeight = originalMaxHeight;
      element.style.height = originalHeight;
    }
  }
};
