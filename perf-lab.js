/* ============================================================================
   PERF-LAB.JS — PERFORMANCE LAB (TRUNG TÂM KIỂM TRA HIỆU NĂNG ỨNG DỤNG)
   - 3 chế độ: Quick Test | Deep Test (Span Waterfall + Live Camera) | Full Audit
   - Performance History lưu riêng tại IndexedDB (QuanLyKho_PerfLabDB) + So sánh Trước/Sau
   - 100% Read-only / Dữ liệu giả lập trong RAM: KHÔNG ghi Sheet, KHÔNG đụng dữ liệu kho thật
   ============================================================================ */
(function (global) {
  'use strict';

  const DB_NAME = 'QuanLyKho_PerfLabDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'perf_runs';
  const MAX_HISTORY = 50;
  const APP_VERSION = 'v2.73';

  let activeTab = 'overview'; // overview | testing | functions | history
  let selectedMode = 'quick'; // quick | deep | full
  let selectedFnId = 'camera_live';
  let includeApiPing = false;
  let isRunning = false;
  let abortController = null;
  let latestRun = null;
  let historyCache = [];
  let compareIdA = null;
  let compareIdB = null;
  let expandedFnId = null;

  // ── 1. IndexedDB riêng cho Performance History ────────────────────────────
  function openPerfDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function loadHistory() {
    const db = await openPerfDB();
    if (!db) return historyCache;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => (b.ts || 0) - (a.ts || 0));
          historyCache = rows;
          if (!latestRun && rows.length > 0) latestRun = rows[0];
          resolve(rows);
        };
        req.onerror = () => resolve(historyCache);
      } catch (e) {
        resolve(historyCache);
      }
    });
  }

  async function saveRunToHistory(runObj) {
    historyCache.unshift(runObj);
    if (historyCache.length > MAX_HISTORY) historyCache = historyCache.slice(0, MAX_HISTORY);
    latestRun = runObj;
    const db = await openPerfDB();
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(runObj);
      // Dọn bản ghi cũ vượt MAX_HISTORY
      const allReq = store.getAllKeys();
      allReq.onsuccess = () => {
        const keys = allReq.result || [];
        if (keys.length > MAX_HISTORY) {
          const keep = new Set(historyCache.map(r => r.id));
          keys.forEach(k => { if (!keep.has(k)) store.delete(k); });
        }
      };
    } catch (e) {}
  }

  async function clearHistory() {
    historyCache = [];
    latestRun = null;
    compareIdA = null;
    compareIdB = null;
    const db = await openPerfDB();
    if (db) {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
      } catch (e) {}
    }
    renderPerfLab();
  }

  // ── 2. Thu thập thông số thiết bị & tài nguyên thực (KHÔNG giả lập) ───────
  function getLocalStorageSizeKB() {
    try {
      let bytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k);
        bytes += ((k ? k.length : 0) + (v ? v.length : 0)) * 2;
      }
      return Math.round((bytes / 1024) * 10) / 10;
    } catch (e) {
      return null;
    }
  }

  function getJsHeapMB() {
    try {
      if (performance && performance.memory && typeof performance.memory.usedJSHeapSize === 'number') {
        return Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
      }
    } catch (e) {}
    return null;
  }

  async function getBatteryInfo() {
    try {
      if (navigator && typeof navigator.getBattery === 'function') {
        const b = await navigator.getBattery();
        return { level: Math.round(b.level * 100), charging: !!b.charging };
      }
    } catch (e) {}
    return null;
  }

  async function collectDeviceEnv() {
    const bat = await getBatteryInfo();
    let idbUsageMB = null;
    try {
      if (navigator.storage && typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        if (est && typeof est.usage === 'number') {
          idbUsageMB = Math.round((est.usage / (1024 * 1024)) * 100) / 100;
        }
      }
    } catch (e) {}
    return {
      version: APP_VERSION,
      platform: (global.laAppCapacitor ? 'Capacitor APK' : 'Web PWA'),
      cores: (navigator && navigator.hardwareConcurrency) || null,
      deviceMemoryGB: (navigator && navigator.deviceMemory) || null,
      hasBarcodeDetector: ('BarcodeDetector' in global),
      screen: (typeof screen !== 'undefined') ? (screen.width + 'x' + screen.height) : null,
      localStorageKB: getLocalStorageSizeKB(),
      storageUsageMB: idbUsageMB,
      jsHeapMB: getJsHeapMB(),
      battery: bat
    };
  }

  function waitNextPaint() {
    return new Promise(resolve => {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      } else {
        setTimeout(resolve, 16);
      }
    });
  }

  function calcStats(arr) {
    if (global.PerfProbe && typeof global.PerfProbe.calcStats === 'function') {
      return global.PerfProbe.calcStats(arr);
    }
    if (!arr || !arr.length) return { count: 0, avg: 0, p95: 0, min: 0, max: 0 };
    const s = arr.slice().sort((a, b) => a - b);
    const sum = s.reduce((a, b) => a + b, 0);
    return {
      count: s.length,
      avg: Math.round((sum / s.length) * 100) / 100,
      p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))],
      min: s[0],
      max: s[s.length - 1]
    };
  }

  function evalRating(avgMs, goodMax, warnMax) {
    if (avgMs === null || avgMs === undefined) return { code: 'na', label: 'Chưa đo' };
    if (avgMs <= goodMax) return { code: 'good', label: 'Tốt' };
    if (avgMs <= warnMax) return { code: 'warn', label: 'Cần chú ý' };
    return { code: 'slow', label: 'Chậm' };
  }

  function analyzeBottleneck(spans, sourceHint) {
    if (!spans || !spans.length) return { bottleneck: 'Không có phân rã', hint: sourceHint || '' };
    const total = spans.reduce((s, sp) => s + (sp.ms || 0), 0);
    if (total <= 0) return { bottleneck: 'Xử lý tức thì (< 1ms)', hint: sourceHint || '' };
    let maxSp = spans[0];
    spans.forEach(sp => { if ((sp.ms || 0) > (maxSp.ms || 0)) maxSp = sp; });
    const pct = Math.round(((maxSp.ms || 0) / total) * 100);
    return {
      bottleneck: `${maxSp.name} chiếm ${pct}% (${maxSp.ms}ms)`,
      hint: sourceHint || ''
    };
  }

  // ── 3. Danh mục các bài kiểm tra an toàn 100% Read-only / Mock RAM ────────
  const TEST_CATALOG = [
    {
      id: 'camera_live',
      name: 'Camera & QR Scanner (3 khâu)',
      module: 'Camera / QR',
      source: 'app.js → khoiTaoCameraFast()',
      thresholds: [120, 280],
      run: async (mode) => {
        const snap = (global.PerfProbe && typeof global.PerfProbe.getLiveCameraSnapshot === 'function')
          ? global.PerfProbe.getLiveCameraSnapshot()
          : null;
        if (!snap || (!snap.openMs && snap.decode.count === 0)) {
          return {
            ok: true,
            status: 'na',
            avgMs: null,
            minMs: null,
            maxMs: null,
            p95Ms: null,
            runs: 0,
            spans: [],
            meta: {
              note: 'Bật "Ghi Camera Thật", quét thử vài mã ở Quét QR / Chỉ X1 / BTP rồi quay lại bấm Đo để lấy số liệu thực tế trên máy.'
            }
          };
        }
        const decAvg = snap.decode.avg || 0;
        const postAvg = snap.post.avg || 0;
        const totalScanCycle = Math.round((decAvg + postAvg) * 100) / 100;
        const spans = [
          { name: 'Khâu 1: Mở Camera', ms: snap.openMs || 0, cat: 'hardware', separate: true },
          { name: 'Khâu 1b: AutoFocus init', ms: snap.afMs || 0, cat: 'hardware', separate: true },
          { name: `Khâu 2: Giải mã (${snap.decoder})`, ms: decAvg, cat: 'js' },
          { name: 'Khâu 3: Xử lý sau quét + Log', ms: postAvg, cat: 'render' }
        ];
        if (snap.decodeGlare && snap.decodeGlare.count > 0) {
          spans.push({ name: 'Khâu 2b: Giải mã chống chóa (1-nhịp)', ms: snap.decodeGlare.avg || 0, cat: 'js', separate: true });
        }
        return {
          ok: true,
          avgMs: totalScanCycle,
          minMs: snap.decode.min,
          maxMs: snap.decode.max,
          p95Ms: snap.decode.p95,
          runs: snap.decode.count,
          spans: spans,
          meta: {
            decoder: snap.decoder,
            resolution: snap.resolution || 'Chưa rõ',
            frameRate: snap.frameRate ? (snap.frameRate + ' fps') : 'Chưa rõ',
            focusMode: snap.focusMode || 'Không hỗ trợ đọc',
            openMs: snap.openMs,
            afMs: snap.afMs,
            firstReadMs: snap.firstReadMs,
            hits: snap.hits,
            misses: snap.misses,
            activeSec: snap.activeSec,
            scanFps: snap.scanFps,
            decodeNormal: snap.decodeNormal,
            decodeGlare: snap.decodeGlare,
            thermalThrottleCount: snap.thermalThrottleCount || 0,
            sameTagBackoffCount: snap.sameTagBackoffCount || 0,
            idleSkipCount: snap.idleSkipCount || 0,
            interScanAvgMs: snap.interScan.avg,
            longTasksCount: snap.longTasks.count
          }
        };
      }
    },
    {
      id: 'startup_timing',
      name: 'Khởi động & Tải tài nguyên',
      module: 'Hệ thống',
      source: 'index.html + sw.js + app.js',
      thresholds: [800, 2000],
      run: async () => {
        const nav = (performance && performance.getEntriesByType) ? performance.getEntriesByType('navigation')[0] : null;
        const resList = (performance && performance.getEntriesByType) ? performance.getEntriesByType('resource') : [];
        let totalTransferKB = 0;
        resList.forEach(r => { if (r.transferSize) totalTransferKB += r.transferSize / 1024; });
        const domReady = nav ? Math.round(nav.domContentLoadedEventEnd) : 0;
        const loadTotal = nav ? Math.round(nav.loadEventEnd || nav.domComplete || domReady) : 0;
        const fetchTime = nav ? Math.max(0, Math.round(nav.responseEnd - nav.requestStart)) : 0;
        const parseRender = Math.max(0, domReady - fetchTime);
        return {
          ok: true,
          avgMs: loadTotal || domReady,
          minMs: domReady,
          maxMs: loadTotal || domReady,
          p95Ms: loadTotal || domReady,
          runs: 1,
          spans: [
            { name: 'Tải HTML/Mạng', ms: fetchTime, cat: 'network' },
            { name: 'Phân tích DOM & JS', ms: parseRender, cat: 'js' },
            { name: 'Hoàn tất tài nguyên', ms: Math.max(0, loadTotal - domReady), cat: 'render' }
          ],
          meta: {
            resourceCount: resList.length,
            transferKB: Math.round(totalTransferKB * 10) / 10
          }
        };
      }
    },
    {
      id: 'qr_parser',
      name: 'Phân tích chuỗi QR (500 mã mẫu)',
      module: 'Quét QR / X1 / KK',
      source: 'app.js → parseQRText()',
      thresholds: [15, 45],
      run: async (mode) => {
        const iters = mode === 'quick' ? 3 : 6;
        const samples = [];
        const mockPayloads = [
          '{|T9QR20261201-001{|T3MSP-70080{|T6700/80AL5 CB{|T452.4',
          'ID-2026-8891\nMSP-330DEN\n330Den - 48.5',
          '{|T2BTP-9981{|T3EM-120{|T6120x30x150md{|T431.2'
        ];
        const parser = typeof global.parseQRText === 'function' ? global.parseQRText : (s => ({ id: s }));
        const tSpans = { parse: 0, dedup: 0 };
        for (let i = 0; i < iters; i++) {
          const t0 = performance.now();
          const map = new Map();
          for (let j = 0; j < 500; j++) {
            const p = parser(mockPayloads[j % mockPayloads.length] + j);
            if (p && p.id) map.set(p.id, j);
          }
          const t1 = performance.now();
          tSpans.parse += (t1 - t0);
          samples.push(t1 - t0);
        }
        const st = calcStats(samples);
        return {
          ok: true,
          avgMs: st.avg, minMs: st.min, maxMs: st.max, p95Ms: st.p95, runs: st.count,
          spans: [{ name: 'Parse + Dedup 500 mã (JS)', ms: Math.round((tSpans.parse / iters) * 100) / 100, cat: 'js' }]
        };
      }
    },
    {
      id: 'search_filter',
      name: 'Tìm kiếm & Lọc QC (1.000 mã mẫu)',
      module: 'Tồn kho / CX5',
      source: 'cx5.js / tonkho.js',
      thresholds: [12, 35],
      run: async (mode) => {
        const iters = mode === 'quick' ? 3 : 6;
        const mockList = [];
        for (let i = 0; i < 1000; i++) {
          mockList.push({ msp: 'MSP' + (1000 + i), ten: (i % 2 === 0 ? '700/80AL5 CB ' : '017/60L3 XL ') + i, kg: (i % 60) + 10 });
        }
        const samples = [];
        let matched = 0;
        for (let r = 0; r < iters; r++) {
          const t0 = performance.now();
          const q = '700/80al5';
          const out = mockList.filter(it => it.ten.toLowerCase().includes(q) || it.msp.toLowerCase().includes(q));
          out.sort((a, b) => b.kg - a.kg);
          matched = out.length;
          samples.push(performance.now() - t0);
        }
        const st = calcStats(samples);
        return {
          ok: true,
          avgMs: st.avg, minMs: st.min, maxMs: st.max, p95Ms: st.p95, runs: st.count,
          spans: [{ name: 'Filter + Sort 1.000 mục (JS)', ms: st.avg, cat: 'js' }],
          meta: { matchedCount: matched }
        };
      }
    },
    {
      id: 'cx5_grouping',
      name: 'Gom bảng & Tính tổng kg CX5 (500 dòng mẫu)',
      module: 'Chỉ X5',
      source: 'cx5.js → tomTatCX5 / buildLocalTongKgDataCX5',
      thresholds: [15, 45],
      run: async (mode) => {
        const iters = mode === 'quick' ? 3 : 6;
        const mockRows = [];
        for (let i = 0; i < 500; i++) {
          mockRows.push({
            seq: i + 1,
            msp: 'MSP-' + (i % 25),
            ten: 'QC-' + (i % 25),
            kg: 45 + (i % 15) * 0.5,
            luot: Math.floor(i / 5) + 1
          });
        }
        const samples = [];
        let groupCount = 0;
        for (let r = 0; r < iters; r++) {
          const t0 = performance.now();
          const gom = {};
          for (let i = 0; i < mockRows.length; i++) {
            const row = mockRows[i];
            const k = row.msp + '|' + row.ten;
            if (!gom[k]) gom[k] = { bao: 0, kg: 0, luots: new Set() };
            gom[k].bao += 1;
            gom[k].kg = Math.round((gom[k].kg + row.kg) * 10) / 10;
            gom[k].luots.add(row.luot);
          }
          groupCount = Object.keys(gom).length;
          samples.push(performance.now() - t0);
        }
        const st = calcStats(samples);
        return {
          ok: true,
          avgMs: st.avg, minMs: st.min, maxMs: st.max, p95Ms: st.p95, runs: st.count,
          spans: [{ name: 'Gom 500 dòng → ' + groupCount + ' nhóm (JS)', ms: st.avg, cat: 'js' }]
        };
      }
    },
    {
      id: 'dom_render_log',
      name: 'Render bảng 30 nhóm Live Log + Paint',
      module: 'UI / Render',
      source: 'quetqr.js / cx1.js / btp.js → capNhatLog*',
      thresholds: [25, 65],
      run: async (mode) => {
        const iters = mode === 'quick' ? 3 : 5;
        const sandbox = document.createElement('div');
        sandbox.style.cssText = 'position:fixed;left:-9999px;top:0;width:360px;visibility:hidden;pointer-events:none;';
        document.body.appendChild(sandbox);
        const samples = [];
        let jsSum = 0, paintSum = 0;
        try {
          for (let r = 0; r < iters; r++) {
            const t0 = performance.now();
            let html = '';
            for (let i = 0; i < 30; i++) {
              html += `<div class="btp-swipe-row-wrap"><div class="btp-swipe-content"><span>${i + 1}</span><span>QC-700/80AL5-${i}</span><span>52.4</span><span>15:30:0${i % 9}</span></div></div>`;
            }
            sandbox.innerHTML = html;
            const t1 = performance.now();
            await waitNextPaint();
            const t2 = performance.now();
            jsSum += (t1 - t0);
            paintSum += (t2 - t1);
            samples.push(t2 - t0);
          }
        } finally {
          sandbox.remove();
        }
        const st = calcStats(samples);
        return {
          ok: true,
          avgMs: st.avg, minMs: st.min, maxMs: st.max, p95Ms: st.p95, runs: st.count,
          spans: [
            { name: 'Dựng HTML & DOM (JS)', ms: Math.round((jsSum / iters) * 100) / 100, cat: 'js' },
            { name: 'Layout & Paint khung hình', ms: Math.round((paintSum / iters) * 100) / 100, cat: 'render' }
          ]
        };
      }
    },
    {
      id: 'storage_io',
      name: 'Đọc/Ghi Storage & Đóng gói Backup',
      module: 'Lưu trữ / Backup',
      source: 'app.js + scanner-core.js (IndexedDB)',
      thresholds: [20, 60],
      run: async (mode) => {
        const iters = mode === 'quick' ? 3 : 5;
        const samples = [];
        let lsScanSum = 0, idbReadSum = 0;
        for (let r = 0; r < iters; r++) {
          const t0 = performance.now();
          let totalChars = 0;
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              const v = localStorage.getItem(k);
              totalChars += (v ? v.length : 0);
            }
          } catch (e) {}
          const t1 = performance.now();
          if (global.ScannerCore && typeof global.ScannerCore.exportHistoryForBackup === 'function') {
            global.ScannerCore.exportHistoryForBackup();
          }
          const t2 = performance.now();
          lsScanSum += (t1 - t0);
          idbReadSum += (t2 - t1);
          samples.push(t2 - t0);
        }
        const st = calcStats(samples);
        return {
          ok: true,
          avgMs: st.avg, minMs: st.min, maxMs: st.max, p95Ms: st.p95, runs: st.count,
          spans: [
            { name: 'Quét toàn bộ localStorage', ms: Math.round((lsScanSum / iters) * 100) / 100, cat: 'js' },
            { name: 'Xuất cache IndexedDB', ms: Math.round((idbReadSum / iters) * 100) / 100, cat: 'js' }
          ],
          meta: { localStorageKB: getLocalStorageSizeKB() }
        };
      }
    },
    {
      id: 'excel_sanitize',
      name: 'Chuẩn hóa xuất Excel (500 dòng mẫu)',
      module: 'Xuất Excel',
      source: 'scanner-core.js → anToanCongThucExcel()',
      thresholds: [10, 30],
      run: async (mode) => {
        const iters = mode === 'quick' ? 3 : 5;
        const fn = (global.ScannerCore && global.ScannerCore.anToanCongThucExcel) || (v => v);
        const mock = [];
        for (let i = 0; i < 500; i++) {
          mock.push({ id: (i % 10 === 0 ? '=CMD' : 'QR') + i, qc: '700/80AL5', kg: 51.2, note: '+note' });
        }
        const samples = [];
        for (let r = 0; r < iters; r++) {
          const t0 = performance.now();
          mock.map(row => ({ id: fn(row.id), qc: fn(row.qc), kg: fn(row.kg), note: fn(row.note) }));
          samples.push(performance.now() - t0);
        }
        const st = calcStats(samples);
        return {
          ok: true,
          avgMs: st.avg, minMs: st.min, maxMs: st.max, p95Ms: st.p95, runs: st.count,
          spans: [{ name: 'Sanitize 2.000 ô Excel (JS)', ms: st.avg, cat: 'js' }]
        };
      }
    },
    {
      id: 'api_read_ping',
      name: 'Độ trễ API đọc Google Sheets (Read-only)',
      module: 'Mạng / GAS',
      source: 'config.js → TON_KHO_CX5 (layDanhSachSanPhamTonKhoCX5)',
      thresholds: [1200, 3000],
      requiresNetworkOptIn: true,
      run: async (mode, signal) => {
        const endpoint = global.APP_CONFIG && global.APP_CONFIG.ENDPOINTS && global.APP_CONFIG.ENDPOINTS.TON_KHO_CX5;
        if (!endpoint) {
          return { ok: false, error: 'Chưa nạp APP_CONFIG', avgMs: null, runs: 0, spans: [] };
        }
        const t0 = performance.now();
        const res = await fetch(endpoint, {
          method: 'POST',
          body: JSON.stringify({ action: 'layDanhSachSanPhamTonKhoCX5' }),
          signal: signal
        });
        const tHeaders = performance.now();
        const text = await res.text();
        const tBody = performance.now();
        let parsedCount = 0;
        try {
          const json = JSON.parse(text);
          if (Array.isArray(json)) parsedCount = json.length;
          else if (json && Array.isArray(json.data)) parsedCount = json.data.length;
        } catch (e) {}
        const tParse = performance.now();
        const total = Math.round((tParse - t0) * 10) / 10;
        return {
          ok: res.ok,
          avgMs: total, minMs: total, maxMs: total, p95Ms: total, runs: 1,
          spans: [
            { name: 'Chờ GAS phản hồi (Mạng + Server)', ms: Math.round((tHeaders - t0) * 10) / 10, cat: 'network' },
            { name: 'Tải nội dung response', ms: Math.round((tBody - tHeaders) * 10) / 10, cat: 'network' },
            { name: 'JSON.parse (' + Math.round(text.length / 1024) + ' KB)', ms: Math.round((tParse - tBody) * 10) / 10, cat: 'js' }
          ],
          meta: { httpStatus: res.status, payloadKB: Math.round((text.length / 1024) * 10) / 10, items: parsedCount }
        };
      }
    }
  ];

  // ── 4. Bộ chạy 3 chế độ: Quick Test / Deep Test / Full Audit ──────────────
  async function runPerformanceSuite(mode) {
    if (isRunning) return;
    isRunning = true;
    abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const statusEl = document.getElementById('perflab-run-status');
    const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };

    renderPerfLab();
    const envBefore = await collectDeviceEnv();
    const tSuiteStart = performance.now();
    const results = [];

    let targets = [];
    if (mode === 'full') {
      targets = TEST_CATALOG.filter(t => !t.requiresNetworkOptIn || includeApiPing);
    } else {
      const found = TEST_CATALOG.find(t => t.id === selectedFnId) || TEST_CATALOG[0];
      targets = [found];
    }

    try {
      for (let i = 0; i < targets.length; i++) {
        if (abortController && abortController.signal.aborted) break;
        const spec = targets[i];
        setStatus(`Đang chạy (${i + 1}/${targets.length}): ${spec.name}...`);
        const heapBefore = getJsHeapMB();
        let res;
        try {
          res = await spec.run(mode, abortController ? abortController.signal : undefined);
        } catch (err) {
          res = {
            ok: false,
            error: (err && err.name === 'AbortError') ? 'Đã dừng bởi người dùng' : String(err && err.message || err),
            avgMs: null, minMs: null, maxMs: null, p95Ms: null, runs: 0, spans: []
          };
        }
        const heapAfter = getJsHeapMB();
        const rating = res.ok ? evalRating(res.avgMs, spec.thresholds[0], spec.thresholds[1]) : { code: 'err', label: 'Lỗi' };
        const analysis = analyzeBottleneck(res.spans, spec.source);
        results.push({
          id: spec.id,
          name: spec.name,
          module: spec.module,
          source: spec.source,
          ok: !!res.ok,
          error: res.error || null,
          rating: rating,
          avgMs: res.avgMs,
          minMs: res.minMs,
          maxMs: res.maxMs,
          p95Ms: res.p95Ms,
          runs: res.runs,
          spans: res.spans || [],
          bottleneck: analysis.bottleneck,
          heapDeltaMB: (heapBefore != null && heapAfter != null) ? Math.round((heapAfter - heapBefore) * 100) / 100 : null,
          meta: res.meta || null
        });
        await waitNextPaint();
      }
    } finally {
      isRunning = false;
      abortController = null;
    }

    const totalSuiteMs = Math.round((performance.now() - tSuiteStart) * 10) / 10;
    const scored = results.filter(r => r.rating && r.rating.code !== 'na');
    let score = 100;
    if (scored.length > 0) {
      const pts = scored.reduce((s, r) => s + (r.rating.code === 'good' ? 100 : r.rating.code === 'warn' ? 70 : 35), 0);
      score = Math.round(pts / scored.length);
    }

    const runObj = {
      id: 'run_' + Date.now(),
      ts: Date.now(),
      timeStr: new Date().toLocaleString('vi-VN'),
      version: APP_VERSION,
      mode: mode,
      totalSuiteMs: totalSuiteMs,
      score: score,
      env: envBefore,
      results: results
    };

    await saveRunToHistory(runObj);
    if (mode === 'full') activeTab = 'overview';
    else activeTab = 'functions';
    expandedFnId = results[0] ? results[0].id : null;
    renderPerfLab();
  }

  function abortCurrentRun() {
    if (abortController) {
      try { abortController.abort(); } catch (e) {}
    }
    isRunning = false;
    renderPerfLab();
  }

  // ── 5. Xuất báo cáo gọn (Copy Clipboard & Tải JSON — không lộ token/URL) ──
  function buildTextReport(runObj) {
    if (!runObj) return 'Chưa có dữ liệu kiểm tra Performance Lab.';
    const env = runObj.env || {};
    const lines = [
      `=== PERFORMANCE LAB REPORT (${runObj.version}) ===`,
      `Chế độ: ${String(runObj.mode).toUpperCase()} | Thời điểm: ${runObj.timeStr} | Điểm: ${runObj.score}/100`,
      `Thiết bị: ${env.platform || '?'} | CPU: ${env.cores || '?'} cores | RAM: ${env.deviceMemoryGB || '?'} GB | BarcodeDetector: ${env.hasBarcodeDetector ? 'CÓ' : 'KHÔNG (ZXing)'}`,
      `Bộ nhớ: localStorage ${env.localStorageKB != null ? env.localStorageKB + ' KB' : 'N/A'} | JS Heap: ${env.jsHeapMB != null ? env.jsHeapMB + ' MB' : 'Không hỗ trợ'} | Pin: ${env.battery ? (env.battery.level + '%' + (env.battery.charging ? ' (đang sạc)' : '')) : 'Không hỗ trợ'}`,
      '--- CHI TIẾT TỪNG CHỨC NĂNG ---'
    ];
    (runObj.results || []).forEach(r => {
      const val = r.avgMs != null ? `${r.avgMs}ms (p95:${r.p95Ms}ms, max:${r.maxMs}ms)` : (r.error || 'Chưa có dữ liệu');
      lines.push(`• [${r.rating.label}] ${r.name}: ${val}`);
      if (r.spans && r.spans.length) {
        lines.push('   Công đoạn: ' + r.spans.map(sp => `${sp.name}=${sp.ms}ms`).join(' | '));
      }
      if (r.id === 'camera_live' && r.meta && r.meta.decoder) {
        const activeStr = r.meta.activeSec != null ? ` trong ${r.meta.activeSec}s` : '';
        lines.push(`   Camera thực tế: ${r.meta.decoder} | ${r.meta.resolution} | ${r.meta.frameRate} | AF: ${r.meta.focusMode} | Quét: ${r.meta.hits} hit / ${r.meta.misses} miss (${r.meta.scanFps} nhịp/s${activeStr})`);
        const dn = r.meta.decodeNormal;
        const dg = r.meta.decodeGlare;
        if ((dn && dn.count > 0) || (dg && dg.count > 0)) {
          const normTxt = dn && dn.count > 0 ? `Thường=${dn.avg}ms (p95:${dn.p95}ms, n=${dn.count})` : 'Thường=—';
          const glareTxt = dg && dg.count > 0 ? `Chống chóa=${dg.avg}ms (p95:${dg.p95}ms, n=${dg.count})` : 'Chống chóa=0';
          const firstTxt = r.meta.firstReadMs != null ? ` | First-Read=${r.meta.firstReadMs}ms` : '';
          lines.push(`   Chi tiết giải mã: ${normTxt} | ${glareTxt}${firstTxt} | Thermal=${r.meta.thermalThrottleCount || 0} | SameTag=${r.meta.sameTagBackoffCount || 0} | IdleWait=${r.meta.idleSkipCount || 0}`);
        }
      }
    });
    return lines.join('\n');
  }

  async function copyReport(runId) {
    const runObj = (runId ? historyCache.find(r => r.id === runId) : latestRun) || latestRun;
    const text = buildTextReport(runObj);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      if (typeof global.showCanhBao === 'function') global.showCanhBao('Đã copy báo cáo Performance Lab!', 'success');
    } catch (e) {
      if (typeof global.showCanhBao === 'function') global.showCanhBao('Không thể copy tự động', 'error');
    }
  }

  function exportJsonReport(runId) {
    const runObj = (runId ? historyCache.find(r => r.id === runId) : latestRun) || latestRun;
    if (!runObj) return;
    try {
      const blob = new Blob([JSON.stringify(runObj, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PerfLab_${runObj.version}_${runObj.mode}_${runObj.id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {}
  }

  // ── 6. Render Giao Diện Performance Lab (Mobile First, 9 Theme) ───────────
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function badgeColor(code) {
    if (code === 'good') return 'background:var(--success-bg);color:var(--success);';
    if (code === 'warn') return 'background:var(--brass-bg);color:var(--warning-text);';
    if (code === 'slow' || code === 'err') return 'background:var(--danger-soft);color:var(--danger);';
    return 'background:var(--surface-2);color:var(--text-muted);';
  }

  function spanBarColor(cat) {
    if (cat === 'hardware') return '#0284c7';
    if (cat === 'network') return '#d97706';
    if (cat === 'render') return '#16a34a';
    return '#6366f1';
  }

  function renderStackedBar(spans) {
    const countable = (spans || []).filter(sp => !sp.separate && (sp.ms || 0) > 0);
    const total = countable.reduce((s, sp) => s + sp.ms, 0);
    if (!total) return '';
    return `<div style="display:flex;height:8px;border-radius:6px;overflow:hidden;background:var(--surface-2);margin:8px 0 4px;">
      ${countable.map(sp => {
        const w = Math.max(4, Math.round((sp.ms / total) * 100));
        return `<div title="${esc(sp.name)}: ${sp.ms}ms" style="width:${w}%;background:${spanBarColor(sp.cat)};"></div>`;
      }).join('')}
    </div>`;
  }

  function renderOverviewTab() {
    const run = latestRun;
    const probeOn = global.PerfProbe && global.PerfProbe.isEnabled();
    const camSnap = global.PerfProbe ? global.PerfProbe.getLiveCameraSnapshot() : null;

    if (!run) {
      return `
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:16px;padding:18px;text-align:center;">
          <div style="font-size:32px;color:var(--primary-text);margin-bottom:8px;"><i class="ti ti-gauge"></i></div>
          <div style="font-weight:800;font-size:15px;color:var(--text-main);margin-bottom:6px;">Chưa có dữ liệu kiểm tra hiệu năng</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:14px;line-height:1.45;">
            Bấm <b>Chạy Full Audit</b> để quét nhanh toàn bộ module (100% an toàn, không ghi dữ liệu kho thật) hoặc bật <b>Ghi Camera Thật</b> để đo 3 khâu quét QR.
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="kq-btn kq-btn--primary" onclick="PerfLab.run('full')"><i class="ti ti-player-play"></i> Chạy Full Audit</button>
            <button type="button" class="kq-btn" onclick="PerfLab.toggleCameraProbe()"><i class="ti ti-camera"></i> ${probeOn ? 'Đang ghi Camera (Tắt)' : 'Bật Ghi Camera Thật'}</button>
          </div>
        </div>`;
    }

    const totalFn = run.results.length;
    const goodCount = run.results.filter(r => r.rating.code === 'good').length;
    const needOpt = run.results.filter(r => r.rating.code === 'warn' || r.rating.code === 'slow').length;
    const slowest = run.results.filter(r => r.avgMs != null).sort((a, b) => b.avgMs - a.avgMs).slice(0, 3);
    const env = run.env || {};

    return `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;">
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px 8px;text-align:center;">
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);">ĐIỂM HIỆU NĂNG</div>
          <div style="font-size:24px;font-weight:800;color:${run.score >= 85 ? 'var(--success)' : run.score >= 65 ? 'var(--warning-text)' : 'var(--danger)'};">${run.score}</div>
        </div>
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px 8px;text-align:center;">
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);">ĐẠT CHUẨN</div>
          <div style="font-size:24px;font-weight:800;color:var(--success);">${goodCount}/${totalFn}</div>
        </div>
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px 8px;text-align:center;">
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);">CẦN TỐI ƯU</div>
          <div style="font-size:24px;font-weight:800;color:${needOpt > 0 ? 'var(--danger)' : 'var(--text-main)'};">${needOpt}</div>
        </div>
      </div>

      <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:12.5px;line-height:1.6;">
        <div style="font-weight:800;color:var(--text-main);margin-bottom:4px;"><i class="ti ti-device-mobile"></i> Thông số thiết bị thực tế (${esc(run.version)})</div>
        <div style="color:var(--text-muted);">
          • Nền tảng: <b>${esc(env.platform)}</b> | CPU: <b>${env.cores || 'N/A'} nhân</b> | RAM: <b>${env.deviceMemoryGB ? env.deviceMemoryGB + ' GB' : 'Không hỗ trợ'}</b><br>
          • Bộ giải mã phần cứng: <b style="color:${env.hasBarcodeDetector ? 'var(--success)' : 'var(--warning-text)'};">${env.hasBarcodeDetector ? 'Có BarcodeDetector' : 'Không có (dùng ZXing)'}</b><br>
          • Lưu trữ: localStorage <b>${env.localStorageKB != null ? env.localStorageKB + ' KB' : 'N/A'}</b> | JS Heap: <b>${env.jsHeapMB != null ? env.jsHeapMB + ' MB' : 'Không hỗ trợ'}</b><br>
          • Pin: <b>${env.battery ? (env.battery.level + '%' + (env.battery.charging ? ' (Sạc)' : '')) : 'Không hỗ trợ'}</b> | Nhiệt độ/CPU máy: <i>Không thể đọc từ WebView</i>
        </div>
      </div>

      ${camSnap && (camSnap.openMs || camSnap.decode.count > 0) ? `
        <div style="background:var(--surface);border:1px solid var(--border-strong);border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:12.5px;">
          <div style="font-weight:800;color:var(--primary-text);margin-bottom:4px;"><i class="ti ti-scan"></i> Số liệu Camera Live vừa ghi</div>
          <div style="color:var(--text-main);">
            <b>${esc(camSnap.decoder)}</b> | ${esc(camSnap.resolution || '?')} @ ${camSnap.frameRate || '?'}fps | AF: <b>${esc(camSnap.focusMode || 'N/A')}</b><br>
            Mở cam: <b>${camSnap.openMs != null ? camSnap.openMs + 'ms' : '—'}</b> | Giải mã TB: <b>${camSnap.decode.avg != null ? camSnap.decode.avg + 'ms' : '—'}</b> (p95: ${camSnap.decode.p95 || '—'}ms) | Sau quét: <b>${camSnap.post.avg != null ? camSnap.post.avg + 'ms' : '—'}</b><br>
            Nhịp thực: <b>${camSnap.scanFps || 0} nhịp/s</b> (${camSnap.activeSec || 0}s) | Thường: <b>${camSnap.decodeNormal && camSnap.decodeNormal.avg != null ? camSnap.decodeNormal.avg + 'ms' : '—'}</b> | Chống chóa: <b>${camSnap.decodeGlare && camSnap.decodeGlare.avg != null ? camSnap.decodeGlare.avg + 'ms' : '0'}</b>
          </div>
        </div>` : ''}

      <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px 14px;margin-bottom:12px;">
        <div style="font-weight:800;font-size:13px;color:var(--text-main);margin-bottom:8px;"><i class="ti ti-alert-triangle"></i> Chức năng tốn thời gian nhất</div>
        ${slowest.length === 0 ? '<div style="font-size:12px;color:var(--text-muted);">Chưa có dữ liệu.</div>' : slowest.map(r => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border-card);font-size:12.5px;">
            <div style="min-width:0;flex:1;padding-right:8px;">
              <div style="font-weight:700;color:var(--text-main);">${esc(r.name)}</div>
              <div style="font-size:11px;color:var(--text-muted);">${esc(r.bottleneck)}</div>
            </div>
            <span style="padding:3px 8px;border-radius:8px;font-weight:800;font-size:12px;${badgeColor(r.rating.code)}">${r.avgMs} ms</span>
          </div>
        `).join('')}
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="kq-btn kq-btn--primary" style="flex:1;" onclick="PerfLab.copyReport()"><i class="ti ti-copy"></i> Copy báo cáo</button>
        <button type="button" class="kq-btn" style="flex:1;" onclick="PerfLab.exportJson()"><i class="ti ti-download"></i> Xuất JSON</button>
      </div>`;
  }

  function renderTestingTab() {
    const probeOn = global.PerfProbe && global.PerfProbe.isEnabled();
    return `
      <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:14px;margin-bottom:12px;">
        <div style="font-weight:800;font-size:13px;color:var(--text-main);margin-bottom:8px;">1. Chọn chế độ kiểm tra</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;">
          ${[
            { id: 'quick', label: 'Quick Test', sub: 'Nhanh 1–2s' },
            { id: 'deep', label: 'Deep Test', sub: 'Phân rã khâu' },
            { id: 'full', label: 'Full Audit', sub: 'Toàn bộ app' }
          ].map(m => `
            <button type="button" onclick="PerfLab.setMode('${m.id}')" style="padding:10px 6px;border-radius:12px;border:2px solid ${selectedMode === m.id ? 'var(--primary-solid)' : 'var(--border-card)'};background:${selectedMode === m.id ? 'var(--primary-soft)' : 'var(--surface-2)'};color:var(--text-main);cursor:pointer;text-align:center;">
              <div style="font-weight:800;font-size:12.5px;">${m.label}</div>
              <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">${m.sub}</div>
            </button>
          `).join('')}
        </div>

        ${selectedMode !== 'full' ? `
          <div style="font-weight:700;font-size:12px;color:var(--text-muted);margin-bottom:6px;">2. Chọn chức năng cần đo</div>
          <select onchange="PerfLab.setFn(this.value)" style="width:100%;margin-bottom:12px;">
            ${TEST_CATALOG.map(t => `<option value="${t.id}" ${selectedFnId === t.id ? 'selected' : ''}>[${t.module}] ${t.name}</option>`).join('')}
          </select>
        ` : `
          <label style="display:flex;align-items:center;gap:8px;margin:4px 0 12px;font-size:12.5px;color:var(--text-main);cursor:pointer;">
            <input type="checkbox" ${includeApiPing ? 'checked' : ''} onchange="PerfLab.setApiPing(this.checked)" style="width:18px;height:18px;">
            <span>Kèm đo 1 request đọc API Tồn Kho (chỉ đọc, không ghi Sheet)</span>
          </label>
        `}

        <div style="display:flex;gap:8px;">
          <button type="button" class="kq-btn kq-btn--primary" style="flex:1;" ${isRunning ? 'disabled' : ''} onclick="PerfLab.run('${selectedMode}')">
            <i class="ti ${isRunning ? 'ti-loader spin' : 'ti-player-play'}"></i> ${isRunning ? 'Đang kiểm tra...' : ('Chạy ' + selectedMode.toUpperCase())}
          </button>
          ${isRunning ? `<button type="button" class="kq-btn kq-btn--danger" onclick="PerfLab.abort()"><i class="ti ti-square"></i> Dừng</button>` : ''}
        </div>
        <div id="perflab-run-status" style="font-size:12px;color:var(--primary-text);margin-top:8px;min-height:16px;"></div>
      </div>

      <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:14px;">
        <div style="font-weight:800;font-size:13px;color:var(--text-main);margin-bottom:6px;"><i class="ti ti-camera"></i> Ghi số liệu Camera thực tế (3 khâu)</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;line-height:1.45;">
          Bật công tắc bên dưới → sang tab <b>Quét QR / Chỉ X1 / BTP</b> quét thử 5–20 mã thật → quay lại Performance Lab để xem chi tiết <b>T_open</b>, <b>T_detect (BarcodeDetector/ZXing)</b> và <b>T_post</b>. Khi tắt, chi phí = 0ms.
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="kq-btn ${probeOn ? 'kq-btn--danger' : 'kq-btn--primary'}" style="flex:1;" onclick="PerfLab.toggleCameraProbe()">
            <i class="ti ${probeOn ? 'ti-player-stop' : 'ti-record-mail'}"></i> ${probeOn ? 'Đang ghi (Bấm để Tắt)' : 'Bật Ghi Camera Thật'}
          </button>
          <button type="button" class="kq-btn" onclick="PerfLab.resetCamStats()"><i class="ti ti-refresh"></i> Xóa mẫu cũ</button>
        </div>
      </div>`;
  }

  function renderFunctionsTab() {
    const run = latestRun;
    if (!run || !run.results || !run.results.length) {
      return '<div style="text-align:center;padding:24px;color:var(--text-muted);font-size:13px;">Chưa có kết quả đo. Hãy chạy 1 bài kiểm tra ở tab <b>Kiểm tra</b>.</div>';
    }
    return run.results.map(r => {
      const isOpen = expandedFnId === r.id;
      return `
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px 14px;margin-bottom:10px;" onclick="PerfLab.toggleExpand('${r.id}')">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:800;font-size:13.5px;color:var(--text-main);">${esc(r.name)}</div>
              <div style="font-size:11px;color:var(--text-muted);">${esc(r.module)} • ${esc(r.source)}</div>
            </div>
            <span style="padding:3px 8px;border-radius:8px;font-weight:800;font-size:12px;white-space:nowrap;${badgeColor(r.rating.code)}">
              ${r.avgMs != null ? (r.avgMs + ' ms') : r.rating.label}
            </span>
          </div>
          ${renderStackedBar(r.spans)}
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${esc(r.error || r.bottleneck)}</div>
          ${isOpen ? `
            <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-card);font-size:12px;color:var(--text-main);line-height:1.55;">
              <div>Min: <b>${r.minMs != null ? r.minMs + 'ms' : '—'}</b> | Avg: <b>${r.avgMs != null ? r.avgMs + 'ms' : '—'}</b> | p95: <b>${r.p95Ms != null ? r.p95Ms + 'ms' : '—'}</b> | Max: <b>${r.maxMs != null ? r.maxMs + 'ms' : '—'}</b> (${r.runs} mẫu)</div>
              ${r.heapDeltaMB != null ? `<div>Biến động JS Heap: <b>${r.heapDeltaMB >= 0 ? '+' : ''}${r.heapDeltaMB} MB</b></div>` : ''}
              ${r.spans && r.spans.length ? `<div style="margin-top:6px;font-weight:700;">Phân rã công đoạn:</div>` + r.spans.map(sp => `
                <div style="display:flex;justify-content:space-between;padding:2px 0;">
                  <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${spanBarColor(sp.cat)};margin-right:6px;"></span>${esc(sp.name)}</span>
                  <b>${sp.ms} ms</b>
                </div>`).join('') : ''}
              ${r.meta ? `<div style="margin-top:6px;padding:8px;border-radius:8px;background:var(--surface-2);font-size:11.5px;color:var(--text-muted);">${esc(JSON.stringify(r.meta))}</div>` : ''}
            </div>` : ''}
        </div>`;
    }).join('');
  }

  function renderHistoryTab() {
    if (!historyCache.length) {
      return '<div style="text-align:center;padding:24px;color:var(--text-muted);font-size:13px;">Chưa có lịch sử kiểm tra nào được lưu.</div>';
    }

    let diffHtml = '';
    if (compareIdA && compareIdB && compareIdA !== compareIdB) {
      const runA = historyCache.find(r => r.id === compareIdA); // cũ hơn
      const runB = historyCache.find(r => r.id === compareIdB); // mới hơn
      if (runA && runB) {
        const rows = runB.results.map(rb => {
          const ra = runA.results.find(x => x.id === rb.id);
          if (!ra || ra.avgMs == null || rb.avgMs == null) return '';
          const diff = Math.round((rb.avgMs - ra.avgMs) * 100) / 100;
          const pct = ra.avgMs > 0 ? Math.round((diff / ra.avgMs) * 100) : 0;
          const faster = diff <= 0;
          return `<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border-card);font-size:12px;">
            <span style="flex:1;padding-right:6px;">${esc(rb.name)}</span>
            <span style="font-weight:800;color:${faster ? 'var(--success)' : 'var(--danger)'};">${ra.avgMs} → ${rb.avgMs}ms (${diff > 0 ? '+' : ''}${pct}%)</span>
          </div>`;
        }).filter(Boolean).join('');
        diffHtml = `
          <div style="background:var(--surface);border:1px solid var(--border-strong);border-radius:14px;padding:12px 14px;margin-bottom:12px;">
            <div style="font-weight:800;font-size:13px;color:var(--primary-text);margin-bottom:6px;">So sánh: ${esc(runA.version)} (${esc(runA.timeStr)}) → ${esc(runB.version)} (${esc(runB.timeStr)})</div>
            ${rows || '<div style="font-size:12px;color:var(--text-muted);">Hai phiên không có chức năng chung để so sánh.</div>'}
          </div>`;
      }
    }

    return `
      ${historyCache.length >= 2 ? `
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:12px;margin-bottom:12px;font-size:12px;">
          <div style="font-weight:800;margin-bottom:6px;">So sánh Trước / Sau giữa 2 lần kiểm tra</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <select onchange="PerfLab.setCompare('A', this.value)" style="font-size:12px;">
              <option value="">-- Mốc Trước --</option>
              ${historyCache.map(r => `<option value="${r.id}" ${compareIdA === r.id ? 'selected' : ''}>${esc(r.version)} • ${esc(r.mode)} (${esc(r.timeStr)})</option>`).join('')}
            </select>
            <select onchange="PerfLab.setCompare('B', this.value)" style="font-size:12px;">
              <option value="">-- Mốc Sau --</option>
              ${historyCache.map(r => `<option value="${r.id}" ${compareIdB === r.id ? 'selected' : ''}>${esc(r.version)} • ${esc(r.mode)} (${esc(r.timeStr)})</option>`).join('')}
            </select>
          </div>
        </div>` : ''}
      ${diffHtml}
      ${historyCache.map(r => `
        <div style="background:var(--surface);border:1px solid var(--border-card);border-radius:14px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="min-width:0;flex:1;" onclick="PerfLab.viewRun('${r.id}')">
            <div style="font-weight:800;font-size:13px;color:var(--text-main);">${esc(r.version)} • ${String(r.mode).toUpperCase()} • Điểm ${r.score}/100</div>
            <div style="font-size:11px;color:var(--text-muted);">${esc(r.timeStr)} • ${r.results.length} mục • ${r.totalSuiteMs}ms</div>
          </div>
          <button type="button" class="kq-btn kq-btn--sm" onclick="PerfLab.copyReport('${r.id}')" title="Copy"><i class="ti ti-copy"></i></button>
          <button type="button" class="kq-btn kq-btn--sm" onclick="PerfLab.exportJson('${r.id}')" title="JSON"><i class="ti ti-download"></i></button>
        </div>
      `).join('')}
      <button type="button" class="kq-btn kq-btn--danger" style="width:100%;margin-top:8px;" onclick="PerfLab.clearHistory()"><i class="ti ti-trash"></i> Xóa lịch sử Performance Lab</button>`;
  }

  function renderPerfLab() {
    const root = document.getElementById('perflab-root');
    if (!root) return;
    const tabs = [
      { id: 'overview', label: 'Tổng quan' },
      { id: 'testing', label: 'Kiểm tra' },
      { id: 'functions', label: 'Chức năng' },
      { id: 'history', label: 'Lịch sử (' + historyCache.length + ')' }
    ];
    let bodyHtml = '';
    if (activeTab === 'overview') bodyHtml = renderOverviewTab();
    else if (activeTab === 'testing') bodyHtml = renderTestingTab();
    else if (activeTab === 'functions') bodyHtml = renderFunctionsTab();
    else bodyHtml = renderHistoryTab();

    root.innerHTML = `
      <div style="display:flex;gap:6px;margin-bottom:12px;overflow-x:auto;padding-bottom:2px;">
        ${tabs.map(t => `
          <button type="button" onclick="PerfLab.setTab('${t.id}')" style="flex:1;min-width:74px;padding:8px 6px;border-radius:10px;border:1px solid ${activeTab === t.id ? 'var(--primary-solid)' : 'var(--border-card)'};background:${activeTab === t.id ? 'var(--primary-solid)' : 'var(--surface)'};color:${activeTab === t.id ? 'var(--on-primary, #fff)' : 'var(--text-main)'};font-weight:700;font-size:12px;cursor:pointer;white-space:nowrap;">
            ${t.label}
          </button>
        `).join('')}
      </div>
      ${bodyHtml}`;
  }

  async function openPerfLab() {
    if (typeof global.chuyenTrangKhongNav === 'function') {
      global.chuyenTrangKhongNav('perfLabPage');
    }
    await loadHistory();
    renderPerfLab();
  }

  // Lối vào ẩn gọn: chạm 3 lần vào tiêu đề "Trung Vương" (#header-title)
  let _tapCount = 0;
  let _tapTimer = null;
  function attachSecretEntry() {
    const titleEl = document.getElementById('header-title');
    if (!titleEl || titleEl.__perfLabBound) return;
    titleEl.__perfLabBound = true;
    titleEl.addEventListener('click', () => {
      _tapCount++;
      clearTimeout(_tapTimer);
      if (_tapCount >= 3) {
        _tapCount = 0;
        openPerfLab();
      } else {
        _tapTimer = setTimeout(() => { _tapCount = 0; }, 650);
      }
    });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', attachSecretEntry);
  }

  global.PerfLab = {
    open: openPerfLab,
    setTab: (t) => { activeTab = t; renderPerfLab(); },
    setMode: (m) => { selectedMode = m; renderPerfLab(); },
    setFn: (id) => { selectedFnId = id; },
    setApiPing: (v) => { includeApiPing = !!v; },
    run: (mode) => runPerformanceSuite(mode || selectedMode),
    abort: abortCurrentRun,
    toggleExpand: (id) => { expandedFnId = (expandedFnId === id ? null : id); renderPerfLab(); },
    toggleCameraProbe: () => {
      if (global.PerfProbe) {
        const next = !global.PerfProbe.isEnabled();
        global.PerfProbe.setEnabled(next);
        if (typeof global.showCanhBao === 'function') {
          global.showCanhBao(next ? 'Đã BẬT ghi số liệu Camera thật! Hãy sang tab quét thử.' : 'Đã TẮT ghi số liệu Camera.', 'info');
        }
        renderPerfLab();
      }
    },
    resetCamStats: () => {
      if (global.PerfProbe) global.PerfProbe.resetCameraStats();
      if (typeof global.showCanhBao === 'function') global.showCanhBao('Đã xóa mẫu đo Camera cũ.', 'info');
      renderPerfLab();
    },
    viewRun: (id) => {
      const r = historyCache.find(x => x.id === id);
      if (r) { latestRun = r; activeTab = 'functions'; renderPerfLab(); }
    },
    setCompare: (slot, id) => {
      if (slot === 'A') compareIdA = id;
      else compareIdB = id;
      renderPerfLab();
    },
    copyReport: copyReport,
    exportJson: exportJsonReport,
    clearHistory: clearHistory,
    TEST_CATALOG: TEST_CATALOG
  };
})(typeof window !== 'undefined' ? window : globalThis);
