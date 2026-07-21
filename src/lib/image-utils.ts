import { SUPPORTED_INPUT_EXTENSIONS } from '@/types';

/**
 * 格式化文件大小为人类可读字符串
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const size = (bytes / Math.pow(k, i)).toFixed(i > 0 ? 2 : 0);
  return `${size} ${units[i]}`;
}

/**
 * 计算压缩率（减少的百分比）
 */
export function getCompressionRatio(originalSize: number, compressedSize: number): number {
  if (originalSize === 0) return 0;
  return Math.round((1 - compressedSize / originalSize) * 100);
}

/**
 * 获取文件扩展名（小写）
 */
export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  return parts.length > 1 ? `.${parts.pop()!.toLowerCase()}` : '';
}

/**
 * 检查文件是否为支持的图片格式
 */
export function isSupportedImage(file: File): boolean {
  const ext = getFileExtension(file.name);
  if (SUPPORTED_INPUT_EXTENSIONS.includes(ext)) return true;
  // 也检查 MIME type
  return file.type.startsWith('image/');
}

/**
 * 生成唯一 ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * 根据输出格式获取 MIME type
 */
export function getMimeType(format: string): string {
  const map: Record<string, string> = {
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
  };
  return map[format] || 'image/jpeg';
}

/**
 * 获取输出文件扩展名
 */
export function getOutputExtension(format: string): string {
  const map: Record<string, string> = {
    jpeg: '.jpg',
    png: '.png',
    webp: '.webp',
    avif: '.avif',
    gif: '.gif',
  };
  return map[format] || '.jpg';
}

/**
 * 替换文件扩展名
 */
export function replaceExtension(filename: string, newExt: string): string {
  const lastDot = filename.lastIndexOf('.');
  const base = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  return `${base}${newExt}`;
}
