/// <reference lib="webworker" />

import type { WorkerRequest, WorkerResponse, CompressSettings } from '@/types';

/**
 * 在 OffscreenCanvas 上绘制并编码图片
 * @param reuseCanvas 可选复用的 canvas（避免二分查找中反复创建）
 */
function encodeImage(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  format: string,
  quality: number,
  reuseCanvas?: OffscreenCanvas
): Promise<Blob> {
  const canvas = reuseCanvas ?? new OffscreenCanvas(width, height);
  // 复用时调整尺寸
  if (reuseCanvas) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d')!;

  // JPEG 不支持透明，填充白色背景
  if (format === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  ctx.drawImage(bitmap, 0, 0, width, height);

  const mimeType = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
  const q = format === 'png' ? undefined : quality / 100;

  return canvas.convertToBlob({ type: mimeType, quality: q });
}

/**
 * GIF 编码（使用 gifenc）
 */
async function encodeGif(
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

/**
 * AVIF 编码 - 尝试使用原生 canvas，如果不支持则回退到 JPEG
 */
async function encodeAvif(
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
    // 检查是否真的返回了 AVIF（某些浏览器会静默回退到 PNG）
    if (blob.type === 'image/avif') {
      return blob;
    }
  } catch {
    // 不支持 AVIF 编码
  }

  // 回退：使用 WebP（广泛支持且压缩率好）
  return canvas.convertToBlob({
    type: 'image/webp',
    quality: quality / 100,
  });
}

/**
 * 按质量压缩
 */
async function compressByQuality(
  bitmap: ImageBitmap,
  settings: CompressSettings
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = settings.percentage / 100;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  let blob: Blob;

  switch (settings.outputFormat) {
    case 'gif':
      blob = await encodeGif(bitmap, width, height);
      break;
    case 'avif':
      blob = await encodeAvif(bitmap, width, height, settings.quality);
      break;
    case 'png':
      // PNG 不支持质量参数，通过颜色量化实现质量控制
      blob = await encodePngWithQuality(bitmap, width, height, settings.quality);
      break;
    default:
      blob = await encodeImage(bitmap, width, height, settings.outputFormat, settings.quality);
      break;
  }

  return { blob, width, height };
}

/**
 * PNG 质量压缩：通过颜色量化实现
 * quality 100 = 无损（标准 PNG），quality 越低颜色数越少、文件越小
 */
async function encodePngWithQuality(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  quality: number
): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, width, height);

  // 质量 95+ 视为“无损”，直接输出标准 PNG
  if (quality >= 95) {
    return canvas.convertToBlob({ type: 'image/png' });
  }

  // 质量映射到颜色数：quality 1→16色，quality 94→256色
  const colors = Math.max(16, Math.min(256, Math.round(Math.pow(2, 4 + (quality / 100) * 4))));

  const imageData = ctx.getImageData(0, 0, width, height);
  const { quantize, applyPalette } = await import('gifenc');

  const palette = quantize(imageData.data, colors);
  const indexed = applyPalette(imageData.data, palette);

  // 将量化后的像素写回 canvas，再编码为 PNG
  const outData = new ImageData(width, height);
  for (let i = 0; i < indexed.length; i++) {
    const color = palette[indexed[i]];
    outData.data[i * 4] = color[0];
    outData.data[i * 4 + 1] = color[1];
    outData.data[i * 4 + 2] = color[2];
    outData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(outData, 0, 0);

  return canvas.convertToBlob({ type: 'image/png' });
}

/**
 * PNG 量化压缩：通过颜色数二分查找逼近目标大小
 * 在 16-256 色范围内二分搜索，找到不超过目标大小的最大颜色数
 */
async function compressPngToTarget(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  targetBytes: number
): Promise<{ blob: Blob; reached: boolean }> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);

  // 先尝试标准 PNG 输出（无损）
  const fullBlob = await canvas.convertToBlob({ type: 'image/png' });
  if (fullBlob.size <= targetBytes) {
    return { blob: fullBlob, reached: true };
  }

  // 二分查找颜色数：找到不超过 targetBytes 的最大颜色数
  const { quantize, applyPalette } = await import('gifenc');
  let low = 16;
  let high = 256;
  let bestBlob: Blob | null = null;
  let iterations = 0;
  const maxIterations = 8; // log2(240) ≈ 8

  while (low <= high && iterations < maxIterations) {
    const colors = Math.round((low + high) / 2);
    const palette = quantize(imageData.data, colors);
    const indexed = applyPalette(imageData.data, palette);

    const outData = new ImageData(width, height);
    for (let i = 0; i < indexed.length; i++) {
      const color = palette[indexed[i]];
      outData.data[i * 4] = color[0];
      outData.data[i * 4 + 1] = color[1];
      outData.data[i * 4 + 2] = color[2];
      outData.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(outData, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });

    if (blob.size <= targetBytes) {
      bestBlob = blob;
      low = colors + 1; // 尝试更多颜色（更大文件但更高质量）
    } else {
      high = colors - 1; // 需要更少颜色
    }
    iterations++;
  }

  if (bestBlob) {
    return { blob: bestBlob, reached: true };
  }

  // 16 色仍超标，返回 16 色结果
  const palette = quantize(imageData.data, 16);
  const indexed = applyPalette(imageData.data, palette);
  const outData = new ImageData(width, height);
  for (let i = 0; i < indexed.length; i++) {
    const color = palette[indexed[i]];
    outData.data[i * 4] = color[0];
    outData.data[i * 4 + 1] = color[1];
    outData.data[i * 4 + 2] = color[2];
    outData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(outData, 0, 0);
  const minBlob = await canvas.convertToBlob({ type: 'image/png' });
  return { blob: minBlob, reached: minBlob.size <= targetBytes };
}

/**
 * 压缩到目标大小（仅调整质量，不改变输出尺寸）
 * 返回 targetSizeReached 表示是否达到目标
 */
async function compressToTargetSize(
  bitmap: ImageBitmap,
  settings: CompressSettings,
  originalSize: number
): Promise<{ blob: Blob; width: number; height: number; targetSizeReached: boolean }> {
  const targetBytes = settings.targetSize * 1024;
  const scale = settings.percentage / 100;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  // 如果目标大小大于原始大小，直接按高质量输出
  if (targetBytes >= originalSize) {
    const blob = await encodeImage(bitmap, width, height, settings.outputFormat, 95);
    return { blob, width, height, targetSizeReached: true };
  }

  // PNG 格式：通过颜色量化逼近目标大小
  if (settings.outputFormat === 'png') {
    const { blob, reached } = await compressPngToTarget(bitmap, width, height, targetBytes);
    return { blob, width, height, targetSizeReached: reached };
  }

  // GIF 格式：通过颜色数二分查找逼近目标
  if (settings.outputFormat === 'gif') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');

    // 二分查找颜色数（16-256）
    let low = 16;
    let high = 256;
    let bestBlob: Blob | null = null;
    let iterations = 0;
    const maxIterations = 8;

    while (low <= high && iterations < maxIterations) {
      const colors = Math.round((low + high) / 2);
      const palette = quantize(imageData.data, colors);
      const index = applyPalette(imageData.data, palette);
      const gif = GIFEncoder();
      gif.writeFrame(index, width, height, { palette });
      gif.finish();
      const blob = new Blob([gif.bytes().buffer as ArrayBuffer], { type: 'image/gif' });

      if (blob.size <= targetBytes) {
        bestBlob = blob;
        low = colors + 1;
      } else {
        high = colors - 1;
      }
      iterations++;
    }

    if (bestBlob) {
      return { blob: bestBlob, width, height, targetSizeReached: true };
    }

    // 16 色仍超标
    const palette = quantize(imageData.data, 16);
    const index = applyPalette(imageData.data, palette);
    const gif = GIFEncoder();
    gif.writeFrame(index, width, height, { palette });
    gif.finish();
    const minBlob = new Blob([gif.bytes().buffer as ArrayBuffer], { type: 'image/gif' });
    return { blob: minBlob, width, height, targetSizeReached: minBlob.size <= targetBytes };
  }

  // JPEG/WebP/AVIF：二分查找质量（12 次迭代，精度约 ±0.02%）
  // 容差：目标大小的 2% 以内即视为达标
  const tolerance = targetBytes * 0.02;
  let low = 1;
  let high = 100;
  let bestBlob: Blob | null = null;
  let iterations = 0;
  const maxIterations = 12;

  // 复用 canvas 避免二分查找中反复创建
  const reuseCanvas = new OffscreenCanvas(width, height);

  while (low <= high && iterations < maxIterations) {
    const mid = Math.round((low + high) / 2);
    let blob: Blob;

    if (settings.outputFormat === 'avif') {
      blob = await encodeAvif(bitmap, width, height, mid);
    } else {
      blob = await encodeImage(bitmap, width, height, settings.outputFormat, mid, reuseCanvas);
    }

    if (blob.size <= targetBytes) {
      bestBlob = blob;
      // 容差内提前退出：已足够接近目标
      if (blob.size >= targetBytes - tolerance) {
        break;
      }
      low = mid + 1;
    } else {
      high = mid - 1;
    }
    iterations++;
  }

  if (bestBlob) {
    return { blob: bestBlob, width, height, targetSizeReached: true };
  }

  // 最低质量仍超标，以最低质量输出（保持尺寸不变）
  const minBlob = settings.outputFormat === 'avif'
    ? await encodeAvif(bitmap, width, height, 1)
    : await encodeImage(bitmap, width, height, settings.outputFormat, 1, reuseCanvas);

  return { blob: minBlob, width, height, targetSizeReached: minBlob.size <= targetBytes };
}

// Worker 消息处理
self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, file, fileBuffer, fileName, settings, originalSize } = event.data;

  let bitmap: ImageBitmap | null = null;

  try {
    if (file) {
      // 标准格式：Worker 内部 createImageBitmap 解码（主线程零阻塞）
      bitmap = await createImageBitmap(file);
    } else if (fileBuffer && fileName) {
      // HEIC/TIFF 等需要 WASM 解码的格式
      const ext = fileName.toLowerCase().split('.').pop() || '';
      if (['heic', 'heif'].includes(ext)) {
        const { decodeHeic } = await import('./codecs/heic');
        bitmap = await decodeHeic(fileBuffer);
      } else if (['tiff', 'tif'].includes(ext)) {
        const { decodeTiff } = await import('./codecs/tiff');
        bitmap = await decodeTiff(fileBuffer);
      } else {
        throw new Error(`不支持的格式: ${ext}`);
      }
    }

    if (!bitmap) {
      throw new Error('未提供图片数据');
    }

    const finalBitmap: ImageBitmap = bitmap;
    const origW = finalBitmap.width;
    const origH = finalBitmap.height;
    let result: { blob: Blob; width: number; height: number; targetSizeReached?: boolean };

    if (settings.mode === 'targetSize') {
      result = await compressToTargetSize(finalBitmap, settings, originalSize);
    } else {
      result = await compressByQuality(finalBitmap, settings);
    }

    const response: WorkerResponse = {
      id,
      success: true,
      blob: result.blob,
      width: result.width,
      height: result.height,
      originalWidth: origW,
      originalHeight: origH,
      error: '',
      targetSizeReached: result.targetSizeReached,
    };

    (self as unknown as Worker).postMessage(response);
  } catch (err) {
    const response: WorkerResponse = {
      id,
      success: false,
      blob: null,
      width: 0,
      height: 0,
      originalWidth: 0,
      originalHeight: 0,
      error: err instanceof Error ? err.message : '压缩失败',
    };

    (self as unknown as Worker).postMessage(response);
  } finally {
    if (bitmap) bitmap.close();
  }
};
