'use client';

import { memo, useCallback } from 'react';
import { Settings2, Target, Gauge, Scaling, Loader2 } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CompressSettings, CompressMode, OutputFormat } from '@/types';
import { OUTPUT_FORMAT_OPTIONS } from '@/types';
import { cn } from '@/lib/utils';
import { formatFileSize } from '@/lib/image-utils';

interface SettingsPanelProps {
  settings: CompressSettings;
  onChange: (settings: CompressSettings) => void;
  onCompress: () => void;
  onRecompress: () => void;
  isProcessing: boolean;
  hasImages: boolean;
  hasDoneImages: boolean;
  /** 第一张图片的原始尺寸，用于预估输出分辨率 */
  sampleWidth?: number;
  sampleHeight?: number;
  /** 实时预览压缩后大小（字节） */
  previewBytes?: number | null;
  /** 是否正在预览压缩 */
  isPreviewing?: boolean;
  /** 原始文件大小（字节） */
  originalBytes?: number;
}

export const SettingsPanel = memo(function SettingsPanel({
  settings,
  onChange,
  onCompress,
  onRecompress,
  isProcessing,
  hasImages,
  hasDoneImages,
  sampleWidth,
  sampleHeight,
  previewBytes,
  isPreviewing,
  originalBytes,
}: SettingsPanelProps) {
  const updateSetting = useCallback(
    <K extends keyof CompressSettings>(key: K, value: CompressSettings[K]) => {
      onChange({ ...settings, [key]: value });
    },
    [settings, onChange]
  );

  return (
    <section
      aria-label="压缩设置"
      className="rounded-xl border bg-card p-4 sm:p-6 space-y-5"
    >
      <div className="flex items-center gap-2">
        <Settings2 className="w-5 h-5 text-primary" />
        <h2 className="text-base font-semibold">压缩设置</h2>
      </div>

      {/* 压缩模式 */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-muted-foreground">压缩模式</label>
        <Tabs
          value={settings.mode}
          onValueChange={(v) => updateSetting('mode', v as CompressMode)}
        >
          <TabsList className="w-full">
            <TabsTrigger value="quality" className="flex-1 gap-1.5">
              <Gauge className="w-3.5 h-3.5" />
              质量压缩
            </TabsTrigger>
            <TabsTrigger value="targetSize" className="flex-1 gap-1.5">
              <Target className="w-3.5 h-3.5" />
              目标大小
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* 质量滑块（质量模式） */}
      {settings.mode === 'quality' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-muted-foreground">
              压缩质量
            </label>
            <span className="text-sm font-mono font-medium tabular-nums">
              {settings.quality}%
            </span>
          </div>
          <Slider
            value={[settings.quality]}
            onValueChange={(v) => updateSetting('quality', Array.isArray(v) ? v[0] : v)}
            min={1}
            max={100}
            step={1}
            aria-label="压缩质量"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>最小体积</span>
            <span>最高质量</span>
          </div>
          {/* PNG 格式提示 */}
          {(settings.outputFormat === 'png' || settings.outputFormat === 'auto') && (
            <p className="text-xs text-muted-foreground/80">
              PNG 通过减少颜色数实现压缩，质量 95%+ 为无损输出
            </p>
          )}
          {/* 质量预设快捷按钮 */}
          <div className="flex gap-1.5 pt-1">
            {[
              { label: '极致压缩', value: 30 },
              { label: '均衡', value: 60 },
              { label: '高质量', value: 80 },
              { label: '无损', value: 95 },
            ].map((preset) => (
              <button
                key={preset.value}
                onClick={() => updateSetting('quality', preset.value)}
                className={cn(
                  'flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  settings.quality === preset.value
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 目标大小（目标大小模式） */}
      {settings.mode === 'targetSize' && (
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">
            目标文件大小
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={100000}
              value={settings.targetSize}
              onChange={(e) =>
                updateSetting('targetSize', Math.max(1, Number(e.target.value)))
              }
              className="flex-1 h-9 rounded-md border border-input bg-transparent px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label="目标大小（KB）"
            />
            <span className="text-sm text-muted-foreground whitespace-nowrap">KB</span>
          </div>
          <p className="text-xs text-muted-foreground">
            程序将自动调整质量使输出文件不超过目标大小
          </p>
        </div>
      )}

      {/* 输出尺寸 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
            <Scaling className="w-3.5 h-3.5" />
            输出尺寸
          </label>
          <span className="text-sm font-mono font-medium tabular-nums">
            {settings.percentage}%
          </span>
        </div>
        <Slider
          value={[settings.percentage]}
          onValueChange={(v) => updateSetting('percentage', Array.isArray(v) ? v[0] : v)}
          min={1}
          max={100}
          step={1}
          aria-label="输出尺寸比例"
        />
        {/* 实时分辨率预估 */}
        {sampleWidth && sampleHeight ? (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{sampleWidth}×{sampleHeight}</span>
            <span className="text-foreground font-medium">
              → {Math.round(sampleWidth * settings.percentage / 100)}×{Math.round(sampleHeight * settings.percentage / 100)}
            </span>
          </div>
        ) : (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1%</span>
            <span>原始尺寸</span>
          </div>
        )}
      </div>

      {/* 输出格式 */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-muted-foreground">输出格式</label>
        <Select
          value={settings.outputFormat}
          onValueChange={(v) => updateSetting('outputFormat', v as OutputFormat)}
        >
          <SelectTrigger aria-label="输出格式">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OUTPUT_FORMAT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 实时压缩预估 */}
      {hasImages && (
        <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">预估压缩后大小</span>
            {isPreviewing ? (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin" />
                计算中...
              </span>
            ) : previewBytes != null ? (
              <span className="font-mono font-semibold text-foreground">
                {formatFileSize(previewBytes)}
              </span>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
          {previewBytes != null && originalBytes ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>原始 {formatFileSize(originalBytes)}</span>
              <span className={cn(
                'font-medium',
                previewBytes < originalBytes ? 'text-green-600 dark:text-green-400' : ''
              )}>
                {previewBytes < originalBytes
                  ? `减少 ${Math.round((1 - previewBytes / originalBytes) * 100)}%`
                  : '体积未减小'}
              </span>
            </div>
          ) : null}
        </div>
      )}

      {/* 开始压缩按钮 */}
      <Button
        className="w-full h-11 text-base"
        onClick={onCompress}
        disabled={!hasImages || isProcessing}
        size="lg"
      >
        {isProcessing ? (
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            压缩中...
          </span>
        ) : (
          '开始压缩'
        )}
      </Button>

      {/* 重新压缩按钮（已有压缩结果时显示） */}
      {hasDoneImages && !isProcessing && (
        <Button
          className="w-full"
          variant="outline"
          onClick={onRecompress}
        >
          调整设置后重新压缩
        </Button>
      )}
    </section>
  );
});
