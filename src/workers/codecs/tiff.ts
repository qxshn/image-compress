/**
 * TIFF 解码器 - 从本地 public/vendor/ 加载 utif.js（零外部依赖）
 */

let utifLoaded = false;
let UTIF: any = null;

async function loadUtif(): Promise<void> {
  if (utifLoaded) return;

  // Module Worker 中 importScripts 不可用，使用 fetch + Function 加载本地文件
  try {
    const res = await fetch('/vendor/UTIF.js');
    const code = await res.text();
    new Function(code)();
    UTIF = (self as any).UTIF;
    utifLoaded = true;
  } catch {
    throw new Error('TIFF 解码器加载失败');
  }
}

export async function decodeTiff(buffer: ArrayBuffer): Promise<ImageBitmap> {
  await loadUtif();

  const ifds = UTIF.decode(buffer);
  if (!ifds || ifds.length === 0) {
    throw new Error('无法解码 TIFF 文件');
  }

  UTIF.decodeImage(buffer, ifds[0]);
  const rgba = UTIF.toRGBA8(ifds[0]);

  const width = ifds[0].width;
  const height = ifds[0].height;

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  const imageData = new ImageData(new Uint8ClampedArray(rgba.buffer as ArrayBuffer), width, height);
  ctx.putImageData(imageData, 0, 0);

  return createImageBitmap(canvas);
}

/**
 * 检测文件是否为 TIFF 格式
 */
export function isTiffFile(file: File): boolean {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  return ['tiff', 'tif'].includes(ext) || file.type === 'image/tiff';
}
