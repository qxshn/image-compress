export type OutputFormat = 'auto' | 'jpeg' | 'png' | 'webp' | 'avif' | 'gif';

export type InputFormat =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'gif'
  | 'bmp'
  | 'avif'
  | 'svg'
  | 'ico'
  | 'tiff'
  | 'heic'
  | 'heif';

export type CompressMode = 'quality' | 'targetSize';

export interface CompressSettings {
  mode: CompressMode;
  quality: number; // 1-100
  percentage: number; // 缩放百分比 1-100
  targetSize: number; // 目标大小 KB
  outputFormat: OutputFormat;
}

export type ImageStatus = 'pending' | 'processing' | 'done' | 'error';

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  originalUrl: string;
  status: ImageStatus;
  compressedBlob: Blob | null;
  compressedSize: number;
  compressedUrl: string;
  compressedWidth: number;
  compressedHeight: number;
  /** 实际使用的输出格式（auto 模式下每张图独立解析） */
  outputFormat: string;
  error: string;
  progress: number; // 0-100
  /** 目标大小模式：是否达到目标大小（undefined 表示非目标大小模式） */
  targetSizeReached?: boolean;
  /** 目标大小模式：用户设定的目标大小 KB */
  targetSizeKB?: number;
}

export interface WorkerRequest {
  id: string;
  /** 标准格式：直接传 File，Worker 内部 createImageBitmap 解码（主线程零阻塞） */
  file?: File;
  /** HEIC/TIFF：传 ArrayBuffer，Worker 内 WASM 解码 */
  fileBuffer?: ArrayBuffer;
  fileName?: string;
  settings: CompressSettings;
  originalSize: number;
}

export interface WorkerResponse {
  id: string;
  success: boolean;
  blob: Blob | null;
  width: number;
  height: number;
  /** 原始图片尺寸（解码后、缩放前） */
  originalWidth: number;
  originalHeight: number;
  error: string;
  /** 目标大小模式：是否达到目标大小 */
  targetSizeReached?: boolean;
}

export const DEFAULT_SETTINGS: CompressSettings = {
  mode: 'quality',
  quality: 75,
  percentage: 100,
  targetSize: 500,
  outputFormat: 'auto',
};

export const SUPPORTED_INPUT_EXTENSIONS: string[] = [
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp',
  '.avif', '.svg', '.ico', '.tiff', '.tif', '.heic', '.heif',
];

export const OUTPUT_FORMAT_OPTIONS: { value: OutputFormat; label: string }[] = [
  { value: 'auto', label: '跟随输入格式' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
  { value: 'gif', label: 'GIF' },
];
