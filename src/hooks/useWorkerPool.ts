'use client';

import { useRef, useCallback, useEffect } from 'react';
import type { WorkerRequest, WorkerResponse } from '@/types';

const MAX_WORKERS = 4;

interface QueuedTask {
  request: WorkerRequest;
  resolve: (response: WorkerResponse) => void;
}

interface WorkerPool {
  workers: Worker[];
  idleWorkers: Worker[];
  queue: QueuedTask[];
  initialized: boolean;
}

/**
 * Web Worker 池管理 Hook
 * - 根据 navigator.hardwareConcurrency 创建 Worker 池（上限 4）
 * - 空闲追踪 + 任务队列，确保真正并行
 * - 主线程只负责分发 File，解码/压缩全在 Worker 内完成
 */
export function useWorkerPool() {
  const poolRef = useRef<WorkerPool | null>(null);

  const getPoolSize = useCallback(() => {
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
    return Math.min(cores, MAX_WORKERS);
  }, []);

  const initPool = useCallback(() => {
    if (poolRef.current?.initialized) return poolRef.current;

    const size = getPoolSize();
    const workers: Worker[] = [];

    for (let i = 0; i < size; i++) {
      workers.push(
        new Worker(
          new URL('@/workers/compress.worker.ts', import.meta.url),
          { type: 'module' }
        )
      );
    }

    poolRef.current = {
      workers,
      idleWorkers: [...workers],
      queue: [],
      initialized: true,
    };

    return poolRef.current;
  }, [getPoolSize]);

  const dispatch = useCallback((pool: WorkerPool, request: WorkerRequest, resolve: (r: WorkerResponse) => void) => {
    const worker = pool.idleWorkers.pop()!;

    const handleMessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.id !== request.id) return;
      worker.removeEventListener('message', handleMessage);

      // 归还 Worker 到空闲池
      pool.idleWorkers.push(worker);

      // 处理队列中的下一个任务
      if (pool.queue.length > 0) {
        const next = pool.queue.shift()!;
        dispatch(pool, next.request, next.resolve);
      }

      resolve(event.data);
    };

    worker.addEventListener('message', handleMessage);

    // 使用 Transferable 转移 ArrayBuffer 所有权，避免结构化克隆（大文件可节省数 MB 拷贝）
    const transfer: Transferable[] = [];
    if (request.fileBuffer) {
      transfer.push(request.fileBuffer);
    }
    worker.postMessage(request, transfer);
  }, []);

  const processTask = useCallback(
    (request: WorkerRequest): Promise<WorkerResponse> => {
      const pool = initPool();

      return new Promise<WorkerResponse>((resolve) => {
        if (pool.idleWorkers.length > 0) {
          // 有空闲 Worker，立即分发
          dispatch(pool, request, resolve);
        } else {
          // 所有 Worker 忙碌，入队等待
          pool.queue.push({ request, resolve });
        }
      });
    },
    [initPool, dispatch]
  );

  const terminatePool = useCallback(() => {
    if (poolRef.current) {
      poolRef.current.workers.forEach((w) => w.terminate());
      poolRef.current = null;
    }
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      terminatePool();
    };
  }, [terminatePool]);

  return {
    processTask,
    terminatePool,
    getPoolSize,
  };
}
