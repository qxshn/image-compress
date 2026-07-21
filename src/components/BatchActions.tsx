'use client';

import { memo, useCallback } from 'react';
import { Download, Trash2, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ImageItem } from '@/types';
import { formatFileSize, getOutputExtension, replaceExtension } from '@/lib/image-utils';

interface BatchActionsProps {
  images: ImageItem[];
  outputFormat: string;
  onClearAll: () => void;
}

export const BatchActions = memo(function BatchActions({ images, outputFormat, onClearAll }: BatchActionsProps) {
  const doneImages = images.filter((img) => img.status === 'done');
  const totalOriginal = images.reduce((sum, img) => sum + img.originalSize, 0);
  const totalCompressed = doneImages.reduce((sum, img) => sum + img.compressedSize, 0);

  const handleBatchDownload = useCallback(async () => {
    if (doneImages.length === 0) return;

    if (doneImages.length === 1) {
      // 单张直接下载
      const img = doneImages[0];
      if (!img.compressedBlob) return;
      const ext = getOutputExtension(outputFormat);
      const filename = replaceExtension(img.name, ext);
      const url = URL.createObjectURL(img.compressedBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    // 多张打包为 ZIP
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const ext = getOutputExtension(outputFormat);

    doneImages.forEach((img) => {
      if (img.compressedBlob) {
        const filename = replaceExtension(img.name, ext);
        zip.file(filename, img.compressedBlob);
      }
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compressed-images-${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  }, [doneImages, outputFormat]);

  if (images.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 sm:p-4">
      <div className="flex items-center gap-4 text-sm">
        <span className="font-medium">{images.length} 张图片</span>
        {doneImages.length > 0 && (
          <span className="text-muted-foreground">
            {formatFileSize(totalOriginal)} → {formatFileSize(totalCompressed)}
            {totalOriginal > 0 && (
              <span className="ml-1 text-green-600 font-medium">
                (-{Math.round((1 - totalCompressed / totalOriginal) * 100)}%)
              </span>
            )}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {doneImages.length > 0 && (
          <Button size="sm" onClick={handleBatchDownload} className="gap-1.5">
            {doneImages.length > 1 ? (
              <>
                <PackageCheck className="w-3.5 h-3.5" />
                打包下载 ({doneImages.length})
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                下载
              </>
            )}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={onClearAll}
          className="gap-1.5 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="w-3.5 h-3.5" />
          清空
        </Button>
      </div>
    </div>
  );
});
