'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ImageUploader } from '@/components/ImageUploader';
import { SettingsPanel } from '@/components/SettingsPanel';
import { ImageCard } from '@/components/ImageCard';
import { BatchActions } from '@/components/BatchActions';
import { useCompress } from '@/hooks/useCompress';
import { DEFAULT_SETTINGS } from '@/types';
import type { CompressSettings, OutputFormat } from '@/types';

/** 根据文件扩展名推断输出格式，不支持的格式回退到 jpeg */
function inferOutputFormat(fileName: string): OutputFormat {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  const map: Record<string, OutputFormat> = {
    jpg: 'jpeg', jpeg: 'jpeg',
    png: 'png',
    webp: 'webp',
    avif: 'avif',
    gif: 'gif',
  };
  return map[ext] || 'jpeg';
}

export default function Home() {
  const [settings, setSettings] = useState<CompressSettings>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState<string | null>(null);
  const [previewBytes, setPreviewBytes] = useState<number | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const previewTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const previewGeneration = useRef(0);
  const {
    images,
    isProcessing,
    addFiles,
    removeImage,
    clearAll,
    compressAll,
    recompressAll,
    previewSize,
  } = useCompress();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  // 包装 addFiles：添加图片时自动设置输出格式跟随输入格式
  const handleFilesAdded = useCallback((files: FileList | File[]) => {
    const fileArr = Array.from(files);
    addFiles(fileArr);
    // 用第一个文件的格式设置输出格式
    if (fileArr.length > 0) {
      const fmt = inferOutputFormat(fileArr[0].name);
      setSettings((prev) => ({ ...prev, outputFormat: fmt }));
    }
  }, [addFiles]);

  // 全局粘贴支持：页面任意位置 Ctrl+V / Cmd+V 粘贴图片
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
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
        e.preventDefault();
        handleFilesAdded(files);
        showToast(`已粘贴 ${files.length} 张图片`);
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handleFilesAdded, showToast]);

  const handleCompress = useCallback(() => {
    compressAll(settings);
  }, [compressAll, settings]);

  const handleRecompress = useCallback(() => {
    recompressAll(settings);
  }, [recompressAll, settings]);

  const hasDoneImages = images.some((img) => img.status === 'done');

  // 取第一张图片的原始尺寸用于分辨率预估
  const firstImage = images[0];
  const sampleWidth = firstImage?.originalWidth || 0;
  const sampleHeight = firstImage?.originalHeight || 0;

  // 实时预览压缩后大小：设置变化时 debounce 300ms 压缩第一张图
  useEffect(() => {
    if (!firstImage || isProcessing) {
      setPreviewBytes(null);
      return;
    }

    if (previewTimer.current) clearTimeout(previewTimer.current);

    const gen = ++previewGeneration.current;

    previewTimer.current = setTimeout(async () => {
      setIsPreviewing(true);
      const size = await previewSize(firstImage.file, firstImage.name, settings);
      // 忽略过期结果：只有最新一次调用才能更新 UI
      if (gen !== previewGeneration.current) return;
      setPreviewBytes(size);
      setIsPreviewing(false);
    }, 300);

    return () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    };
  }, [settings, firstImage, isProcessing, previewSize]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
        {/* 页面标题 */}
        <section className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            免费在线图片压缩工具
          </h1>
          <p className="mt-2 text-muted-foreground max-w-2xl mx-auto">
            支持 JPG、PNG、WebP、AVIF、GIF、HEIC、TIFF 等多种格式压缩，
            纯浏览器端处理，安全隐私，批量操作，极速体验。
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          {/* 左侧：上传 + 图片列表 */}
          <div className="space-y-4 order-2 lg:order-1">
            <ImageUploader onFilesAdded={handleFilesAdded} compact={images.length > 0} />

            {images.length > 0 && (
              <>
                <BatchActions
                  images={images}
                  outputFormat={settings.outputFormat}
                  onClearAll={clearAll}
                />

                <div className="space-y-3" aria-label="图片列表">
                  {images.map((img) => (
                    <ImageCard
                      key={img.id}
                      image={img}
                      onRemove={removeImage}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 右侧：设置面板 */}
          <div className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-20">
              <SettingsPanel
                settings={settings}
                onChange={setSettings}
                onCompress={handleCompress}
                onRecompress={handleRecompress}
                isProcessing={isProcessing}
                hasImages={images.length > 0}
                hasDoneImages={hasDoneImages}
                sampleWidth={sampleWidth}
                sampleHeight={sampleHeight}
                previewBytes={previewBytes}
                isPreviewing={isPreviewing}
                originalBytes={firstImage?.originalSize || 0}
              />
            </div>
          </div>
        </div>

        {/* SEO 内容区 */}
        <section className="mt-12 sm:mt-16 space-y-6" aria-label="功能介绍">
          <h2 className="text-xl font-semibold text-center">为什么选择我们的图片压缩工具？</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <article className="rounded-lg border p-4">
              <h3 className="font-medium mb-1">隐私安全</h3>
              <p className="text-sm text-muted-foreground">
                所有图片处理完全在浏览器本地完成，不会上传到任何服务器，您的图片数据绝对安全。
              </p>
            </article>
            <article className="rounded-lg border p-4">
              <h3 className="font-medium mb-1">多格式支持</h3>
              <p className="text-sm text-muted-foreground">
                支持 JPG、PNG、WebP、AVIF、GIF、BMP、SVG、HEIC、TIFF 等主流图片格式的输入与输出。
              </p>
            </article>
            <article className="rounded-lg border p-4">
              <h3 className="font-medium mb-1">批量处理</h3>
              <p className="text-sm text-muted-foreground">
                一次上传多张图片，批量压缩、批量下载，大幅提升工作效率。
              </p>
            </article>
            <article className="rounded-lg border p-4">
              <h3 className="font-medium mb-1">精准控制</h3>
              <p className="text-sm text-muted-foreground">
                自定义压缩质量、缩放比例，支持指定目标文件大小自动压缩，满足各种场景需求。
              </p>
            </article>
            <article className="rounded-lg border p-4">
              <h3 className="font-medium mb-1">极速体验</h3>
              <p className="text-sm text-muted-foreground">
                基于 Web Worker 并行处理技术，多张图片同时压缩，不卡顿、不阻塞，体验流畅。
              </p>
            </article>
            <article className="rounded-lg border p-4">
              <h3 className="font-medium mb-1">完全免费</h3>
              <p className="text-sm text-muted-foreground">
                无需注册、无需登录、无使用次数限制，打开即用，永久免费。
              </p>
            </article>
          </div>
        </section>
      </main>

      <Footer />

      {/* Toast 提示 */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="rounded-lg bg-foreground text-background px-4 py-2.5 text-sm font-medium shadow-lg">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
