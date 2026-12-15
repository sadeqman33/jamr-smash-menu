/**
 * Client-side HTML5 Canvas image compressor for White-Label Branding & Menu Uploads.
 * Resizes images preserving aspect ratio and outputs compact JPEG data URLs.
 */

export async function compressImageFile(
  file,
  { maxWidth = 512, maxHeight = 512, quality = 0.85, maxBytes = 380_000 } = {}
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

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('المتصفح لا يدعم ضغط الصور');

    // Fill warm white behind transparent PNGs before JPEG export
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    let q = quality;
    let dataUrl = canvas.toDataURL('image/jpeg', q);
    while (dataUrl.length > maxBytes && q > 0.45) {
      q = Number((q - 0.1).toFixed(2));
      dataUrl = canvas.toDataURL('image/jpeg', q);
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
  });
}

export function compressCover(file) {
  return compressImageFile(file, {
    maxWidth: 960,
    maxHeight: 600,
    quality: 0.85,
    maxBytes: 560_000,
  });
}

export function compressMenuPhoto(file) {
  return compressImageFile(file, {
    maxWidth: 512,
    maxHeight: 512,
    quality: 0.85,
    maxBytes: 520_000,
  });
}
