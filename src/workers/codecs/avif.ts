/**
 * AVIF 编码器
 * 优先使用浏览器原生 canvas.convertToBlob('image/avif')
 * 不支持时回退到 WebP
 */
export async function encodeAvif(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  quality: number
): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, width, height);

  // 尝试原生 AVIF 编码
  try {
    const blob = await canvas.convertToBlob({
      type: 'image/avif',
      quality: quality / 100,
    });
    if (blob.type === 'image/avif') {
      return blob;
    }
  } catch {
    // 不支持 AVIF 编码
  }

  // 回退到 WebP（广泛支持且压缩率好）
  return canvas.convertToBlob({
    type: 'image/webp',
    quality: quality / 100,
  });
}

/**
 * 检测浏览器是否支持 AVIF 编码
 */
export async function isAvifEncodeSupported(): Promise<boolean> {
  try {
    const canvas = new OffscreenCanvas(1, 1);
    const blob = await canvas.convertToBlob({ type: 'image/avif', quality: 0.5 });
    return blob.type === 'image/avif';
  } catch {
    return false;
  }
}
