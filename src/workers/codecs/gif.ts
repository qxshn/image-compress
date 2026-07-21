/**
 * GIF 编码器 - 使用 gifenc
 */
export async function encodeGif(
  bitmap: ImageBitmap,
  width: number,
  height: number
): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');

  const palette = quantize(imageData.data, 256);
  const index = applyPalette(imageData.data, palette);

  const gif = GIFEncoder();
  gif.writeFrame(index, width, height, { palette });
  gif.finish();

  return new Blob([gif.bytes().buffer as ArrayBuffer], { type: 'image/gif' });
}
