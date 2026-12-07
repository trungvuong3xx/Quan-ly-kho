// Nếu đang chạy trong ứng dụng APK Capacitor (protocol capacitor: hoặc native Android):
// Hủy Service Worker và dọn sạch mọi bộ nhớ đệm còn sót
const laCapacitorNative = self.location.protocol === 'capacitor:' ||
  (self.location.hostname === 'localhost' && !self.location.port && !self.location.search.includes('pwa_test'));

if (laCapacitorNative) {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', event => {
    event.waitUntil(
      caches.keys()
        .then(keys => Promise.all(keys.map(k => caches.delete(k))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.claim())
    );
  });
} else {
  // ── Service Worker chuẩn PWA cho Web (GitHub Pages) ────────────────────────
  // 3 kho cache tách biệt:
  //   1. SHELL_CACHE : App Shell nội bộ (HTML/CSS/JS/manifest) — Precache Atomic theo phiên bản
  //   2. VENDOR_CACHE: Thư viện & Icon ít thay đổi — Giữ lại qua các lần deploy App Shell
  //   3. FONTS_CACHE : Google Fonts cross-origin whitelist — Giới hạn số lượng entry
  const SHELL_CACHE = 'kho-shell-v200';
  const VENDOR_CACHE = 'kho-vendor-v1';
  const FONTS_CACHE = 'kho-fonts-v1';
  const MAX_FONT_ENTRIES = 25;
  const KEEP_CACHES = new Set([SHELL_CACHE, VENDOR_CACHE, FONTS_CACHE]);

  const SHELL_ASSETS = [
    './index.html',
    './style.css',
    './themes.css',
    './config.js',
    './perf-probe.js',
    './app.js',
    './scanner-core.js',
    './virtual-keyboard.js',
    './quetqr.js',
    './kiemke.js',
    './cx1.js',
    './cx5.js',
    './btp.js',
    './tp.js',
    './tonkho.js',
    './perf-lab.js',
    './manifest.json'
  ];

  const VENDOR_ASSETS = [
    './icon-192.png',
    './icon-512.png',
    './apple-touch-icon.png',
    './favicon.png',
    './lib/tabler-icons.min.css',
    './lib/fonts/tabler-icons.woff2',
    './lib/qrcode.min.js',
    './lib/zxing.min.js'
  ];

  // Thư viện nạp lười nặng (882 KB): chỉ cache vào VENDOR_CACHE khi người dùng thực sự gọi
  const LAZY_VENDOR_ASSETS = [
    './lib/xlsx.full.min.js'
  ];

  // Danh sách host API nghiệp vụ tuyệt đối KHÔNG bao giờ chặn hay cache
  const API_DENY_HOSTS = [
    'script.google.com',
    'script.googleusercontent.com',
    'sheets.googleapis.com'
  ];

  const FONT_STYLE_HOST = 'fonts.googleapis.com';
  const FONT_FILE_HOST = 'fonts.gstatic.com';

  function chuanHoaUrl_(relOrAbs) {
    const u = new URL(relOrAbs, self.location.href);
    u.search = '';
    u.hash = '';
    if (u.pathname.endsWith('/')) {
      u.pathname = u.pathname + 'index.html';
    }
    return u.href;
  }

  const INDEX_URL = chuanHoaUrl_('./index.html');
  const SHELL_KEY_SET = new Set(SHELL_ASSETS.map(chuanHoaUrl_));
  const VENDOR_KEY_SET = new Set(VENDOR_ASSETS.map(chuanHoaUrl_));
  const LAZY_VENDOR_KEY_SET = new Set(LAZY_VENDOR_ASSETS.map(chuanHoaUrl_));

  function laHostBiCam_(hostname) {
    const h = (hostname || '').toLowerCase();
    return API_DENY_HOSTS.some(d => h === d || h.endsWith('.' + d));
  }

  function khopContentType_(urlStr, res) {
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct) return true;
    const p = new URL(urlStr).pathname.toLowerCase();
    if (p.endsWith('.js')) return ct.includes('javascript') || ct.includes('ecmascript');
    if (p.endsWith('.css')) return ct.includes('text/css');
    if (p.endsWith('.json')) return ct.includes('json');
    if (p.endsWith('.html') || p.endsWith('/')) return ct.includes('text/html');
    if (p.endsWith('.png')) return ct.includes('image/');
    if (p.endsWith('.woff2') || p.endsWith('.woff') || p.endsWith('.ttf')) {
      return ct.includes('font') || ct.includes('woff') || ct.includes('octet-stream');
    }
    return true;
  }

  function kiemTraResponseHopLe_(urlStr, res, allowCors) {
    if (!res || res.status !== 200) return false;
    if (allowCors) {
      if (res.type !== 'cors' && res.type !== 'basic') return false;
    } else {
      if (res.type !== 'basic' || res.redirected) return false;
    }
    return khopContentType_(urlStr, res);
  }

  async function precacheTheoLo_(cache, urls, opts) {
    const o = opts || {};
    const batchSize = o.concurrency || 6;
    for (let i = 0; i < urls.length; i += batchSize) {
      const batch = urls.slice(i, i + batchSize);
      await Promise.all(batch.map(async (rawUrl) => {
        const cleanHref = chuanHoaUrl_(rawUrl);
        if (o.onlyMissing) {
          const existed = await cache.match(cleanHref);
          if (existed) return;
        }
        const req = new Request(cleanHref, { cache: 'no-store' });
        const res = await fetch(req);
        if (!kiemTraResponseHopLe_(cleanHref, res, false)) {
          throw new Error('Phản hồi không hợp lệ khi precache: ' + rawUrl + ' (status ' + (res ? res.status : 'null') + ')');
        }
        await cache.put(cleanHref, res);
      }));
    }
  }

  async function catGiamCache_(cacheName, maxEntries) {
    try {
      const cache = await caches.open(cacheName);
      const keys = await cache.keys();
      if (keys.length <= maxEntries) return;
      const excess = keys.length - maxEntries;
      for (let i = 0; i < excess; i++) {
        await cache.delete(keys[i]);
      }
    } catch (e) {}
  }

  function taoPhanHoiOfflineHtml_() {
    return new Response(
      '<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Ngoại tuyến - Quản Lý Kho</title>' +
      '<style>body{font-family:system-ui,sans-serif;background:#0b1415;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;}' +
      '.box{max-width:360px;background:#132022;border:1px solid #24383b;border-radius:16px;padding:24px;}' +
      'button{margin-top:16px;background:#f59e0b;color:#0b1415;border:none;border-radius:10px;padding:10px 18px;font-weight:700;cursor:pointer;}</style>' +
      '</head><body><div class="box"><h2>Không có kết nối mạng</h2>' +
      '<p>Trình duyệt chưa có đủ dữ liệu giao diện ngoại tuyến. Vui lòng kết nối mạng và tải lại.</p>' +
      '<button onclick="location.reload()">Thử lại</button></div></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  // ── Giao tiếp với trang chính ──────────────────────────────────────────────
  self.addEventListener('message', event => {
    const data = event.data;
    const action = (typeof data === 'string') ? data : (data && data.action);
    if (action === 'SKIP_WAITING' || action === 'skipWaiting') {
      self.skipWaiting();
      return;
    }
    if (action === 'GET_SW_STATUS' && event.ports && event.ports[0]) {
      caches.keys().then(keys => {
        event.ports[0].postMessage({
          shellCache: SHELL_CACHE,
          vendorCache: VENDOR_CACHE,
          fontsCache: FONTS_CACHE,
          caches: keys
        });
      }).catch(() => {});
      return;
    }
    if (action === 'CLEAR_ALL_CACHES') {
      const done = caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))));
      event.waitUntil(done.then(() => {
        if (event.ports && event.ports[0]) event.ports[0].postMessage({ cleared: true });
      }));
    }
  });

  // ── INSTALL: Precache nguyên khối (Atomic) — KHÔNG gọi skipWaiting() tự động ──
  // Nếu bất kỳ file App Shell lõi nào lỗi, install sẽ thất bại sạch sẽ và giữ nguyên bản cũ.
  self.addEventListener('install', event => {
    event.waitUntil((async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      await precacheTheoLo_(shellCache, SHELL_ASSETS, { concurrency: 6, onlyMissing: false });

      const vendorCache = await caches.open(VENDOR_CACHE);
      await precacheTheoLo_(vendorCache, VENDOR_ASSETS, { concurrency: 6, onlyMissing: true });
    })());
  });

  // ── ACTIVATE: Chỉ xóa các kho cache cũ không nằm trong KEEP_CACHES ─────────
  self.addEventListener('activate', event => {
    event.waitUntil(
      caches.keys().then(cacheNames => Promise.all(
        cacheNames.map(cacheName => {
          if (!KEEP_CACHES.has(cacheName)) {
            return caches.delete(cacheName);
          }
        })
      )).then(() => self.clients.claim())
    );
  });

  // ── FETCH: Định tuyến rõ ràng theo nhóm tài nguyên, tuyệt đối bypass API ───
  self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    let url;
    try {
      url = new URL(req.url);
    } catch (e) {
      return;
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (req.headers.has('range') || req.headers.has('authorization')) return;
    if (laHostBiCam_(url.hostname)) return;

    // Nhánh 1: Tài nguyên cùng origin (App Shell & Vendor)
    if (url.origin === self.location.origin) {
      if (/[?&](token|api_?key|auth|secret)=/i.test(url.search)) return;

      // 1a. Navigation request -> luôn trả index.html từ SHELL_CACHE, fallback an toàn khi offline
      if (req.mode === 'navigate') {
        event.respondWith((async () => {
          const cache = await caches.open(SHELL_CACHE);
          const cached = await cache.match(INDEX_URL);
          if (cached) return cached;
          try {
            const netRes = await fetch(new Request(INDEX_URL, { cache: 'no-store' }));
            if (kiemTraResponseHopLe_(INDEX_URL, netRes, false)) {
              cache.put(INDEX_URL, netRes.clone()).catch(() => {});
              return netRes;
            }
          } catch (e) {}
          return taoPhanHoiOfflineHtml_();
        })());
        return;
      }

      const cleanHref = chuanHoaUrl_(url.href);

      // 1b. App Shell lõi -> Cache-First nguyên khối (KHÔNG SWR ghi đè chéo tránh lệch HTML/CSS/JS)
      if (SHELL_KEY_SET.has(cleanHref)) {
        event.respondWith((async () => {
          const cache = await caches.open(SHELL_CACHE);
          const cached = await cache.match(cleanHref);
          if (cached) return cached;
          try {
            const netRes = await fetch(req);
            if (kiemTraResponseHopLe_(cleanHref, netRes, false)) {
              cache.put(cleanHref, netRes.clone()).catch(() => {});
            }
            return netRes;
          } catch (e) {
            return new Response('', { status: 503, statusText: 'Offline' });
          }
        })());
        return;
      }

      // 1c. Thư viện & Icon cục bộ (bao gồm nạp lười lib/xlsx.full.min.js) -> Cache-First vào VENDOR_CACHE
      if (VENDOR_KEY_SET.has(cleanHref) || LAZY_VENDOR_KEY_SET.has(cleanHref)) {
        event.respondWith((async () => {
          const cache = await caches.open(VENDOR_CACHE);
          const cached = await cache.match(cleanHref);
          if (cached) return cached;
          try {
            const netRes = await fetch(req);
            if (kiemTraResponseHopLe_(cleanHref, netRes, false)) {
              cache.put(cleanHref, netRes.clone()).catch(() => {});
            }
            return netRes;
          } catch (e) {
            return new Response('', { status: 503, statusText: 'Offline' });
          }
        })());
        return;
      }

      return;
    }

    // Nhánh 2: Google Fonts stylesheet (Stale-While-Revalidate, giữ nguyên query string)
    if (url.hostname === FONT_STYLE_HOST) {
      event.respondWith((async () => {
        const cache = await caches.open(FONTS_CACHE);
        const cached = await cache.match(req);
        const netPromise = fetch(req).then(netRes => {
          if (netRes && netRes.status === 200 && (netRes.type === 'cors' || netRes.type === 'basic')) {
            cache.put(req, netRes.clone()).then(() => catGiamCache_(FONTS_CACHE, MAX_FONT_ENTRIES)).catch(() => {});
          }
          return netRes;
        }).catch(() => null);
        if (cached) return cached;
        const fresh = await netPromise;
        return fresh || new Response('', { status: 503, statusText: 'Offline' });
      })());
      return;
    }

    // Nhánh 3: Google Fonts file .woff2 (Cache-First có giới hạn 25 mục)
    if (url.hostname === FONT_FILE_HOST) {
      event.respondWith((async () => {
        const cache = await caches.open(FONTS_CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const netRes = await fetch(req);
          if (netRes && netRes.status === 200 && (netRes.type === 'cors' || netRes.type === 'basic')) {
            cache.put(req, netRes.clone()).then(() => catGiamCache_(FONTS_CACHE, MAX_FONT_ENTRIES)).catch(() => {});
          }
          return netRes;
        } catch (e) {
          return new Response('', { status: 503, statusText: 'Offline' });
        }
      })());
      return;
    }

    // Mọi request cross-origin khác: bỏ qua hoàn toàn để trình duyệt xử lý tự nhiên
  });
}
