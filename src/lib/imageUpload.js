/**
 * Client-side HTML5 Canvas image compressor for White-Label Branding & 3D Stage Menu Uploads.
 * - Preserves true 8-bit alpha transparency as compact WebP when transparent PNG/WebP cutouts are uploaded.
 * - Auto-trims excess transparent padding and aligns the subject's bottom baseline so every 3D dish sits evenly on its shadow.
 * - Keeps standard opaque photos as compact JPEG data URLs.
 */

function detectAlphaBounds(ctx, width, height) {
  const { data } = ctx.getImageData(0, 0, width, height);
  let hasTransparency = false;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < 245) hasTransparency = true;
      if (alpha > 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    hasTransparency,
    hasSubject: maxX >= minX && maxY >= minY,
    minX,
    minY,
    maxX,
    maxY,
  };
}

export async function compressImageFile(
  file,
  {
    maxWidth = 560,
    maxHeight = 560,
    quality = 0.85,
    maxBytes = 380_000,
    preserveAlpha = false,
    alignBottomBaseline = false,
  } = {}
) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG / PNG / WebP)');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذّر قراءة الصورة'));
      el.src = objectUrl;
    });

    const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = width;
    workCanvas.height = height;
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!workCtx) throw new Error('المتصفح لا يدعم ضغط الصور');

    workCtx.imageSmoothingEnabled = true;
    workCtx.imageSmoothingQuality = 'high';
    workCtx.drawImage(img, 0, 0, width, height);

    const canHaveAlpha =
      preserveAlpha && (file.type === 'image/png' || file.type === 'image/webp');
    const alphaInfo = canHaveAlpha ? detectAlphaBounds(workCtx, width, height) : null;

    if (canHaveAlpha && alphaInfo?.hasTransparency && alphaInfo.hasSubject) {
      let exportCanvas = workCanvas;

      if (alignBottomBaseline) {
        // Auto-Trim Alpha Bottom: crop tightly to the dish and align bottom edge onto a consistent stage baseline
        const cropW = Math.max(1, alphaInfo.maxX - alphaInfo.minX + 1);
        const cropH = Math.max(1, alphaInfo.maxY - alphaInfo.minY + 1);
        const stageSize = Math.min(maxWidth, maxHeight);
        const padSide = Math.round(stageSize * 0.065);
        const padBottom = Math.round(stageSize * 0.028);
        const fitBox = stageSize - padSide * 2;
        const fitScale = Math.min(fitBox / cropW, fitBox / cropH);
        const drawW = Math.max(1, Math.round(cropW * fitScale));
        const drawH = Math.max(1, Math.round(cropH * fitScale));

        const stageCanvas = document.createElement('canvas');
        stageCanvas.width = stageSize;
        stageCanvas.height = stageSize;
        const stageCtx = stageCanvas.getContext('2d');
        if (stageCtx) {
          stageCtx.imageSmoothingEnabled = true;
          stageCtx.imageSmoothingQuality = 'high';
          const dx = Math.round((stageSize - drawW) / 2);
          const dy = stageSize - padBottom - drawH;
          stageCtx.drawImage(
            workCanvas,
            alphaInfo.minX,
            alphaInfo.minY,
            cropW,
            cropH,
            dx,
            dy,
            drawW,
            drawH
          );
          exportCanvas = stageCanvas;
        }
      }

      // Export compact transparent WebP (fallback to PNG only if browser lacks WebP encode)
      let q = quality;
      let dataUrl = exportCanvas.toDataURL('image/webp', q);
      const supportsWebp = dataUrl.startsWith('data:image/webp');
      if (!supportsWebp) {
        dataUrl = exportCanvas.toDataURL('image/png');
      } else {
        while (dataUrl.length > maxBytes && q > 0.45) {
          q = Number((q - 0.1).toFixed(2));
          dataUrl = exportCanvas.toDataURL('image/webp', q);
        }
      }

      if (dataUrl.length > maxBytes) {
        throw new Error('حجم الصورة المفرّغة بعد الضغط ما زال كبيراً، جرّب صورة أصغر');
      }
      return dataUrl;
    }

    // Opaque photo path: fill warm white behind any opaque canvas & export compact JPEG
    const jpegCanvas = document.createElement('canvas');
    jpegCanvas.width = width;
    jpegCanvas.height = height;
    const jpegCtx = jpegCanvas.getContext('2d');
    if (!jpegCtx) throw new Error('المتصفح لا يدعم ضغط الصور');
    jpegCtx.fillStyle = '#FFFFFF';
    jpegCtx.fillRect(0, 0, width, height);
    jpegCtx.imageSmoothingEnabled = true;
    jpegCtx.imageSmoothingQuality = 'high';
    jpegCtx.drawImage(workCanvas, 0, 0);

    let q = quality;
    let dataUrl = jpegCanvas.toDataURL('image/jpeg', q);
    while (dataUrl.length > maxBytes && q > 0.45) {
      q = Number((q - 0.1).toFixed(2));
      dataUrl = jpegCanvas.toDataURL('image/jpeg', q);
    }

    if (dataUrl.length > maxBytes) {
      throw new Error('حجم الصورة بعد الضغط ما زال كبيراً، جرّب صورة أصغر');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function compressLogo(file) {
  return compressImageFile(file, {
    maxWidth: 320,
    maxHeight: 320,
    quality: 0.85,
    maxBytes: 380_000,
    preserveAlpha: true,
    alignBottomBaseline: false,
  });
}

export function compressCover(file) {
  return compressImageFile(file, {
    maxWidth: 960,
    maxHeight: 600,
    quality: 0.85,
    maxBytes: 560_000,
    preserveAlpha: false,
    alignBottomBaseline: false,
  });
}

export function compressMenuPhoto(file) {
  return compressImageFile(file, {
    maxWidth: 560,
    maxHeight: 560,
    quality: 0.85,
    maxBytes: 520_000,
    preserveAlpha: true,
    alignBottomBaseline: true,
  });
}
