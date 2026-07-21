'use client';

import { useCallback, useRef, useState } from 'react';
import type { ImageItem, CompressSettings, WorkerResponse, OutputFormat } from '@/types';
import { generateId, isSupportedImage } from '@/lib/image-utils';
import { useWorkerPool } from './useWorkerPool';

/** 根据文件扩展名推断输出格式，不支持的格式回退到 jpeg */
function inferFormat(fileName: string): Exclude<OutputFormat, 'auto'> {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  const map: Record<string, Exclude<OutputFormat, 'auto'>> = {
    jpg: 'jpeg', jpeg: 'jpeg',
    png: 'png',
    webp: 'webp',
    avif: 'avif',
    gif: 'gif',
  };
  return map[ext] || 'jpeg';
}

export function useCompress() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const pendingCount = useRef(0);
  const imagesRef = useRef<ImageItem[]>([]);
  const { processTask } = useWorkerPool();

  // 保持 ref 与 state 同步
  const updateImages = useCallback((updater: (prev: ImageItem[]) => ImageItem[]) => {
    setImages((prev) => {
      const next = updater(prev);
      imagesRef.current = next;
      return next;
    });
  }, []);

  const addFiles = useCallback((files: FileList | File[]) => {
    const newImages: ImageItem[] = [];

    Array.from(files).forEach((file) => {
      if (!isSupportedImage(file)) return;

      const id = generateId();
      const url = URL.createObjectURL(file);

      newImages.push({
        id,
        file,
        name: file.name,
        originalSize: file.size,
        originalWidth: 0,
        originalHeight: 0,
        originalUrl: url,
        status: 'pending',
        compressedBlob: null,
        compressedSize: 0,
        compressedUrl: '',
        compressedWidth: 0,
        compressedHeight: 0,
        outputFormat: '',
        error: '',
        progress: 0,
      });
    });

    if (newImages.length > 0) {
      updateImages((prev) => [...prev, ...newImages]);

      // 异步读取图片尺寸（批量更新，避免 N 次 setState）
      Promise.allSettled(
        newImages.map(async (img) => {
          const bitmap = await createImageBitmap(img.file);
          const dims = { id: img.id, w: bitmap.width, h: bitmap.height };
          bitmap.close();
          return dims;
        })
      ).then((results) => {
        const dimsMap = new Map<string, { w: number; h: number }>();
        results.forEach((r) => {
          if (r.status === 'fulfilled') {
            dimsMap.set(r.value.id, { w: r.value.w, h: r.value.h });
          }
        });
        if (dimsMap.size > 0) {
          updateImages((prev) =>
            prev.map((i) => {
              const d = dimsMap.get(i.id);
              return d ? { ...i, originalWidth: d.w, originalHeight: d.h } : i;
            })
          );
        }
      });
    }

    return newImages;
  }, [updateImages]);

  const removeImage = useCallback((id: string) => {
    updateImages((prev) => {
      const item = prev.find((img) => img.id === id);
      if (item) {
        URL.revokeObjectURL(item.originalUrl);
        if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
      }
      return prev.filter((img) => img.id !== id);
    });
  }, [updateImages]);

  const clearAll = useCallback(() => {
    updateImages((prev) => {
      prev.forEach((img) => {
        URL.revokeObjectURL(img.originalUrl);
        if (img.compressedUrl) URL.revokeObjectURL(img.compressedUrl);
      });
      return [];
    });
  }, [updateImages]);

  const compressAll = useCallback(
    async (settings: CompressSettings) => {
      const pending = imagesRef.current.filter(
        (img) => img.status === 'pending' || img.status === 'error'
      );
      if (pending.length === 0) return;

      pendingCount.current = pending.length;
      setIsProcessing(true);

      // 批量更新状态为 processing（单次 setState，避免 N 次重渲染）
      const pendingIds = new Set(pending.map((img) => img.id));
      updateImages((prevImages) =>
        prevImages.map((i) =>
          pendingIds.has(i.id) ? { ...i, status: 'processing' as const, progress: 50 } : i
        )
      );

      // 并行分发所有任务到 Worker 池（主线程零解码，零阻塞）
      const tasks = pending.map(async (img) => {
        try {
          const ext = img.name.toLowerCase().split('.').pop() || '';
          const needsWasm = ['heic', 'heif', 'tiff', 'tif'].includes(ext);

          // 解析每张图的实际输出格式（auto 模式跟随输入格式）
          const resolvedFormat = settings.outputFormat === 'auto'
            ? inferFormat(img.name)
            : settings.outputFormat;
          const perImageSettings: CompressSettings = { ...settings, outputFormat: resolvedFormat };

          let response: WorkerResponse;

          if (needsWasm) {
            const buffer = await img.file.arrayBuffer();
            response = await processTask({
              id: img.id,
              fileBuffer: buffer,
              fileName: img.name,
              settings: perImageSettings,
              originalSize: img.originalSize,
            });
          } else {
            response = await processTask({
              id: img.id,
              file: img.file,
              settings: perImageSettings,
              originalSize: img.originalSize,
            });
          }

          // 处理结果
          updateImages((prevImages) =>
            prevImages.map((i) => {
              if (i.id !== img.id) return i;

              if (response.success && response.blob) {
                const compressedUrl = URL.createObjectURL(response.blob);
                if (i.compressedUrl) URL.revokeObjectURL(i.compressedUrl);
                return {
                  ...i,
                  status: 'done' as const,
                  compressedBlob: response.blob,
                  compressedSize: response.blob.size,
                  compressedUrl,
                  compressedWidth: response.width,
                  compressedHeight: response.height,
                  originalWidth: response.originalWidth,
                  originalHeight: response.originalHeight,
                  outputFormat: resolvedFormat,
                  targetSizeReached: response.targetSizeReached,
                  targetSizeKB: settings.mode === 'targetSize' ? settings.targetSize : undefined,
                  progress: 100,
                };
              }

              return {
                ...i,
                status: 'error' as const,
                error: response.error,
                progress: 0,
              };
            })
          );
        } catch {
          updateImages((prevImages) =>
            prevImages.map((i) =>
              i.id === img.id
                ? { ...i, status: 'error' as const, error: '无法读取图片文件' }
                : i
            )
          );
        } finally {
          pendingCount.current--;
          if (pendingCount.current <= 0) {
            setIsProcessing(false);
          }
        }
      });

      await Promise.all(tasks);
    },
    [processTask, updateImages]
  );

  const recompressAll = useCallback(
    async (settings: CompressSettings) => {
      // 释放旧的压缩结果 URL，防止内存泄漏
      imagesRef.current.forEach((img) => {
        if (img.compressedUrl) URL.revokeObjectURL(img.compressedUrl);
      });

      const resetImages = imagesRef.current.map((img) => ({
        ...img,
        status: 'pending' as const,
        compressedBlob: null,
        compressedSize: 0,
        compressedUrl: '',
        compressedWidth: 0,
        compressedHeight: 0,
        error: '',
        progress: 0,
      }));

      imagesRef.current = resetImages;
      setImages(resetImages);

      await compressAll(settings);
    },
    [compressAll]
  );

  /**
   * 预览压缩：对单张图片进行试压缩，返回压缩后大小（用于实时预估）
   */
  const previewSize = useCallback(
    async (file: File, fileName: string, settings: CompressSettings): Promise<number | null> => {
      try {
        const ext = fileName.toLowerCase().split('.').pop() || '';
        const needsWasm = ['heic', 'heif', 'tiff', 'tif'].includes(ext);

        // 解析 'auto' 格式为实际输出格式（与 compressAll 保持一致）
        const resolvedFormat = settings.outputFormat === 'auto'
          ? inferFormat(fileName)
          : settings.outputFormat;
        const resolvedSettings: CompressSettings = { ...settings, outputFormat: resolvedFormat };

        let response: WorkerResponse;
        if (needsWasm) {
          const buffer = await file.arrayBuffer();
          response = await processTask({
            id: `preview-${Date.now()}`,
            fileBuffer: buffer,
            fileName,
            settings: resolvedSettings,
            originalSize: file.size,
          });
        } else {
          response = await processTask({
            id: `preview-${Date.now()}`,
            file,
            settings: resolvedSettings,
            originalSize: file.size,
          });
        }

        if (response.success && response.blob) {
          return response.blob.size;
        }
        return null;
      } catch {
        return null;
      }
    },
    [processTask]
  );

  return {
    images,
    isProcessing,
    addFiles,
    removeImage,
    clearAll,
    compressAll,
    recompressAll,
    previewSize,
  };
}
