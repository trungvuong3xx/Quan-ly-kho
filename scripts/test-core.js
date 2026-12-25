#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('  ✅ ' + name);
    passed++;
  } catch (err) {
    console.error('  ❌ ' + name + ' -> ' + (err && err.message ? err.message : err));
    failed++;
  }
}

console.log('=== KIỂM THỬ TỰ ĐỘNG DỰ ÁN QUẢN LÝ KHO ===');

// 1. Syntax check all frontend & build JS files
const jsFiles = [
  'config.js', 'perf-probe.js', 'perf-lab.js', 'app.js', 'scanner-core.js', 'virtual-keyboard.js', 'quetqr.js', 'cx1.js',
  'cx5.js', 'btp.js', 'tp.js', 'kiemke.js', 'tonkho.js', 'sw.js', 'build-web.js'
];
test('Cú pháp 15 file JS lõi hợp lệ', () => {
  for (const f of jsFiles) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
    new vm.Script(code, { filename: f });
  }
});

// 2. Syntax check all inline <script> blocks in index.html
test('Cú pháp tất cả inline <script> trong index.html hợp lệ', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1])
    .filter(s => s.trim());
  assert.ok(scripts.length > 0, 'Phải có ít nhất 1 inline script');
  scripts.forEach((s, i) => new vm.Script(s, { filename: 'index.html#script-' + i }));
});

// 3. Unit test config.js
test('APP_CONFIG chứa đủ 4 endpoint GAS hợp lệ và helper xác thực', () => {
  const store = { tenNhanVien: 'Kho Ca 1', app_api_token: 'tok123' };
  const sandbox = {
    window: {},
    localStorage: { getItem: k => store[k] || null }
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'), sandbox);
  const cfg = sandbox.window.APP_CONFIG;
  assert.ok(cfg && cfg.ENDPOINTS, 'Thiếu APP_CONFIG.ENDPOINTS');
  for (const key of ['APP_QR', 'CX1_CX5_QR', 'CHI_2027', 'TON_KHO_CX5', 'BTP']) {
    assert.match(cfg.ENDPOINTS[key], /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/, 'Endpoint không hợp lệ: ' + key);
  }
  assert.strictEqual(cfg.getNguoiThaoTac(), 'Kho Ca 1');
  assert.strictEqual(cfg.getAppToken(), 'tok123');
});

// 4. Unit test ScannerCore utilities
test('ScannerCore: anToanCongThucExcel, taoRequestId, kiemTraBatThuongKhiQuet, chongBamDup, kiemTraKhoaMa', () => {
  const sandbox = {
    window: {},
    document: { addEventListener: () => {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    setTimeout, clearTimeout, Date, Map, Set, Math, Object, Array, String, Number, JSON, RegExp
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'scanner-core.js'), 'utf8'), sandbox);
  const sc = sandbox.ScannerCore;
  assert.ok(sc, 'Thiếu window.ScannerCore');

  // Formula injection protection
  assert.strictEqual(sc.anToanCongThucExcel('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.strictEqual(sc.anToanCongThucExcel('+123'), "'+123");
  assert.strictEqual(sc.anToanCongThucExcel('-50'), "'-50");
  assert.strictEqual(sc.anToanCongThucExcel('@cmd'), "'@cmd");
  assert.strictEqual(sc.anToanCongThucExcel(25.5), 25.5);
  assert.strictEqual(sc.anToanCongThucExcel('QC-12/34'), 'QC-12/34');

  // Idempotency requestId
  const r1 = sc.taoRequestId('cx1');
  const r2 = sc.taoRequestId('cx1');
  assert.ok(r1.startsWith('cx1_'));
  assert.notStrictEqual(r1, r2);

  // Anomaly detection
  assert.strictEqual(sc.kiemTraBatThuongKhiQuet({ kg: 25 }), null);
  assert.ok(typeof sc.kiemTraBatThuongKhiQuet({ kg: 180 }) === 'string');

  // Double-tap guard
  const allow = sc.taoBoKhoaChongBamDup(300);
  assert.strictEqual(allow(), true);
  assert.strictEqual(allow(), false);

  // Scan deduplicator
  const map = new Map();
  assert.strictEqual(sc.kiemTraKhoaMa(map, 'qr001', false), false);
  assert.strictEqual(sc.kiemTraKhoaMa(map, 'qr001', false), true);
  assert.strictEqual(sc.kiemTraKhoaMa(map, 'qr002', false), false);
});

// 5. Theme & UI regression guards
test('themes.css sạch: không còn .bnav-btn, .card, hoặc body.cam-active *', () => {
  const css = fs.readFileSync(path.join(ROOT, 'themes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!css.includes('.bnav-btn'), 'Phát hiện selector lỗi .bnav-btn');
  assert.ok(!/\.card\b/.test(css), 'Phát hiện selector .card gây viền thừa');
  assert.ok(!/body\.cam-active\s*\*/.test(css), 'Phát hiện body.cam-active * làm đóng băng popup xóa');
});

// 6. Backend GAS security & idempotency guards
test('Backend GAS có Idempotency (CacheService), Token tùy chọn và LockService', () => {
  const cx5Main = fs.readFileSync(path.join(ROOT, 'appscript_cx5', '00_Main.js'), 'utf8');
  const qrGas = fs.readFileSync(path.join(ROOT, 'appscript_quetqr cx1.txt'), 'utf8');
  const btpGas = fs.readFileSync(path.join(ROOT, 'appscript_btp.txt'), 'utf8');
  assert.ok(cx5Main.includes('CacheService.getScriptCache()'), 'CX5 GAS thiếu CacheService Idempotency');
  assert.ok(cx5Main.includes('APP_API_TOKEN'), 'CX5 GAS thiếu kiểm tra APP_API_TOKEN');
  assert.ok(qrGas.includes('CacheService.getScriptCache()'), 'QR/CX1 GAS thiếu CacheService Idempotency');
  assert.ok(qrGas.includes('APP_API_TOKEN'), 'QR/CX1 GAS thiếu kiểm tra APP_API_TOKEN');
  assert.ok(btpGas.includes('LockService.getDocumentLock()'), 'BTP GAS thiếu LockService');
});

// 7. Duplicate global function check
test('Không có hàm global trùng tên giữa btp.js và tp.js', () => {
  const btp = fs.readFileSync(path.join(ROOT, 'btp.js'), 'utf8');
  const tp = fs.readFileSync(path.join(ROOT, 'tp.js'), 'utf8');
  assert.ok(!/^function anToanCongThucExcel\b/m.test(btp), 'btp.js vẫn còn hàm trùng anToanCongThucExcel');
  assert.ok(!/^function anToanCongThucExcel\b/m.test(tp), 'tp.js vẫn còn hàm trùng anToanCongThucExcel');
});

// 8. Unit test PerfProbe & PerfLab (3 chế độ + đo 3 khâu Camera)
test('PerfProbe & PerfLab: mặc định tắt (0-overhead), ghi & tổng hợp 3 khâu Camera, đủ TEST_CATALOG', () => {
  const sStore = {};
  const sandbox = {
    window: {},
    document: { addEventListener: () => {} },
    sessionStorage: {
      getItem: k => sStore[k] || null,
      setItem: (k, v) => { sStore[k] = String(v); },
      removeItem: k => { delete sStore[k]; }
    },
    performance: { now: () => Date.now() },
    Date, Math, Object, Array, String, Number, JSON, Set, Map, isFinite
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'perf-probe.js'), 'utf8'), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'perf-lab.js'), 'utf8'), sandbox);

  assert.strictEqual(sandbox.PerfProbe.isEnabled(), false, 'Mặc định phải tắt');
  sandbox.PerfProbe.setEnabled(true);
  assert.strictEqual(sandbox.PerfProbe.isEnabled(), true);
  sandbox.PerfProbe.recordCameraOpen('reader', { openMs: 240, afMs: 18, decoder: 'BarcodeDetector', resolution: '1280x720', frameRate: 24, focusMode: 'continuous' });
  sandbox.PerfProbe.recordCameraDecode('reader', 8.5, true, 'BarcodeDetector');
  sandbox.PerfProbe.recordCameraPost('reader', 4.2);
  const snap = sandbox.PerfProbe.getLiveCameraSnapshot();
  assert.strictEqual(snap.decoder, 'BarcodeDetector');
  assert.strictEqual(snap.openMs, 240);
  assert.strictEqual(snap.decode.avg, 8.5);
  assert.strictEqual(snap.post.avg, 4.2);
  assert.ok(sandbox.PerfLab && Array.isArray(sandbox.PerfLab.TEST_CATALOG) && sandbox.PerfLab.TEST_CATALOG.length >= 8, 'Thiếu danh mục test PerfLab');
});

// 9. Kiểm tra Bước A tối ưu Camera trong app.js
test('app.js (Bước A): gom taoCauHinhVideoCamera_, cameraGenMap, time-based glare, cache rect, tap-to-focus', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(appSrc.includes('function taoCauHinhVideoCamera_('), 'Thiếu hàm cấu hình camera tập trung');
  assert.ok(appSrc.includes('cameraGenMap[videoId]'), 'Thiếu mã thế hệ cameraGenMap chống stream mồ côi');
  assert.ok(appSrc.includes('firstMissAt > 0 && (nowMs - firstMissAt) >= 700'), 'Chống chóa BarcodeDetector chưa chuyển sang time-based');
  assert.ok(appSrc.includes('videoEl.__rectCache'), 'Thiếu cache kích thước cho veKhungBoundingBoxQR');
  assert.ok(appSrc.includes('function kichTaiLayNetTap_('), 'Thiếu Tap-to-Focus có cooldown');
});

// 10. Kiểm tra nâng cấp Service Worker (P0 + P1 + P2) & Parity với index.html / manifest.json
test('sw.js + index.html + manifest.json (P0-P2): 3 kho cache, atomic install, không auto-skipWaiting, API denylist, parity', () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

  // 3 kho cache tách biệt & không còn precache thừa Fast.mp3 hay xlsx.full.min.js
  assert.ok(swSrc.includes("const SHELL_CACHE = 'kho-shell-v"), 'Thiếu SHELL_CACHE');
  assert.ok(swSrc.includes("const VENDOR_CACHE = 'kho-vendor-v"), 'Thiếu VENDOR_CACHE');
  assert.ok(swSrc.includes("const FONTS_CACHE = 'kho-fonts-v"), 'Thiếu FONTS_CACHE');
  assert.ok(!swSrc.includes("'./Fast.mp3'"), 'Vẫn còn precache file thừa Fast.mp3');

  // Bắt buộc tách xlsx.full.min.js ra LAZY_VENDOR_ASSETS (không nằm trong SHELL_ASSETS/VENDOR_ASSETS)
  const precacheBlock = swSrc.split('LAZY_VENDOR_ASSETS')[0];
  assert.ok(!precacheBlock.includes('xlsx.full.min.js'), 'xlsx.full.min.js vẫn đang bị precache thay vì lazy runtime cache');

  // Nhánh Web PWA tuyệt đối KHÔNG gọi self.skipWaiting() trong install
  const webBranch = swSrc.slice(swSrc.indexOf('} else {'));
  const installMatch = webBranch.match(/addEventListener\('install',[\s\S]*?\}\);/);
  assert.ok(installMatch, 'Không tìm thấy install listener của nhánh Web PWA');
  assert.ok(!installMatch[0].includes('skipWaiting'), 'Nhánh Web PWA vẫn đang tự gọi skipWaiting() trong install');

  // Kiểm thử thực thi (VM sandbox) cho sw.js: bypass API Google Script, chỉ skipWaiting khi nhận message
  const listeners = {};
  let skipWaitingCalls = 0;
  const swSandbox = {
    location: new URL('https://trungvuong3xx.github.io/Quan-ly-kho/sw.js'),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: () => { skipWaitingCalls++; },
    clients: { claim: () => Promise.resolve() },
    caches: { open: () => Promise.resolve({ match: () => Promise.resolve(null), put: () => Promise.resolve(), keys: () => Promise.resolve([]) }), keys: () => Promise.resolve([]), delete: () => Promise.resolve(true) },
    URL, Set, Map, Promise, Request: function(u) { this.url = u; }, Response: function(b, o) { this.body = b; this.status = o && o.status; },
    fetch: () => Promise.reject(new Error('offline')),
    Error, Array, Object, RegExp, String
  };
  swSandbox.self = swSandbox;
  vm.runInNewContext(swSrc, swSandbox);
  assert.ok(typeof listeners.install === 'function' && typeof listeners.fetch === 'function' && typeof listeners.message === 'function', 'Thiếu listener lõi trong sw.js');

  // 1) POST hoặc GET tới script.google.com phải bị bypass hoàn toàn (không gọi respondWith)
  for (const method of ['POST', 'GET']) {
    let responded = false;
    listeners.fetch({
      request: { method, url: 'https://script.google.com/macros/s/AKfycbTest/exec?action=layTonKho', mode: 'cors', headers: { has: () => false } },
      respondWith: () => { responded = true; }
    });
    assert.strictEqual(responded, false, 'sw.js không được chặn request ' + method + ' tới script.google.com');
  }

  // 2) Chỉ gọi skipWaiting() khi nhận đúng message SKIP_WAITING
  assert.strictEqual(skipWaitingCalls, 0);
  listeners.message({ data: { action: 'SKIP_WAITING' } });
  assert.strictEqual(skipWaitingCalls, 1, 'message SKIP_WAITING phải kích hoạt self.skipWaiting()');

  // Bảo mật: API denylist + Content-Type check + Offline fallback
  assert.ok(swSrc.includes('script.google.com') && swSrc.includes('script.googleusercontent.com'), 'Thiếu API_DENY_HOSTS cho Google Apps Script');
  assert.ok(swSrc.includes('kiemTraResponseHopLe_'), 'Thiếu kiểm tra Content-Type chống Captive Portal');
  assert.ok(swSrc.includes('taoPhanHoiOfflineHtml_'), 'Thiếu Navigation Offline Fallback');

  // Parity: mọi tài nguyên cục bộ trong index.html phải có mặt trong sw.js
  const localAssets = new Set();
  for (const m of htmlSrc.matchAll(/<script[^>]+src="([^"]+)"/gi)) {
    const raw = m[1].split('?')[0].trim();
    if (raw && !/^https?:\/\//i.test(raw)) localAssets.add('./' + raw.replace(/^\.\//, ''));
  }
  for (const m of htmlSrc.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi)) {
    const raw = m[1].split('?')[0].trim();
    if (raw && !/^https?:\/\//i.test(raw)) localAssets.add('./' + raw.replace(/^\.\//, ''));
  }
  for (const asset of localAssets) {
    assert.ok(swSrc.includes("'" + asset + "'"), 'Thiếu tài nguyên trong sw.js: ' + asset);
  }

  // index.html kiểm tra reg.waiting, chờ ScannerCore.whenIdle và ngatTatCaCamera trước reload
  assert.ok(htmlSrc.includes('reg.waiting'), 'index.html thiếu kiểm tra reg.waiting');
  assert.ok(htmlSrc.includes('ScannerCore.whenIdle'), 'index.html thiếu chờ ScannerCore.whenIdle trước reload');
  assert.ok(htmlSrc.includes('ngatTatCaCamera'), 'index.html thiếu tắt camera an toàn trước reload');
  assert.ok(htmlSrc.includes('SW_UPDATE_THROTTLE_MS'), 'index.html thiếu throttle kiểm tra cập nhật');

  // manifest.json chuẩn hóa id & purpose tách biệt
  assert.strictEqual(manifest.id, './', 'manifest.json thiếu id cố định');
  assert.ok(manifest.icons.every(i => i.purpose !== 'any maskable'), 'manifest.json vẫn gộp "any maskable"');
});

// 11. Kiểm tra nâng cấp CX5 (Xuất Chỉ X1, Swipe chỉ icon Sửa/Xóa, Xuất không chia từng bao, 2 nút gửi độc lập, 21 loại 2027)
test('CX5 (2027): Xuất Chỉ X1, swipe icon-only, Xuất lưu 1 dòng bao/kg, 2 nút gửi Sheet & LSC5/LSCX, 21 loại 2027', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // 1) Xuất Chỉ X1 & Nhập Trả 2 vùng: truyền cờ vùng kép vào tkLocDanhSach + chỉ báo vùng
  assert.ok(cx5Src.includes('tkLocDanhSach(mspDataCX5, query, 50, allowDualVung)'), 'onInputCX5 chưa truyền allowDualVung cho tkLocDanhSach');
  assert.ok(cx5Src.includes('tkLocDanhSach(mspDataCX5, query, 30, isXuatCX5(loaiCX5) || isNhapTraCX5_(loaiCX5))'), 'onInputSLLuotCX5 chưa truyền isXuatCX5 || isNhapTraCX5_');
  assert.ok(htmlSrc.includes('id="cx5-vung-indicator"'), 'Thiếu thanh chỉ báo vùng xuất trong index.html');

  // 2) Swipe chỉ icon (không chữ) + hàm xoaLuotCX5 + Xuất lưu 1 dòng nguyên bao/kg
  assert.ok(cx5Src.includes('kq-swipe-actions--icon-dual'), 'Thiếu class swipe icon-only cho CX5');
  assert.ok(cx5Src.includes('function xoaLuotCX5('), 'Thiếu hàm xóa cả lượt xoaLuotCX5');
  assert.ok(cx5Src.includes('function luuSuaLuotXuatCX5('), 'Thiếu hàm sửa trực tiếp Bao/Kg phần Xuất');
  assert.ok(cx5Src.includes('function soBaoDongCX5_('), 'Thiếu helper soBaoDongCX5_');
  const swipeBlock = cx5Src.slice(cx5Src.indexOf('kq-swipe-actions--icon-dual'), cx5Src.indexOf('kq-swipe-actions--icon-dual') + 450);
  assert.ok(!swipeBlock.includes('<span>Sửa</span>') && !swipeBlock.includes('<span>Xóa</span>'), 'Nút swipe CX5 không được kèm chữ Sửa/Xóa');

  // 3) 2 nút gửi độc lập phần Xuất (Sheet XUẤT + Sheet LSC5/LSCX)
  assert.ok(htmlSrc.includes('id="cx5-btn-dongbo-lsc5"'), 'Thiếu nút gửi Sheet LSC5/LSCX trong index.html');
  assert.ok(cx5Src.includes('async function dongBoLSC5XuatCX5('), 'Thiếu hàm dongBoLSC5XuatCX5');
  assert.ok(cx5Src.includes('lsc5Marks: []'), 'dongBoTrucTiepCX5 phải để lsc5Marks: [] khi gửi riêng Sheet');

  // 4) Đồng bộ 21 loại chuẩn 2027 (10 Nhập + 11 Xuất)
  const expected21 = [
    'NHAP_SX', 'NHAP_X1', 'X1_TRA', 'MUA_NGOAI',
    'NHAP_TRA', 'NHAP_TRA_SS', 'NHAP_TRA_VL', 'NHAP_TRA_NM', 'NHAP_TRA_GC', 'NHAP_TRA_KH',
    'XUAT_55', 'XUAT_X1', 'XUAT_BT', 'XUAT_BAN', 'GIA_CONG', 'VA_LUOI', 'XU_LY', 'NHA_MAY', 'MAU',
    'XUAT_TRA_X1', 'XUAT_TRA_SS'
  ];
  for (const code of expected21) {
    assert.ok(htmlSrc.includes('data-value="' + code + '"'), 'index.html thiếu option 2027: ' + code);
    assert.ok(cx5Src.includes(code + ':'), 'cx5.js thiếu CX5_LOAI_META: ' + code);
  }
  assert.ok(!htmlSrc.includes('data-value="XUAT_TRA_KH"'), 'index.html không được còn XUAT_TRA_KH');
  assert.ok(!cx5Src.includes('XUAT_TRA_KH:'), 'cx5.js không được còn XUAT_TRA_KH');
  assert.ok(cx5Src.includes('XUAT_PHE: "VA_LUOI"'), 'cx5.js thiếu tương thích ngược XUAT_PHE -> VA_LUOI');
  assert.ok(cx5Src.includes('XUAT_TRA: "XUAT_TRA_X1"'), 'cx5.js thiếu tương thích ngược XUAT_TRA -> XUAT_TRA_X1');
  assert.ok(cx5Src.includes('NHAP_TRA_DET: "NHAP_TRA"'), 'cx5.js thiếu tương thích ngược NHAP_TRA_DET -> NHAP_TRA');
});

// 12. Phase 1A: Kiểm thử thực thi GAS Concurrency, Idempotency trong Lock, CX1/CX5/BTP logic
test('Phase 1A GAS: Lock bao ngoài CacheService, dopostbtp có Lock+Token, CX1 không hồi sinh ĐÃ XUẤT, CX5 đủ dòng 645-679 & lotId', () => {
  const qrGasSrc = fs.readFileSync(path.join(ROOT, 'appscript_quetqr cx1.txt'), 'utf8');
  const btpPostSrc = fs.readFileSync(path.join(ROOT, 'dopostbtp.txt'), 'utf8');
  const cx5BundleSrc = fs.readFileSync(path.join(ROOT, 'appscritp_cx5.txt'), 'utf8');

  // Bỏ backdoor ?key=admin
  assert.ok(!qrGasSrc.includes('key === "admin"'), 'appscript_quetqr cx1.txt vẫn còn backdoor ?key=admin');
  // dopostbtp.txt có LockService + CacheService + APP_API_TOKEN
  assert.ok(btpPostSrc.includes('LockService.getDocumentLock()'), 'dopostbtp.txt thiếu LockService');
  assert.ok(btpPostSrc.includes('CacheService.getScriptCache()'), 'dopostbtp.txt thiếu Idempotency CacheService');
  assert.ok(btpPostSrc.includes('APP_API_TOKEN'), 'dopostbtp.txt thiếu kiểm tra APP_API_TOKEN');

  // Chạy VM mock kiểm tra appscript_quetqr cx1.txt
  let qrLockLog = [];
  const writtenCX1 = [];
  const mockSheetCX1 = {
    rows: {
      5: ['MSP01', 'QC1', 10, 250, '01/12/2026', 'ĐÃ XUẤT', '02/12/2026', 'Xuất SX', ''],
      6: ['MSP02', 'QC2', 10, 250, '01/12/2026', 'CÒN', '', '', '125(5)']
    },
    getLastRow: () => 6,
    getRange: (r, c, nr, nc) => ({
      getValues: () => [mockSheetCX1.rows[r].slice(c - 2, c - 2 + nc)],
      setValues: (vals) => writtenCX1.push({ r, c, vals })
    })
  };
  const qrSandbox = {
    LockService: { getDocumentLock: () => ({ waitLock: () => qrLockLog.push('lock'), releaseLock: () => qrLockLog.push('unlock') }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => n === 'CX1' ? mockSheetCX1 : null }), flush: () => qrLockLog.push('flush') },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) },
    CacheService: { getScriptCache: () => ({ get: () => { qrLockLog.push('cache_get'); return null; }, put: () => qrLockLog.push('cache_put') }) },
    ContentService: { MimeType: { JSON: 'json', TEXT: 'text' }, createTextOutput: t => ({ text: t, setMimeType: function () { return this; } }) },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Utilities: { formatDate: () => '04/12/2026' },
    Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, isFinite, isNaN, parseFloat, parseInt
  };
  vm.runInNewContext(qrGasSrc, qrSandbox);

  // Không hồi sinh dòng ĐÃ XUẤT & chặn lệch MSP
  const r5 = qrSandbox.danhDauXuatCX1({ marks: [{ type: 'BAG', row: 5, msp: 'MSP01', bao: 1, kg: 25 }], dateStr: '2026-12-04' });
  assert.strictEqual(writtenCX1.length, 0, 'Không được ghi đè dòng ĐÃ XUẤT');
  assert.strictEqual(r5.skippedCount, 1);
  const r6Bad = qrSandbox.danhDauXuatCX1({ marks: [{ type: 'BAG', row: 6, msp: 'WRONG', bao: 1, kg: 25 }], dateStr: '2026-12-04' });
  assert.strictEqual(writtenCX1.length, 0, 'Không được đánh dấu sai MSP');
  assert.strictEqual(r6Bad.skippedCount, 1);
  const r6Ok = qrSandbox.danhDauXuatCX1({ marks: [{ type: 'BAG', row: 6, msp: 'MSP02', bao: 1, kg: 25 }], dateStr: '2026-12-04' });
  assert.strictEqual(r6Ok.success, true);
  assert.strictEqual(writtenCX1[0].vals[0][3], '100(4)');

  // doPost phải lấy lock TRƯỚC cache_get
  qrLockLog = [];
  qrSandbox.doPost({ postData: { contents: JSON.stringify({ action: 'danhDauXuatCX1', requestId: 'req_lock_order', payload: { marks: [] } }) } });
  assert.ok(qrLockLog.indexOf('lock') !== -1 && qrLockLog.indexOf('lock') < qrLockLog.indexOf('cache_get'), 'QR doPost phải lấy Lock trước CacheService.get');

  // Chạy VM mock kiểm tra appscritp_cx5.txt (cấu trúc LSC5 29 cột: A=Mã Pallet, AA=Bao lẻ xuất, AB=Tồn còn lại, AC=LotID ẩn)
  let cx5LockLog = [];
  let lsc5Written = null;
  let lsc5PalletIdWritten = null;
  let lsc5LotIdWritten = null;
  let lsc5LotIdFmt = null;
  const lsc5Headers = new Array(29).fill('');
  const lsc5HiddenCols = [];
  const lsc5Notes = [];
  let lsc5ExistingLastRow = 2;
  let lsc5ExistingAC = [];
  let lsc5ExistingBNotes = [];
  const mockLSC5 = {
    getLastRow: () => lsc5ExistingLastRow,
    getMaxColumns: () => 29,
    isColumnHiddenByUser: col => lsc5HiddenCols.includes(col),
    hideColumns: col => { if (!lsc5HiddenCols.includes(col)) lsc5HiddenCols.push(col); },
    showColumns: col => { const idx = lsc5HiddenCols.indexOf(col); if (idx !== -1) lsc5HiddenCols.splice(idx, 1); },
    getRange: (r, c, nr, nc) => ({
      getValue: () => (r === 2 ? (lsc5Headers[c - 1] || '') : ''),
      setValue: v => { if (r === 2) lsc5Headers[c - 1] = v; },
      getValues: () => {
        if (r === 2 && (nr || 1) === 1) return [lsc5Headers.slice(c - 1, c - 1 + (nc || 1))];
        if (r === 2 && c === 1) {
          const out = [lsc5Headers.slice(0, nc || 29)];
          for (let i = 0; i < lsc5ExistingAC.length; i++) {
            const row = new Array(nc || 29).fill('');
            if ((nc || 29) >= 29) row[28] = lsc5ExistingAC[i] || '';
            out.push(row);
          }
          return out;
        }
        if (c === 29 && r >= 3) return lsc5ExistingAC.map(x => [x]);
        return [];
      },
      getNotes: () => (c === 2 && r >= 3 ? lsc5ExistingBNotes.map(x => [x]) : []),
      setNotes: arr => { if (c === 2 && r >= 3) lsc5ExistingBNotes = arr.map(x => x[0]); },
      setNumberFormat: f => { if (c === 29) lsc5LotIdFmt = f; },
      setValues: v => {
        if (r === 2) {
          for (let j = 0; j < v[0].length; j++) lsc5Headers[c - 1 + j] = v[0][j];
        } else if (c === 1 && (nc || 1) === 1) {
          lsc5PalletIdWritten = v;
        } else if (c === 2) {
          lsc5Written = v;
        } else if (c === 29) {
          lsc5LotIdWritten = v;
          if (r === 3 && v.length === lsc5ExistingAC.length) lsc5ExistingAC = v.map(x => x[0]);
          else lsc5ExistingAC = lsc5ExistingAC.concat(v.map(x => x[0]));
          lsc5ExistingLastRow = Math.max(lsc5ExistingLastRow, r + v.length - 1);
        }
      },
      setNote: n => lsc5Notes.push({ r, c, n })
    })
  };
  const cx5Sandbox = {
    LockService: { getDocumentLock: () => ({ waitLock: () => cx5LockLog.push('lock'), releaseLock: () => cx5LockLog.push('unlock') }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => n === 'LSC5' ? mockLSC5 : null }), flush: () => cx5LockLog.push('flush') },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) },
    CacheService: { getScriptCache: () => ({ get: () => { cx5LockLog.push('cache_get'); return null; }, put: () => cx5LockLog.push('cache_put') }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType: function () { return this; } }) },
    Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, isFinite, isNaN, parseFloat, parseInt
  };
  vm.runInNewContext(cx5BundleSrc, cx5Sandbox);
  assert.strictEqual(vm.runInNewContext('isRowInRanges_(650, VUNG_THUONG_RANGES)', cx5Sandbox), true, 'Dòng 650 phải thuộc VUNG_THUONG_RANGES');
  assert.strictEqual(vm.runInNewContext('isRowInRanges_(670, VUNG_THUONG_RANGES)', cx5Sandbox), true, 'Dòng 670 phải thuộc VUNG_THUONG_RANGES');
  assert.strictEqual(vm.runInNewContext('isRowInRanges_(679, VUNG_THUONG_RANGES)', cx5Sandbox), true, 'Dòng 679 phải thuộc VUNG_THUONG_RANGES');
  assert.strictEqual(vm.runInNewContext('isRowInRanges_(666, VUNG_THUONG_RANGES)', cx5Sandbox), false, 'Dòng tổng 666 không thuộc VUNG_THUONG_RANGES');

  const ghepRes = cx5Sandbox.ghiGhepCX5({
    dateStr: '2026-12-04',
    sessionEntries: [{ dateStr: '2026-12-04', msp: 'M1', ten: 'QC1', lots: [{ lotId: 'P1_L1', kgList: [25, 25] }, { lotId: 'P1_L2', kgList: [25, 25] }] }],
    groups: []
  });
  assert.strictEqual(ghepRes.success, true);
  assert.strictEqual(lsc5Written.length, 2, '2 pallet giống số bao/kg nhưng khác lotId phải được ghi đủ');
  assert.strictEqual(JSON.stringify(lsc5PalletIdWritten), JSON.stringify([['P1'], ['P2']]), 'Phải tự cấp Mã Pallet P1, P2 vào cột A');
  assert.strictEqual(lsc5Notes.length, 0, 'Không được ghi Note vào cột B gây mất thẩm mỹ');
  assert.strictEqual(JSON.stringify(lsc5LotIdWritten), JSON.stringify([['P1_L1'], ['P1_L2']]), 'lotId phải được lưu vào cột ẩn AC (cột 29)');
  assert.strictEqual(lsc5LotIdFmt, '@', 'Cột AC phải ép Plain Text "@"');
  assert.strictEqual(lsc5Headers[28], 'LotID', 'Hàng 2 cột AC phải có tiêu đề LotID');
  assert.ok(lsc5HiddenCols.includes(29), 'Cột AC (29) phải được tự động ẩn');

  lsc5Written = null;
  cx5Sandbox.ghiGhepCX5({
    dateStr: '2026-12-04',
    sessionEntries: [{ dateStr: '2026-12-04', msp: 'M1', ten: 'QC1', lots: [{ lotId: 'P1_L1', kgList: [25, 25] }] }],
    groups: []
  });
  assert.strictEqual(lsc5Written, null, 'lotId đã có trên cột AC không được ghi trùng');

  lsc5ExistingAC = ['', 'P1_L2'];
  cx5Sandbox.ghiGhepCX5({
    dateStr: '2026-12-04',
    sessionEntries: [{ dateStr: '2026-12-04', msp: 'M1', ten: 'QC1', lots: [{ lotId: 'P1_L1', kgList: [25, 25] }] }],
    groups: []
  });
  assert.strictEqual(lsc5Written && lsc5Written.length, 1, 'Xóa tay dòng trên Sheet (mất lotId ở cột AC) phải gửi lại được ngay');

  lsc5ExistingLastRow = 4;
  lsc5ExistingAC = ['', ''];
  lsc5ExistingBNotes = ['lotId:OLD_99', 'Ghi chu thu cong'];
  const migRes = cx5Sandbox.donGhiChuLotIdSangCotAB();
  assert.strictEqual(migRes.success, true);
  assert.strictEqual(migRes.migrated, 1);
  assert.strictEqual(migRes.cleared, 1);
  assert.strictEqual(lsc5ExistingAC[0], 'OLD_99', 'lotId từ Note cũ phải chuyển sang cột AC');
  assert.strictEqual(lsc5ExistingBNotes[0], '', 'Note lotId cũ ở cột B phải bị xóa sạch');
  assert.strictEqual(lsc5ExistingBNotes[1], 'Ghi chu thu cong', 'Ghi chú thủ công của người dùng phải giữ nguyên');

  cx5LockLog = [];
  cx5Sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'ghiGhepCX5', requestId: 'cx5_lock_order', payload: { sessionEntries: [], groups: [] } }) } });
  assert.ok(cx5LockLog.indexOf('lock') !== -1 && cx5LockLog.indexOf('lock') < cx5LockLog.indexOf('cache_get'), 'CX5 doPost phải lấy Lock trước CacheService.get');
});

// 13. Phase 1B & 1C: Kiểm tra ApiClient chung, Quét QR, Kiểm kê, Đối chiếu CX5
test('Phase 1B/1C Frontend: postGas chuẩn, Quét QR batch + không báo thành công giả, Kiểm kê không lỗi ok/getInfo, khóa Đối chiếu CX5', () => {
  const cfgSrc = fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8');
  const qrSrc = fs.readFileSync(path.join(ROOT, 'quetqr.js'), 'utf8');
  const kkSrc = fs.readFileSync(path.join(ROOT, 'kiemke.js'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const cx1Src = fs.readFileSync(path.join(ROOT, 'cx1.js'), 'utf8');
  const btpSrc = fs.readFileSync(path.join(ROOT, 'btp.js'), 'utf8');

  assert.ok(cfgSrc.includes('postGas: async function'), 'config.js thiếu helper APP_CONFIG.postGas');
  assert.ok(qrSrc.includes('luuGiaoDichBatch') && qrSrc.includes('dongBoOfflineQuetQR'), 'quetqr.js thiếu luuGiaoDichBatch hoặc dongBoOfflineQuetQR');
  assert.ok(!kkSrc.includes('"ok", 400'), 'kiemke.js vẫn truyền nhầm "ok" thay vì "success"');
  assert.ok(!kkSrc.includes('await callAPI({ action: "getInfo"'), 'kiemke.js vẫn await getInfo chặn luồng quét');
  assert.ok(kkSrc.includes('KK_DODANG_KEY'), 'kiemke.js thiếu lưu phiên dở dang');
  assert.ok(cx5Src.includes('function laQCBaoKhoaDoiChieuCX5_(') && cx5Src.includes('function moKhoaDoiChieuCX5ByB64('), 'cx5.js thiếu cơ chế tách Đồng bộ & Khóa đối chiếu');
  assert.ok(cx5Src.includes('Đã đồng bộ nhưng ĐANG LỆCH'), 'cx5.js thiếu cảnh báo lệch khi đã đồng bộ');
  assert.ok(cx5Src.includes('function laLuotDaDongBoCX5_('), 'cx5.js thiếu chặn sửa QC / thêm bao lượt đã đồng bộ');
  assert.ok(cx5Src.includes('function danhDauDaDongBoCX5TuPending_('), 'cx5.js thiếu đồng bộ ngược cờ daDongBo từ pending');
  assert.ok(cx1Src.includes('function danhDauDaGuiCX1TuPending_('), 'cx1.js thiếu đồng bộ ngược cờ daGui từ pending');
  assert.ok(btpSrc.includes('function danhDauDaGuiBTPTuPending_('), 'btp.js thiếu đồng bộ ngược cờ daGui từ pending');
});

// 14. Phase 2: Bảo mật, Android Native, CI Release, UX Popup/Back/TP
test('Phase 2 Security/Android/UX: MainActivity an toàn, allowBackup=false, CI Release, moXacNhanApp chống XSS, PTR & doiTenNhanVien đúng', () => {
  const javaSrc = fs.readFileSync(path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'ntv', 'quanlykho', 'MainActivity.java'), 'utf8');
  const manifestXml = fs.readFileSync(path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  const gradleSrc = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
  const ciSrc = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scSrc = fs.readFileSync(path.join(ROOT, 'scanner-core.js'), 'utf8');

  assert.ok(!javaSrc.includes('setWebContentsDebuggingEnabled(true)'), 'MainActivity không được bật cứng WebViewDebugging trên Release');
  assert.ok(javaSrc.includes('sanitizeFileName(') && javaSrc.includes('confirmExit()') && javaSrc.includes('cleanupOldSharedFiles('), 'MainActivity thiếu sanitizeFileName/confirmExit/cleanupOldSharedFiles');
  assert.ok(manifestXml.includes('android:allowBackup="false"'), 'AndroidManifest phải đặt allowBackup="false"');
  assert.ok(gradleSrc.includes('ANDROID_KEYSTORE_PATH'), 'build.gradle thiếu cấu hình signingConfigs.release');
  assert.ok(ciSrc.includes("'config.js'") && ciSrc.includes("'themes.css'") && ciSrc.includes('npm test') && ciSrc.includes('assembleRelease'), 'build-apk.yml thiếu trigger paths / npm test / assembleRelease');
  assert.ok(appSrc.includes('opts.allowHtml === true') && appSrc.includes('if (key === "app_api_token") return false'), 'app.js thiếu chặn XSS ở moXacNhanApp hoặc chặn khôi phục app_api_token');
  assert.ok(appSrc.includes('String(res).startsWith("ERR:")'), 'thucHienAutoBackup chưa bắt lỗi chuỗi ERR:');
  assert.ok(appSrc.includes('overlay-loading'), 'handlePopStateThoat chưa chặn nút Back khi đang loading API');
  assert.ok(!htmlSrc.includes('window.thongBao'), 'index.html vẫn gọi hàm chết window.thongBao');
  assert.ok(htmlSrc.includes('id="phien-dodang-card-tp"'), 'index.html thiếu thẻ phiên Thành Phẩm dở dang');
  assert.ok(scSrc.includes('window.renderLichSuTP'), 'scanner-core.js thiếu renderLichSuTP trong _notifyHistoryChanged');
});

// 15. Camera & QR Đợt 1 (v2.66): Pin/Nhiệt, 1-nhịp chống chóa, tỷ lệ dọc/ngang, Post-Scan 5 module, PerfProbe chuẩn
test('Camera & QR Đợt 1 (v2.66): không spin-wait rVFC, KeepScreenOn khi ngủ, chống chóa 1-nhịp, tỷ lệ dọc/ngang, Post-Scan & PerfProbe', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const scSrc = fs.readFileSync(path.join(ROOT, 'scanner-core.js'), 'utf8');
  const kkSrc = fs.readFileSync(path.join(ROOT, 'kiemke.js'), 'utf8');
  const qrSrc = fs.readFileSync(path.join(ROOT, 'quetqr.js'), 'utf8');
  const cx1Src = fs.readFileSync(path.join(ROOT, 'cx1.js'), 'utf8');

  // 1) app.js: helpers chuẩn, ngủ nhả KeepScreenOn, không spin-wait rVFC, EMA + Same-Tag, chống chóa 1-nhịp, cover offset
  assert.ok(appSrc.includes('function tinhKichThuocCanvasQuet_('), 'Thiếu tinhKichThuocCanvasQuet_ giữ tỷ lệ dọc/ngang');
  assert.ok(appSrc.includes('function kiemTraHoTroBarcodeDetectorQR_('), 'Thiếu kiểm tra BarcodeDetector.getSupportedFormats');
  assert.ok(appSrc.includes('function goListenerTuongTacCamera_('), 'Thiếu dọn listener tương tác camera');
  assert.ok(!appSrc.includes('waitFrame();'), 'Vẫn còn spin-wait waitFrame() trong rVFC');
  const sleepBlock = appSrc.slice(appSrc.indexOf('function choCameraNgu('), appSrc.indexOf('async function danhThucCamera('));
  assert.ok(sleepBlock.includes('setKeepScreenOn(false)'), 'choCameraNgu chưa nhả KeepScreenOn(false)');
  assert.ok(sleepBlock.includes('cameraGenMap[videoId]'), 'choCameraNgu chưa tăng cameraGenMap');
  assert.ok(appSrc.includes('let ranGlarePass = false;') && appSrc.includes('if (!ranGlarePass)'), 'Chưa tách chống chóa thành 1 detect()/nhịp');
  assert.ok(appSrc.includes('let emaDecodeMs = 0;') && appSrc.includes('sameRawStreak >= 2'), 'Thiếu EMA Thermal Guard hoặc Same-Tag Backoff');
  assert.ok(appSrc.includes("if (objectFit === 'cover')"), 'veKhungBoundingBoxQR chưa tính offset cho object-fit: cover');
  assert.ok(appSrc.includes("e.target.closest('button, input, a, .cam-hud-top-left"), 'Tap-to-Focus chưa chặn nổi bọt từ nút HUD');

  // Kiểm thử thực thi tinhKichThuocCanvasQuet_ với stream dọc 600x800 và ngang 800x600
  const dimFnMatch = appSrc.match(/function tinhKichThuocCanvasQuet_\([\s\S]*?\n\}/);
  assert.ok(dimFnMatch, 'Không trích xuất được tinhKichThuocCanvasQuet_');
  const dimSandbox = { Math };
  vm.runInNewContext(dimFnMatch[0], dimSandbox);
  const dimP = dimSandbox.tinhKichThuocCanvasQuet_(600, 800, 480);
  const dimL = dimSandbox.tinhKichThuocCanvasQuet_(800, 600, 480);
  assert.strictEqual(dimP.w, 360, 'Stream dọc 600x800 phải cho width 360');
  assert.strictEqual(dimP.h, 480, 'Stream dọc 600x800 phải cho height 480');
  assert.strictEqual(dimL.w, 480, 'Stream ngang 800x600 phải cho width 480');
  assert.strictEqual(dimL.h, 360, 'Stream ngang 800x600 phải cho height 360');

  // 2) Post-Scan sạch: không còn void overlay.offsetWidth, không rung kép, kiemke.js có anti-bounce + Set + debounce
  assert.ok(!scSrc.includes('void overlay.offsetWidth'), 'scanner-core.js vẫn còn forced reflow void overlay.offsetWidth');
  assert.ok(kkSrc.includes('kiemTraKhoaMa(mapKhoaKK') && kkSrc.includes('khoaCanhBaoTrung(mapKhoaKK'), 'kiemke.js thiếu anti-bounce kiemTraKhoaMa/khoaCanhBaoTrung');
  assert.ok(kkSrc.includes('tapMaDaQuetKK.has(id)') && kkSrc.includes('luuPhienDoDangKKDebounced_('), 'kiemke.js thiếu Set O(1) hoặc debounce localStorage');
  assert.ok(!qrSrc.includes('phatTiengBip();\n  if (typeof phatVibrateSuccess'), 'quetqr.js vẫn còn gọi rung kép sau phatTiengBip');
  assert.ok(!cx1Src.includes('phatTiengBip();\n  if (typeof phatVibrateSuccess'), 'cx1.js vẫn còn gọi rung kép sau phatTiengBip');

  // 3) PerfProbe: scanFps không bị chia loãng sau khi dừng camera + tách mẫu thường vs chống chóa
  let mockNow = 1000;
  const sStore = {};
  const probeSandbox = {
    window: {},
    document: { addEventListener: () => {} },
    sessionStorage: { getItem: k => sStore[k] || null, setItem: (k, v) => { sStore[k] = String(v); }, removeItem: k => { delete sStore[k]; } },
    performance: { now: () => mockNow },
    Date, Math, Object, Array, String, Number, JSON, Set, Map, isFinite
  };
  probeSandbox.window = probeSandbox;
  probeSandbox.globalThis = probeSandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'perf-probe.js'), 'utf8'), probeSandbox);
  probeSandbox.PerfProbe.setEnabled(true);
  probeSandbox.PerfProbe.recordCameraOpen('btp-reader', { openMs: 140, afMs: 12, decoder: 'BarcodeDetector', resolution: '600x800', frameRate: 15, focusMode: 'continuous' });
  for (let i = 1; i <= 10; i++) {
    mockNow += 100; // 10 frame trong 1.0 giây => 10 nhịp/s
    probeSandbox.PerfProbe.recordCameraDecode('btp-reader', i === 5 ? 50 : 30, i === 2, 'BarcodeDetector', { isGlare: i === 5 });
  }
  probeSandbox.PerfProbe.recordCameraStop('btp-reader');
  mockNow += 120000; // Chờ thêm 2 phút mới bấm Chạy DEEP -> scanFps PHẢI giữ nguyên 10 nhịp/s!
  const snap = probeSandbox.PerfProbe.getLiveCameraSnapshot();
  assert.strictEqual(snap.scanFps, 10, 'scanFps bị chia loãng sau khi dừng camera: ' + snap.scanFps);
  assert.strictEqual(snap.activeSec, 1, 'activeSec không đúng thời gian quét thật: ' + snap.activeSec);
  assert.strictEqual(snap.decodeNormal.count, 9, 'Tách mẫu giải mã thường chưa đúng');
  assert.strictEqual(snap.decodeGlare.count, 1, 'Tách mẫu chống chóa chưa đúng');
  assert.strictEqual(snap.firstReadMs, 200, 'firstReadMs chưa đo đúng từ lúc mở cam đến hit đầu tiên');
});

// 16. Virtual Keyboard (P0 + P1, v2.67): con trỏ/bôi đen, decimal vs integer, Detached DOM, ngữ cảnh popup, ABC + hệ thống
test('VirtualKeyboard (P0+P1, v2.67): caret/selection, integer chặn dấu chấm, Detached DOM, nút ngữ cảnh popup, ABC & modal sync', () => {
  const vkSrc = fs.readFileSync(path.join(ROOT, 'virtual-keyboard.js'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // 1) Kiểm tra tách module & dọn sạch code cũ/dead code khỏi cx5.js
  assert.ok(!cx5Src.includes('CX5_BP_QC_MAP'), 'cx5.js vẫn còn dead code CX5_BP_QC_MAP');
  assert.ok(!cx5Src.includes('function themBanPhimCX5('), 'cx5.js chưa gỡ bàn phím nhúng cũ');
  assert.ok(cx5Src.includes('function chonQCActiveTrongCX5_('), 'cx5.js thiếu helper chonQCActiveTrongCX5_');
  assert.ok(appSrc.includes('cx5-overlay-luot'), 'app.js chưa sửa ID cx5-overlay-luot trong handlePopStateThoat');
  const dongSuaBlock = cx5Src.slice(cx5Src.indexOf('function dongSuaLuotCX5('), cx5Src.indexOf('function dongSuaLuotCX5(') + 250);
  const dongDcBlock = cx5Src.slice(cx5Src.indexOf('function dongDcChiTietCX5('), cx5Src.indexOf('function dongDcChiTietCX5(') + 200);
  const moXnBlock = cx5Src.slice(cx5Src.indexOf('function moXacNhanCX5('), cx5Src.indexOf('function moXacNhanCX5(') + 200);
  assert.ok(dongSuaBlock.includes('dongBanPhimCX5'), 'dongSuaLuotCX5 chưa đóng bàn phím');
  assert.ok(dongDcBlock.includes('dongBanPhimCX5'), 'dongDcChiTietCX5 chưa đóng bàn phím');
  assert.ok(moXnBlock.includes('dongBanPhimCX5'), 'moXacNhanCX5 chưa đóng bàn phím');
  assert.ok(htmlSrc.includes('data-vk="integer"') && htmlSrc.includes('data-vk="decimal"') && htmlSrc.includes('data-vk="qc"') && htmlSrc.includes('data-vk-keep'), 'index.html thiếu khai báo data-vk hoặc data-vk-keep');

  // 2) Kiểm thử thực thi VM cho lõi nhập liệu con trỏ / bôi đen / integer / decimal / detached DOM / ngữ cảnh popup
  function makeMockInput(id, attrs, inOverlay) {
    let val = '';
    let selStart = 0;
    let selEnd = 0;
    let inputEvents = 0;
    const cls = new Set();
    const el = {
      tagName: 'INPUT',
      id,
      isConnected: true,
      disabled: false,
      readOnly: false,
      dataset: {},
      _attrs: Object.assign({}, attrs),
      classList: {
        add: c => cls.add(c),
        remove: c => cls.delete(c),
        contains: c => cls.has(c),
        toggle: (c, f) => (f ? cls.add(c) : cls.delete(c))
      },
      getAttribute: k => (k in el._attrs ? el._attrs[k] : null),
      setAttribute: (k, v) => { el._attrs[k] = String(v); },
      get value() { return val; },
      set value(v) { val = String(v); },
      get selectionStart() { return selStart; },
      set selectionStart(n) { selStart = n; },
      get selectionEnd() { return selEnd; },
      set selectionEnd(n) { selEnd = n; },
      setSelectionRange: (s, e) => { selStart = s; selEnd = e; },
      focus: () => {},
      blur: () => {},
      closest: sel => (inOverlay && sel === '.overlay' ? { classList: { contains: () => true } } : null),
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: (ev) => { if (ev && ev.type === 'input') inputEvents++; return true; },
      getInputEventCount: () => inputEvents
    };
    return el;
  }

  const fakeEls = {};
  const makePanelStub = () => ({
    id: '', className: '', style: {},
    classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
    setAttribute: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    offsetHeight: 260
  });
  const vkSandbox = {
    window: {},
    document: {
      readyState: 'complete',
      visibilityState: 'visible',
      body: { style: {}, offsetHeight: 0, appendChild: () => {} },
      getElementById: id => fakeEls[id] || null,
      createElement: () => makePanelStub(),
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    Event: function (type) { this.type = type; },
    KeyboardEvent: function (type, opts) { this.type = type; this.key = opts && opts.key; },
    setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, Object, Array, String, Number, Set, Map, RegExp, parseInt, isNaN
  };
  vkSandbox.window = vkSandbox;
  vkSandbox.globalThis = vkSandbox;
  vm.runInNewContext(vkSrc, vkSandbox);

  const vk = vkSandbox.VirtualKeyboard;
  assert.ok(vk, 'Thiếu window.VirtualKeyboard');

  // a) Chèn giữa chuỗi + giữ vị trí con trỏ + bôi đen thay thế + xóa lùi tại con trỏ (decimal)
  const kgEl = makeMockInput('cx5-kg', { 'data-vk': 'decimal', 'data-vk-next': 'qc' }, false);
  fakeEls['cx5-kg'] = kgEl;
  vk.open(kgEl);
  // Gõ "." khi rỗng -> "0."
  assert.strictEqual(vk.insertText('.'), true);
  assert.strictEqual(kgEl.value, '0.');
  assert.strictEqual(kgEl.selectionStart, 2);
  // Chặn dấu "." thứ 2
  assert.strictEqual(vk.insertText('.'), false);
  assert.strictEqual(kgEl.value, '0.');
  // Chèn giữa chuỗi: "545" tại vị trí 2 gõ "." -> "54.5" và con trỏ = 3
  kgEl.value = '545';
  kgEl.setSelectionRange(2, 2);
  assert.strictEqual(vk.insertText('.'), true);
  assert.strictEqual(kgEl.value, '54.5');
  assert.strictEqual(kgEl.selectionStart, 3);
  // Bôi đen thay thế: "548.5" chọn [2, 3] ("8"), gõ "2" -> "542.5", con trỏ = 3
  kgEl.value = '548.5';
  kgEl.setSelectionRange(2, 3);
  assert.strictEqual(vk.insertText('2'), true);
  assert.strictEqual(kgEl.value, '542.5');
  assert.strictEqual(kgEl.selectionStart, 3);
  // Xóa lùi tại con trỏ (vị trí 2 trong "54.5" -> "5.5", con trỏ = 1)
  kgEl.value = '54.5';
  kgEl.setSelectionRange(2, 2);
  assert.strictEqual(vk.deleteBackward(), true);
  assert.strictEqual(kgEl.value, '5.5');
  assert.strictEqual(kgEl.selectionStart, 1);
  // Xóa vùng bôi đen ("548.5" chọn [1, 3] -> "5.5", con trỏ = 1)
  kgEl.value = '548.5';
  kgEl.setSelectionRange(1, 3);
  assert.strictEqual(vk.deleteBackward(), true);
  assert.strictEqual(kgEl.value, '5.5');
  assert.strictEqual(kgEl.selectionStart, 1);
  assert.ok(kgEl.getInputEventCount() >= 5, 'Phải phát chuẩn Event("input") sau mỗi thay đổi');

  // b) Chế độ integer (Số Bao): chặn hoàn toàn dấu ".", hỗ trợ +1
  const baoEl = makeMockInput('cx5-bao', { 'data-vk': 'integer', 'data-vk-next': '#cx5-kg' }, false);
  baoEl.value = '1';
  baoEl.setSelectionRange(0, 1); // Bôi đen "1"
  vk.open(baoEl);
  assert.strictEqual(vk.insertText('.'), false, 'Ô integer không được cho nhập dấu chấm');
  assert.strictEqual(vk.insertText('5'), true);
  assert.strictEqual(baoEl.value, '5', 'Bôi đen "1" rồi gõ "5" phải thành "5" chứ không phải "15"');
  assert.strictEqual(vk.incrementInteger(1), true);
  assert.strictEqual(baoEl.value, '6');

  // c) Ngữ cảnh nút Next trong popup: không bao giờ chuyển sang QC nền
  const popupKg = makeMockInput('cx5-dcc-add-sx', { 'data-vk': 'decimal', 'data-vk-next': 'close' }, true);
  fakeEls['cx5-dcc-add-sx'] = popupKg;
  assert.strictEqual(vk.resolveNextSpec(popupKg, 'decimal').type, 'close');
  assert.strictEqual(vk.resolveNextSpec(baoEl, 'integer').targetId, 'cx5-kg');

  // d) Bảo vệ Detached DOM: popup re-render tạo thẻ mới cùng ID -> tự gắn lại và gõ tiếp bình thường
  vk.open(popupKg);
  popupKg.isConnected = false; // Thẻ cũ bị innerHTML xóa mất
  const freshPopupKg = makeMockInput('cx5-dcc-add-sx', { 'data-vk': 'decimal', 'data-vk-next': 'close' }, true);
  fakeEls['cx5-dcc-add-sx'] = freshPopupKg;
  assert.strictEqual(vk.insertText('9'), true);
  assert.strictEqual(freshPopupKg.value, '9', 'Phải tự gắn lại vào ô mới sau khi popup re-render');
});

// 17. Virtual Keyboard P2: 1 Tay Trái/Phải, Height Cache zero-reflow, CSS containment, Responsive & 9 Themes
test('Virtual Keyboard P2: 1 Tay Trái/Phải, cache chiều cao panel, CSS containment & đồng bộ 9 theme', () => {
  const vkSrc = fs.readFileSync(path.join(ROOT, 'virtual-keyboard.js'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const themesCss = fs.readFileSync(path.join(ROOT, 'themes.css'), 'utf8');

  // a) Kiểm tra CSS P2 trong style.css & themes.css
  assert.ok(styleCss.includes('contain: layout style;'), 'Thiếu CSS containment trên .cx5-bp-panel');
  assert.ok(styleCss.includes('.cx5-bp-panel.one-handed.one-hand-left'), 'Thiếu CSS chế độ 1 tay trái');
  assert.ok(styleCss.includes('.cx5-bp-flip-btn'), 'Thiếu CSS nút đổi bên 1 tay');
  assert.ok(styleCss.includes('@media (max-height: 660px)'), 'Thiếu responsive cho màn hình thấp <= 660px');
  assert.ok(styleCss.includes('@media (prefers-reduced-motion: reduce)'), 'Thiếu guard prefers-reduced-motion cho bàn phím');
  for (const skin of ['pa5', 'pa7', 'pa8', 'pa9', 'pa10', 'pa11', 'pa12']) {
    assert.ok(
      themesCss.includes(`html[data-theme="light"][data-skin="${skin}"] .cx5-bp-`),
      `Thiếu đồng bộ bàn phím ảo cho skin ${skin}`
    );
  }
  assert.ok(themesCss.includes('body.cam-active .cx5-bp-panel'), 'PA8 thiếu tắt backdrop-filter bàn phím khi bật camera');

  // b) Kiểm tra logic JS P2 trong VM sandbox (1 tay trái/phải + localStorage + height cache)
  const store = { cx5_bp_onehand: '1', cx5_bp_onehand_side: 'left' };
  const resizeListeners = [];
  let offsetReadCount = 0;
  let mockPanelHeight = 278;
  const createdPanels = [];

  function makeClassList() {
    const set = new Set();
    return {
      add: c => set.add(c),
      remove: c => set.delete(c),
      contains: c => set.has(c),
      toggle: (c, force) => {
        if (typeof force === 'boolean') {
          if (force) set.add(c); else set.delete(c);
          return force;
        }
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
    };
  }

  function makeP2PanelStub() {
    const flipBtn = {
      innerHTML: '',
      attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; }
    };
    const p = {
      id: '',
      innerHTML: '',
      style: {},
      classList: makeClassList(),
      get offsetHeight() { offsetReadCount++; return mockPanelHeight; },
      setAttribute() {},
      addEventListener() {},
      querySelector(sel) {
        if (sel === '.cx5-bp-flip-btn') return flipBtn;
        return { style: {}, textContent: '', setAttribute() {}, classList: makeClassList() };
      },
      querySelectorAll() { return []; },
      _flipBtn: flipBtn
    };
    createdPanels.push(p);
    return p;
  }

  const bodyStub = { style: { paddingBottom: '' }, offsetHeight: 0, appendChild: () => {} };
  const sb = {
    window: {},
    innerHeight: 740,
    document: {
      readyState: 'complete',
      visibilityState: 'visible',
      body: bodyStub,
      getElementById: () => null,
      createElement: () => makeP2PanelStub(),
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: (ev, fn) => { if (ev === 'resize') resizeListeners.push(fn); },
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    Event: function (t) { this.type = t; },
    KeyboardEvent: function (t, o) { this.type = t; this.key = o && o.key; },
    setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, Object, Array, String, Number, Set, Map, RegExp, parseInt, isNaN
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(vkSrc, sb);

  const vk = sb.VirtualKeyboard;
  // Khôi phục 1 tay + phía trái từ localStorage
  assert.strictEqual(vk.getOneHandSide(), 'left', 'Phải khôi phục phía trái từ localStorage');
  assert.strictEqual(createdPanels[0].classList.contains('one-handed'), true);
  assert.strictEqual(createdPanels[0].classList.contains('one-hand-left'), true);
  assert.ok(createdPanels[0]._flipBtn.innerHTML.includes('ti-arrow-bar-to-right'), 'Đang bên trái phải hiện mũi tên đẩy sang phải');

  // Lật sang phải & lưu localStorage
  vk.flipOneHandSide();
  assert.strictEqual(vk.getOneHandSide(), 'right');
  assert.strictEqual(store.cx5_bp_onehand_side, 'right');
  assert.strictEqual(createdPanels[0].classList.contains('one-hand-left'), false);
  assert.ok(createdPanels[0]._flipBtn.innerHTML.includes('ti-arrow-bar-to-left'), 'Đang bên phải phải hiện mũi tên đẩy sang trái');

  // Cache chiều cao panel: đo 1 lần rồi tái sử dụng, xóa cache khi resize
  const el = {
    id: 'cx5-kg',
    tagName: 'INPUT',
    value: '',
    isConnected: true,
    disabled: false,
    readOnly: false,
    dataset: {},
    classList: makeClassList(),
    getAttribute: k => (k === 'data-vk' ? 'decimal' : null),
    setAttribute() {},
    closest: () => null,
    dispatchEvent() {},
    blur() {}
  };
  offsetReadCount = 0;
  vk.open(el);
  assert.strictEqual(offsetReadCount, 1, 'Lần mở đầu chỉ đọc offsetHeight 1 lần');
  assert.strictEqual(bodyStub.style.paddingBottom, '278px');
  assert.strictEqual(vk.getPanelHeightCache().num, 278);

  // Đóng rồi mở lại: dùng cache, KHÔNG đo lại offsetHeight (0 reflow)
  vk.close({ skipBlur: true });
  vk.open(el);
  assert.strictEqual(offsetReadCount, 1, 'Mở lại cùng layout phải dùng cache, không đọc offsetHeight lần 2');

  // Resize cửa sổ -> tự xóa cache & đo lại kích thước mới
  mockPanelHeight = 244;
  resizeListeners.forEach(fn => fn());
  assert.strictEqual(offsetReadCount, 2, 'Sau resize phải xóa cache và đo lại chiều cao mới');
  assert.strictEqual(bodyStub.style.paddingBottom, '244px');
  assert.strictEqual(vk.getPanelHeightCache().num, 244);
  vk.close({ skipBlur: true });
});

// 18. Trang Tổng kg pallet CX5 (v2.69/v2.77): bỏ dòng chết, bảo vệ pallet đủ 10, nút làm mới & sync thông minh, cache 30s
test('Tổng kg pallet CX5 (v2.69/v2.77): bỏ dòng chết, bảo vệ pallet đủ 10, nút làm mới & sync thông minh, cache 30s', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

  // a) HTML giữ nút Làm mới, bỏ nút Tổng kết ở header, giữ bảng #cx5-box-tongket
  assert.ok(htmlSrc.includes('id="cx5-pl-refresh-btn"'), 'Thiếu nút làm mới ứng viên ngày cũ');
  assert.ok(!htmlSrc.includes('cuonXuongTongKetCX5()'), 'Phải bỏ nút Tổng kết ở góc phải tiêu đề');
  assert.ok(!htmlSrc.includes('id="cx5-tongkg-summary"') && !htmlSrc.includes('id="cx5-tongkg-filters"'), 'Phải bỏ dải KPI và hàng chip lọc gây rối đầu trang');
  assert.ok(htmlSrc.includes('id="cx5-box-tongket"'), 'Thiếu #cx5-box-tongket cho Bảng Tổng kết');

  // b) P0: Bỏ dòng chết "Không có ngày cũ", không hiện ứng viên ghép trên pallet đã đủ >=10 bao, có nút Thử lại, nút sync thông minh
  assert.ok(!cx5Src.includes("'Không có ngày cũ'") && !cx5Src.includes('"Không có ngày cũ"'), 'Vẫn còn dòng chết Không có ngày cũ trên thẻ pallet');
  assert.ok(cx5Src.includes('const hasOld = !daDuGoc && Array.isArray(d.cu) && d.cu.length > 0;'), 'Thiếu khóa chống hiển thị ứng viên ghép trên pallet đã đủ 10 bao');
  assert.ok(cx5Src.includes('taiLaiUngVienGhepCX5(true)'), 'Thiếu nút Thử lại khi mất mạng tải ngày cũ');
  assert.ok(cx5Src.includes('function capNhatNutDongBoGhepCX5()'), 'Thiếu hàm cập nhật thông minh nút Đồng bộ LSC5');
  assert.ok(cx5Src.includes("btnGhep.classList.add(\"is-done\")"), 'Thiếu trạng thái is-done khi đã đồng bộ sạch LSC5');

  // c) Thẻ mở rộng xem lưới bao hôm nay & CSS .cx5-pl-* sạch gọn không progress bar
  assert.ok(cx5Src.includes('function toggleChiTietPalletTongKgCX5('), 'Thiếu hàm xổ lưới bao chi tiết trên thẻ pallet');
  assert.ok(cx5Src.includes('function renderLuoiBaoPalletChiDocCX5_('), 'Thiếu lưới 2 cột chỉ đọc cho thẻ pallet');
  assert.ok(cssSrc.includes('.cx5-pl-card') && cssSrc.includes('.cx5-pl-cand-row') && !cssSrc.includes('.cx5-pl-bar-fill'), 'CSS .cx5-pl-* phải gọn sạch và bỏ progress bar');

  // d) P2: Cache nhẹ ứng viên ngày cũ 30s & tự hủy cache sau đồng bộ/ẩn ứng viên
  assert.ok(cx5Src.includes('UNG_VIEN_CACHE_TTL_MS = 30000'), 'Thiếu hằng số TTL cache 30s');
  assert.ok(cx5Src.includes('function xoaCacheUngVienCX5_('), 'Thiếu hàm hủy cache ứng viên');

  // e) Kiểm chứng hàm formatBagPreviewCX5_ trong VM cho 1..10 bao
  const fnMatch = cx5Src.match(/function formatBagPreviewCX5_\(rows\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnMatch, 'Không tìm thấy formatBagPreviewCX5_');
  const sb = { Array, Number, Math };
  vm.runInNewContext(fnMatch[0], sb);
  const mk = arr => arr.map(k => ({ kg: k }));
  assert.strictEqual(sb.formatBagPreviewCX5_(mk([67.1])), '67.1');
  assert.strictEqual(sb.formatBagPreviewCX5_(mk([67.1, 66.7])), '67.1-66.7');
  assert.strictEqual(sb.formatBagPreviewCX5_(mk([60.2, 61, 64.1])), '60.2-64.1');
  assert.strictEqual(sb.formatBagPreviewCX5_(mk([51.5, 50, 49, 49.3, 48, 47])), '51.5-49.3');
  assert.strictEqual(sb.formatBagPreviewCX5_(mk([67.4, 68, 69, 70, 70.6, 71, 72, 73])), '67.4-70.6');
  assert.strictEqual(sb.formatBagPreviewCX5_(mk([50, 51, 52, 53, 54, 55.5, 56, 57, 58, 59])), '50.0-55.5');
});

// 19. Tổng kg pallet (v2.70/v2.77): Preload khi vào CX5, GAS đính sẵn nguon/preview, box thả xuống chi tiết bao ngày cũ 0ms
test('Tổng kg pallet (v2.70/v2.77): Preload khi vào CX5, GAS đính sẵn nguon/preview & box thả xuống chi tiết bao 0ms', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const gasLsc5 = fs.readFileSync(path.join(ROOT, 'appscript_cx5', '02_LSC5.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

  // a) Backend GAS: đọc sẵn kgList trong docCacKhoiLSC5_, hỗ trợ all:true (_allMode), đính sẵn preview + nguon
  assert.ok(gasLsc5.includes('kgList: kgRowVals.slice()'), 'docCacKhoiLSC5_ chưa thu thập sẵn kgList từng bao');
  assert.ok(gasLsc5.includes('result._allMode = true;'), 'layUngVienGhepCX5 thiếu cờ _allMode để frontend nhận biết GAS mới');
  assert.ok(gasLsc5.includes('item.preview = taoPreviewKgLSC5_(previewSrc);') && gasLsc5.includes('item.nguon = nguon;'), 'Thiếu đính sẵn preview và nguon trên ứng viên ngày cũ');

  // b) Frontend Preload khi vào CX5 & tái sử dụng promise
  assert.ok(appSrc.includes('if (id === "chiX5" && typeof preloadUngVienNgayCuCX5 === "function")'), 'app.js chưa gọi preloadUngVienNgayCuCX5 khi mở tab chiX5');
  assert.ok(cx5Src.includes('function preloadUngVienNgayCuCX5('), 'cx5.js thiếu hàm preloadUngVienNgayCuCX5');
  assert.ok(cx5Src.includes('UNG_VIEN_PRELOAD_LS_KEY'), 'Thiếu lưu preload cache vào localStorage');

  // c) Box thả xuống chi tiết từng bao ngày cũ 0ms ngay dưới dòng (không chờ popup)
  assert.ok(cx5Src.includes('function toggleChiTietNgayCuCX5('), 'Thiếu hàm xem chi tiết từng bao ngày cũ inline 0ms');
  assert.ok(cx5Src.includes('function renderChiTietNgayCuInlineCX5_('), 'Thiếu renderer chi tiết bao ngày cũ inline');
  assert.ok(cssSrc.includes('.cx5-pl-src-btn') && cssSrc.includes('.cx5-pl-cand-detail') && cssSrc.includes('.cx5-pl-kg-chip'), 'Thiếu CSS nút kg ngày cũ & box thả xuống chi tiết bao');

  // d) Kiểm chứng hàm taoPreviewKgLSC5_ ở backend GAS khớp 100% với frontend
  const gasFn = gasLsc5.match(/function taoPreviewKgLSC5_\(kgList\)\s*\{[\s\S]*?\n\}/);
  assert.ok(gasFn, 'Thiếu hàm taoPreviewKgLSC5_ trong 02_LSC5.js');
  const sb = { Number, Math };
  vm.runInNewContext(gasFn[0], sb);
  assert.strictEqual(sb.taoPreviewKgLSC5_([54.1, 54.3]), '54.1-54.3');
  assert.strictEqual(sb.taoPreviewKgLSC5_([50.8, 51.2, 49.6, 50.5]), '50.8-49.6');
  assert.strictEqual(sb.taoPreviewKgLSC5_([51.9, 51.4, 52.1, 51.6, 52.0, 51.7, 51.8, 51.6]), '51.9-52.0');
});

// 20. Sửa 3 lỗi CX5 Xuất (v2.71): Thứ tự lượt liên tục + đồng bộ Chi tiết/Tổng hợp, Phóng to toàn màn hình không bị che, Xóa nhanh tồn 0ms + gom batch
test('CX5 Xuất (v2.71): lượt liên tục không nhảy cóc, Tổng hợp cùng chiều mới nhất, Phóng to z-index>pill mạng, Xóa tồn 0ms batch', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

  // 1) Thứ tự lượt: chonQCX5 KHÔNG pre-increment luotDemCX5; Chi tiết sort & đánh STT liên tục; Tổng hợp sort theo lastLuot giảm dần
  const chonFn = cx5Src.match(/function chonQCX5\(item\)\s*\{[\s\S]*?\n\}/);
  assert.ok(chonFn, 'Không tìm thấy chonQCX5');
  assert.ok(!chonFn[0].includes('luotDemCX5 += 1'), 'chonQCX5 không được tăng luotDemCX5 sớm gây nhảy cóc số lượt khi Xuất');
  assert.ok(cx5Src.includes('const sttHienThi = thuTuLuot.length - idx;'), 'Bảng Chi tiết thiếu STT lượt liên tục không lủng lỗ');
  assert.ok(cx5Src.includes('gom[b].lastLuot || 0') && cx5Src.includes('gom[a].lastLuot || 0'), 'Bảng Tổng hợp thiếu sắp xếp cùng chiều mới nhất với Chi tiết');

  // 2) Phóng to toàn màn hình không bị che: topbar riêng + safe-area + z-index 100050 > .mang-status (99998) + nút xoay ngang tùy chọn
  assert.ok(htmlSrc.includes('class="cx5-xoay-topbar"') && htmlSrc.includes('onclick="toggleXoayNgangCX5()"'), 'Overlay phóng to thiếu topbar cố định hoặc nút Xoay ngang');
  assert.ok(cssSrc.includes('z-index: 100050;'), '.cx5-xoay-overlay phải có z-index > 99998 để không bị pill mạng che nút Đóng');
  assert.ok(cssSrc.includes('.cx5-xoay-overlay.is-landscape .cx5-xoay-rotor'), 'Thiếu chế độ xoay ngang tùy chọn an toàn dưới topbar');
  assert.ok(cx5Src.includes('function toggleXoayNgangCX5()'), 'Thiếu hàm toggleXoayNgangCX5');

  // 3) Xóa số lượng tồn nhanh 0ms + gom batch 1 lần gọi + nút Xóa hết + batch pendingMarks
  assert.ok(cx5Src.includes('const quickMarkBufferCX5 ='), 'Thiếu bộ đệm gom batch quickMarkBufferCX5');
  assert.ok(cx5Src.includes('function flushQuickMarksCX5_()') || cx5Src.includes('async function flushQuickMarksCX5_()'), 'Thiếu hàm flushQuickMarksCX5_');
  assert.ok(cx5Src.includes('function xoaTatCaTonKgQCCX5()'), 'Thiếu nút/hàm Xóa hết tồn theo quy cách');
  assert.ok(cx5Src.includes('const pureMarkGroups = new Map();'), 'dongBoOfflineCX5 chưa gom batch pendingMarks thành 1 lần gọi API');

  // 4) Phiên dở dang Trang Chủ hiện rõ loại Chỉ X5 (Nhập SX / Xuất SX / ...) và chế độ Chỉ X1
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(appSrc.includes('tenLoaiX5') && appSrc.includes('tk-badge-xuat'), 'Thẻ phiên Chỉ X5 dở dang trên Trang Chủ chưa hiện tên loại');
  assert.ok(cx5Src.includes('window.layNhanLoaiCX5 = layNhanLoaiCX5;'), 'cx5.js chưa export window.layNhanLoaiCX5');
});

// 21. Đồng bộ số Đợt BTP (và QR/CX1/TP) giữa góc camera, Nhật ký log & Trang Kết quả (v2.73)
test('BTP & Camera Modules (v2.73): đồng bộ Đợt góc camera khi xóa log & Quét tiếp (lazy increment + chuẩn hóa 1..N)', () => {
  const btpSrc = fs.readFileSync(path.join(ROOT, 'btp.js'), 'utf8');
  const qrSrc = fs.readFileSync(path.join(ROOT, 'quetqr.js'), 'utf8');
  const cx1Src = fs.readFileSync(path.join(ROOT, 'cx1.js'), 'utf8');
  const tpSrc = fs.readFileSync(path.join(ROOT, 'tp.js'), 'utf8');

  // a) BTP có hàm chuẩn hóa đợt, lazy increment choDotMoiBTP, và cập nhật #btp-status bất kể dangQuetBTP true/false
  assert.ok(btpSrc.includes('function capNhatStatusDotBTP_()'), 'btp.js thiếu capNhatStatusDotBTP_');
  assert.ok(btpSrc.includes('function chuanHoaVaDongBoDotBTP_('), 'btp.js thiếu chuanHoaVaDongBoDotBTP_');
  assert.ok(btpSrc.includes('let choDotMoiBTP = false;'), 'btp.js thiếu cờ lazy increment choDotMoiBTP');
  assert.ok(!btpSrc.includes('if (statusEl && !dangQuetBTP)'), 'btp.js vẫn chặn cập nhật #btp-status khi camera đang bật');

  // b) QR / CX1 / TP đều cập nhật status góc camera ngay khi xóa nhóm/mã ở Live Log
  assert.ok(!qrSrc.includes('if (statusEl && !dangQuetQR)'), 'quetqr.js vẫn chặn cập nhật #qr-status khi đang quét');
  assert.ok(!cx1Src.includes('if (statusEl && !dangQuetCX1)'), 'cx1.js vẫn chặn cập nhật #cx1-status khi đang quét');
  assert.ok(tpSrc.includes('const statusTpEl = document.getElementById("tp-status");'), 'tp.js thiếu cập nhật #tp-status khi xóa');

  // c) Kiểm chứng VM thực thi chuanHoaVaDongBoDotBTP_: xóa đợt giữa -> nén 1..N, đồng bộ #btp-status kể cả khi dangQuetBTP=true
  const statusStub = { innerHTML: '' };
  const helperCode = btpSrc.slice(btpSrc.indexOf('let demSoDotBTP = 0;'), btpSrc.indexOf('function capNhatStatusDotBTP_()') + 2400)
    .match(/let demSoDotBTP = 0;[\s\S]*?function chuanHoaVaDongBoDotBTP_\([\s\S]*?\n\}/);
  assert.ok(helperCode, 'Không trích xuất được hàm chuanHoaVaDongBoDotBTP_');
  const sb = {
    phienBTP: [{ dotQuet: 1 }, { dotQuet: 3 }, { dotQuet: 5 }],
    dangQuetBTP: true,
    window: { expandedBTPGroups: new Set(['3_EM_100']), expandedKQBTP: new Set() },
    document: { getElementById: id => (id === 'btp-status' ? statusStub : null) },
    Array, Set, Map, Math, String, parseInt
  };
  const out = vm.runInNewContext(helperCode[0] + '; chuanHoaVaDongBoDotBTP_(4); ({ demSoDotBTP, choDotMoiBTP });', sb);
  assert.strictEqual(sb.phienBTP[0].dotQuet, 1);
  assert.strictEqual(sb.phienBTP[1].dotQuet, 2, 'Đợt 3 phải nén thành Đợt 2');
  assert.strictEqual(sb.phienBTP[2].dotQuet, 3, 'Đợt 5 phải nén thành Đợt 3');
  assert.strictEqual(out.demSoDotBTP, 3, 'demSoDotBTP phải khớp số đợt thực tế = 3');
  assert.strictEqual(out.choDotMoiBTP, true, 'Khi mất trọn 1 đợt phải bật choDotMoiBTP để mã quét tiếp theo mở đợt mới');
  assert.ok(statusStub.innerHTML.includes('Đợt 3') && !statusStub.innerHTML.includes('paused'), '#btp-status phải cập nhật Đợt 3 ngay cả khi camera đang bật');
  assert.strictEqual(sb.window.expandedBTPGroups.has('2_EM_100'), true, 'Phải ánh xạ lại key accordion đã mở theo số đợt mới');
});

// 22. CX5 Nhập SX: có nút Đổi loại / Mới để quay về form chọn loại mà không phải thoát app (v2.74)
test('CX5 Nhập SX (v2.74): có nút Đổi loại / Mới gọi quayVeFormCX5 và ẩn các màn hình con sạch sẽ', () => {
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');

  const nhapSxBlock = htmlSrc.match(/<div class="kq-actions" id="cx5-actions-nhapsx">[\s\S]*?<\/div>/);
  assert.ok(nhapSxBlock, 'Không tìm thấy vùng thao tác #cx5-actions-nhapsx');
  assert.ok(
    nhapSxBlock[0].includes('onclick="quayVeFormCX5()"') && nhapSxBlock[0].includes('Đổi loại'),
    'Vùng #cx5-actions-nhapsx thiếu nút Đổi loại gọi quayVeFormCX5()'
  );

  const fnMatch = cx5Src.match(/function quayVeFormCX5\(\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnMatch, 'Không tìm thấy hàm quayVeFormCX5() trong cx5.js');

  const els = {
    'cx5-loai-list': { style: { display: 'block' } },
    'cx5-nhap': { style: { display: 'block' } },
    'cx5-doichieu': { style: { display: 'block' } },
    'cx5-tongkg': { style: { display: 'block' } },
    'cx5-form': { style: { display: 'none' } }
  };
  let closedQc = false, closedKg = false, closedBp = false, scrolled = false;
  const sb = {
    closeDropdownCX5: () => { closedQc = true; },
    closeDropdownKgCX5: () => { closedKg = true; },
    dongBanPhimCX5: () => { closedBp = true; },
    document: { getElementById: id => els[id] || null },
    window: { scrollTo: () => { scrolled = true; } }
  };
  vm.runInNewContext(fnMatch[0] + '; quayVeFormCX5();', sb);
  assert.strictEqual(els['cx5-form'].style.display, 'block', 'quayVeFormCX5 phải hiện lại #cx5-form');
  assert.strictEqual(els['cx5-nhap'].style.display, 'none', 'quayVeFormCX5 phải ẩn #cx5-nhap');
  assert.strictEqual(els['cx5-doichieu'].style.display, 'none', 'quayVeFormCX5 phải ẩn #cx5-doichieu');
  assert.strictEqual(els['cx5-tongkg'].style.display, 'none', 'quayVeFormCX5 phải ẩn #cx5-tongkg');
  assert.strictEqual(els['cx5-loai-list'].style.display, 'none', 'quayVeFormCX5 phải đóng #cx5-loai-list');
  assert.ok(closedQc && closedKg && closedBp && scrolled, 'quayVeFormCX5 phải đóng dropdown, bàn phím ảo và cuộn lên đầu');
});

// 23. Bàn phím ảo (v2.75): Enter rõ trên PA9/PA12 (không mất chữ trắng/trắng), đổi vị trí 0 và ., chống bấm xuyên xuống .bottom-nav
test('Virtual Keyboard (v2.75): Enter nổi bật ở PA9/PA12, đổi vị trí 0/. ở bàn phím kg, chặn bấm xuyên .bottom-nav', () => {
  const vkSrc = fs.readFileSync(path.join(ROOT, 'virtual-keyboard.js'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const themesCss = fs.readFileSync(path.join(ROOT, 'themes.css'), 'utf8');

  // 1) PA9 & PA12 có rule riêng cho Enter (nền tương phản + chữ trắng) và rule nền trắng không đè .cx5-bp-key-enter
  assert.ok(
    themesCss.includes('html[data-theme="light"][data-skin="pa9"] .cx5-bp-key-enter') &&
    themesCss.includes('background: #d9480f;'),
    'PA9 thiếu màu nền cam nổi bật cho nút Enter'
  );
  assert.ok(
    themesCss.includes('html[data-theme="light"][data-skin="pa12"] .cx5-bp-key-enter') &&
    themesCss.includes('background: #0077b6;'),
    'PA12 thiếu màu nền xanh đậm nổi bật cho nút Enter'
  );
  assert.ok(
    !themesCss.includes('html[data-theme="light"][data-skin="pa9"] .cx5-bp-key,\r\n') &&
    !themesCss.includes('html[data-theme="light"][data-skin="pa9"] .cx5-bp-key,\n'),
    'PA9 không được ghi đè nền trắng trực tiếp lên mọi .cx5-bp-key làm mất nút Enter'
  );

  // 2) Vị trí phím 0 đứng trước dấu . trên bàn phím số kg
  const idxZero = vkSrc.indexOf('cx5-bp-key-zero-kg" data-action="so" data-val="0">0</div>');
  const idxDot = vkSrc.indexOf('data-slot="aux" data-action="so" data-val=".">.</div>');
  assert.ok(idxZero > 0 && idxDot > 0 && idxZero < idxDot, 'Trên bàn phím số kg, phím 0 phải đứng trước phím .');

  // 3) CSS khóa .bottom-nav khi bàn phím mở hoặc trong pha chống ghost-click + swap tức thì không hở khe
  assert.ok(
    styleCss.includes('body.vk-open .bottom-nav') &&
    styleCss.includes('body.vk-shield .bottom-nav') &&
    styleCss.includes('pointer-events: none !important;'),
    'style.css thiếu khóa pointer-events trên .bottom-nav khi mở/đóng bàn phím ảo'
  );
  assert.ok(styleCss.includes('.cx5-bp-panel.vk-instant'), 'style.css thiếu .vk-instant chống hở khe khi đổi panel');

  // 4) Kiểm chứng VM thực thi: bấm Enter đổi panel -> chặn touchend synthetic click & chặn capture click vào .bottom-nav
  function mkClassList() {
    const set = new Set();
    return {
      add: c => set.add(c),
      remove: c => set.delete(c),
      contains: c => set.has(c),
      toggle: (c, f) => (f ? set.add(c) : set.delete(c))
    };
  }
  const docCaptureClicks = [];
  const createdPanels = [];
  function mkPanel() {
    const handlers = {};
    const p = {
      id: '',
      innerHTML: '',
      style: {},
      classList: mkClassList(),
      offsetHeight: 260,
      setAttribute() {},
      addEventListener(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); },
      querySelector() { return { style: {}, textContent: '', setAttribute() {}, classList: mkClassList() }; },
      querySelectorAll() { return []; },
      _handlers: handlers
    };
    createdPanels.push(p);
    return p;
  }
  const bodyClassList = mkClassList();
  const qcInput = { tagName: 'INPUT', id: 'cx5-ten', value: '50', classList: mkClassList(), getAttribute: a => (a === 'data-vk' ? 'qc' : null), isConnected: true, focus() {}, blur() {} };
  const kgInput = { tagName: 'INPUT', id: 'cx5-kg', value: '', classList: mkClassList(), getAttribute: a => (a === 'data-vk' ? 'decimal' : null), isConnected: true, focus() {}, blur() {} };
  const sb = {
    window: {},
    innerHeight: 740,
    chonQCActiveTrongCX5_: () => { sb.VirtualKeyboard.open(kgInput, 'decimal'); },
    document: {
      readyState: 'complete',
      visibilityState: 'visible',
      body: { style: { paddingBottom: '' }, offsetHeight: 0, classList: bodyClassList, appendChild() {} },
      getElementById: id => (id === 'cx5-kg' ? kgInput : (id === 'cx5-ten' ? qcInput : null)),
      createElement: () => mkPanel(),
      querySelectorAll: () => [],
      addEventListener(ev, fn, opts) { if (ev === 'click' && opts === true) docCaptureClicks.push(fn); }
    },
    addEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    Event: function (t) { this.type = t; },
    KeyboardEvent: function (t, o) { this.type = t; this.key = o && o.key; },
    setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, Object, Array, String, Number, Set, Map, RegExp, parseInt, isNaN
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(vkSrc, sb);

  const [numPanel, qcPanel] = createdPanels;
  sb.VirtualKeyboard.open(qcInput, 'qc');
  assert.strictEqual(bodyClassList.contains('vk-open'), true, 'Mở bàn phím phải bật class body.vk-open');

  // Bấm Enter trên qcPanel (tọa độ góc dưới phải ngay trên nút BTP/CX1) -> đổi sang numPanel
  let pdPrevented = false, pdStopped = false;
  const enterKeyStub = {
    classList: mkClassList(),
    getAttribute: a => (a === 'data-action' ? 'enter' : null),
    closest: sel => (sel === '[data-action]' ? enterKeyStub : null)
  };
  qcPanel._handlers.pointerdown[0]({
    target: enterKeyStub,
    clientX: 330,
    clientY: 720,
    preventDefault() { pdPrevented = true; },
    stopPropagation() { pdStopped = true; }
  });
  assert.ok(pdPrevented && pdStopped, 'pointerdown trên bàn phím phải preventDefault + stopPropagation');
  assert.strictEqual(bodyClassList.contains('vk-shield'), true, 'Bấm Enter phải kích hoạt lá chắn vk-shield');
  assert.strictEqual(numPanel.classList.contains('show'), true, 'Đổi sang numPanel phải hiện ngay lập tức');
  assert.strictEqual(numPanel.classList.contains('vk-instant'), true, 'Đổi panel phải gắn vk-instant tránh trượt tạo khe hở');

  // Kiểm tra touchend trên panel chặn synthetic click
  let tePrevented = false;
  qcPanel._handlers.touchend[0]({
    cancelable: true,
    preventDefault() { tePrevented = true; },
    stopPropagation() {}
  });
  assert.strictEqual(tePrevented, true, 'touchend trên panel phải gọi preventDefault để chặn synthetic click');

  // Giả lập ghost-click rơi vào .bottom-nav ngay sau Enter -> phải bị chặn ở capture phase
  let ghostBlocked = false;
  docCaptureClicks[0]({
    target: { closest: sel => (sel === '.bottom-nav' ? {} : null) },
    clientX: 330,
    clientY: 720,
    preventDefault() { ghostBlocked = true; },
    stopImmediatePropagation() {},
    stopPropagation() {}
  });
  assert.strictEqual(ghostBlocked, true, 'Ghost-click rơi xuống .bottom-nav sau khi bấm Enter phải bị chặn tuyệt đối');

  // Giả lập click hợp lệ vào nút khác ở xa phía trên (không nằm trong .bottom-nav) -> KHÔNG bị chặn
  let legitBlocked = false;
  docCaptureClicks[0]({
    target: { tagName: 'BUTTON', closest: () => null },
    clientX: 180,
    clientY: 220,
    preventDefault() { legitBlocked = true; },
    stopImmediatePropagation() {},
    stopPropagation() {}
  });
  assert.strictEqual(legitBlocked, false, 'Click hợp lệ vào nút trên trang ở tọa độ khác không được bị chặn nhầm');
});

// 24. CX5 Đối chiếu (v2.76): popup loại rỗng (Kho=0, SX=0) có nút Xóa dòng & không tính nhầm vào Lệch
test('CX5 Đối chiếu (v2.76): popup Kho=0 & SX=0 có nút Xóa dòng, xóa được khỏi doiChieuCX5 và không đếm nhầm Lệch', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');

  assert.ok(
    cx5Src.includes('if (kho.bao === 0 && sxTong === 0) { loaiTrangThai = "EMPTY"; }'),
    'renderDoiChieuCX5 phải tách trạng thái EMPTY cho dòng Kho=0 & SX=0 thay vì đếm nhầm vào LECH'
  );
  assert.ok(
    cx5Src.includes('const coXoaDongRong = !coSuaKho && !coXoaSx && !daDongBoHet && !!doiChieuCX5[key];'),
    'moDcChiTietCX5 thiếu biến điều kiện coXoaDongRong cho popup trống'
  );

  // Kiểm chứng VM thực thi moDcChiTietCX5 + xoaHangDoiChieuCX5ByB64 cho dòng 0.0 / 0.0
  const fnGiaiMa = cx5Src.match(/function giaiMaKeyB64CX5_\(keyB64\)\s*\{[\s\S]*?\n\}/);
  const fnXoa = cx5Src.match(/function xoaHangDoiChieuCX5ByB64\(keyB64\)\s*\{[\s\S]*?\n\}/);
  const fnMo = cx5Src.match(/function moDcChiTietCX5\(key\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnGiaiMa && fnXoa && fnMo, 'Không trích xuất đủ các hàm popup Đối chiếu CX5');

  const key = 'MSP01|400d/18 Nâu LH Nâu';
  const titleEl = { textContent: '' };
  const bodyEl = { innerHTML: '' };
  const overlayEl = { classList: { add() {}, remove() {} } };
  let confirmMsg = '', saved = false, rendered = false, closed = false;
  const sb = {
    dcChiTietKeyHienTaiCX5: null,
    doiChieuCX5: { [key]: { msp: 'MSP01', ten: '400d/18 Nâu LH Nâu', sxEntries: [] } },
    doiChieuMoKhoaCX5: {},
    tomTatCX5: () => ({}),
    laQCBaoKhoaDoiChieuCX5_: () => false,
    showCanhBaoCX5: () => {},
    luuPhienDoDangCX5: () => { saved = true; },
    renderDoiChieuCX5: () => { rendered = true; },
    dongDcChiTietCX5: () => { closed = true; },
    moXacNhanCX5: (msg, onOk) => { confirmMsg = msg; onOk(); },
    btoa: s => Buffer.from(s, 'utf8').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('utf8'),
    encodeURIComponent, decodeURIComponent, Array, Math,
    document: {
      getElementById: id => {
        if (id === 'cx5-dcc-tieude') return titleEl;
        if (id === 'cx5-dcc-noidung') return bodyEl;
        if (id === 'cx5-overlay-dc-chitiet') return overlayEl;
        return null;
      }
    }
  };
  vm.runInNewContext(fnGiaiMa[0] + '\n' + fnXoa[0] + '\n' + fnMo[0], sb);
  sb.moDcChiTietCX5(key);
  assert.ok(bodyEl.innerHTML.includes('Chưa có số liệu Kho và Sản xuất'), 'Popup phải hiển thị banner chưa có số liệu');
  assert.ok(
    bodyEl.innerHTML.includes('xoaHangDoiChieuCX5ByB64(') && bodyEl.innerHTML.includes('Xóa dòng'),
    'Popup dòng trống phải có nút Xóa dòng gọi xoaHangDoiChieuCX5ByB64'
  );

  sb.xoaHangDoiChieuCX5ByB64(sb.btoa(encodeURIComponent(key)));
  assert.ok(confirmMsg.includes('Xóa dòng trống'), 'Hộp thoại xác nhận phải hiện thông báo xóa dòng trống');
  assert.strictEqual(key in sb.doiChieuCX5, false, 'Sau khi xác nhận phải xóa key khỏi doiChieuCX5');
  assert.ok(saved && rendered && closed, 'Sau khi xóa phải lưu phiên, render lại bảng Đối chiếu và đóng popup');
});

// 25. Tổng kg pallet bản gốc + box thả xuống 0ms (v2.77): gom nhóm cùng QC & trong mỗi nhóm xếp nhập trước nằm trên -> dưới
test('Tổng kg pallet (v2.77): gom nhóm theo QC, nhập trước nằm trên -> dưới trong nhóm, bỏ dòng Không có ngày cũ', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const fnSort = cx5Src.match(/function sapXepKeysTongKgTheoQCCX5_\(dataMap\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnSort, 'Không tìm thấy hàm sapXepKeysTongKgTheoQCCX5_ trong cx5.js');

  const sb = { Object, Map, String, isFinite };
  vm.runInNewContext(fnSort[0], sb);

  // Giả lập dữ liệu bị trộn thứ tự lượt (nhập 5.5mm lượt 1, 330Đen lượt 2, 5.5mm lượt 5, 330Đen lượt 4, 5.5mm lượt 3)
  const sample = {
    'B|330Den|1': { msp: 'B', ten: '330Đen', homNay: { luot: 4 } },
    'A|5.5mm|2':  { msp: 'A', ten: '5.5mm XĐ', homNay: { luot: 5 } },
    'A|5.5mm|0':  { msp: 'A', ten: '5.5mm XĐ', homNay: { luot: 1 } },
    'B|330Den|0': { msp: 'B', ten: '330Đen', homNay: { luot: 2 } },
    'A|5.5mm|1':  { msp: 'A', ten: '5.5mm XĐ', homNay: { luot: 3 } }
  };
  const out = Array.from(sb.sapXepKeysTongKgTheoQCCX5_(sample));
  assert.deepStrictEqual(
    out,
    ['A|5.5mm|0', 'A|5.5mm|1', 'A|5.5mm|2', 'B|330Den|0', 'B|330Den|1'],
    'Phải gom các thẻ cùng QC liền nhau và trong mỗi nhóm xếp lượt nhập trước nằm trên -> nhập sau nằm dưới'
  );
});

// 26. Popup Sửa bên Kho CX5 (v2.78): lưới 2 cột kiểu Pallet gọn (STT · Kg · Xóa/Khóa, không giờ) + nút thu gọn từng lượt
test('Popup Sửa bên Kho CX5 (v2.78): lưới 2 cột Pallet gọn (STT · Kg · Xóa/Khóa) và nút thu gọn từng lượt', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

  assert.ok(cx5Src.includes('function renderLuoiBaoSuaLuotCX5_(rows)'), 'Thiếu hàm renderLuoiBaoSuaLuotCX5_');
  assert.ok(cx5Src.includes('function toggleThuGonSuaLuotCX5('), 'Thiếu hàm toggleThuGonSuaLuotCX5');
  assert.ok(cx5Src.includes('class="cx5-sl-lot-toggle"'), 'Thiếu nút thu gọn .cx5-sl-lot-toggle trên thẻ lượt');
  assert.ok(
    cssSrc.includes('.cx5-sl-lot-toggle') && cssSrc.includes('.cx5-pallet-del--right') && cssSrc.includes('.cx5-pallet-lock'),
    'Thiếu CSS lưới gọn hoặc nút thu gọn trong style.css'
  );

  // Kiểm chứng VM thực thi renderLuoiBaoSuaLuotCX5_ (6 bao = 2 cột 3+3, có .toFixed(1), có khóa cho bao đã ĐB, không có giờ)
  const fnGrid = cx5Src.match(/function renderLuoiBaoSuaLuotCX5_\(rows\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnGrid, 'Không trích xuất được renderLuoiBaoSuaLuotCX5_');
  const sb = { Array, Math, Number };
  vm.runInNewContext(fnGrid[0], sb);
  const html6 = sb.renderLuoiBaoSuaLuotCX5_([
    { seq: 1, kg: 60.8, daDongBo: false },
    { seq: 2, kg: 70.3, daDongBo: false },
    { seq: 3, kg: 56.9, daDongBo: false },
    { seq: 4, kg: 54, daDongBo: true },
    { seq: 5, kg: 61.7, daDongBo: false },
    { seq: 6, kg: 58, daDongBo: false }
  ]);
  assert.ok(html6.includes('cx5-pallet-grid') && html6.includes('>54.0<') && html6.includes('>58.0<'), 'Lưới 2 cột phải định dạng số kg chuẩn 1 số thập phân');
  assert.ok(html6.includes('cx5-pallet-del--right') && html6.includes('xoaDongTrongLuotCX5(1)'), 'Bao chưa đồng bộ phải có nút xóa căn phải');
  assert.ok(html6.includes('cx5-pallet-lock') && !html6.includes('xoaDongTrongLuotCX5(4)'), 'Bao đã đồng bộ phải hiện biểu tượng khóa thay nút xóa');
  assert.ok(!html6.includes('cx5-pallet-time'), 'Ô bao gọn không hiển thị giờ quét');

  // Kiểm chứng >10 bao tách Tầng 1 & Tầng 2
  const rows12 = Array.from({ length: 12 }, (_, i) => ({ seq: i + 1, kg: 60 + i, daDongBo: false }));
  const html12 = sb.renderLuoiBaoSuaLuotCX5_(rows12);
  assert.ok(html12.includes('Tầng 1') && html12.includes('Tầng 2'), 'Hơn 10 bao phải tự tách Tầng 1 và Tầng 2');
});

// 27. CX5 Xuất kho LSC5 (v2.79): tách cột V ("AN" vs "X"), phục hồi cột W nuốt dấu phẩy, mới nhất lên trên & hiện hết
test('CX5 Xuất kho LSC5 (v2.79): tách V="AN"/"X", phục hồi W nuốt dấu phẩy, mới nhất lên trên & hiện hết', () => {
  const gasSrc = fs.readFileSync(path.join(ROOT, 'appscript_cx5', '02_LSC5.js'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');

  // --- Phần A: Backend GAS 02_LSC5.js ---
  assert.ok(gasSrc.includes('sh.getRange(row, 22).setValue("AN")'), 'xoaUngVienGhepCX5 phải ghi "AN" vào cột V thay vì "X"');
  assert.ok(gasSrc.includes('sh.getRange(g.rowNeo, 23).setNumberFormat("@")'), 'ghiGhepCX5 phải ép cột W định dạng Plain Text "@"');

  const mockHeader29 = ['Mã Pallet','Ngày','MSP','QC','1','2','3','4','5','6','7','8','9','10','11','12','','Tổng','','Bao','Kg','','','Trạng thái','Ngày xuất','Loại xuất','Bao lẻ xuất','Tồn còn lại','LotID'];
  const mockRows = [
    ['P3', '2026-11-18', '1118000001', '5.5mm XĐ', 68, 69, '', '', '', '', '', '', '', '', '', '', '', 137, '', 2, 137, 'X', '', '', '', '', '', '', ''],
    ['P4', '2026-11-19', '1118000001', '5.5mm XĐ', 67, 68, '', '', '', '', '', '', '', '', '', '', '', 135, '', 2, 135, 'X', '', '', '', '', '', '', ''],
    ['P5', '2026-11-20', '1118000001', '5.5mm XĐ', 70, '', '', '', '', '', '', '', '', '', '', '', '', 70, '', 1, 70, 'X', '', '', '', '', '', '', ''],
    ['P6', '2026-12-01', '1118000001', '5.5mm XĐ', 66, 65, '', '', '', '', '', '', '', '', '', '', '', 131, '', 5, 338, 'AN', 35, '', '', '', '', '', ''],
    ['P7', '2026-12-02', '1118000001', '5.5mm XĐ', 69, '', '', '', '', '', '', '', '', '', '', '', '', 69, '', 1, 69, '', '', 'ĐÃ XUẤT', '', '', '', '', '']
  ];
  const mockAll29 = [mockHeader29].concat(mockRows);
  const mockBgs = mockRows.map(() => new Array(12).fill('#ffffff'));
  const mockSheet = {
    getLastRow: () => 2 + mockRows.length,
    getMaxColumns: () => 29,
    getRange: (r, c, nr, nc) => ({
      getValues: () => mockAll29.slice(r - 2, r - 2 + nr).map(row => row.slice(c - 1, c - 1 + nc)),
      getBackgrounds: () => mockBgs.slice(r - 3, r - 3 + nr).map(row => row.slice(c - 5, c - 5 + nc))
    })
  };
  const gasSb = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => mockSheet }) },
    Utilities: { formatDate: () => '07/12/2026' },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Math, Number, String, Array, Object, Set, Date, parseInt, isFinite
  };
  vm.runInNewContext(gasSrc, gasSb);

  // Kiểm tra phục hồi W bị nuốt dấu phẩy + đuôi 000 IEEE-754 + bắc cầu
  const fakeBlocks = {
    1549: { msp: 'M1', rowCuoiCung: 1549, w: '' },
    1532: { msp: 'M1', rowCuoiCung: 1532, w: '' },
    1599: { msp: 'M1', rowCuoiCung: 1599, w: '' },
    491: { msp: 'M2', rowCuoiCung: 491, w: '' },
    472: { msp: 'M2', rowCuoiCung: 472, w: '' },
    490: { msp: 'M2', rowCuoiCung: 490, w: '' },
    531: { msp: 'M2', rowCuoiCung: 531, w: '490472491' },
    554: { msp: 'M2', rowCuoiCung: 554, w: '' },
    587: { msp: 'M2', rowCuoiCung: 587, w: '' },
    612: { msp: 'M2', rowCuoiCung: 612, w: '587554531490472000' }
  };
  const rec1 = Array.from(gasSb.chuoiThanhDsSo_(154915321599, 1615, fakeBlocks, { msp: 'M1' }));
  assert.deepStrictEqual(rec1, [1549, 1532, 1599], 'Phải tách đúng chuỗi 154915321599 -> [1549, 1532, 1599]');
  const rec612 = Array.from(gasSb.layTatCaDongGhepLSC5_(fakeBlocks[612], fakeBlocks)).sort((a, b) => a - b);
  assert.deepStrictEqual(rec612, [472, 490, 491, 531, 554, 587], 'Phải phục hồi đủ cả dòng 491 bị làm tròn 000 qua bắc cầu 531');

  // Kiểm tra layTonChuaXuatLSC5
  const tonRes = gasSb.layTonChuaXuatLSC5({});
  const list55 = Array.from((tonRes.itemsByMsp && tonRes.itemsByMsp['1118000001']) || []);
  assert.deepStrictEqual(
    list55.map(it => it.row),
    [6, 4],
    'Phải hiện row 6 (V=AN, mới nhất lên trên) và row 4 (V=X cũ chưa bị ghép), ẩn row 3 & 5 (đã ghép trong W=35) và row 7 (ĐÃ XUẤT)'
  );
  assert.strictEqual(list55[0].bags.length, 5, 'Row 6 phải liên kết đủ 5 bao gồm cả row 3 và row 5 từ W bị nuốt dấu phẩy');

  // --- Phần B: Frontend cx5.js ---
  assert.ok(cx5Src.includes('c.v !== "X" && c.v !== "AN"'), 'apDungKetQuaUngVienCX5_ phải lọc cả v === "AN" ở danh sách Ghép');
  const fnParse = cx5Src.match(/function parseNgayTonToNumCX5_\(dStr\)\s*\{[\s\S]*?\n\}/);
  const fnLay = cx5Src.match(/function layUngVienKgChoQCCX5\(msp, vung, queryStr\)\s*\{[\s\S]*?\n\}/);
  const fnXoa = cx5Src.match(/function xoaBoUngVienKhoiCacheLocalCX5\(cand\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnParse && fnLay && fnXoa, 'Thiếu hàm parseNgayTonToNumCX5_, layUngVienKgChoQCCX5 hoặc xoaBoUngVienKhoiCacheLocalCX5');

  // Tạo 45 lô (vượt mốc cũ 35) gồm 44 lô ở key MSP + 1 lô thiếu MSP ở key tên
  const lotsMsp = [];
  for (let i = 1; i <= 44; i++) {
    const day = String(((i - 1) % 28) + 1).padStart(2, '0');
    const mon = i <= 28 ? '11' : '12';
    lotsMsp.push({ row: 100 + i, ngay: `2026-${mon}-${day}`, ngayNgan: `${day}/${mon}`, bao: 8, kg: 500 + i, bags: [] });
  }
  const lotsTen = [
    { row: 999, ngay: '2026-12-20', ngayNgan: '20/12', bao: 8, kg: 599.9, bags: [] }
  ];
  const feSb = {
    document: { getElementById: () => ({ value: '5.5mm XĐ' }) },
    resolveMspFromTenCX5: (m) => m,
    tonChuaXuatLSC5Map: { '1118000001': lotsMsp, '5.5mm XĐ': lotsTen },
    tonChuaXuatCX1Map: {
      '1118000001': [
        { row: 10, ngay: '01/11/2026', ngayNgan: '01/11', bao: 5, kg: 300, vung: 'X1', loaiNhap: 'Nhập X1', bags: [] },
        { row: 25, ngay: '05/12/2026', ngayNgan: '05/12', bao: 6, kg: 360, vung: 'X1', loaiNhap: 'Nhập X1', bags: [] },
        { row: 30, ngay: '18/12/2026', ngayNgan: '18/12', bao: 3, kg: 180, vung: 'X5', loaiNhap: 'Nhập Trả Dệt', bags: [] }
      ]
    },
    phienCX5: [],
    isVungX1CX5_: v => { const s = String(v || '').trim().toUpperCase(); return s === 'X1' || s === 'FOR'; },
    isLscxSourceCX5_: s => s === 'LSCX' || s === 'CX1',
    Set, Array, Number, String, Math, parseInt
  };
  vm.runInNewContext(fnParse[0] + '\n' + fnLay[0] + '\n' + fnXoa[0], feSb);
  const cands = Array.from(feSb.layUngVienKgChoQCCX5('1118000001', 'X5', ''));
  assert.strictEqual(cands.length, 46, 'Phải hiện ĐẦY ĐỦ 45 pallet LSC5 + 1 pallet LSCX(X5) và gộp đủ cả key MSP + key tên');
  assert.strictEqual(cands[0].row, 999, 'Pallet mới nhất (20/12, row 999) phải đứng đầu danh sách');
  assert.strictEqual(cands[1].row, 30, 'Pallet LSCX Nhập Trả X5 (18/12, row 30) phải xen đúng thứ tự ngày mới nhất');
  assert.strictEqual(cands[1].source, 'LSCX', 'Pallet Nhập Trả X5 phải mang source LSCX');
  assert.strictEqual(cands[2].row, 144, 'Pallet LSC5 (16/12, row 144) phải đứng kế tiếp');

  // Kiểm tra vùng X1 (LSCX lọc X1, DD/MM/YYYY) cũng sắp mới nhất lên trên
  const candsX1 = Array.from(feSb.layUngVienKgChoQCCX5('1118000001', 'X1', ''));
  assert.deepStrictEqual(candsX1.map(c => c.row), [25, 10], 'Vùng X1 (LSCX, DD/MM/YYYY) phải chỉ lấy X1 và xếp mới nhất lên trên');

  // Xóa nhanh ứng viên xuất phát từ bucket tên (cacheKey)
  feSb.xoaBoUngVienKhoiCacheLocalCX5(cands[0]);
  assert.strictEqual(feSb.tonChuaXuatLSC5Map['5.5mm XĐ'].length, 0, 'Xóa nhanh phải xóa đúng bucket cacheKey (key tên)');
});

// 28. CX5 Xuất kho (v2.80 + 2027): bỏ tự khớp LSC5/LSCX khi nhập tay, chỉ gắn mark khi chọn từ gợi ý Kg
test('CX5 Xuất kho (v2.80): nhập tay không tự khớp LSC5/LSCX, chỉ chọn gợi ý mới gắn mark & sửa thì gỡ mark', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const fnMark = cx5Src.match(/function timMarkTuDongKhiThemCX5\(msp, vung, bao, kg\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnMark, 'Thiếu hàm timMarkTuDongKhiThemCX5 trong cx5.js');
  assert.ok(!fnMark[0].includes('layUngVienKgChoQCCX5'), 'timMarkTuDongKhiThemCX5 KHÔNG được tự quét layUngVienKgChoQCCX5 khi nhập tay');
  assert.ok(cx5Src.includes('first.lsc5Mark = null;'), 'luuSuaLuotXuatCX5 phải gỡ first.lsc5Mark = null khi sửa bao/kg lệch');
  assert.ok(cx5Src.includes('r.lsc5Mark = null;'), 'chonQCSLLuotCX5 phải gỡ r.lsc5Mark = null khi đổi sang QC khác');

  const sb = {
    loaiCX5: 'XUAT_55',
    isXuatCX5: () => true,
    isVungX1CX5_: v => { const s = String(v || '').trim().toUpperCase(); return s === 'X1' || s === 'FOR'; },
    isLscxSourceCX5_: s => s === 'LSCX' || s === 'CX1',
    selectedKgCandidateCX5: null,
    document: { getElementById: () => ({ value: '5.5mm XĐ' }) },
    Math, Number, String
  };
  vm.runInNewContext(fnMark[0], sb);

  // 1) Nhập tay (không chọn gợi ý) -> tuyệt đối trả về null
  assert.strictEqual(sb.timMarkTuDongKhiThemCX5('1118000001', 'X5', 8, 546.4), null, 'Nhập tay phải trả về null, không tự khớp LSC5');

  // 2) Chọn trực tiếp từ gợi ý LSC5 -> trả về LOT mark hợp lệ
  sb.selectedKgCandidateCX5 = { kind: 'LOT', source: 'LSC5', vung: 'X5', row: 1619, lotRow: 1619, msp: '1118000001', cacheKey: '1118000001', bao: 8, kg: 546.4, label: '546.4(8) 02/12' };
  const mOk = sb.timMarkTuDongKhiThemCX5('1118000001', 'X5', 8, 546.4);
  assert.ok(mOk && mOk.type === 'LOT' && mOk.row === 1619 && mOk.source === 'LSC5' && mOk.cacheKey === '1118000001', 'Chọn gợi ý khớp đủ điều kiện phải gắn mark LSC5 kèm cacheKey');

  // 2b) Chọn trực tiếp từ gợi ý LSCX vùng X5 (Nhập Trả / X1 Trả / Mua ngoài) khi xuất X5 -> gắn mark LSCX!
  sb.selectedKgCandidateCX5 = { kind: 'LOT', source: 'LSCX', vung: 'X5', row: 30, lotRow: 30, msp: '1118000001', cacheKey: '1118000001', bao: 3, kg: 180, label: '180(3) 18/12' };
  const mLscxX5 = sb.timMarkTuDongKhiThemCX5('1118000001', 'X5', 3, 180);
  assert.ok(mLscxX5 && mLscxX5.row === 30 && mLscxX5.source === 'LSCX', 'Xuất X5 chọn lô LSCX(X5) phải gắn mark LSCX');

  // 3) Chọn gợi ý LSC5 nhưng đổi vùng sang X1 -> trả về null
  sb.selectedKgCandidateCX5 = { kind: 'LOT', source: 'LSC5', vung: 'X5', row: 1619, lotRow: 1619, msp: '1118000001', cacheKey: '1118000001', bao: 8, kg: 546.4, label: '546.4(8) 02/12' };
  assert.strictEqual(sb.timMarkTuDongKhiThemCX5('1118000001', 'X1', 8, 546.4), null, 'Lệch vùng X5/X1 phải trả về null');

  // 4) Chọn gợi ý 8 bao nhưng sửa tay thành 4 bao -> trả về null
  assert.strictEqual(sb.timMarkTuDongKhiThemCX5('1118000001', 'X5', 4, 546.4), null, 'Sửa tay số bao lệch gợi ý phải trả về null');

  // 5) Dòng thiếu MSP chọn qua bucket tên (cacheKey) -> vẫn gắn mark đúng
  sb.selectedKgCandidateCX5 = { kind: 'LOT', source: 'LSC5', vung: 'X5', row: 999, lotRow: 999, msp: '5.5mm XĐ', cacheKey: '5.5mm XĐ', bao: 8, kg: 546.4, label: '546.4(8) 02/12' };
  const mTen = sb.timMarkTuDongKhiThemCX5('1118000001', 'X5', 8, 546.4);
  assert.ok(mTen && mTen.row === 999, 'Dòng gợi ý thiếu MSP (key theo tên) chọn trực tiếp vẫn phải gắn mark');
});

// 29. Virtual Keyboard P0 + P1 (v2.80): sửa nút ⌨ hệ thống, --vk-pad-bottom, chống đóng nhầm Đổi QC, iOS zoom/Android adjustResize, modal clamp, pointer & QC/ABC
test('Virtual Keyboard P0+P1 (v2.80): nút ⌨ hệ thống, --vk-pad-bottom, Đổi QC không đóng nhầm, iOS/Android guard, pointer & QC/ABC', () => {
  const vkSrc = fs.readFileSync(path.join(ROOT, 'virtual-keyboard.js'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const qrSrc = fs.readFileSync(path.join(ROOT, 'quetqr.js'), 'utf8');

  // a) CSS & HTML P0/P1
  assert.ok(styleCss.includes('body.vk-open .page:not(#trangChu).active'), 'Thiếu CSS padding-bottom động cho .page đang active');
  assert.ok(styleCss.includes('body.vk-open .overlay.show .overlay-card'), 'Thiếu CSS chống tràn đỉnh .overlay-card khi mở VK');
  assert.ok(htmlSrc.includes('id="qr-qc-khoa" class="cx5-qc-khoa" data-vk-keep'), 'Thiếu data-vk-keep trên #qr-qc-khoa');
  assert.ok(htmlSrc.includes('id="cx5-qc-khoa" class="cx5-qc-khoa" data-vk-keep'), 'Thiếu data-vk-keep trên #cx5-qc-khoa');
  assert.ok(htmlSrc.includes('id="cx5-sl-lot-picker" class="cx5-sl-lot-picker" data-vk-keep'), 'Thiếu data-vk-keep trên #cx5-sl-lot-picker');
  assert.ok(!htmlSrc.includes('id="qr-ten"') || htmlSrc.match(/id="qr-ten"[^>]*font-size:16px/), 'Ô #qr-ten phải dùng font-size:16px chống iOS zoom');
  assert.ok(!htmlSrc.includes('id="cx1-ten"') || htmlSrc.match(/id="cx1-ten"[^>]*font-size:16px/), 'Ô #cx1-ten phải dùng font-size:16px chống iOS zoom');
  assert.ok(qrSrc.match(/function xemKetQuaQuetQR\(\)\s*\{\s*if \(typeof dongBanPhimCX5/), 'xemKetQuaQuetQR phải đóng bàn phím ảo');
  assert.ok(cx5Src.match(/function moDoiChieuCX5\(\)\s*\{\s*if \(typeof dongBanPhimCX5/), 'moDoiChieuCX5 phải đóng bàn phím ảo');

  // b) VM Sandbox kiểm chứng hành vi thực tế
  const cssVars = {};
  const docClicks = [];
  const docCaptureClicks = [];
  const vvResizeListeners = [];
  const createdPanels = [];
  function mkClassList() {
    const s = new Set();
    return {
      add: c => s.add(c),
      remove: c => s.delete(c),
      contains: c => s.has(c),
      toggle: (c, f) => { if (typeof f === 'boolean') { if (f) s.add(c); else s.delete(c); return f; } if (s.has(c)) { s.delete(c); return false; } s.add(c); return true; }
    };
  }
  function mkPanel() {
    const handlers = {};
    const shiftBtn = { classList: mkClassList(), textContent: 'AA' };
    const p = {
      id: '', innerHTML: '', style: {}, classList: mkClassList(), offsetHeight: 270,
      setAttribute() {},
      addEventListener(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); },
      querySelector(sel) {
        if (sel === '[data-action="shift"]') return shiftBtn;
        return { style: {}, textContent: '', innerHTML: '', setAttribute() {}, classList: mkClassList() };
      },
      querySelectorAll() { return []; },
      _handlers: handlers,
      _shiftBtn: shiftBtn
    };
    createdPanels.push(p);
    return p;
  }

  let activeDomEl = null;
  const bodyClassList = mkClassList();
  function mkInput(id, vkType) {
    const attrs = { 'data-vk': vkType, inputmode: 'none' };
    const listeners = {};
    const el = {
      tagName: 'INPUT', id, value: '', disabled: false, readOnly: false, isConnected: true,
      dataset: {}, classList: mkClassList(),
      getAttribute: k => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      closest: () => null,
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      blur() {
        if (activeDomEl === el) activeDomEl = null;
        const list = (listeners.blur || []).splice(0);
        list.forEach(fn => fn());
      },
      focus() { activeDomEl = el; },
      dispatchEvent() {},
      _listeners: listeners
    };
    return el;
  }

  const qcEl = mkInput('cx5-ten', 'qc');
  const kgEl = mkInput('cx5-kg', 'decimal');
  const mockVV = {
    height: 740,
    scale: 1,
    addEventListener(ev, fn) { if (ev === 'resize') vvResizeListeners.push(fn); }
  };
  const sb = {
    window: {},
    innerHeight: 740,
    visualViewport: mockVV,
    document: {
      readyState: 'complete',
      visibilityState: 'visible',
      get activeElement() { return activeDomEl; },
      documentElement: { style: { setProperty: (k, v) => { cssVars[k] = v; } } },
      body: { style: { paddingBottom: '' }, offsetHeight: 0, classList: bodyClassList, appendChild() {} },
      getElementById: id => (id === 'cx5-ten' ? qcEl : (id === 'cx5-kg' ? kgEl : null)),
      createElement: () => mkPanel(),
      querySelectorAll: () => [],
      addEventListener(ev, fn, opts) {
        if (ev === 'click' && opts === true) docCaptureClicks.push(fn);
        else if (ev === 'click') docClicks.push(fn);
      }
    },
    addEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    Event: function (t) { this.type = t; },
    KeyboardEvent: function (t, o) { this.type = t; this.key = o && o.key; },
    setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, Object, Array, String, Number, Set, Map, RegExp, parseInt, isNaN
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(vkSrc, sb);

  const [numPanel, qcPanel] = createdPanels;

  // P1.4: QC Fast có [0] đứng trước [.], ABC có nút C (clear) và nút AA/aa
  const fastIdx0 = qcPanel.innerHTML.indexOf('data-val="0"');
  const fastIdxDot = qcPanel.innerHTML.indexOf('data-val="."');
  assert.ok(fastIdx0 > 0 && fastIdxDot > 0 && fastIdx0 < fastIdxDot, 'QC Fast phải đặt phím 0 trước phím . đồng bộ với phím Kg');
  assert.ok(qcPanel.innerHTML.includes('data-action="clear" aria-label="Xóa hết">C</div>'), 'Chế độ ABC phải có phím xóa nhanh C');
  assert.ok(qcPanel.innerHTML.includes('data-action="shift" aria-label="Chữ hoa/thường">AA</div>'), 'Nút hoa/thường ABC phải hiển thị nhãn AA rõ ràng');
  sb.VirtualKeyboard.toggleAbcCase();
  assert.strictEqual(qcPanel._shiftBtn.textContent, 'aa', 'Bấm chuyển hoa/thường phải đổi nhãn AA -> aa');

  // P0.2: Mở VK đặt biến --vk-pad-bottom, đóng trả về 0px
  sb.VirtualKeyboard.open(qcEl, 'qc');
  assert.strictEqual(cssVars['--vk-pad-bottom'], '270px', 'Mở VK phải cập nhật --vk-pad-bottom trên documentElement');

  // P0.1: switchToSystemKeyboard không tự hủy vkTempSys khi gọi blur -> focus đồng bộ
  qcEl.focus();
  sb.VirtualKeyboard.switchToSystemKeyboard();
  assert.strictEqual(sb.VirtualKeyboard.isOpen(), false, 'Sau switchToSystemKeyboard bàn phím ảo phải đóng');
  assert.strictEqual(qcEl.dataset.vkTempSys, '1', 'vkTempSys phải còn nguyên sau blur->focus đồng bộ');
  assert.strictEqual(qcEl.getAttribute('inputmode'), 'text', 'inputmode phải chuyển sang text để mở bàn phím điện thoại');
  assert.strictEqual(activeDomEl, qcEl, 'Input phải được focus đồng bộ trong user gesture');
  // Khi người dùng gõ xong rời ô (blur thật) -> khôi phục lại inputmode="none" và xóa vkTempSys
  qcEl.blur();
  assert.strictEqual(qcEl.dataset.vkTempSys, undefined, 'Sau khi blur thật phải xóa vkTempSys');
  assert.strictEqual(qcEl.getAttribute('inputmode'), 'none', 'Sau khi blur thật phải khôi phục inputmode=none');

  // P0.3: Bấm nút #qr-qc-khoa (Đổi QC) không làm document.click đóng mất VK vừa mở
  sb.VirtualKeyboard.open(qcEl, 'qc');
  qcEl.focus();
  docClicks[0]({ target: { closest: sel => (sel.includes('#qr-qc-khoa') ? {} : null) } });
  assert.strictEqual(sb.VirtualKeyboard.isOpen(), true, 'Click vào #qr-qc-khoa không được đóng bàn phím ảo');

  // P0.4a: iOS pinch-zoom (scale = 1.5, height giảm) KHÔNG được đóng nhầm VK
  mockVV.scale = 1.5;
  mockVV.height = 480;
  vvResizeListeners.forEach(fn => fn());
  assert.strictEqual(sb.VirtualKeyboard.isOpen(), true, 'Pinch-zoom trên iOS (scale > 1.05) không được đóng nhầm bàn phím ảo');

  // P0.4b: Android APK WebView adjustResize (cả innerHeight và vv.height cùng co từ 740 -> 440, scale = 1) -> PHẢI đóng VK!
  mockVV.scale = 1;
  sb.innerHeight = 440;
  mockVV.height = 440;
  vvResizeListeners.forEach(fn => fn());
  assert.strictEqual(sb.VirtualKeyboard.isOpen(), false, 'Android WebView adjustResize (diffBaseline > 130) phải đóng ngay VK để không chồng 2 bàn phím');
  assert.strictEqual(cssVars['--vk-pad-bottom'], '0px', 'Đóng VK phải trả --vk-pad-bottom về 0px');

  // P1.3: Chuột phải (button=2) bị bỏ qua; phím số thường không kích hoạt vk-shield/nuốt click; multi-touch pointerup ngón 1 không hủy nhấn ngón 2
  sb.innerHeight = 740;
  mockVV.height = 740;
  bodyClassList.remove('vk-shield'); // Xóa dư âm shield từ lần close() ở bước P0.4b phía trên
  sb.VirtualKeyboard.open(kgEl, 'decimal');
  const key7 = { classList: mkClassList(), getAttribute: a => (a === 'data-action' ? 'so' : (a === 'data-val' ? '7' : null)), closest: s => (s === '[data-action]' ? key7 : null) };
  const key8 = { classList: mkClassList(), getAttribute: a => (a === 'data-action' ? 'so' : (a === 'data-val' ? '8' : null)), closest: s => (s === '[data-action]' ? key8 : null) };
  numPanel._handlers.pointerdown[0]({ pointerType: 'mouse', button: 2, target: key7, preventDefault() {}, stopPropagation() {} });
  assert.strictEqual(kgEl.value, '', 'Chuột phải không được gõ ký tự');

  numPanel._handlers.pointerdown[0]({ pointerType: 'touch', pointerId: 1, target: key7, clientX: 50, clientY: 600, preventDefault() {}, stopPropagation() {} });
  assert.strictEqual(bodyClassList.contains('vk-shield'), false, 'Gõ phím số bình thường không được bật vk-shield');
  let normalClickBlocked = false;
  docCaptureClicks[0]({ target: { tagName: 'BUTTON', closest: () => null }, clientX: 50, clientY: 600, preventDefault() { normalClickBlocked = true; }, stopImmediatePropagation() {}, stopPropagation() {} });
  assert.strictEqual(normalClickBlocked, false, 'Gõ phím số bình thường không được nuốt click nút hợp lệ ở gần');
  numPanel._handlers.pointerdown[0]({ pointerType: 'touch', pointerId: 2, target: key8, clientX: 120, clientY: 600, preventDefault() {}, stopPropagation() {} });
  numPanel._handlers.pointerup[0]({ pointerId: 1 });
  assert.strictEqual(key8.classList.contains('is-pressed'), true, 'Nhả ngón 1 không được hủy trạng thái nhấn của ngón 2');
  numPanel._handlers.pointerup[0]({ pointerId: 2 });
  assert.strictEqual(key8.classList.contains('is-pressed'), false, 'Nhả đúng ngón 2 phải xóa trạng thái is-pressed');
  assert.strictEqual(kgEl.value, '78', 'Gõ chồng 2 ngón phải ra đủ 78');
});

// 30. Virtual Keyboard P2 (v2.81): Dark Mode QR/CX1, token --vk-*, bỏ blur nặng PA8, nút dịch con trỏ ◀/▶, visibilitychange resume & dọn code chết
test('Virtual Keyboard P2 (v2.81): Dark Mode QR/CX1, token --vk-*, nút dịch con trỏ ◀/▶, resume visibilitychange & dọn code chết', () => {
  const vkSrc = fs.readFileSync(path.join(ROOT, 'virtual-keyboard.js'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const themesCss = fs.readFileSync(path.join(ROOT, 'themes.css'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // P2.1: Ô nhập QR & CX1 không còn biến CSS ảo --bg-card / --border-main gây trắng chói ở Dark Mode
  assert.ok(!htmlSrc.includes('var(--bg-card') && !htmlSrc.includes('var(--border-main'), 'index.html không được dùng biến CSS không tồn tại --bg-card / --border-main');

  // P2.2: Token --vk-* trên style.css & themes.css + bỏ blur nặng trên PA8 VK + dọn code chết
  assert.ok(styleCss.includes('--vk-bg:') && styleCss.includes('--vk-key-bg:') && styleCss.includes('--vk-enter-bg:'), 'style.css phải định nghĩa hệ token --vk-*');
  assert.ok(themesCss.includes('--vk-enter-bg: #d9480f;') && themesCss.includes('--vk-enter-bg: #0077b6;'), 'themes.css phải dùng token --vk-* cho các skin sáng');
  assert.ok(!themesCss.includes('backdrop-filter: blur(14px)'), 'PA8 bàn phím ảo không dùng backdrop-filter blur(14px) gây nặng GPU');
  assert.ok(!vkSrc.includes('cx5-sx-input'), 'Đã dọn code chết cx5-sx-input khỏi virtual-keyboard.js');
  assert.ok(!styleCss.includes('.cx5-bp-key-zero '), 'Đã dọn class CSS chết .cx5-bp-key-zero khỏi style.css');

  // P2.3 & P2.4: VM kiểm chứng moveCaret(-1/+1), thu gọn vùng bôi đen, và visibilitychange resume
  const visListeners = [];
  const createdPanels = [];
  function mkClassList() {
    const s = new Set();
    return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), toggle: (c, f) => { if (f) s.add(c); else s.delete(c); } };
  }
  function mkPanel() {
    const p = {
      id: '', innerHTML: '', style: {}, classList: mkClassList(), offsetHeight: 268,
      setAttribute() {}, addEventListener() {},
      querySelector: () => ({ style: {}, textContent: '', innerHTML: '', setAttribute() {}, classList: mkClassList() }),
      querySelectorAll: () => []
    };
    createdPanels.push(p);
    return p;
  }
  const el = {
    tagName: 'INPUT', id: 'cx5-kg', value: '546.4', selectionStart: 5, selectionEnd: 5,
    disabled: false, readOnly: false, isConnected: true, dataset: {}, classList: mkClassList(),
    getAttribute: k => (k === 'data-vk' ? 'decimal' : null),
    setAttribute() {}, closest: () => null, dispatchEvent() {}, blur() {}, focus() {},
    setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }
  };
  let visState = 'visible';
  const sb = {
    window: {}, innerHeight: 740,
    document: {
      readyState: 'complete',
      get visibilityState() { return visState; },
      documentElement: { style: { setProperty() {} } },
      body: { style: { paddingBottom: '' }, offsetHeight: 0, classList: mkClassList(), appendChild() {} },
      getElementById: id => (id === 'cx5-kg' && el.isConnected ? el : null),
      createElement: () => mkPanel(),
      querySelectorAll: () => [],
      addEventListener(ev, fn) { if (ev === 'visibilitychange') visListeners.push(fn); }
    },
    addEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    Event: function (t) { this.type = t; },
    KeyboardEvent: function (t, o) { this.type = t; this.key = o && o.key; },
    setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, Object, Array, String, Number, Set, Map, RegExp, parseInt, isNaN
  };
  sb.window = sb; sb.globalThis = sb;
  vm.runInNewContext(vkSrc, sb);

  const [numPanel, qcPanel] = createdPanels;
  assert.ok(numPanel.innerHTML.includes('data-action="caret-left"') && numPanel.innerHTML.includes('data-action="caret-right"'), 'numPanel phải có cặp nút dịch con trỏ ◀/▶');
  assert.ok(qcPanel.innerHTML.includes('data-action="caret-left"') && qcPanel.innerHTML.includes('data-action="caret-right"'), 'qcPanel phải có cặp nút dịch con trỏ ◀/▶');

  const vk = sb.VirtualKeyboard;
  vk.open(el, 'decimal');
  // Dịch trái 2 bước từ 5 -> 3 rồi chèn số 9 vào giữa "546.4" -> "5469.4"
  vk.moveCaret(-1);
  vk.moveCaret(-1);
  assert.strictEqual(el.selectionStart, 3, 'Dịch con trỏ trái 2 lần phải về vị trí 3');
  vk.insertText('9');
  assert.strictEqual(el.value, '5469.4', 'Chèn sau khi dịch con trỏ phải đúng giữa chuỗi');
  // Bôi đen [1, 4], dịch trái -> về 1; bôi đen [1, 4], dịch phải -> về 4
  el.setSelectionRange(1, 4);
  vk.moveCaret(-1);
  assert.strictEqual(el.selectionStart, 1, 'Dịch trái khi đang bôi đen phải đưa con trỏ về đầu vùng chọn');
  el.setSelectionRange(1, 4);
  vk.moveCaret(1);
  assert.strictEqual(el.selectionStart, 4, 'Dịch phải khi đang bôi đen phải đưa con trỏ về cuối vùng chọn');

  // P2.4: visibilitychange resume -> nếu ô bị gỡ khỏi DOM trong lúc ẩn nền thì tự đóng VK sạch
  assert.strictEqual(vk.getPanelHeightCache().num, 268);
  el.isConnected = false;
  visState = 'visible';
  visListeners.forEach(fn => fn());
  assert.strictEqual(vk.isOpen(), false, 'Khi resume mà activeEl không còn trong DOM phải tự đóng bàn phím ảo');
  assert.strictEqual(vk.getPanelHeightCache().num, 0, 'Khi resume phải xóa cache chiều cao panel để đo chuẩn lại');
});

// 31. Popup Hàng chờ đồng bộ chi tiết (v2.82): hiển thị từng pallet/loại/lý do lỗi, tra ngược MSP->Tên, chống XSS & xóa từng bản ghi lẻ
test('Popup Hàng chờ đồng bộ chi tiết (v2.82): hiện rõ pallet/loại/lỗi, tra ngược MSP->Tên, chống XSS & xóa từng mục', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

  assert.ok(cx5Src.includes('function traTenQCTuMspCX5('), 'Thiếu traTenQCTuMspCX5 trong cx5.js');
  assert.ok(cx5Src.includes('sourceAction: "XOA_TON"') && cx5Src.includes('lastError: lastErrMsg'), 'flushQuickMarksCX5_ phải lưu sourceAction & lastError thật');
  assert.ok(cssSrc.includes('.pending-detail-list') && cssSrc.includes('.pending-detail-err'), 'Thiếu CSS danh sách hàng chờ chi tiết trong style.css');

  const fnEsc = appSrc.match(/function escapeHtml\(str\)\s*\{[\s\S]*?\n\}/);
  const fnFmt = appSrc.match(/function formatNgayNganPendingApp_\(dStr\)\s*\{[\s\S]*?\n\}/);
  const fnTra = appSrc.match(/function traTenMspPendingApp_\(msp\)\s*\{[\s\S]*?\n\}/);
  const fnMoTa = appSrc.match(/function moTaChiTietPendingItemApp_\(storageKey, item\)\s*\{[\s\S]*?\n\}/);
  const fnRender = appSrc.match(/function renderChiTietPendingHtmlApp_\(\)\s*\{[\s\S]*?\n\}/);
  const fnXoa = appSrc.match(/function xoaMotBanGhiPendingApp\(storageKey, idx\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnEsc && fnFmt && fnTra && fnMoTa && fnRender && fnXoa, 'Thiếu hàm render/xóa chi tiết hàng chờ trong app.js');

  const store = {
    cx5_pending_marks: JSON.stringify([
      {
        id: 'q1',
        sourceAction: 'XOA_TON',
        dateStr: '2026-12-08',
        loaiText: 'Xuất SX',
        lastError: 'Lỗi server: withDocLockCX5_ is not defined',
        lsc5Marks: [
          { type: 'LOT', source: 'LSC5', msp: '1118000001', row: 1619, bao: 8, kg: 546.4, label: '546.4(8) 02/12' },
          { type: 'BAG', source: 'LSC5', msp: '1118000001', ten: '<script>x</script>5.5mm', row: 1604, bao: 1, kg: 68.4, label: '68.4(1) 01/12' }
        ],
        cx1Marks: []
      },
      {
        id: 'q2',
        sourceAction: 'XUAT_LSC5',
        dateStr: '2026-12-08',
        loaiText: 'Xuất bán',
        lsc5Marks: [{ type: 'LOT', source: 'LSC5', msp: '1119000062', row: 1607, bao: 8, kg: 527.8, label: '527.8(8) 01/12' }],
        cx1Marks: []
      }
    ]),
    cx5_pending_saves: JSON.stringify([
      { id: 's1', dateStr: '2026-12-08', loai: 'XUAT_SX', vung: 'NORMAL', msp: '1118000001', ten: '5.5mm XĐ', bao: 8, kg: 546.4 }
    ])
  };
  let reopened = false;
  const sb = {
    APP_PENDING_KEY: 'app_pending_saves',
    window: {},
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    capNhatTrangThaiMang: () => {},
    demPendingMang: () => (JSON.parse(store.cx5_pending_marks || '[]').length + JSON.parse(store.cx5_pending_saves || '[]').length),
    toggleHopThoaiDongBoMang: () => { reopened = true; },
    Array, Object, String, Number, Math, JSON
  };
  sb.window = {
    traTenQCTuMspCX5: m => (m === '1118000001' ? '5.5mm XĐ' : (m === '1119000062' ? '330Đen' : '')),
    layNhanLoaiCX5: l => (l === 'XUAT_SX' ? 'Xuất SX' : l)
  };
  vm.runInNewContext([fnEsc[0], fnFmt[0], fnTra[0], fnMoTa[0], fnRender[0], fnXoa[0]].join('\n'), sb);

  const html = sb.renderChiTietPendingHtmlApp_();
  assert.ok(html.includes('5.5mm XĐ — 546.4(8) 02/12 · D1619'), 'Phải tra ngược MSP->Tên QC và hiện chi tiết pallet + dòng');
  assert.ok(html.includes('Bao lẻ 68.4(1) 01/12'), 'Phải phân biệt rõ Bao lẻ');
  assert.ok(html.includes('withDocLockCX5_ is not defined'), 'Phải hiển thị rõ lý do lỗi server (lastError)');
  assert.ok(!html.includes('<script>'), 'Phải escapeHtml chống XSS tuyệt đối');
  assert.ok(html.includes('Chỉ X5 · Sheet tháng') && html.includes('8 bao · 546.4 kg'), 'Phải hiển thị rõ bản ghi chờ Sheet tháng');

  // Xóa riêng bản ghi đầu tiên của cx5_pending_marks -> còn lại 1 bản ghi q2 và mở lại popup
  sb.xoaMotBanGhiPendingApp('cx5_pending_marks', 0);
  const rem = JSON.parse(store.cx5_pending_marks);
  assert.strictEqual(rem.length, 1);
  assert.strictEqual(rem[0].id, 'q2', 'Xóa 1 mục phải giữ nguyên các mục còn lại');
  assert.strictEqual(reopened, true, 'Khi vẫn còn hàng chờ phải mở lại popup danh sách');
});

// 32. Kiểm toán toàn diện CX5 Full-Stack (v2.83): GAS + CX1 + PWA + VK + Z-Index (52 hạng mục P0-P3)
test('CX5 Full-Stack Audit (v2.83): GAS idempotency/LSC5/0-suffix, chia kg không âm, z-index ladder & offline sync', () => {
  const gasSrc = fs.readFileSync(path.join(ROOT, 'appscritp_cx5.txt'), 'utf8');
  const cx1GasSrc = fs.readFileSync(path.join(ROOT, 'appscript_quetqr cx1.txt'), 'utf8');
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const vkSrc = fs.readFileSync(path.join(ROOT, 'virtual-keyboard.js'), 'utf8');

  // 1) GAS VM tests: combineValue_(0,0,1), layChiTietNguonGocCX5 > 12 bao, layUngVienGhepCX5 chặn X="CÒN", ghiGhepCX5 không đánh X mồ côi khi thiếu rowNeo
  const gasSb = { console, Math, Date, JSON, Object, Array, String, Number, Set, Map, RegExp, parseInt, parseFloat, isNaN, isFinite };
  vm.runInNewContext(gasSrc, gasSb);

  // P1-02: combineValue_(0, 0, 1) phải trả về 0, không sinh 0.01
  const c0 = gasSb.combineValue_(0, 0, 1);
  assert.strictEqual(c0.ok, true);
  assert.strictEqual(c0.val, 0, 'combineValue_(0, 0, 1) không được ghi 0.01 vào ô trống');
  const c1 = gasSb.combineValue_(0, 5, 1);
  assert.strictEqual(c1.ok, true);
  assert.strictEqual(c1.val, 5.01, 'combineValue_(0, 5, 1) phải gắn hậu tố .01 khi input > 0');

  const hdr29 = ['Mã Pallet','Ngày','MSP','QC','1','2','3','4','5','6','7','8','9','10','11','12','','Tổng','','Bao','Kg','','','Trạng thái','Ngày xuất','Loại xuất','Bao lẻ xuất','Tồn còn lại','LotID'];
  const fakeLsc5Rows = [
    hdr29,
    ['P3', '2026-12-01', '1118000001', '5.5mm', 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, '', 666, '', 15, 816, '', '', '', '', '', '', '', 'LOT_2ROW'],
    ['', '', '', '', 50, 50, 50, '', '', '', '', '', '', '', '', '', '', 150, '', 15, 816, '', '', '', '', '', '', '', '']
  ];
  const mockLsc5Sheet = {
    getLastRow: () => 4,
    getMaxColumns: () => 29,
    getRange: (r, c, nr, nc) => ({
      getValue: () => {
        const rowArr = fakeLsc5Rows[r - 2] || new Array(29).fill('');
        return rowArr[c - 1];
      },
      getValues: () => {
        const out = [];
        for (let i = 0; i < (nr || 1); i++) {
          const rowArr = fakeLsc5Rows[r - 2 + i] || new Array(29).fill('');
          out.push(rowArr.slice(c - 1, c - 1 + (nc || 1)));
        }
        return out;
      },
      getBackgrounds: () => Array.from({ length: nr || 1 }, () => new Array(nc || 1).fill('#ffffff'))
    })
  };
  gasSb.SpreadsheetApp = {
    getActiveSpreadsheet: () => ({
      getSpreadsheetTimeZone: () => 'Asia/Ho_Chi_Minh',
      getSheetByName: name => (name === 'LSC5' ? mockLsc5Sheet : null)
    }),
    flush: () => {}
  };
  const srcRes = gasSb.layChiTietNguonGocCX5({ row: 4 });
  assert.ok(!srcRes.error && Array.isArray(srcRes.nguon) && srcRes.nguon.length === 1, 'layChiTietNguonGocCX5 phải trả đủ 1 nguồn cho pallet 2 dòng');
  assert.strictEqual(srcRes.nguon[0].ngay, '2026-12-01', 'layChiTietNguonGocCX5 phải giữ đúng ngày ở dòng đầu block (không bị off-by-one)');
  assert.strictEqual(srcRes.nguon[0].kgList.length, 15, 'layChiTietNguonGocCX5 phải đọc đủ toàn bộ 15 bao (12 + 3), không mất 12 bao đầu');

  const rowsGhep = [
    hdr29,
    ['P3', '2026-12-05', '1118000001', '5.5mm', 50, 50, 50, 50, 50, 50, '', '', '', '', '', '', '', 300, '', 6, 300, '', '', 'CÒN', '', '', '50, 50', '200(4)', 'LOT_PARTIAL'],
    ['P4', '2026-12-06', '1118000001', '5.5mm', 60, 60, 60, 60, '', '', '', '', '', '', '', '', '', 240, '', 4, 240, '', '', '', '', '', '', '', 'LOT_OLD_OK'],
    ['P5', '2026-12-08', '1118000001', '5.5mm', 55, 55, 55, 55, 55, 55, '', '', '', '', '', '', '', 330, '', 6, 330, '', '', '', '', '', '', '', 'P1_1']
  ];
  const mockLsc5Ghep = {
    getLastRow: () => 5,
    getMaxColumns: () => 29,
    getRange: (r, c, nr, nc) => ({
      getValues: () => Array.from({ length: nr }, (_, i) => (rowsGhep[r - 2 + i] || new Array(29).fill('')).slice(c - 1, c - 1 + nc)),
      getBackgrounds: () => Array.from({ length: nr }, () => new Array(nc).fill('#ffffff'))
    })
  };
  gasSb.SpreadsheetApp = {
    getActiveSpreadsheet: () => ({
      getSpreadsheetTimeZone: () => 'Asia/Ho_Chi_Minh',
      getSheetByName: name => (name === 'LSC5' ? mockLsc5Ghep : null)
    }),
    flush: () => {}
  };
  const uv = gasSb.layUngVienGhepCX5({ dsQC: [{ msp: '1118000001', ten: '5.5mm' }], dateStr: '2026-12-08' });
  const kUv = uv['1118000001|5.5mm'];
  assert.ok(kUv, 'layUngVienGhepCX5 phải trả dữ liệu theo key MSP|Ten');
  assert.strictEqual(kUv.cu.length, 1, 'Phải loại bỏ pallet X="CÒN" khỏi danh sách ghép ngày cũ');
  assert.strictEqual(kUv.cu[0].row, 4, 'Chỉ giữ pallet chưa xuất dòng 4');
  assert.strictEqual(kUv.homNay.length, 1);
  assert.strictEqual(kUv.homNay[0].lotId, 'P1_1', 'homNay phải trả kèm lotId từ cột ẩn AC');

  // P0-06 + P0-07 + P0-02 + P2-13 static checks on GAS & CX1
  assert.ok(gasSrc.includes('!r.error && !r.partialError'), 'doPost không được cache kết quả batch khi partialError=true');
  assert.ok(gasSrc.includes('const itemReqId = it.requestId ? ("idem_cx5_"'), 'batchSubmitEntryX5 phải kiểm tra/ghi CacheService idempotency cho từng item.requestId');
  assert.ok(gasSrc.includes('lotIdToRowMap: lotIdToRowMap'), 'ghiGhepCX5 phải trả về lotIdToRowMap cho client');
  assert.ok(gasSrc.includes('Không tìm thấy dòng pallet hôm nay để ghép'), 'ghiGhepCX5 phải chặn lỗi trước khi đánh V="X" mồ côi');
  assert.ok(gasSrc.includes('alreadyExportedCount') && gasSrc.includes('reqMsp && blk.msp && blk.msp !== reqMsp'), 'danhDauXuatLSC5 phải chặn lệch MSP và bỏ qua dòng đã xuất');
  assert.ok(gasSrc.includes('tonKhoDanhSach_v1'), 'khoiTaoForm(forceRefresh) phải xóa cache tonKhoDanhSach_v1');
  assert.ok(cx1GasSrc.includes('alreadyExported:') && cx1GasSrc.includes('alreadyExportedCount'), 'danhDauXuatCX1 phải trả alreadyExported tránh vòng lặp hàng chờ vô tận');

  // 2) Frontend cx5.js pure-logic VM tests: P0-01, P0-08, P0-09, P0-11, P2-07
  const fnParseKg = cx5Src.match(/function parseKgInputCX5_\([^)]*\)\s*\{[\s\S]*?\n\}/);
  const fnRound1 = cx5Src.match(/function round1CX5_\([^)]*\)\s*\{[\s\S]*?\n\}/);
  const fnKhop = cx5Src.match(/function laKhopDoiChieuCX5_\([^)]*\)\s*\{[\s\S]*?\n\}/);
  const fnHash = cx5Src.match(/function hashStrCX5_\([^)]*\)\s*\{[\s\S]*?\n\}/);
  const fnKey = cx5Src.match(/function keyQCX5\([^)]*\)\s*\{[\s\S]*?\n\}/);
  const fnUpSave = cx5Src.match(/function upsertPendingSaveCX5_\([^)]*\)\s*\{[\s\S]*?\n\}/);
  const fnUpLsc5 = cx5Src.match(/function upsertPendingLsc5SessionCX5_\([^)]*\)\s*\{[\s\S]*?\n\}/);
  assert.ok(fnParseKg && fnRound1 && fnKhop && fnHash && fnKey && fnUpSave && fnUpLsc5, 'Thiếu helper lõi v2.83 trong cx5.js');

  const cx5Sb = { Math, Number, String, Array, Object, Set, Map, parseFloat, isFinite };
  vm.runInNewContext([fnParseKg[0], fnRound1[0], fnKhop[0], fnHash[0], fnKey[0], fnUpSave[0], fnUpLsc5[0]].join('\n'), cx5Sb);

  assert.strictEqual(cx5Sb.parseKgInputCX5_('50,5'), 50.5, 'parseKgInputCX5_ phải hỗ trợ dấu phẩy thập phân');
  assert.strictEqual(cx5Sb.laKhopDoiChieuCX5_(0, 0.04), false, 'kho.kg = 0.04 vs sx = 0 không được tính là khớp');
  assert.strictEqual(cx5Sb.laKhopDoiChieuCX5_(50.05, 50.05), true, 'Số khớp chuẩn 0.1kg phải trả true');
  assert.notStrictEqual(
    cx5Sb.hashStrCX5_('P1|2026-12-08|M1|1,2'),
    cx5Sb.hashStrCX5_('P1|2026-12-08|M1|3,4'),
    'hashStrCX5_ phải sinh batchReqId khác nhau cho 2 tập seqList khác nhau'
  );

  // P0-08: upsertPendingSaveCX5_ gộp bản ghi cùng phiên+key có giao seqList, không nuốt phiên khác cùng ngày
  const pendSaves = [];
  cx5Sb.upsertPendingSaveCX5_(pendSaves, { id: 'a1', idPhien: 'P1', key: 'M1|T1', seqList: [1], bao: 1, kg: 50 });
  cx5Sb.upsertPendingSaveCX5_(pendSaves, { id: 'a2', idPhien: 'P1', key: 'M1|T1', seqList: [1, 2], bao: 2, kg: 100 });
  cx5Sb.upsertPendingSaveCX5_(pendSaves, { id: 'b1', idPhien: 'P2', key: 'M1|T1', seqList: [1], bao: 1, kg: 50 });
  assert.strictEqual(pendSaves.length, 2, 'upsertPendingSaveCX5_ phải gộp bản ghi cùng phiên chồng seq và giữ riêng phiên khác');
  assert.strictEqual(pendSaves[0].id, 'a2', 'Bản ghi mới cùng phiên phải thay thế bản ghi cũ để không gửi đúp');

  // P0-08: upsertPendingLsc5SessionCX5_ hợp nhất thêm lượt 2 của NHAP_TRA khi mất mạng
  const pendMarks = [];
  cx5Sb.upsertPendingLsc5SessionCX5_(pendMarks, { id: 'LSC5_NT_P1', lsc5SessionEntries: [{ dateStr: '2026-12-08', msp: 'M1', ten: 'T1', lots: [{ lotId: 'P1_1', kgList: [50] }] }] });
  cx5Sb.upsertPendingLsc5SessionCX5_(pendMarks, { id: 'LSC5_NT_P1', lsc5SessionEntries: [{ dateStr: '2026-12-08', msp: 'M1', ten: 'T1', lots: [{ lotId: 'P1_2', kgList: [60] }] }] });
  assert.strictEqual(pendMarks.length, 1);
  assert.strictEqual(pendMarks[0].lsc5SessionEntries[0].lots.length, 2, 'upsertPendingLsc5SessionCX5_ phải gộp đủ cả 2 lượt NHAP_TRA thay vì bỏ qua lượt 2');

  // P0-09: Chia theo cent (0.01 kg) không bao giờ sinh bao âm
  assert.ok(cx5Src.includes('const totalCents = Math.round(kgClean * 100);'), 'themDongCX5 phải chia kg nhiều bao theo số nguyên 0.01kg chống bao âm');
  const totalCents = Math.round(101 * 100);
  const baseCents = Math.floor(totalCents / 200);
  const remCents = totalCents - baseCents * 200;
  let sumCents = 0, minCents = Infinity;
  for (let i = 0; i < 200; i++) {
    const c = baseCents + (i < remCents ? 1 : 0);
    sumCents += c;
    if (c < minCents) minCents = c;
  }
  assert.strictEqual(sumCents, 10100, 'Tổng 200 bao phải đúng chính xác 101.00 kg');
  assert.ok(minCents > 0, 'Không bao nào được âm hoặc bằng 0');

  // 3) HTML, CSS Z-Index Ladder, App.js & VirtualKeyboard checks
  assert.ok(htmlSrc.includes('ti-arrows-left-right') && !htmlSrc.includes('ti-arrows-Left-right'), 'index.html phải sửa typo ti-arrows-left-right');
  assert.ok(htmlSrc.includes('z-index:100400;') && htmlSrc.includes('onkeydown="onKeydownSXCX5(event)"') && htmlSrc.includes('onkeydown="onKeydownSLLuotCX5(event)"'), 'index.html thiếu z-index 100400 hoặc keydown cho SX/SLLuot');
  assert.ok(cssSrc.includes('z-index: 9500;') && cssSrc.includes('z-index: 100050;') && cssSrc.includes('z-index: 100100;') && cssSrc.includes('z-index: 100200;') && cssSrc.includes('z-index: 100300;'), 'style.css phải đảm bảo thang z-index: mang(9500) < xoay(100050) < overlay(100100) < VK(100200) < confirm(100300)');
  assert.ok(!appSrc.includes('"lichSuCX5"') && appSrc.includes('"lichSuX5"'), 'app.js phải dùng ID đúng lichSuX5');
  assert.ok(appSrc.includes('window.ngayTuDongCX5') && appSrc.includes('dongXacNhanCX5(false, { isDismiss: true })'), 'app.js phải có ngayTuDongCX5 và isDismiss cho nút Back');
  assert.ok(!appSrc.includes(".closest('.cx5-swipe-row')"), 'app.js phải dọn listener legacy .cx5-swipe-row');
  assert.ok(vkSrc.includes('function isElementVisible(el)'), 'virtual-keyboard.js phải có kiểm tra isElementVisible chống mở/kẹt bàn phím trên ô ẩn');
});

// 33. Kiến trúc CHỈ 2027 (trên nền v2.83): LSC5 (chỉ Nhập SX) + LSCX (9 loại nhập ngoài SX), đối chiếu xuất kép, CX1 Cách A, Tồn kho X5/X1 & merge lscxEntries offline
test('Kiến trúc CHỈ 2027 (v2.83): LSC5 + LSCX, 21 loại, X5/X1, CX1 Cách A, Tồn kho Kho X5/X1 & upsert lscxEntries', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const cx1Src = fs.readFileSync(path.join(ROOT, 'cx1.js'), 'utf8');
  const tkSrc = fs.readFileSync(path.join(ROOT, 'tonkho.js'), 'utf8');

  assert.ok(cx1Src.includes('postGas("CHI_2027"'), 'cx1.js chưa chuyển sang endpoint CHI_2027');
  assert.ok(cx1Src.includes('cx1_danh_sach_qc_2027'), 'cx1.js chưa đổi key cache 2027');
  assert.ok(cx1Src.includes('dateStr: dNgay') && cx1Src.includes('lotId: recordId'), 'cx1.js thiếu dateStr hoặc lotId cho Cách A');
  assert.ok(tkSrc.includes('item.kho === "X1" || item.kho === "FOR"') && tkSrc.includes('"Kho X1" : "Kho X5"'), 'tonkho.js chưa cập nhật Kho X1 / Kho X5');
  assert.ok(tkSrc.includes('i.vung === "X5" || i.vung === "NORMAL"'), 'tkLocDanhSach chưa hỗ trợ vung X5/X1');
  assert.ok(cx5Src.includes('lsc5SessionEntries: []') && cx5Src.includes('lscxEntries: lscxEntries'), 'dongBoTrucTiepCX5 chưa tách lscxEntries khỏi lsc5SessionEntries');
  assert.ok(cx5Src.includes('action: "layTonChuaXuatLSCX"') && cx5Src.includes('action: "danhDauXuatLSCX"'), 'cx5.js thiếu action LSCX');
  assert.ok(cx5Src.includes('action: "ghiLSCX"'), 'dongBoOfflineCX5/dongBoTrucTiepCX5 thiếu đồng bộ bù ghiLSCX');
  assert.ok(cx5Src.includes('usedLotRowsLSC5') && cx5Src.includes('usedLotRowsLSCX'), 'layUngVienKgChoQCCX5 chưa tách riêng tập dòng LSC5 vs LSCX');
  assert.ok(cx5Src.includes('cx5_msp_cache_2027_'), 'cx5.js chưa tách key cache localStorage 2027');

  const helperChunk = [
    cx5Src.match(/const CX5_LOAI_META = \{[\s\S]*?\};/)[0],
    cx5Src.match(/function chuanHoaLoaiCX5_\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function isNhapTraCX5_\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function isVungX1CX5_\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function chuanHoaVungCX5_\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function isXuatCX5\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function locMspTheoLoaiCX5_\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function keyQCX5\([\s\S]*?\n\}/)[0],
    cx5Src.match(/function upsertPendingLsc5SessionCX5_\([\s\S]*?\n\}/)[0]
  ].join('\n');
  const sb = { Array, Set, Map, String, Math, Date, loaiCX5: 'NHAP_SX' };
  vm.runInNewContext(helperChunk, sb);
  assert.strictEqual(sb.chuanHoaLoaiCX5_('XUAT_SX'), 'XUAT_55');
  assert.strictEqual(sb.chuanHoaLoaiCX5_('NHAP_FOR'), 'NHAP_X1');
  assert.strictEqual(sb.chuanHoaLoaiCX5_('XUAT_PHE'), 'VA_LUOI');
  assert.strictEqual(sb.chuanHoaLoaiCX5_('XUAT_TRA'), 'XUAT_TRA_X1');
  assert.strictEqual(sb.chuanHoaLoaiCX5_('NHAP_TRA_DET'), 'NHAP_TRA');
  assert.strictEqual(sb.isNhapTraCX5_('NHAP_TRA'), true);
  assert.strictEqual(sb.isNhapTraCX5_('NHAP_TRA_SS'), true);
  assert.strictEqual(sb.isNhapTraCX5_('NHAP_TRA_KH'), true);
  assert.strictEqual(sb.isNhapTraCX5_('NHAP_SX'), false);
  assert.strictEqual(sb.isNhapTraCX5_('XUAT_TRA_SS'), false);
  assert.strictEqual(sb.chuanHoaVungCX5_('FOR'), 'X1');
  assert.strictEqual(sb.chuanHoaVungCX5_('NORMAL'), 'X5');

  // Kiểm tra upsertPendingLsc5SessionCX5_ hợp nhất lscxEntries theo lotId khi rớt mạng nhiều lượt
  const pm27 = [];
  sb.upsertPendingLsc5SessionCX5_(pm27, { id: 'LSCX_NT_P1', lsc5SessionEntries: [], lscxEntries: [{ lotId: 'LSCX_1', msp: 'M1', bao: 2, kg: 100 }] });
  sb.upsertPendingLsc5SessionCX5_(pm27, { id: 'LSCX_NT_P1', lsc5SessionEntries: [], lscxEntries: [{ lotId: 'LSCX_2', msp: 'M1', bao: 3, kg: 150 }] });
  assert.strictEqual(pm27.length, 1);
  assert.strictEqual(pm27[0].lscxEntries.length, 2, 'upsertPendingLsc5SessionCX5_ phải gộp đủ 2 lượt lscxEntries khác lotId');

  const sampleList = [
    { msp: 'M1', vung: 'X5' },
    { msp: 'M1', vung: 'X1' },
    { msp: 'M2', vung: 'X1' }
  ];
  assert.strictEqual(sb.locMspTheoLoaiCX5_(sampleList, 'NHAP_SX').length, 1, 'NHAP_SX chỉ giữ X5');
  assert.strictEqual(sb.locMspTheoLoaiCX5_(sampleList, 'NHAP_X1').length, 2, 'NHAP_X1 chỉ giữ X1');
  assert.strictEqual(sb.locMspTheoLoaiCX5_(sampleList, 'X1_TRA').length, 1, 'X1_TRA chỉ giữ X5');
  assert.strictEqual(sb.locMspTheoLoaiCX5_(sampleList, 'MUA_NGOAI').length, 1, 'MUA_NGOAI chỉ giữ X5');
  for (const nt of ['NHAP_TRA', 'NHAP_TRA_SS', 'NHAP_TRA_VL', 'NHAP_TRA_NM', 'NHAP_TRA_GC', 'NHAP_TRA_KH']) {
    assert.strictEqual(sb.locMspTheoLoaiCX5_(sampleList, nt).length, 3, nt + ' hiện đủ X5 & X1');
  }
  for (const xt of ['XUAT_55', 'XUAT_TRA_X1', 'XUAT_TRA_SS']) {
    assert.strictEqual(sb.locMspTheoLoaiCX5_(sampleList, xt).length, 3, xt + ' hiện đủ X5 & X1');
  }
});

// 34. LSC5 tách độc lập Nhập/Xuất (v2.85): không tô nền cứng #fde68a lên E:P, ghi A=Mã Pallet & X..AB đối chiếu sạch
test('LSC5 tách độc lập Nhập/Xuất: không tô nền cứng #fde68a trên E:P, ghi A=Mã Pallet & chỉ cập nhật X..AB khi xuất', () => {
  const gasSrc = fs.readFileSync(path.join(ROOT, 'appscritp_cx5.txt'), 'utf8');
  const opLog = [];
  const hdr29 = ['Mã Pallet','Ngày','MSP','QC','1','2','3','4','5','6','7','8','9','10','11','12','','Tổng','','Bao','Kg','','','Trạng thái','Ngày xuất','Loại xuất','Bao lẻ xuất','Tồn còn lại','LotID'];
  const grid = [
    hdr29.slice(),
    ['P3', '2026-12-08', '1118000001', '5.5mm', 50, 51, '', '', '', '', '', '', '', '', '', '', '', 101, '', 2, 101, '', '', '', '', '', '', '', 'LOT_R3'],
    ['P4', '2026-12-08', '1118000001', '5.5mm', 60, 61, '', '', '', '', '', '', '', '', '', '', '', 121, '', 2, 121, '', '', '', '', '', '', '', 'LOT_R4'],
    ['P5', '2026-12-08', '1118000001', '5.5mm', 55, 56, '', '', '', '', '', '', '', '', '', '', '', 111, '', 2, 111, '', '', '', '', '', '', '', 'LOT_R5']
  ];
  const mockSh = {
    getLastRow: () => 1 + grid.length,
    getMaxRows: () => 1 + grid.length,
    getMaxColumns: () => 29,
    isColumnHiddenByUser: col => col === 29,
    hideColumns: () => {},
    showColumns: () => {},
    getRange: (r, c, nr, nc) => ({
      getValue: () => ((grid[r - 2] || [])[c - 1] ?? ''),
      setValue: v => { while (grid.length <= r - 2) grid.push(new Array(29).fill('')); grid[r - 2][c - 1] = v; },
      getValues: () => Array.from({ length: nr || 1 }, (_, i) => (grid[r - 2 + i] || new Array(29).fill('')).slice(c - 1, c - 1 + (nc || 1))),
      getBackgrounds: () => Array.from({ length: nr || 1 }, () => new Array(nc || 1).fill('#ffffff')),
      setNumberFormat: () => {},
      setValues: v => {
        opLog.push({ op: 'setValues', r, c, nr: v.length, nc: v[0] ? v[0].length : 0 });
        for (let i = 0; i < v.length; i++) {
          while (grid.length <= r - 2 + i) grid.push(new Array(29).fill(''));
          for (let j = 0; j < v[i].length; j++) grid[r - 2 + i][c - 1 + j] = v[i][j];
        }
      },
      setBackground: color => { opLog.push({ op: 'setBackground', r, c, nr: nr || 1, nc: nc || 1, color }); }
    }),
    getRangeList: cells => ({ setBackground: color => { opLog.push({ op: 'rangeListSetBackground', cells: cells.slice(), color }); } })
  };
  const sb = {
    LockService: { getDocumentLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSpreadsheetTimeZone: () => 'Asia/Ho_Chi_Minh',
        getSheetByName: n => (n === 'LSC5' ? mockSh : null)
      }),
      flush: () => {}
    },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Utilities: { formatDate: () => '10/12/2026' },
    Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, isFinite, isNaN, parseFloat, parseInt
  };
  vm.runInNewContext(gasSrc, sb);

  const resMarkLast = sb.danhDauXuatLSC5({
    marks: [{ type: 'LOT', row: 5, palletId: 'P5', msp: '1118000001' }],
    dateStr: '2026-12-10',
    loaiText: 'Xuất 55'
  });
  assert.strictEqual(resMarkLast.success, true);
  assert.strictEqual(opLog.some(o => o.op === 'rangeListSetBackground'), false, 'Tuyệt đối không tô màu nền cứng #fde68a trên E:P');
  assert.deepStrictEqual(grid[3].slice(23, 28), ['ĐÃ XUẤT', '10/12/2026', 'Xuất 55', '', '']);

  opLog.length = 0;
  const resGhep = sb.ghiGhepCX5({
    dateStr: '2026-12-10',
    sessionEntries: [{ dateStr: '2026-12-10', msp: '1118000001', ten: '5.5mm', lots: [{ lotId: 'NEW_L1', kgList: [50, 51] }] }],
    groups: []
  });
  assert.strictEqual(resGhep.success, true);
  assert.strictEqual(grid[4][0], 'P6');
  assert.ok(opLog.some(o => o.op === 'setBackground' && o.r === 6 && o.c === 1 && o.nr === 1 && o.nc === 28 && o.color === null), 'ghiGhepCX5 phải xóa nền trắng (null) dòng mới ghi');
});

console.log(`\nKết quả kiểm thử: ${passed} đạt / ${failed} lỗi.`);
if (failed > 0) process.exit(1);
