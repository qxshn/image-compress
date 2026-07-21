'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ImageItem } from '@/types';
import { formatFileSize, getCompressionRatio } from '@/lib/image-utils';
import { cn } from '@/lib/utils';

interface CompareViewProps {
  image: ImageItem;
  onClose: () => void;
}

export function CompareView({ image, onClose }: CompareViewProps) {
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const rafRef = useRef<number>(0);

  // Escape 关闭 + 锁定 body 滚动
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const ratio = getCompressionRatio(image.originalSize, image.compressedSize);

  // rAF 节流：拖拽时最多每帧更新一次，避免高频 setState
  const handleMove = useCallback(
    (clientX: number, container: HTMLDivElement) => {
      if (rafRef.current) return; // 已有待处理的帧，跳过
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const rect = container.getBoundingClientRect();
        const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
        setSliderPos((x / rect.width) * 100);
      });
    },
    []
  );

  const handleMouseDown = () => setIsDragging(true);
  const handleMouseUp = () => setIsDragging(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging) {
      handleMove(e.clientX, e.currentTarget);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    handleMove(e.touches[0].clientX, e.currentTarget);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
      onMouseUp={handleMouseUp}
      role="dialog"
      aria-label="压缩前后对比"
    >
      <div
        className="relative w-full max-w-4xl bg-card rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-sm font-medium truncate">{image.name}</h3>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="关闭">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* 对比区域 */}
        <div
          className="relative aspect-video bg-muted cursor-col-resize select-none overflow-hidden"
          onMouseMove={handleMouseMove}
          onMouseDown={handleMouseDown}
          onTouchMove={handleTouchMove}
          onTouchStart={handleMouseDown}
          onTouchEnd={handleMouseUp}
        >
          {/* 压缩后（底层） */}
          <img
            src={image.compressedUrl}
            alt="压缩后"
            className="absolute inset-0 w-full h-full object-contain"
            draggable={false}
          />

          {/* 原图（上层，裁剪显示） */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ width: `${sliderPos}%` }}
          >
            <img
              src={image.originalUrl}
              alt="原图"
              className="absolute inset-0 w-full h-full object-contain"
              style={{ width: `${sliderPos > 0 ? 100 / (sliderPos / 100) : 10000}%`, maxWidth: 'none' }}
              draggable={false}
            />
          </div>

          {/* 分割线 */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
            style={{ left: `${sliderPos}%` }}
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center">
              <span className="text-xs font-bold text-gray-600">↔</span>
            </div>
          </div>

          {/* 标签 */}
          <div className="absolute top-2 left-2 px-2 py-1 rounded bg-black/60 text-white text-xs">
            原图
          </div>
          <div className="absolute top-2 right-2 px-2 py-1 rounded bg-black/60 text-white text-xs">
            压缩后
          </div>
        </div>

        {/* 底部信息 */}
        <div className="p-4 flex flex-wrap items-center justify-center gap-4 text-sm">
          <div className="text-center">
            <p className="text-muted-foreground">原始大小</p>
            <p className="font-medium">{formatFileSize(image.originalSize)}</p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">压缩后</p>
            <p className="font-medium">{formatFileSize(image.compressedSize)}</p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">压缩率</p>
            <p className={cn('font-medium', ratio > 0 ? 'text-green-600' : '')}>
              {ratio > 0 ? `-${ratio}%` : '无变化'}
            </p>
          </div>
          {image.originalWidth > 0 && (
            <div className="text-center">
              <p className="text-muted-foreground">尺寸变化</p>
              <p className="font-medium">
                {image.originalWidth}×{image.originalHeight} → {image.compressedWidth}×{image.compressedHeight}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
