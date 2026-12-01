/* ============================================================================
   PERF-PROBE.JS — CẢM BIẾN ĐO HIỆU NĂNG ZERO-OVERHEAD CHO PERFORMANCE LAB
   Mặc định tắt (__PERF_LAB_ENABLED = false): chi phí ~0ms khi vận hành kho bình thường.
   Chỉ ghi dữ liệu vào ring-buffer RAM khi người dùng chủ động bật trong Performance Lab.
   ============================================================================ */
(function (global) {
  'use strict';

  const STORAGE_FLAG = 'perf_lab_recording';
  let enabled = false;
  try {
    enabled = sessionStorage.getItem(STORAGE_FLAG) === '1';
  } catch (e) {}
  global.__PERF_LAB_ENABLED = enabled;

  const MAX_SAMPLES = 200;
  let longTaskObserver = null;

  function createEmptyCamState() {
    return {
      activeVideoId: null,
      startedAt: null,
      openMs: null,
      afMs: null,
      decoder: 'unknown',
      resolution: null,
      frameRate: null,
      focusMode: null,
      exposureMode: null,
      capabilities: null,
      decodeSamples: [],
      postSamples: [],
      interScanSamples: [],
      lastHitTs: 0,
      hits: 0,
      misses: 0,
      longTasks: []
    };
  }

  let camState = createEmptyCamState();

  function pushRing(arr, val) {
    if (typeof val !== 'number' || !isFinite(val) || val < 0) return;
    if (arr.length >= MAX_SAMPLES) arr.shift();
    arr.push(Math.round(val * 100) / 100);
  }

  function calcStats(arr) {
    if (!arr || arr.length === 0) return { count: 0, avg: null, p95: null, min: null, max: null };
    const sorted = arr.slice().sort((a, b) => a - b);
    const sum = sorted.reduce((s, v) => s + v, 0);
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return {
      count: sorted.length,
      avg: Math.round((sum / sorted.length) * 100) / 100,
      p95: sorted[p95Idx],
      min: sorted[0],
      max: sorted[sorted.length - 1]
    };
  }

  function startLongTaskObserver() {
    if (longTaskObserver || typeof PerformanceObserver === 'undefined') return;
    try {
      longTaskObserver = new PerformanceObserver((list) => {
        if (!global.__PERF_LAB_ENABLED) return;
        for (const entry of list.getEntries()) {
          pushRing(camState.longTasks, entry.duration);
        }
      });
      longTaskObserver.observe({ type: 'longtask', buffered: false });
    } catch (e) {
      longTaskObserver = null;
    }
  }

  function stopLongTaskObserver() {
    if (!longTaskObserver) return;
    try { longTaskObserver.disconnect(); } catch (e) {}
    longTaskObserver = null;
  }

  if (enabled) startLongTaskObserver();

  const PerfProbe = {
    isEnabled: function () {
      return !!global.__PERF_LAB_ENABLED;
    },
    setEnabled: function (val) {
      enabled = !!val;
      global.__PERF_LAB_ENABLED = enabled;
      try {
        if (enabled) sessionStorage.setItem(STORAGE_FLAG, '1');
        else sessionStorage.removeItem(STORAGE_FLAG);
      } catch (e) {}
      if (enabled) startLongTaskObserver();
      else stopLongTaskObserver();
      return enabled;
    },
    resetCameraStats: function () {
      camState = createEmptyCamState();
    },
    recordCameraOpen: function (videoId, meta) {
      if (!global.__PERF_LAB_ENABLED) return;
      camState.activeVideoId = videoId || camState.activeVideoId;
      camState.startedAt = Date.now();
      if (meta) {
        if (typeof meta.openMs === 'number') camState.openMs = Math.round(meta.openMs * 10) / 10;
        if (typeof meta.afMs === 'number') camState.afMs = Math.round(meta.afMs * 10) / 10;
        if (meta.decoder) camState.decoder = meta.decoder;
        if (meta.resolution) camState.resolution = meta.resolution;
        if (meta.frameRate != null) camState.frameRate = Math.round(meta.frameRate * 10) / 10;
        if (meta.focusMode) camState.focusMode = meta.focusMode;
        if (meta.exposureMode) camState.exposureMode = meta.exposureMode;
        if (meta.capabilities) camState.capabilities = meta.capabilities;
      }
    },
    recordCameraDecode: function (videoId, decodeMs, isHit, decoder) {
      if (!global.__PERF_LAB_ENABLED) return;
      camState.activeVideoId = videoId || camState.activeVideoId;
      if (decoder) camState.decoder = decoder;
      pushRing(camState.decodeSamples, decodeMs);
      if (isHit) {
        camState.hits++;
        const now = performance.now();
        if (camState.lastHitTs > 0) {
          const gap = now - camState.lastHitTs;
          if (gap > 80 && gap < 30000) pushRing(camState.interScanSamples, gap);
        }
        camState.lastHitTs = now;
      } else {
        camState.misses++;
      }
    },
    recordCameraPost: function (videoId, postMs) {
      if (!global.__PERF_LAB_ENABLED) return;
      pushRing(camState.postSamples, postMs);
    },
    getLiveCameraSnapshot: function () {
      const elapsedSec = camState.startedAt ? Math.max(0.1, (Date.now() - camState.startedAt) / 1000) : 0;
      const totalFrames = camState.hits + camState.misses;
      return {
        videoId: camState.activeVideoId,
        decoder: camState.decoder,
        resolution: camState.resolution,
        frameRate: camState.frameRate,
        focusMode: camState.focusMode,
        exposureMode: camState.exposureMode,
        capabilities: camState.capabilities,
        openMs: camState.openMs,
        afMs: camState.afMs,
        hits: camState.hits,
        misses: camState.misses,
        scanFps: elapsedSec > 0 && totalFrames > 0 ? Math.round((totalFrames / elapsedSec) * 10) / 10 : 0,
        decode: calcStats(camState.decodeSamples),
        post: calcStats(camState.postSamples),
        interScan: calcStats(camState.interScanSamples),
        longTasks: calcStats(camState.longTasks)
      };
    },
    calcStats: calcStats
  };

  global.PerfProbe = PerfProbe;
})(typeof window !== 'undefined' ? window : globalThis);
