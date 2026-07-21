import type { InputFormat, OutputFormat } from '@/types';

/**
 * 根据文件扩展名检测输入格式
 */
export function detectInputFormat(filename: string): InputFormat | null {
  const ext = filename.toLowerCase().split('.').pop() || '';
  const map: Record<string, InputFormat> = {
    jpg: 'jpeg',
    jpeg: 'jpeg',
    png: 'png',
    webp: 'webp',
    gif: 'gif',
    bmp: 'bmp',
    avif: 'avif',
    svg: 'svg',
    ico: 'ico',
    tiff: 'tiff',
    tif: 'tiff',
    heic: 'heic',
    heif: 'heif',
  };
  return map[ext] || null;
}

/**
 * 根据 MIME type 检测格式
 */
export function detectFormatFromMime(mime: string): InputFormat | null {
  const map: Record<string, InputFormat> = {
    'image/jpeg': 'jpeg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
    'image/avif': 'avif',
    'image/svg+xml': 'svg',
    'image/x-icon': 'ico',
    'image/vnd.microsoft.icon': 'ico',
    'image/tiff': 'tiff',
    'image/heic': 'heic',
    'image/heif': 'heif',
  };
  return map[mime] || null;
}

/**
 * 判断格式是否需要 WASM 解码（浏览器原生不支持）
 */
export function needsWasmDecode(format: InputFormat): boolean {
  return format === 'heic' || format === 'heif' || format === 'tiff';
}

/**
 * 获取输出格式的 MIME type
 */
export function getOutputMime(format: OutputFormat): string {
  const map: Record<OutputFormat, string> = {
    auto: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
  };
  return map[format];
}

/**
 * 获取输出格式的文件扩展名
 */
export function getOutputExt(format: OutputFormat): string {
  const map: Record<OutputFormat, string> = {
    auto: '.jpg',
    jpeg: '.jpg',
    png: '.png',
    webp: '.webp',
    avif: '.avif',
    gif: '.gif',
  };
  return map[format];
}

/**
 * 判断输出格式是否支持质量参数
 */
export function supportsQuality(format: OutputFormat): boolean {
  return format === 'jpeg' || format === 'webp' || format === 'avif';
}
