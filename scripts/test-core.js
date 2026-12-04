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
  'config.js', 'perf-probe.js', 'perf-lab.js', 'app.js', 'scanner-core.js', 'quetqr.js', 'cx1.js',
  'cx5.js', 'btp.js', 'tp.js', 'kiemke.js', 'tonkho.js', 'sw.js', 'build-web.js'
];
test('Cú pháp 14 file JS lõi hợp lệ', () => {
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
  for (const key of ['APP_QR', 'CX1_CX5_QR', 'TON_KHO_CX5', 'BTP']) {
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

// 11. Kiểm tra nâng cấp CX5 (Xuất Chỉ X1, Swipe chỉ icon Sửa/Xóa, Xuất không chia từng bao, 2 nút gửi độc lập, XUAT_VA)
test('CX5 (v2.60): Xuất Chỉ X1, swipe icon-only, Xuất lưu 1 dòng bao/kg, 2 nút gửi Sheet tháng & LSC5, XUAT_VA đồng bộ', () => {
  const cx5Src = fs.readFileSync(path.join(ROOT, 'cx5.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const sidebarSrc = fs.readFileSync(path.join(ROOT, 'sidebar.txt'), 'utf8');
  const gasMain = fs.readFileSync(path.join(ROOT, 'appscript_cx5', '00_Main.js'), 'utf8');
  const gasBundle = fs.readFileSync(path.join(ROOT, 'appscritp_cx5.txt'), 'utf8');

  // 1) Xuất Chỉ X1: truyền isXuat vào tkLocDanhSach ở cả 2 chỗ + chỉ báo vùng xuất
  assert.ok(cx5Src.includes('tkLocDanhSach(mspDataCX5, query, 50, isXuat)'), 'onInputCX5 chưa truyền isXuat cho tkLocDanhSach');
  assert.ok(cx5Src.includes('tkLocDanhSach(mspDataCX5, query, 30, isXuatCX5(loaiCX5))'), 'onInputSLLuotCX5 chưa truyền isXuatCX5');
  assert.ok(htmlSrc.includes('id="cx5-vung-indicator"'), 'Thiếu thanh chỉ báo vùng xuất trong index.html');

  // 2) Swipe chỉ icon (không chữ) + hàm xoaLuotCX5 + Xuất lưu 1 dòng nguyên bao/kg
  assert.ok(cx5Src.includes('kq-swipe-actions--icon-dual'), 'Thiếu class swipe icon-only cho CX5');
  assert.ok(cx5Src.includes('function xoaLuotCX5('), 'Thiếu hàm xóa cả lượt xoaLuotCX5');
  assert.ok(cx5Src.includes('function luuSuaLuotXuatCX5('), 'Thiếu hàm sửa trực tiếp Bao/Kg phần Xuất');
  assert.ok(cx5Src.includes('function soBaoDongCX5_('), 'Thiếu helper soBaoDongCX5_');
  const swipeBlock = cx5Src.slice(cx5Src.indexOf('kq-swipe-actions--icon-dual'), cx5Src.indexOf('kq-swipe-actions--icon-dual') + 450);
  assert.ok(!swipeBlock.includes('<span>Sửa</span>') && !swipeBlock.includes('<span>Xóa</span>'), 'Nút swipe CX5 không được kèm chữ Sửa/Xóa');

  // 3) 2 nút gửi độc lập phần Xuất (Sheet tháng + Sheet LSC5)
  assert.ok(htmlSrc.includes('id="cx5-btn-dongbo-lsc5"'), 'Thiếu nút gửi Sheet LSC5 trong index.html');
  assert.ok(cx5Src.includes('async function dongBoLSC5XuatCX5('), 'Thiếu hàm dongBoLSC5XuatCX5');
  assert.ok(cx5Src.includes('lsc5Marks: []'), 'dongBoTrucTiepCX5 phải để lsc5Marks: [] khi gửi riêng Sheet tháng');

  // 4) Đồng bộ XUAT_VA trên toàn bộ App, Sidebar và GAS
  assert.ok(htmlSrc.includes('data-value="XUAT_VA"') && !htmlSrc.includes('data-value="XUAT_PHE"'), 'index.html chưa đổi sang XUAT_VA');
  assert.ok(cx5Src.includes('XUAT_VA:') && cx5Src.includes('if (k === "XUAT_PHE") return "XUAT_VA"'), 'cx5.js thiếu XUAT_VA hoặc tương thích ngược XUAT_PHE');
  assert.ok(sidebarSrc.includes('value="XUAT_VA"'), 'sidebar.txt chưa đổi sang XUAT_VA');
  assert.ok(gasMain.includes('XUAT_VA:'), 'appscript_cx5/00_Main.js thiếu XUAT_VA');
  assert.ok(gasBundle.includes('XUAT_VA:'), 'appscritp_cx5.txt chưa đồng bộ XUAT_VA (chạy npm run build:gas)');
});

console.log(`\nKết quả kiểm thử: ${passed} đạt / ${failed} lỗi.`);
if (failed > 0) process.exit(1);
