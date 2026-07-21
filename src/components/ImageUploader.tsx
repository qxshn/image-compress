'use client';

import { useCallback, useRef, useState } from 'react';
import { Upload, ImagePlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isSupportedImage } from '@/lib/image-utils';

interface ImageUploaderProps {
  onFilesAdded: (files: FileList | File[]) => void;
  compact?: boolean;
}

export function ImageUploader({ onFilesAdded, compact = false }: ImageUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | File[]) => {
      const imageFiles = Array.from(files).filter(isSupportedImage);
      if (imageFiles.length > 0) {
        onFilesAdded(imageFiles);
      }
    },
    [onFilesAdded]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) files.push(file);
        }
      }

      if (files.length > 0) {
        handleFiles(files);
      }
    },
    [handleFiles]
  );

  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        handleFiles(e.target.files);
        e.target.value = '';
      }
    },
    [handleFiles]
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="上传图片"
      className={cn(
        'relative w-full rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
        isDragging
          ? 'border-primary bg-primary/5 scale-[1.01]'
          : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50',
        compact ? 'p-4' : 'p-8 sm:p-12'
      )}
      onClick={handleClick}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif,.tiff,.tif,.avif,.ico,.bmp,.svg"
        multiple
        className="hidden"
        onChange={handleInputChange}
      />

      <div className="flex flex-col items-center gap-3 text-center">
        <div
          className={cn(
            'rounded-full bg-primary/10 flex items-center justify-center',
            compact ? 'w-10 h-10' : 'w-16 h-16'
          )}
        >
          {isDragging ? (
            <ImagePlus className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
          ) : (
            <Upload className={cn('text-primary', compact ? 'w-5 h-5' : 'w-8 h-8')} />
          )}
        </div>

        {!compact && (
          <>
            <div>
              <p className="text-base font-medium">
                {isDragging ? '松开鼠标上传图片' : '点击、拖拽或粘贴上传图片'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                支持 JPG、PNG、WebP、GIF、BMP、AVIF、SVG、HEIC、TIFF 等格式
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              所有处理均在浏览器本地完成，不会上传到服务器
            </p>
          </>
        )}

        {compact && (
          <p className="text-sm text-muted-foreground">点击或拖拽添加更多图片</p>
        )}
      </div>
    </div>
  );
}
