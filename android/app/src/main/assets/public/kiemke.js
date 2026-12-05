// ── Kiểm kê ─────────────────────────────────────────────
let dsQuetKiemKe = [];
let tapMaDaQuetKK = new Set();
let mapKhoaKK = new Map();
let batch = [];
let dangQuetKK = false;
let zxingReaderKK = null;
let ngayKiemKe = null;
const KK_DODANG_KEY = "kk_phien_dodang";
const KK_INFO_CACHE_KEY = "kk_info_cache";
let kkInfoCacheMap = null;
let _timerLuuPhienKK = null;

function docInfoCacheKK_() {
  if (kkInfoCacheMap) return kkInfoCacheMap;
  kkInfoCacheMap = {};
  try {
    const raw = localStorage.getItem(KK_INFO_CACHE_KEY);
    if (raw) Object.assign(kkInfoCacheMap, JSON.parse(raw));
  } catch (e) {}
  // Nạp bổ sung danh mục cục bộ sẵn có từ Quét QR / CX1 để tra cứu 0ms
  ["qr_danh_sach_qc", "cx1_danh_sach_qc"].forEach(k => {
    try {
      const arr = JSON.parse(localStorage.getItem(k) || "[]");
      if (Array.isArray(arr)) {
        arr.forEach(it => {
          const m = String(it && it.msp || "").trim().toUpperCase();
          if (m && !kkInfoCacheMap[m] && it.ten) {
            kkInfoCacheMap[m] = { ten: it.ten, mau: it.mau || "—" };
          }
        });
      }
    } catch (e) {}
  });
  return kkInfoCacheMap;
}

function luuInfoCacheKK_(msp, ten, mau) {
  const key = String(msp || "").trim().toUpperCase();
  if (!key || !ten || ten === "—") return;
  const cache = docInfoCacheKK_();
  cache[key] = { ten: ten, mau: mau || "—" };
  try { localStorage.setItem(KK_INFO_CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
}

function luuPhienDoDangKKDebounced_() {
  if (_timerLuuPhienKK) clearTimeout(_timerLuuPhienKK);
  _timerLuuPhienKK = setTimeout(() => {
    _timerLuuPhienKK = null;
    luuPhienDoDangKK_();
  }, 400);
}
window.addEventListener("pagehide", function () { if (_timerLuuPhienKK) luuPhienDoDangKK_(); });
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && _timerLuuPhienKK) luuPhienDoDangKK_(); });

function luuPhienDoDangKK_() {
  if (_timerLuuPhienKK) {
    clearTimeout(_timerLuuPhienKK);
    _timerLuuPhienKK = null;
  }
  try {
    if (!dsChiTietQuetKK.length && !batch.length) {
      localStorage.removeItem(KK_DODANG_KEY);
      return;
    }
    localStorage.setItem(KK_DODANG_KEY, JSON.stringify({
      ngayKiemKe: ngayKiemKe || layNgayLocalKK_(),
      dsQuetKiemKe: dsQuetKiemKe,
      dsChiTietQuetKK: dsChiTietQuetKK,
      batch: batch,
      capNhat: Date.now()
    }));
  } catch (e) {}
}

function khoiPhucPhienDoDangKK_() {
  try {
    const raw = localStorage.getItem(KK_DODANG_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && Array.isArray(saved.batch) && saved.batch.length > 0) {
      // Đẩy phần batch bị ngắt giữa chừng khi reload vào hàng chờ pending để không bao giờ mất
      const pending = docPendingKK();
      const existIds = new Set(pending.map(p => p.id + "|" + p.ngay));
      saved.batch.forEach(item => {
        if (item && item.id && !existIds.has(item.id + "|" + item.ngay)) {
          existIds.add(item.id + "|" + item.ngay);
          pending.push(item);
        }
      });
      luuPendingKK(pending);
      localStorage.removeItem(KK_DODANG_KEY);
    }
  } catch (e) {}
}

async function batDauKiemKe() {
  ngayKiemKe = document.getElementById("kk-ngay").value;
  if (!ngayKiemKe) { showCanhBaoKK("⚠️ Vui lòng chọn ngày!", "warning"); return; }

  dsQuetKiemKe = [];
  dsChiTietQuetKK = [];
  tapMaDaQuetKK.clear();
  mapKhoaKK.clear();
  batch = [];
  dangQuetKK = true;
  docInfoCacheKK_();

  document.getElementById("kk-form").style.display = "none";
  document.getElementById("kk-cam").style.display = "block";
  document.getElementById("kk-dem").textContent = "Đã quét: 0 mã";
  document.getElementById("kk-status").textContent = "Đang quét...";
  const lockElInit = document.getElementById("kk-lock-status");
  if (lockElInit) lockElInit.textContent = "Chờ quét...";
  capNhatLogKK();

  try {
    zxingReaderKK = await khoiTaoCameraFast("kk-reader", async (text) => {
      if (!text || !dangQuetKK) return;

      const qrData = (typeof window.parseQRText === "function") ? window.parseQRText(text) : null;
      let id = qrData ? qrData.id : "";
      let msp = qrData ? qrData.msp : "";

      if (!id || !msp) {
        if (text.includes("{|T")) {
          const tags = {};
          const parts = text.split("{|");
          for (const part of parts) {
            if (!part) continue;
            const match = part.match(/^([A-Z]\d)(.*)$/);
            if (match) tags[match[1]] = match[2].trim();
          }
          id = tags["T9"] || tags["T2"] || tags["T3"] || "";
          msp = tags["T3"] || "";
        } else {
          const parts = text.split("|");
          id = parts[0] ? parts[0].trim() : "";
          msp = parts[1] ? parts[1].trim() : "";
        }
      }
      if (!id) return;

      // Chống nháy mã (Anti-Bounce 500ms / 1500ms khi báo trùng — tránh bão rung & reflow 15 lần/giây)
      const keyKK = String(id).toLowerCase();
      if (window.ScannerCore && typeof window.ScannerCore.kiemTraKhoaMa === "function") {
        if (window.ScannerCore.kiemTraKhoaMa(mapKhoaKK, keyKK, false)) return;
      } else {
        const nowKK = Date.now();
        if (mapKhoaKK.has(keyKK) && (nowKK - mapKhoaKK.get(keyKK)) < 500) return;
        mapKhoaKK.set(keyKK, nowKK);
      }

      // Kiểm tra trùng O(1) qua Set: Đã quét + thời gian trong 2s
      if (tapMaDaQuetKK.has(id)) {
        if (window.ScannerCore && typeof window.ScannerCore.khoaCanhBaoTrung === "function") {
          window.ScannerCore.khoaCanhBaoTrung(mapKhoaKK, keyKK, 1500);
        } else {
          mapKhoaKK.set(keyKK, Date.now() + 1500);
        }
        const trungKK = dsChiTietQuetKK.find(r => r.id === id);
        const gioQuet = typeof dinhDangGioQuetTrung === "function" ? dinhDangGioQuetTrung(trungKK ? trungKK.thoiGian : null) : "";
        showCanhBaoKK("Đã quét " + gioQuet, "error");
        if (typeof phatVibrateError === "function") phatVibrateError();
        else if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
        if (window.ScannerCore && typeof window.ScannerCore.hienVienFeedback === "function") {
          window.ScannerCore.hienVienFeedback("kk-cam-flash-overlay", "kk-video-box", "duplicate");
        } else {
          const v = document.getElementById("kk-reader");
          if (v) {
            v.classList.add("canh-bao-trung");
            setTimeout(() => v.classList.remove("canh-bao-trung"), 500);
          }
        }
        return;
      }

      if (typeof window.phatTiengBip === "function") window.phatTiengBip();
      else if (typeof phatVibrateSuccess === "function") phatVibrateSuccess();
      tapMaDaQuetKK.add(id);
      dsQuetKiemKe.push(id);

      if (window.ScannerCore && typeof window.ScannerCore.hienVienFeedback === "function") {
        window.ScannerCore.hienVienFeedback("kk-cam-flash-overlay", "kk-video-box", "success");
      } else {
        const vEl = document.getElementById("kk-reader");
        if (vEl) {
          vEl.classList.add("flash-thanh-cong");
          setTimeout(() => vEl.classList.remove("flash-thanh-cong"), 400);
        }
      }

      // Tra cứu danh mục cục bộ 0ms (KHÔNG await callAPI chặn quét khi mất mạng)
      const cacheMap = docInfoCacheKK_();
      const cachedInfo = msp ? cacheMap[String(msp).trim().toUpperCase()] : null;
      const itemRec = {
        id,
        msp,
        ten: (cachedInfo && cachedInfo.ten) || (qrData && qrData.qc) || "—",
        mau: (cachedInfo && cachedInfo.mau) || "—",
        ngay: ngayKiemKe,
        thoiGian: new Date().toISOString()
      };
      batch.push(itemRec);
      dsChiTietQuetKK.push(itemRec);
      luuPhienDoDangKKDebounced_();

      // Cập nhật đếm và subcam bar ngay lập tức
      document.getElementById("kk-dem").textContent = "Đã quét: " + dsQuetKiemKe.length + " mã";
      const lockEl = document.getElementById("kk-lock-status");
      if (lockEl) lockEl.textContent = (msp ? msp + " • " : "") + id;
      capNhatLogKK();

      // Nếu chưa có trong cache local và đang có mạng -> tra cứu nền không chặn luồng quét
      if (!cachedInfo && msp && navigator.onLine && typeof callAPI === "function") {
        callAPI({ action: "getInfo", msp }, 8000).then(info => {
          if (info && info.success) {
            itemRec.ten = info.ten || itemRec.ten;
            itemRec.mau = info.mau || itemRec.mau;
            luuInfoCacheKK_(msp, itemRec.ten, itemRec.mau);
            luuPhienDoDangKKDebounced_();
            capNhatLogKK();
          }
        }).catch(() => {});
      }

      // Ghi sheet mỗi 10 dòng
      if (batch.length >= 10) {
        ghiBatch();
      }
    });
  } catch(e) {
    showCanhBaoKK("Lỗi camera: " + e, "error");
    dungKiemKe();
  }
}

function capNhatLogKK() {
  const countEl = document.getElementById("kk-log-count");
  const listEl = document.getElementById("kk-log-list");
  if (countEl) countEl.textContent = dsChiTietQuetKK.length + " mã";
  if (!listEl) return;

  if (dsChiTietQuetKK.length === 0) {
    listEl.innerHTML = '<div class="btp-empty-log">Chưa có mã nào được quét</div>';
    return;
  }

  // Chỉ render tối đa 30 mã mới nhất theo quy tắc dự án chống giật lag DOM
  const latest = dsChiTietQuetKK.slice(-30).reverse();
  const safeEsc = typeof escapeHtml === "function" ? escapeHtml : (s => String(s == null ? "" : s).replace(/[&<>"']/g, ""));

  listEl.innerHTML = latest.map((item, idx) => {
    const stt = dsChiTietQuetKK.length - idx;
    const gio = item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
    const tenHienThi = (item.ten && item.ten !== "—") ? item.ten : (item.msp || item.id);
    const mauHienThi = (item.mau && item.mau !== "—") ? (' • ' + item.mau) : '';
    return '<div class="btp-log-item" style="padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-card);">'
      + '<div style="min-width: 0; flex: 1;">'
      + '<div style="font-weight: 700; font-size: 13px; color: var(--row-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">#' + stt + ' • ' + safeEsc(tenHienThi) + safeEsc(mauHienThi) + '</div>'
      + '<div style="font-size: 11.5px; color: var(--row-muted); font-family: \'IBM Plex Mono\', monospace;">ID: ' + safeEsc(item.id) + (item.msp ? ' | MSP: ' + safeEsc(item.msp) : '') + '</div>'
      + '</div>'
      + '<div style="font-size: 11px; font-weight: 600; color: var(--row-muted); margin-left: 8px; flex-shrink: 0;">' + safeEsc(gio) + '</div>'
      + '</div>';
  }).join("");
}

async function dungKiemKe() {
  dangQuetKK = false;
  if (_timerLuuPhienKK) luuPhienDoDangKK_();
  dungCameraFast("kk-reader", zxingReaderKK);
  zxingReaderKK = null;

  // Ghi nốt batch còn lại
  if (batch.length > 0) {
    document.getElementById("kk-status").textContent = "Đang lưu...";
    await ghiBatch();
  }

  document.getElementById("kk-status").textContent = "Hoàn tất — " + dsQuetKiemKe.length + " mã";
  document.getElementById("kk-form").style.display = "block";
  document.getElementById("kk-cam").style.display = "none";

  const summaryEl = document.getElementById("kk-summary-card");
  if (summaryEl) {
    const tongMa = dsQuetKiemKe.length;
    const pendingCount = docPendingKK().length;
    const ngayHienThi = ngayKiemKe || layNgayLocalKK_();
    let trangThaiHtml = "";
    if (tongMa === 0) {
      trangThaiHtml = '<span style="color:var(--text-muted);">Chưa có mã nào được quét trong lượt này.</span>';
    } else if (pendingCount > 0) {
      trangThaiHtml = '<span style="color:var(--warning-text, #b45309); font-weight:700;">Còn ' + pendingCount + ' mã chờ gửi lên Sheet (lưu tạm trên thiết bị)</span>';
    } else {
      trangThaiHtml = '<span style="color:var(--success, #047857); font-weight:700;">Đã gửi dữ liệu kiểm kê lên Sheet</span>';
    }
    summaryEl.innerHTML =
      '<div style="font-weight:700; margin-bottom:4px;">Tổng kết kiểm kê (' + ngayHienThi + ')</div>' +
      '<div>Số mã đã quét: <strong style="font-family:var(--font-mono);">' + tongMa + ' mã</strong></div>' +
      '<div style="margin-top:4px;">' + trangThaiHtml + '</div>';
    summaryEl.style.display = "block";
  }
}

let dangDongBoKK = false;
let dangGhiBatchKK = false;
async function ghiBatch() {
  if (dangGhiBatchKK || batch.length === 0) return;
  dangGhiBatchKK = true;
  const data = batch.slice();
  const reqId = "kk_" + (data[0] && data[0].id ? String(data[0].id).replace(/\s+/g, "") : Date.now()) + "_" + (data[0] && data[0].thoiGian || "") + "_" + data.length;
  data.forEach(d => { if (!d.requestId) d.requestId = reqId; });
  // Tạm tách khỏi batch đang quét để mã mới quét tiếp không bị gộp nhầm; nếu thất bại sẽ đẩy vào pending chắc chắn
  batch = batch.slice(data.length);
  try {
    const r = await callAPI({ action: "luuKiemKe", requestId: reqId, data });
    if (!r || !r.success || r.error) {
      const pending = docPendingKK();
      const existKeys = new Set(pending.map(p => p.id + "|" + p.ngay));
      data.forEach(item => {
        if (!existKeys.has(item.id + "|" + item.ngay)) {
          existKeys.add(item.id + "|" + item.ngay);
          pending.push(item);
        }
      });
      luuPendingKK(pending);
    }
  } catch (e) {
    const pending = docPendingKK();
    const existKeys = new Set(pending.map(p => p.id + "|" + p.ngay));
    data.forEach(item => {
      if (!existKeys.has(item.id + "|" + item.ngay)) {
        existKeys.add(item.id + "|" + item.ngay);
        pending.push(item);
      }
    });
    luuPendingKK(pending);
  } finally {
    dangGhiBatchKK = false;
    luuPhienDoDangKK_();
    if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
  }
}

function docPendingKK() {
  try { return JSON.parse(localStorage.getItem("kk_pending_saves") || "[]"); } catch (e) { return []; }
}

function luuPendingKK(list) {
  try { localStorage.setItem("kk_pending_saves", JSON.stringify(list)); } catch (e) {}
}

async function thuLaiPendingKK() {
  if (dangDongBoKK) return;
  const pending = docPendingKK();
  if (pending.length === 0) return;
  dangDongBoKK = true;
  try {
    const reqId = (pending[0] && pending[0].requestId) || ("kk_retry_" + (pending[0] && pending[0].id || "") + "_" + pending.length);
    const r = await callAPI({ action: "luuKiemKe", requestId: reqId, data: pending });
    if (r && r.success && !r.error) {
      const sentIds = new Set(pending.map(p => p.id + "|" + p.ngay));
      const cur = docPendingKK();
      luuPendingKK(cur.filter(p => !sentIds.has(p.id + "|" + p.ngay)));
    }
  } finally {
    dangDongBoKK = false;
    if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
  }
}
window.thuLaiPendingKK = thuLaiPendingKK;

let dsChiTietQuetKK = []; // Lưu chi tiết để xuất Excel

function layNgayLocalKK_() {
  if (typeof layNgayHomNayLocal === "function") return layNgayHomNayLocal();
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function xuatExcelKiemKe() {
  if (!dsChiTietQuetKK || dsChiTietQuetKK.length === 0) {
    showCanhBaoKK("Chưa có dữ liệu kiểm kê để xuất Excel!", "warning");
    return;
  }
  const safeExcel = (window.ScannerCore && typeof window.ScannerCore.anToanCongThucExcel === "function")
    ? window.ScannerCore.anToanCongThucExcel
    : (v => v);
  const dateStr = ngayKiemKe || layNgayLocalKK_();
  const exportData = dsChiTietQuetKK.map((item, idx) => ({
    "STT": idx + 1,
    "Ngày kiểm kê": item.ngay,
    "Mã ID": safeExcel(item.id),
    "Mã MSP": safeExcel(item.msp),
    "Tên sản phẩm": safeExcel(item.ten),
    "Màu sắc": safeExcel(item.mau),
    "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
  }));
  if (typeof exportToExcel === "function") {
    exportToExcel("KiemKe_" + dateStr, "Kiểm Kê " + dateStr, exportData);
  }
}
window.xuatExcelKiemKe = xuatExcelKiemKe;

let timerCanhBaoKK = null;
function showCanhBaoKK(text, type = "error") {
  if (typeof showCanhBao === "function") {
    showCanhBao(text, type);
    return;
  }
  const el = document.getElementById("canh-bao");
  if (!el) return;
  text = typeof rutGonThongBaoLoi === "function" ? rutGonThongBaoLoi(text) : text;
  el.textContent = text;
  
  if (type === "success") {
    el.style.background = "linear-gradient(135deg, #10b981, #059669)";
    el.style.boxShadow = "0 8px 24px rgba(16, 185, 129, .4)";
    el.style.border = "1px solid #34d399";
  } else {
    // Popup cảnh báo màu đỏ rực rỡ nổi bật
    el.style.background = "linear-gradient(135deg, #ef4444, #dc2626)";
    el.style.boxShadow = "0 8px 24px rgba(220, 38, 38, .5)";
    el.style.border = "1px solid #f87171";
  }
  
  el.style.color = "#ffffff";
  el.style.fontSize = "14px";
  el.style.fontWeight = "700";
  el.style.padding = "12px 22px";
  el.style.borderRadius = "14px";
  el.style.position = "fixed";
  el.style.top = "75px";
  el.style.left = "50%";
  el.style.transform = "translateX(-50%)";
  el.style.zIndex = "999999";
  el.style.whiteSpace = "nowrap";
  el.style.maxWidth = "90vw";
  el.style.textAlign = "center";
  el.style.display = "block";
  
  if (timerCanhBaoKK) clearTimeout(timerCanhBaoKK);
  timerCanhBaoKK = setTimeout(() => { 
    if (el) el.style.display = "none"; 
  }, 2000);
}

window.addEventListener("load", function() {
  const kkNgay = document.getElementById("kk-ngay");
  if (kkNgay) {
    kkNgay.value = layNgayLocalKK_();
  }
  khoiPhucPhienDoDangKK_();
});
// Đồng bộ offline Kiểm kê được điều phối duy nhất qua app.js (dongBoTatCaOfflineApp) để tránh đua lock.
