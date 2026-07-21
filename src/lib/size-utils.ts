/**
 * 格式化文件大小为人类可读字符串
 */
export function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const size = (bytes / Math.pow(k, i)).toFixed(i > 0 ? 2 : 0);
  return `${size} ${units[i]}`;
}

/**
 * 将 KB 值转换为字节
 */
export function kbToBytes(kb: number): number {
  return kb * 1024;
}

/**
 * 将字节转换为 KB
 */
export function bytesToKb(bytes: number): number {
  return bytes / 1024;
}

/**
 * 计算压缩率（减少的百分比）
 */
export function compressionRatio(originalSize: number, compressedSize: number): number {
  if (originalSize === 0) return 0;
  return Math.round((1 - compressedSize / originalSize) * 100);
}

/**
 * 解析用户输入的大小字符串（如 "500KB", "1.5MB"）为字节数
 */
export function parseSizeString(sizeStr: string): number {
  const match = sizeStr.trim().match(/^([\d.]+)\s*(B|KB|MB|GB)?$/i);
  if (!match) return 0;
  const value = parseFloat(match[1]);
  const unit = (match[2] || 'KB').toUpperCase();
  switch (unit) {
    case 'B': return value;
    case 'KB': return value * 1024;
    case 'MB': return value * 1024 * 1024;
    case 'GB': return value * 1024 * 1024 * 1024;
    default: return value * 1024;
  }
}
