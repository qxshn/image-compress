'use client';

import { memo, useState, useCallback } from 'react';
import { Download, Trash2, X, CheckCircle2, AlertCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import type { ImageItem } from '@/types';
import { formatFileSize, getCompressionRatio, getOutputExtension, replaceExtension } from '@/lib/image-utils';
import { cn } from '@/lib/utils';
import { CompareView } from './CompareView';

interface ImageCardProps {
  image: ImageItem;
  onRemove: (id: string) => void;
}

export const ImageCard = memo(function ImageCard({ image, onRemove }: ImageCardProps) {
  const [showCompare, setShowCompare] = useState(false);

  const ratio = image.status === 'done'
    ? getCompressionRatio(image.originalSize, image.compressedSize)
    : 0;

  // 使用每张图独立的输出格式
  const effectiveFormat = image.outputFormat || 'jpeg';

  const handleDownload = useCallback(() => {
    if (!image.compressedBlob) return;
    const ext = getOutputExtension(effectiveFormat);
    const filename = replaceExtension(image.name, ext);
    const url = URL.createObjectURL(image.compressedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [image.compressedBlob, image.name, effectiveFormat]);

  return (
    <>
      <article className="rounded-lg border bg-card p-3 sm:p-4 space-y-3 [content-visibility:auto] [contain-intrinsic-size:auto_120px]">
        {/* 预览 + 信息 */}
        <div className="flex gap-3">
          {/* 缩略图 */}
          <div
            className="relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 rounded-md overflow-hidden bg-muted cursor-pointer"
            onClick={() => image.status === 'done' && setShowCompare(true)}
            title={image.status === 'done' ? '点击查看对比' : undefined}
          >
            <img
              src={image.compressedUrl || image.originalUrl}
              alt={image.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            {image.status === 'processing' && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              </div>
            )}
          </div>

          {/* 文件信息 */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-medium truncate" title={image.name}>
                {image.name}
              </h3>
              <button
                onClick={() => onRemove(image.id)}
                className="flex-shrink-0 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                aria-label={`删除 ${image.name}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>{formatFileSize(image.originalSize)}</span>
              {image.originalWidth > 0 && (
                <span>{image.originalWidth}×{image.originalHeight}</span>
              )}
              {image.status === 'done' && (
                <>
                  <span className="text-foreground">→</span>
                  <span className="font-medium text-foreground">
                    {formatFileSize(image.compressedSize)}
                  </span>
                  {image.compressedWidth > 0 && (
                    <span>{image.compressedWidth}×{image.compressedHeight}</span>
                  )}
                  {image.outputFormat && (
                    <span className="uppercase text-[10px] px-1 py-0.5 rounded bg-muted font-medium">
                      {image.outputFormat}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* 状态 */}
            <div className="mt-2">
              {image.status === 'pending' && (
                <Badge variant="secondary">等待压缩</Badge>
              )}
              {image.status === 'processing' && (
                <div className="space-y-1">
                  <Progress value={image.progress} className="h-1.5" />
                  <span className="text-xs text-muted-foreground">压缩中...</span>
                </div>
              )}
              {image.status === 'done' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant="secondary"
                    className={cn(
                      'gap-1',
                      ratio > 0 ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : ''
                    )}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {ratio > 0 ? `减少 ${ratio}%` : '已压缩'}
                  </Badge>
                  {/* 目标大小模式未达标提示 */}
                  {image.targetSizeReached === false && image.targetSizeKB && (
                    <Badge
                      variant="secondary"
                      className="gap-1 bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
                      title={`目标 ${image.targetSizeKB}KB，实际 ${formatFileSize(image.compressedSize)}，超出 ${formatFileSize(image.compressedSize - image.targetSizeKB * 1024)}`}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      未达标 +{formatFileSize(image.compressedSize - image.targetSizeKB * 1024)}
                    </Badge>
                  )}
                </div>
              )}
              {image.status === 'error' && (
                <Badge variant="destructive" className="gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {image.error || '压缩失败'}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* 操作按钮 */}
        {image.status === 'done' && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 gap-1.5"
              onClick={handleDownload}
            >
              <Download className="w-3.5 h-3.5" />
              下载
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5"
              onClick={() => setShowCompare(true)}
            >
              对比
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 text-destructive hover:text-destructive"
              onClick={() => onRemove(image.id)}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </article>

      {/* 对比弹窗 */}
      {showCompare && (
        <CompareView image={image} onClose={() => setShowCompare(false)} />
      )}
    </>
  );
});
