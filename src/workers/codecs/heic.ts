/**
 * HEIC/HEIF 解码器 - 从本地 public/vendor/ 加载 libheif-js（零外部依赖）
 */

let libheifLoaded = false;
let HeifDecoderClass: any = null;

async function loadLibheif(): Promise<void> {
  if (libheifLoaded) return;

  // Module Worker 中 importScripts 不可用，使用 fetch + Function 加载本地文件
  try {
    const res = await fetch('/vendor/libheif-bundle.js');
    const code = await res.text();
    new Function(code)();
    HeifDecoderClass = (self as any).libheif.HeifDecoder;
    libheifLoaded = true;
  } catch {
    throw new Error('HEIC 解码器加载失败');
  }
}

export async function decodeHeic(buffer: ArrayBuffer): Promise<ImageBitmap> {
  await loadLibheif();

  const decoder = new HeifDecoderClass();
  const images = decoder.decode(buffer);

  if (!images || images.length === 0) {
    throw new Error('无法解码 HEIC 文件');
  }

  const image = images[0];
  const width = image.get_width();
  const height = image.get_height();

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(width, height);

  await new Promise<void>((resolve, reject) => {
    try {
      image.display(imageData, () => resolve());
    } catch (e) {
      reject(e);
    }
  });

  ctx.putImageData(imageData, 0, 0);
  return createImageBitmap(canvas);
}

/**
 * 检测文件是否为 HEIC/HEIF 格式
 */
export function isHeicFile(file: File): boolean {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  return ['heic', 'heif'].includes(ext) || file.type === 'image/heic' || file.type === 'image/heif';
}
