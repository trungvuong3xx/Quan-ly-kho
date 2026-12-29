// ── Chỉ FOR ─────────────────────────────────────────────
let zxingReaderCX1 = null;
let dangQuetCX1 = false;
let phienCX1 = [];
let demSoDot = 0;
let denPinBat = false;
let ngayCX1 = null;

// Quản lý chế độ Nhập thủ công & Danh mục QC
let cheDoCX1 = "quet"; // "quet" | "nhap"
let dangNhapCX1 = false;
let mspDataCX1 = [];
let filteredCX1 = [];
let activeIndexCX1 = -1;
let dangHienGoiYCX1 = false;
let qcKhoaCX1 = null;
let mspKhoaCX1 = null;

// Theo dõi phiên hiện tại để nối vào Lịch sử + tránh gửi trùng khi "tiếp tục" 1 phiên cũ
let idPhienHienTai = null;
let soLuongDaGuiHienTai = 0;
let maQRVuaQuetCX1 = "";

var SVG_SHUTTER_PAUSE = window.SVG_SHUTTER_PAUSE = window.SVG_SHUTTER_PAUSE || '<svg viewBox="0 0 24 24" width="22" height="22" fill="#ffffff"><rect x="6" y="4" width="4" height="16" rx="2" /><rect x="14" y="4" width="4" height="16" rx="2" /></svg>';
var SVG_SHUTTER_PLAY = window.SVG_SHUTTER_PLAY = window.SVG_SHUTTER_PLAY || '<svg viewBox="0 0 24 24" width="22" height="22" fill="#ffffff" style="margin-left:2px;"><path d="M8 5v14l11-7z" /></svg>';

function saoChepMaQRCX1(ev) {
  if (ev) ev.stopPropagation();
  if (window.ScannerCore && typeof window.ScannerCore.saoChepMaQR === "function") {
    window.ScannerCore.saoChepMaQR(maQRVuaQuetCX1, "icon-copy-cx1", null, showCanhBaoCX1);
  }
}
window.saoChepMaQRCX1 = saoChepMaQRCX1;

const CX1_LICHSU_KEY = "cx1_lich_su";
const CX1_LICHSU_SO_NGAY_GIU = 30;

// Bộ máy âm thanh phát tiếng bíp quét QR dùng trung tâm từ app.js
if (typeof phatTiengBip !== "function") {
  var phatTiengBip = function () {
    if (typeof window.phatTiengBip === "function") window.phatTiengBip();
  };
}

async function toggleFlashCX1() {
  // Cho phép bấm tắt đèn cả khi đang dừng quét (camera được giữ lại vì đèn)
  if (!zxingReaderCX1 || (!dangQuetCX1 && !(window.denPinMap && window.denPinMap["cx1-reader"]))) return;
  if (typeof batTatDenPinCamera === "function") {
    denPinBat = await batTatDenPinCamera("cx1-reader", "btn-flash-cx1", denPinBat);
  }
}

function hienVienFeedbackCX1(loai) {
  if (window.ScannerCore && typeof window.ScannerCore.hienVienFeedback === "function") {
    window.ScannerCore.hienVienFeedback("cx1-cam-flash-overlay", "cx1-video-box", loai);
  }
}
window.hienVienFeedbackCX1 = hienVienFeedbackCX1;

function xuLyDuLieuQR(text) {
  if (typeof window.parseQRText === "function") {
    return window.parseQRText(text);
  }
  if (!text) return null;
  if (text.includes("{|T")) {
    const tags = {};
    const parts = text.split("{|");
    for (const part of parts) {
      if (!part) continue;
      const match = part.match(/^([A-Z]\d)(.*)$/);
      if (match) tags[match[1]] = match[2].trim();
    }
    const id = tags["T9"] || tags["T2"] || tags["T3"] || "";
    const msp = tags["T3"] || "";
    const qc = tags["T6"] || "";
    const kg = parseFloat(tags["T4"] || "0") || 0;
    if (id && msp) return { id, msp, qc, kg };
  }
  const lines = text.split(/\r?\n|\r/).map(l => l.trim()).filter(l => l !== "");
  if (lines.length >= 2) {
    const id = lines[0] || "";
    const msp = lines[1] || "";
    let kg = 0, qc = "";

    const dongQCKG = lines.slice(2).find(l => {
      const hasNumberAtEnd = /[\d.]+\s*(?:kg)?\s*$/i.test(l);
      const hasIndicator = l.includes('/') || l.includes('Kg') || l.includes('kg') || l.includes('-');
      return hasNumberAtEnd && hasIndicator;
    }) || lines.slice(2).find(l => l.includes("-") && /\d+/.test(l)) || "";

    if (dongQCKG) {
      const matchDashKG = dongQCKG.match(/^(.+?)\s*-\s*([\d.]+)\s*(?:kg)?\s*$/i);
      const matchKG = matchDashKG ? null : dongQCKG.match(/([\d.]+)\s*(?:kg)?\s*$/i);
      kg = matchDashKG ? parseFloat(matchDashKG[2]) : (matchKG ? parseFloat(matchKG[1]) : 0);

      if (matchDashKG) {
        qc = matchDashKG[1].replace(/\s+kg\s*:?$/i, '').trim();
      } else {
        const matchSlash = dongQCKG.match(/\b([A-Za-z0-9]+[/][A-Za-z0-9]+(?:\s*\([^)]+\))?)/);
        if (matchSlash) {
          qc = matchSlash[1].trim();
        } else {
          const matchFirst = dongQCKG.match(/^([^\s(]+)/);
          if (matchFirst) qc = matchFirst[1].replace(/[-]+$/, '').trim();
        }
      }
    }
    if (id && msp) return { id, msp, qc, kg };
  }
  return null;
}

let lanCanhBaoCuoi = 0;
let mapKhoaCX1 = new Map();

function capNhatTrangThaiTrungCX1() {
  const elCheck = document.getElementById("cx1-cho-phep-trung-cam");
  const btnTrung = document.getElementById("btn-quet-trung-cx1");
  if (btnTrung && elCheck) {
    btnTrung.classList.toggle("active-repeat", elCheck.checked);
  }
}
window.capNhatTrangThaiTrungCX1 = capNhatTrangThaiTrungCX1;

function taoKhoaTrungQRCX1_(id, kg) {
  const idNorm = String(id || "").trim().toLowerCase();
  const kgNum = Number(kg);
  const kgFixed = Number.isFinite(kgNum) ? Math.round(kgNum * 10000) : 0;
  return idNorm + "|" + kgFixed;
}

function khiQuetDuocMa(result) {
  if (!result || !dangQuetCX1) return;
  const rawText = typeof result.getText === "function" ? result.getText() : String(result);
  const data = xuLyDuLieuQR(rawText);
  if (!data) return;

  const keyQR = taoKhoaTrungQRCX1_(data.id, data.kg);
  const elCheck = document.getElementById("cx1-cho-phep-trung-cam");
  const choPhepTrung = elCheck ? elCheck.checked : false;

  if (window.ScannerCore && typeof window.ScannerCore.kiemTraKhoaMa === "function") {
    if (window.ScannerCore.kiemTraKhoaMa(mapKhoaCX1, keyQR, choPhepTrung)) return;
  } else {
    const lockMs = choPhepTrung ? 1500 : 500;
    const now = Date.now();
    if (mapKhoaCX1.has(keyQR) && (now - mapKhoaCX1.get(keyQR)) < lockMs) return;
    mapKhoaCX1.set(keyQR, now);
  }

  const trung = phienCX1.find(r => taoKhoaTrungQRCX1_(r.id, r.kg) === keyQR);
  if (!choPhepTrung && trung) {
    if (window.ScannerCore && typeof window.ScannerCore.khoaCanhBaoTrung === "function") {
      window.ScannerCore.khoaCanhBaoTrung(mapKhoaCX1, keyQR, 1500);
    } else {
      mapKhoaCX1.set(keyQR, Date.now() + 1500);
    }
    if (typeof phatVibrateError === "function") phatVibrateError();
    else if (navigator.vibrate) navigator.vibrate([100, 50, 100]);

    // Hiện popup thông báo màu đỏ nổi bật khi quét trùng: Đã quét + thời gian trong 2s
    const gioQuet = typeof dinhDangGioQuetTrung === "function" ? dinhDangGioQuetTrung(trung.thoiGian) : "";
    showCanhBaoCX1("Đã quét " + gioQuet, "error");

    hienVienFeedbackCX1("duplicate");
    return;
  }

  // Quét thành công: KHÔNG HIỆN POPUP, chỉ phát âm thanh/rung (1 lần thống nhất trong phatTiengBip) và hiển thị dưới nhật ký (log)
  if (typeof phatTiengBip === "function") phatTiengBip();
  else if (typeof phatVibrateSuccess === "function") phatVibrateSuccess();
  hienVienFeedbackCX1("success");

  maQRVuaQuetCX1 = data.id || rawText || "";
  const lockStatusEl = document.getElementById("cx1-lock-status");
  if (lockStatusEl) {
    lockStatusEl.textContent = maQRVuaQuetCX1;
    lockStatusEl.title = maQRVuaQuetCX1;
  }

  phienCX1.push({
    id: data.id, msp: data.msp, qc: data.qc,
    kg: data.kg, thoiGian: new Date(), dotQuet: demSoDot
  });
  document.getElementById("cx1-dem").textContent = "Đã quét: " + phienCX1.length + " mã";
  luuPhienDoDangCX1Debounced();
  capNhatLogCX1();
  if (window.ScannerCore && typeof window.ScannerCore.kiemTraBatThuongKhiQuet === "function") {
    const canhBaoLa = window.ScannerCore.kiemTraBatThuongKhiQuet({ kg: data.kg });
    if (canhBaoLa && typeof showCanhBaoCX1 === "function") showCanhBaoCX1(canhBaoLa, "warning");
  }
}

let _timerLuuPhienCX1 = null;
function luuPhienDoDangCX1Debounced() {
  if (_timerLuuPhienCX1) clearTimeout(_timerLuuPhienCX1);
  _timerLuuPhienCX1 = setTimeout(() => {
    _timerLuuPhienCX1 = null;
    luuPhienDoDangCX1();
  }, 500);
}
window.addEventListener("pagehide", function () { if (_timerLuuPhienCX1) luuPhienDoDangCX1(); });
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && _timerLuuPhienCX1) luuPhienDoDangCX1(); });

function luuPhienDoDangCX1() {
  if (_timerLuuPhienCX1) {
    clearTimeout(_timerLuuPhienCX1);
    _timerLuuPhienCX1 = null;
  }
  try {
    localStorage.setItem("cx1_phien_dodang", JSON.stringify({
      phienCX1, demSoDot, ngayCX1, capNhat: new Date().toISOString(),
      idPhienHienTai, soLuongDaGuiHienTai, cheDoCX1
    }));
    if (typeof kichHoatKiemTraAutoBackup === "function") kichHoatKiemTraAutoBackup(4000);
  } catch (e) { }
  luuVaoLichSuCX1();
  const trangChuEl = document.getElementById("trangChu");
  if (trangChuEl && trangChuEl.classList.contains("active") && typeof capNhatTrangChu === "function") {
    capNhatTrangChu();
  }
}

function xoaPhienDoDangCX1() {
  try { localStorage.removeItem("cx1_phien_dodang"); } catch (e) { }
}

async function batDauCX1(cheDo = "quet") {
  const inputEl = document.getElementById("cx1-ngay");
  const layNgayLocalFallback_ = () => {
    if (typeof layNgayHomNayLocal === "function") return layNgayHomNayLocal();
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  if (inputEl && !inputEl.value) {
    inputEl.value = layNgayLocalFallback_();
  }
  ngayCX1 = inputEl ? inputEl.value : layNgayLocalFallback_();

  let phienCu = null;
  try { phienCu = JSON.parse(localStorage.getItem("cx1_phien_dodang")); } catch (e) { }
  if (phienCu && Array.isArray(phienCu.phienCX1) && phienCu.phienCX1.length > 0) {
    if (typeof moXacNhanApp === "function") {
      moXacNhanApp(
        "Bạn đang có phiên Chỉ X1 dở dang (" + phienCu.phienCX1.length + " mã, ngày " + phienCu.ngayCX1 + ").<br>Bạn muốn tiếp tục phiên đó hay bắt đầu phiên mới?",
        () => { 
          khoiPhucCX1(phienCu); 
          if (cheDo === "nhap") chuyenSangNhapTayCX1();
        },
        "Tiếp tục",
        () => { xoaPhienDoDangCX1(); tiepTucKhoiTaoCX1(cheDo); },
        "Bắt đầu mới",
        "Phiên dở dang"
      );
      return;
    }
  }

  tiepTucKhoiTaoCX1(cheDo);
}

async function tiepTucKhoiTaoCX1(cheDo = "quet") {
  phienCX1 = [];
  mapKhoaCX1.clear();
  demSoDot = 1;
  idPhienHienTai = Date.now() + "-" + Math.random().toString(36).slice(2);
  soLuongDaGuiHienTai = 0;
  qcKhoaCX1 = null;
  mspKhoaCX1 = null;
  moKhoaQCCX1();
  maQRVuaQuetCX1 = "";
  const lockStatusEl = document.getElementById("cx1-lock-status");
  if (lockStatusEl) lockStatusEl.textContent = "Chờ quét...";

  if (cheDo === "nhap") {
    chuyenSangNhapTayCX1();
    return;
  }

  cheDoCX1 = "quet";
  dangQuetCX1 = true;
  window.dangQuetCX1 = true;
  dangNhapCX1 = false;
  denPinBat = false;
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  if (document.activeElement && typeof document.activeElement.blur === "function") {
    try { document.activeElement.blur(); } catch (e) { }
  }

  if (typeof khoaCuonTrangQuet === "function") khoaCuonTrangQuet(true); else document.body.classList.add("cam-active");
  document.getElementById("cx1-form").style.display = "none";
  if (document.getElementById("cx1-nhap")) document.getElementById("cx1-nhap").style.display = "none";
  document.getElementById("cx1-cam").style.display = "block";
  document.getElementById("cx1-ketqua").style.display = "none";
  document.getElementById("cx1-dem").textContent = "Đã quét: 0 mã";
  const statusEl = document.getElementById("cx1-status");
  if (statusEl) statusEl.innerHTML = '<div class="cam-status-dot"></div><span>Đợt 1</span>';
  capNhatLogCX1();

  const btnToggle = document.getElementById("btn-dung-tieptuc-cx1");
  if (btnToggle) {
    btnToggle.innerHTML = SVG_SHUTTER_PAUSE;
    btnToggle.classList.remove("paused");
    btnToggle.title = "Dừng quét";
  }

  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "none";

  try {
    const cx1Vid = document.getElementById("cx1-reader");
    const cx1Track = cx1Vid && cx1Vid.srcObject ? cx1Vid.srcObject.getVideoTracks()[0] : null;
    const isCamRunningCX1 = cx1Track && cx1Track.readyState === 'live' && !(window.denPinGiuMap && window.denPinGiuMap["cx1-reader"]);
    if (!zxingReaderCX1 || !isCamRunningCX1) {
      if (zxingReaderCX1) {
        if (typeof dungCameraFast === "function") dungCameraFast("cx1-reader", zxingReaderCX1);
        zxingReaderCX1 = null;
      }
      zxingReaderCX1 = await khoiTaoCameraFast("cx1-reader", (txt) => {
        if (txt && dangQuetCX1) {
          khiQuetDuocMa({ getText: () => txt });
        }
      });
      window.zxingReaderCX1 = zxingReaderCX1;
    } else if (cx1Vid && cx1Vid.paused) {
      cx1Vid.play().catch(() => { });
    }
  } catch (e) {
    showCanhBaoCX1("Lỗi camera: " + e);
    dungCX1();
  }
}

function dungCX1() {
  dangQuetCX1 = false;
  window.dangQuetCX1 = false;
  if (typeof dungCameraFast === "function") {
    dungCameraFast("cx1-reader", zxingReaderCX1 || window.zxingReaderCX1);
  }
  const statusEl = document.getElementById("cx1-status");
  if (statusEl) statusEl.innerHTML = '<div class="cam-status-dot paused"></div><span>Đợt ' + (demSoDot || 1) + '</span>';
  const btnToggle = document.getElementById("btn-dung-tieptuc-cx1");
  if (btnToggle) {
    btnToggle.innerHTML = SVG_SHUTTER_PLAY;
    btnToggle.classList.add("paused");
    btnToggle.title = "Quét tiếp";
  }
  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "flex";
}

async function tiepTucCX1() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  if (typeof khoaCuonTrangQuet === "function") khoaCuonTrangQuet(true); else document.body.classList.add("cam-active");
  const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
  demSoDot = maxDot > 0 ? maxDot + 1 : 1;
  dangQuetCX1 = true;
  window.dangQuetCX1 = true;
  denPinBat = false;
  const statusEl = document.getElementById("cx1-status");
  if (statusEl) statusEl.innerHTML = '<div class="cam-status-dot"></div><span>Đợt ' + demSoDot + '</span>';
  const btnToggle = document.getElementById("btn-dung-tieptuc-cx1");
  if (btnToggle) {
    btnToggle.innerHTML = SVG_SHUTTER_PAUSE;
    btnToggle.classList.remove("paused");
    btnToggle.title = "Dừng quét";
  }
  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "none";
  try {
    const cx1Vid = document.getElementById("cx1-reader");
    const cx1Track = cx1Vid && cx1Vid.srcObject ? cx1Vid.srcObject.getVideoTracks()[0] : null;
    const isCamRunningCX1 = cx1Track && cx1Track.readyState === 'live' && !(window.denPinGiuMap && window.denPinGiuMap["cx1-reader"]);
    if (!zxingReaderCX1 || !isCamRunningCX1) {
      if (zxingReaderCX1) {
        if (typeof dungCameraFast === "function") dungCameraFast("cx1-reader", zxingReaderCX1);
        zxingReaderCX1 = null;
      }
      zxingReaderCX1 = await khoiTaoCameraFast("cx1-reader", (txt) => {
        if (txt && dangQuetCX1) {
          khiQuetDuocMa({ getText: () => txt });
        }
      });
      window.zxingReaderCX1 = zxingReaderCX1;
    } else if (cx1Vid && cx1Vid.paused) {
      cx1Vid.play().catch(() => { });
    }
  } catch (e) {
    showCanhBaoCX1("Lỗi camera: " + e);
    dungCX1();
  }
}

let _lastToggleCX1At = 0;
function toggleDungTiepTuc() {
  const now = Date.now();
  if (now - _lastToggleCX1At < 300) return;
  _lastToggleCX1At = now;
  if (dangQuetCX1) {
    dungCX1();
  } else {
    tiepTucCX1();
  }
}

function docPendingCX1() {
  if (window.ScannerCore && typeof window.ScannerCore.docPending === "function") {
    return window.ScannerCore.docPending("cx1_pending_saves");
  }
  try {
    const raw = localStorage.getItem("cx1_pending_saves");
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function luuPendingCX1(list) {
  if (window.ScannerCore && typeof window.ScannerCore.luuPending === "function") {
    window.ScannerCore.luuPending("cx1_pending_saves", list, () => {
      if (typeof showCanhBaoCX1 === "function") {
        showCanhBaoCX1("⚠️ BỘ NHỚ MÁY ĐẦY (5MB)! Dữ liệu KHÔNG thể lưu tạm. Vui lòng kết nối mạng để gửi ngay!", "error");
      }
    });
    return;
  }
  try {
    localStorage.setItem("cx1_pending_saves", JSON.stringify(list));
  } catch (e) {}
}

async function guiLenSheetCX1(rows, timeoutMs = 30000) {
  const firstRow = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  const reqId = (firstRow && firstRow.requestId)
    || ("cx1_" + (firstRow ? (firstRow.id || (firstRow.dot + "_" + firstRow.msp)) + "_" + (firstRow.thoiGian || firstRow.ngay || "") : Date.now()) + "_" + (Array.isArray(rows) ? rows.length : 0));
  let json;
  if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
    json = await window.APP_CONFIG.postGas("CHI_2027", {
      action: "luuCX1",
      requestId: reqId,
      data: rows
    }, { timeoutMs });
  } else {
    const URL_API = (window.APP_CONFIG && window.APP_CONFIG.ENDPOINTS && (window.APP_CONFIG.ENDPOINTS.CHI_2027 || window.APP_CONFIG.ENDPOINTS.TON_KHO_CX5))
      || "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec";
    const appToken = (window.APP_CONFIG && typeof window.APP_CONFIG.getAppToken === "function") ? window.APP_CONFIG.getAppToken() : "";
    const nguoiThaoTac = (window.APP_CONFIG && typeof window.APP_CONFIG.getNguoiThaoTac === "function") ? window.APP_CONFIG.getNguoiThaoTac() : "Admin";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(URL_API, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "luuCX1", requestId: reqId, appToken: appToken, nguoiThaoTac: nguoiThaoTac, data: rows }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("Lỗi kết nối server HTTP " + res.status);
      const text = await res.text();
      try {
        json = JSON.parse(text);
      } catch (err) {
        throw new Error("Máy chủ phản hồi chậm hoặc gián đoạn (Timeout)");
      }
    } catch (err) {
      clearTimeout(timer);
      if (err.name === "AbortError") {
        throw new Error("Quá thời gian chờ máy chủ (Timeout 30s)");
      }
      throw err;
    }
  }
  if (!json || json.error || json.success === false) {
    throw new Error((json && (json.error || json.message)) || "Máy chủ không xác nhận lưu CX1");
  }
  return json;
}

function ketThucCX1() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  if (typeof window.tatDenPinHoanToan === "function") window.tatDenPinHoanToan("cx1-reader");
  dungCX1();
  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "none";
  dangNhapCX1 = false;
  if (document.getElementById("cx1-cam")) document.getElementById("cx1-cam").style.display = "none";
  if (document.getElementById("cx1-nhap")) document.getElementById("cx1-nhap").style.display = "none";

  // Lưu lịch sử và lưu dở dang để người dùng xem và kiểm tra
  luuVaoLichSuCX1();
  luuPhienDoDangCX1();

  // Hiện màn hình kết quả để user kiểm tra, sửa, xóa
  hienKetQuaCX1();
}

// ── Nhập thủ công Chỉ For (CX1) ── Bê nguyên bản cơ chế CX5 ──

function napDuLieuQCCX1Local() {
  const CACHE_KEY = "cx1_danh_sach_qc_2027";
  const mapQC = {};

  // 1. Nạp từ cache Sheet đã lưu
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (Array.isArray(cached)) {
      cached.forEach(i => {
        if (i && i.ten != null) {
          const ten = String(i.ten).trim();
          if (ten) {
            mapQC[ten] = { msp: String(i.msp || ten).trim(), count: Number(i.count) || 1 };
          }
        }
      });
    }
  } catch (e) { }

  // 2. Nạp từ phiên hiện tại (ưu tiên cao nhất)
  if (Array.isArray(phienCX1)) {
    phienCX1.forEach(i => {
      const ten = (i.qc || "").trim();
      if (ten) {
        if (!mapQC[ten]) mapQC[ten] = { msp: i.msp || ten, count: 0 };
        mapQC[ten].count += 10;
      }
    });
  }

  // 3. Nạp từ phiên dở dang lưu trong localStorage
  try {
    const doDang = JSON.parse(localStorage.getItem("cx1_phien_dodang"));
    if (doDang && Array.isArray(doDang.phienCX1)) {
      doDang.phienCX1.forEach(i => {
        const ten = (i.qc || "").trim();
        if (ten) {
          if (!mapQC[ten]) mapQC[ten] = { msp: i.msp || ten, count: 0 };
          mapQC[ten].count += 5;
        }
      });
    }
  } catch (e) { }

  // 4. Nạp từ lịch sử quét 30 ngày gần nhất
  try {
    const historyList = (typeof docLichSuCX1 === "function") ? docLichSuCX1() : [];
    historyList.forEach(h => {
      (h.phienCX1 || []).forEach(item => {
        const ten = (item.qc || "").trim();
        if (ten) {
          if (!mapQC[ten]) mapQC[ten] = { msp: item.msp || ten, count: 0 };
          mapQC[ten].count += 1;
        }
      });
    });
  } catch (e) { }

  // 5. Nạp từ mspDataCX5 nếu có
  if (typeof mspDataCX5 !== "undefined" && Array.isArray(mspDataCX5)) {
    mspDataCX5.forEach(i => {
      const ten = (i.ten || "").trim();
      if (ten && !mapQC[ten]) {
        mapQC[ten] = { msp: i.msp || ten, count: 1 };
      }
    });
  }

  const list = Object.keys(mapQC).map(k => ({ ten: k, msp: mapQC[k].msp, count: mapQC[k].count }));
  if (list.length > 0) {
    mspDataCX1 = typeof tkChuanBiChiMucDanhSach === "function" ? tkChuanBiChiMucDanhSach(list) : list;
  }
}

async function taiDanhSachQCCX1(forceRefresh = false) {
  const CACHE_KEY = "cx1_danh_sach_qc_2027";
  const refreshIcon = document.querySelector("#cx1-qc-tim-wrap .ti-refresh");

  // Luôn nạp dữ liệu cục bộ trước (0ms)
  napDuLieuQCCX1Local();

  if (!forceRefresh && mspDataCX1 && mspDataCX1.length > 0) {
    return;
  }

  if (refreshIcon) refreshIcon.classList.add("spin");
  if (forceRefresh && typeof showCanhBaoCX1 === "function") {
    showCanhBaoCX1("Đang tải danh mục QC từ Google Sheet...", "warning");
  }

  try {
    let json = null;
    if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
      json = await window.APP_CONFIG.postGas("CHI_2027", { action: "layDanhSachQC" }, { timeoutMs: 20000 });
    } else {
      const URL_API = (window.APP_CONFIG && window.APP_CONFIG.ENDPOINTS && (window.APP_CONFIG.ENDPOINTS.CHI_2027 || window.APP_CONFIG.ENDPOINTS.TON_KHO_CX5))
        || "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec";
      const res = await fetch(URL_API, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "layDanhSachQC" })
      });
      const text = await res.text();
      try { json = JSON.parse(text); } catch (e) { }
    }

    if (json && json.list && Array.isArray(json.list) && json.list.length > 0) {
      mspDataCX1 = json.list;
      localStorage.setItem(CACHE_KEY, JSON.stringify(mspDataCX1));
      if (typeof tkChuanBiChiMucDanhSach === "function") tkChuanBiChiMucDanhSach(mspDataCX1);
      if (typeof showCanhBaoCX1 === "function") {
        showCanhBaoCX1("✅ Đã nạp " + mspDataCX1.length + " quy cách từ Sheet LIST!", "success");
      }
      const input = document.getElementById("cx1-ten");
      if (input && input.value.trim()) onInputCX1();
      else hienGoiYQCCX1();
    } else if (json && json.error) {
      if (typeof showCanhBaoCX1 === "function") {
        showCanhBaoCX1("Apps Script chưa cập nhật action layDanhSachQC. Đang dùng tạm " + (mspDataCX1 ? mspDataCX1.length : 0) + " quy cách từ lịch sử!", "warning");
      }
    } else {
      if (forceRefresh && typeof showCanhBaoCX1 === "function") {
        showCanhBaoCX1("Không tìm thấy danh mục trong Sheet LIST", "warning");
      }
    }
  } catch (e) {
    if (forceRefresh && typeof showCanhBaoCX1 === "function") {
      showCanhBaoCX1("Mất kết nối server, đang dùng danh mục offline (" + (mspDataCX1 ? mspDataCX1.length : 0) + " QC)", "warning");
    }
  } finally {
    if (refreshIcon) refreshIcon.classList.remove("spin");
  }
}
window.taiDanhSachQCCX1 = taiDanhSachQCCX1;

// ── Khoá/mở ô Quy cách CX1 ──
function khoaQCCX1(msp, ten) {
  qcKhoaCX1 = ten;
  mspKhoaCX1 = msp;
  document.getElementById("cx1-qc-tim-wrap").style.display = "none";
  const khoa = document.getElementById("cx1-qc-khoa");
  khoa.style.display = "flex";
  document.getElementById("cx1-qc-khoa-ten").textContent = ten;
}
window.khoaQCCX1 = khoaQCCX1;

function moKhoaQCCX1() {
  qcKhoaCX1 = null;
  mspKhoaCX1 = null;
  document.getElementById("cx1-qc-khoa").style.display = "none";
  document.getElementById("cx1-qc-tim-wrap").style.display = "block";
  const ten = document.getElementById("cx1-ten");
  if (ten) ten.value = "";
  const mspInput = document.getElementById("cx1-msp");
  if (mspInput) mspInput.value = "";
  closeDropdownCX1();
  setTimeout(function () {
    if (ten) {
      ten.focus();
      if (typeof moBanPhimCX5 === "function") moBanPhimCX5(ten, "qc");
      hienGoiYQCCX1();
    }
  }, 0);
}
window.moKhoaQCCX1 = moKhoaQCCX1;

function resetKhoaQCCX1() {
  qcKhoaCX1 = null;
  mspKhoaCX1 = null;
  const khoa = document.getElementById("cx1-qc-khoa");
  if (khoa) khoa.style.display = "none";
  const timWrap = document.getElementById("cx1-qc-tim-wrap");
  if (timWrap) timWrap.style.display = "block";
  const ten = document.getElementById("cx1-ten");
  if (ten) ten.value = "";
  const msp = document.getElementById("cx1-msp");
  if (msp) msp.value = "";
}
window.resetKhoaQCCX1 = resetKhoaQCCX1;

function sapXepQCCX1(a, b, freqMap) {
  const map = freqMap || (typeof tkLayLichSuTanSuat === "function" ? tkLayLichSuTanSuat() : (() => {
    try { return JSON.parse(localStorage.getItem("tk_search_freq") || "{}"); } catch (e) { return {}; }
  })());
  const localA = Number(map[a.ten] || 0);
  const localB = Number(map[b.ten] || 0);
  if (localA !== localB) return localB - localA;
  const countA = Number(a.count || 0);
  const countB = Number(b.count || 0);
  if (countA !== countB) return countB - countA;
  return String(a.ten).localeCompare(String(b.ten), "vi");
}

function onInputCX1() {
  const mspInput = document.getElementById("cx1-msp");
  if (mspInput) mspInput.value = "";
  const input = document.getElementById("cx1-ten");
  const query = input ? input.value.trim() : "";
  if (!query) { hienGoiYQCCX1(); return; }
  dangHienGoiYCX1 = false;

  if (!mspDataCX1 || !mspDataCX1.length) {
    napDuLieuQCCX1Local();
  }

  if (typeof tkLocDanhSach === "function") {
    filteredCX1 = tkLocDanhSach(mspDataCX1, query, 50);
  } else {
    const q = (typeof boDauCX5 === "function" ? boDauCX5(query) : query).toUpperCase();
    const freqMap = typeof tkLayLichSuTanSuat === "function" ? tkLayLichSuTanSuat() : (() => {
      try { return JSON.parse(localStorage.getItem("tk_search_freq") || "{}"); } catch (e) { return {}; }
    })();
    filteredCX1 = (mspDataCX1 || [])
      .filter(item => {
        const t = (typeof boDauCX5 === "function" ? boDauCX5(item.ten) : item.ten).toUpperCase();
        const m = item.msp ? (typeof boDauCX5 === "function" ? boDauCX5(item.msp) : item.msp).toUpperCase() : "";
        return t.includes(q) || m.includes(q);
      })
      .sort((a, b) => sapXepQCCX1(a, b, freqMap))
      .slice(0, 50);
  }
  activeIndexCX1 = -1;
  renderDropdownCX1();
}
window.onInputCX1 = onInputCX1;

function hienGoiYQCCX1() {
  const input = document.getElementById("cx1-ten");
  if (input && input.value.trim()) {
    onInputCX1();
    return;
  }
  napDuLieuQCCX1Local();
  if (!mspDataCX1 || !mspDataCX1.length) {
    taiDanhSachQCCX1();
  }
  dangHienGoiYCX1 = true;
  const freqMap = typeof tkLayLichSuTanSuat === "function" ? tkLayLichSuTanSuat() : (() => {
    try { return JSON.parse(localStorage.getItem("tk_search_freq") || "{}"); } catch (e) { return {}; }
  })();
  filteredCX1 = (mspDataCX1 || []).slice().sort((a, b) => sapXepQCCX1(a, b, freqMap)).slice(0, 8);
  activeIndexCX1 = -1;
  renderDropdownCX1();
}
window.hienGoiYQCCX1 = hienGoiYQCCX1;

function renderDropdownCX1() {
  const el = document.getElementById("cx1-dropdown");
  if (!el) return;
  if (!filteredCX1 || filteredCX1.length === 0) {
    if (dangHienGoiYCX1 && (!mspDataCX1 || !mspDataCX1.length)) {
      el.innerHTML = '<div style="padding:10px 12px; font-size:12px; color:#64748b; text-align:center;">Đang tải danh mục QC hoặc gõ để tìm kiếm...</div>';
      el.style.display = "block";
      el.classList.add("open");
      return;
    }
    el.classList.remove("open");
    el.style.display = "none";
    el.innerHTML = "";
    return;
  }
  const tieuDe = dangHienGoiYCX1
    ? '<div class="cx5-dropdown-title" style="padding:6px 10px; font-size:11px; font-weight:700; color:var(--text-muted); border-bottom:1px solid var(--border-card); text-transform:uppercase;">Gợi ý quy cách thường dùng</div>'
    : "";
  el.innerHTML = tieuDe + filteredCX1.map((item, idx) => {
    const tenEsc = (typeof escapeHtml === "function") ? escapeHtml(item.ten) : ((typeof escHtmlCX5 === "function") ? escHtmlCX5(item.ten) : item.ten);
    return '<div class="cx5-dropdown-item' + (idx === activeIndexCX1 ? " active" : "") + '" data-idx="' + idx + '" style="padding:10px 12px; cursor:pointer; border-bottom:1px solid var(--border-card); font-size:14px; font-weight:600; color:var(--text-main);">' + tenEsc + '</div>';
  }).join("");
  el.style.display = "block";
  el.classList.add("open");

  Array.from(el.querySelectorAll(".cx5-dropdown-item")).forEach(child => {
    child.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(child.getAttribute("data-idx"), 10);
      if (!isNaN(idx) && filteredCX1[idx]) {
        chonQCX1(filteredCX1[idx]);
      }
    });
  });
}
window.renderDropdownCX1 = renderDropdownCX1;

function closeDropdownCX1() {
  filteredCX1 = [];
  activeIndexCX1 = -1;
  dangHienGoiYCX1 = false;
  const el = document.getElementById("cx1-dropdown");
  if (el) {
    el.classList.remove("open");
    el.style.display = "none";
    el.innerHTML = "";
  }
}
window.closeDropdownCX1 = closeDropdownCX1;
window.dongDropdownCX1 = closeDropdownCX1;

function chonQCX1(item, mspTruyen) {
  if (!item) return;
  const tenVal = (typeof item === "object") ? item.ten : item;
  const mspVal = (typeof item === "object") ? (item.msp || item.ten) : (mspTruyen || item);
  const tenEl = document.getElementById("cx1-ten");
  const mspEl = document.getElementById("cx1-msp");
  if (tenEl) tenEl.value = tenVal;
  if (mspEl) mspEl.value = mspVal;
  if (typeof tkGhiNhanTanSuat === "function") {
    tkGhiNhanTanSuat(tenVal);
  }
  if (typeof item === "object") {
    item.count = (Number(item.count) || 0) + 1;
  }
  closeDropdownCX1();
  khoaQCCX1(mspVal, tenVal);

  const kgInput = document.getElementById("cx1-kg");
  if (kgInput) {
    kgInput.focus();
    if (typeof moBanPhimCX5 === "function") moBanPhimCX5(kgInput, "kg");
  }
}
window.chonQCX1 = chonQCX1;
window.chonQCActiveTrongCX1_ = function () {
  if (filteredCX1.length) chonQCX1(filteredCX1[activeIndexCX1 >= 0 ? activeIndexCX1 : 0]);
};

function onKeydownCX1(e) {
  if (e.key === "ArrowDown") {
    if (!filteredCX1.length) return;
    e.preventDefault();
    activeIndexCX1 = Math.min(activeIndexCX1 + 1, filteredCX1.length - 1);
    renderDropdownCX1();
  } else if (e.key === "ArrowUp") {
    if (!filteredCX1.length) return;
    e.preventDefault();
    activeIndexCX1 = Math.max(activeIndexCX1 - 1, 0);
    renderDropdownCX1();
  } else if (e.key === "Enter" || (e.key === "Tab" && !e.shiftKey)) {
    if (filteredCX1.length) {
      e.preventDefault();
      chonQCX1(filteredCX1[activeIndexCX1 >= 0 ? activeIndexCX1 : 0]);
    }
  } else if (e.key === "Escape") {
    closeDropdownCX1();
  }
}
window.onKeydownCX1 = onKeydownCX1;

function khoiTaoSuKienCX1Ten() {
  const tenInput = document.getElementById("cx1-ten");
  if (tenInput && !tenInput._cx1Init) {
    tenInput._cx1Init = true;
    tenInput.addEventListener("keydown", onKeydownCX1);
  }
}
window.khoiTaoSuKienCX1Ten = khoiTaoSuKienCX1Ten;

function themDongNhapTayCX1() {
  const qcInput = document.getElementById("cx1-ten");
  const mspInput = document.getElementById("cx1-msp");
  const baoInput = document.getElementById("cx1-bao");
  const kgInput = document.getElementById("cx1-kg");

  const qc = (qcKhoaCX1 || (qcInput ? qcInput.value.trim() : "")).trim();
  if (!qc) {
    showCanhBaoCX1("Vui lòng chọn hoặc nhập QC!");
    if (qcInput) qcInput.focus();
    return;
  }

  let msp = (mspKhoaCX1 || (mspInput ? mspInput.value.trim() : "")).trim();
  if (!msp && mspDataCX1 && mspDataCX1.length > 0) {
    const match = mspDataCX1.find(i => i.ten && i.ten.toLowerCase() === qc.toLowerCase());
    if (match) msp = match.msp;
  }
  if (!msp) msp = qc;

  const baoRaw = baoInput ? String(baoInput.value || "").trim() : "1";
  let bao = baoRaw === "" ? 1 : parseInt(baoRaw, 10);
  if (isNaN(bao) || bao < 1 || bao > 500) {
    showCanhBaoCX1("Số bao phải từ 1 đến 500 bao!");
    if (baoInput) baoInput.focus();
    return;
  }
  const kgStr = kgInput ? String(kgInput.value || "").trim().replace(",", ".") : "0";
  const kg = parseFloat(kgStr);
  const kgClean = Math.round((isFinite(kg) ? kg : 0) * 100) / 100;

  if (!isFinite(kgClean) || kgClean <= 0) {
    showCanhBaoCX1("Vui lòng nhập số KG hợp lệ!");
    if (kgInput) kgInput.focus();
    return;
  }
  const totalCents = Math.round(kgClean * 100);
  if (totalCents < bao) {
    showCanhBaoCX1("Số KG quá nhỏ so với " + bao + " bao — kiểm tra lại!");
    if (kgInput) kgInput.focus();
    return;
  }

  if (!qcKhoaCX1) {
    khoaQCCX1(msp, qc);
  }

  // Chia đều tổng KG theo đơn vị nguyên 0.01 kg (cent) -> tổng N bao khớp chính xác tuyệt đối, không sinh bao âm/0 kg
  const baseCents = Math.floor(totalCents / bao);
  const remCents = totalCents - baseCents * bao;
  const now = Date.now();
  for (let b = 0; b < bao; b++) {
    const bagKg = (baseCents + (b < remCents ? 1 : 0)) / 100;
    const id = "MANUAL_" + now + "_" + Math.random().toString(36).slice(2, 6) + "_" + b;
    phienCX1.push({
      id: id,
      msp: msp,
      qc: qc,
      bao: 1,
      kg: bagKg,
      thoiGian: new Date(now + b * 10),
      dotQuet: demSoDot,
      isManual: true
    });
  }

  phatTiengBip();
  luuPhienDoDangCX1();
  capNhatLogCX1();
  const demEl = document.getElementById("cx1-dem");
  if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";

  if (kgInput) {
    kgInput.value = "";
    kgInput.focus();
    if (typeof moBanPhimCX5 === "function") moBanPhimCX5(kgInput, "kg");
  }
  if (baoInput) baoInput.value = "1";
}
window.themDongNhapTayCX1 = themDongNhapTayCX1;

function chuyenSangNhapTayCX1() {
  if (typeof window.tatDenPinHoanToan === "function") window.tatDenPinHoanToan("cx1-reader");
  dungCX1();
  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "none";
  cheDoCX1 = "nhap";
  dangNhapCX1 = true;

  document.getElementById("cx1-form").style.display = "none";
  document.getElementById("cx1-cam").style.display = "none";
  document.getElementById("cx1-ketqua").style.display = "none";
  document.getElementById("cx1-nhap").style.display = "block";

  const statusEl = document.getElementById("cx1-nhap-status");
  if (statusEl) statusEl.innerHTML = '<div class="cam-status-dot"></div><span>Đợt ' + demSoDot + '</span>';
  const btn = document.getElementById("btn-dung-tieptuc-nhap-cx1");
  if (btn) {
    btn.innerHTML = '<i class="ti ti-player-pause"></i> Dừng nhập';
    btn.className = "btn-sub-action";
  }

  khoiTaoSuKienCX1Ten();
  taiDanhSachQCCX1();
  capNhatLogCX1();

  const kgInput = document.getElementById("cx1-kg");
  const tenInput = document.getElementById("cx1-ten");
  if (qcKhoaCX1 && kgInput) {
    kgInput.focus();
    if (typeof moBanPhimCX5 === "function") moBanPhimCX5(kgInput, "kg");
  } else if (tenInput) {
    tenInput.focus();
    if (typeof moBanPhimCX5 === "function") moBanPhimCX5(tenInput, "qc");
    hienGoiYQCCX1();
  }
}
window.chuyenSangNhapTayCX1 = chuyenSangNhapTayCX1;

function chuyenSangQuetCamCX1() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  cheDoCX1 = "quet";
  dangNhapCX1 = false;

  document.getElementById("cx1-nhap").style.display = "none";
  document.getElementById("cx1-cam").style.display = "block";

  tiepTucCX1();
  capNhatLogCX1();
}
window.chuyenSangQuetCamCX1 = chuyenSangQuetCamCX1;

function toggleDungTiepTucNhapCX1() {
  const btn = document.getElementById("btn-dung-tieptuc-nhap-cx1");
  const statusEl = document.getElementById("cx1-nhap-status");
  if (dangNhapCX1) {
    dangNhapCX1 = false;
    if (btn) {
      btn.innerHTML = '<i class="ti ti-player-play"></i> Nhập tiếp';
      btn.className = "btn-sub-action active-pause";
    }
    if (statusEl) statusEl.innerHTML = '<div class="cam-status-dot paused"></div><span>Đã dừng Đợt ' + demSoDot + '</span>';
  } else {
    const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
    demSoDot = maxDot > 0 ? maxDot + 1 : 1;
    dangNhapCX1 = true;
    if (btn) {
      btn.innerHTML = '<i class="ti ti-player-pause"></i> Dừng nhập';
      btn.className = "btn-sub-action";
    }
    if (statusEl) statusEl.innerHTML = '<div class="cam-status-dot"></div><span>Đợt ' + demSoDot + '</span>';
    const kgInput = document.getElementById("cx1-kg");
    if (kgInput) kgInput.focus();
  }
}
window.toggleDungTiepTucNhapCX1 = toggleDungTiepTucNhapCX1;

function layBangChiTietCX1(danhSach) {
  let tongDot = {};
  (danhSach || []).forEach(r => {
    const keyDot = (r.dotQuet || 1) + "|" + (r.msp || "");
    const baoItem = parseInt(r.bao) || 1;
    if (!tongDot[keyDot]) {
      tongDot[keyDot] = {
        dot: r.dotQuet || 1,
        msp: r.msp || "",
        qc: r.qc || "",
        bao: 0,
        kg: 0
      };
    } else {
      if (r.qc && (!tongDot[keyDot].qc || r.qc.length < tongDot[keyDot].qc.length)) {
        tongDot[keyDot].qc = r.qc;
      }
    }
    tongDot[keyDot].bao += baoItem;
    tongDot[keyDot].kg += (r.kg || 0);
  });
  return Object.values(tongDot).map(item => {
    const dNgay = ngayCX1 || (typeof layNgayHomNayLocal === "function" ? layNgayHomNayLocal() : (function() {
      const d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    })());
    let ngayVN = dNgay;
    const parts = dNgay.split("-");
    if (parts.length === 3 && parts[0].length === 4) {
      ngayVN = parts[2] + "/" + parts[1] + "/" + parts[0];
    }
    const cleanQc = String(item.qc || "").replace(/[^a-zA-Z0-9]/g, "");
    const recordId = "CX1_" + (idPhienHienTai || "P") + "_" + item.dot + "_" + (item.msp || "") + "_" + cleanQc + "_" + (item.bao || 1);
    return {
      id: recordId,
      ID: recordId,
      recordId: recordId,
      lotId: recordId,
      msp: item.msp,
      MSP: item.msp,
      qc: item.qc,
      QC: item.qc,
      bao: item.bao,
      Bao: item.bao,
      soLuong: item.bao,
      SoLuong: item.bao,
      soBao: item.bao,
      SoBao: item.bao,
      sl: item.bao,
      SL: item.bao,
      soluong: item.bao,
      kg: Math.round(item.kg * 10) / 10,
      KG: Math.round(item.kg * 10) / 10,
      dateStr: dNgay,
      ngay: ngayVN,
      Ngay: ngayVN,
      date: ngayVN,
      Date: ngayVN,
      thoiGian: ngayVN,
      dot: item.dot
    };
  });
}

let dangGuiDuLieuCX1 = false;

async function guiDuLieuCX1() {
  if (dangGuiDuLieuCX1 || (typeof dangDongBoCX1Lock !== "undefined" && dangDongBoCX1Lock)) return;
  // Dùng cờ daGui trên từng bản ghi, không dùng slice(index) để chống lệch khi xóa bằng splice
  const moiBoSung = phienCX1.filter(r => !r.daGui && !r.daDongBo);
  if (moiBoSung.length === 0) {
    showCanhBaoCX1("Không có dữ liệu mới để gửi!", "warning");
    return;
  }

  const rows = layBangChiTietCX1(moiBoSung);
  if (rows.length === 0) {
    showCanhBaoCX1("Không có dữ liệu mới để gửi!", "warning");
    return;
  }

  dangGuiDuLieuCX1 = true;
  const btnGui = document.getElementById("btn-gui-dulieu-cx1");
  if (btnGui) {
    btnGui.disabled = true;
    btnGui.innerHTML = '<i class="ti ti-loader spin"></i> Đang gửi ' + rows.length + ' dòng...';
  }

  const batchReqId = (window.ScannerCore && typeof window.ScannerCore.taoRequestId === "function")
    ? window.ScannerCore.taoRequestId("cx1")
    : ("cx1_" + Date.now() + "_" + rows.length);
  rows.forEach(r => {
    r.requestId = batchReqId;
    r._idPhien = idPhienHienTai || "";
    const matchedItems = moiBoSung
      .filter(it => (it.dotQuet || 1) === (r.dot || 1) && String(it.msp || "") === String(r.msp || ""));
    r._srcIds = matchedItems.map(it => it.id);
    r._srcKeys = matchedItems.map(it => (it.dotQuet || 1) + "|" + taoKhoaTrungQRCX1_(it.id, it.kg));
  });

  try {
    await guiLenSheetCX1(rows);
    moiBoSung.forEach(r => { r.daGui = true; r.daDongBo = true; });
    soLuongDaGuiHienTai = phienCX1.filter(r => r.daGui).length;
    xoaPhienDoDangCX1();
    luuVaoLichSuCX1();
    showCanhBaoCX1("✅ Đã gửi thành công " + rows.length + " dòng lên Sheet!", "success");
    if (btnGui) {
      btnGui.disabled = false;
      const daGuiHet = phienCX1.length > 0 && phienCX1.every(r => r.daGui || r.daDongBo);
      btnGui.classList.toggle("is-done", daGuiHet);
      btnGui.classList.toggle("is-pending", !daGuiHet && phienCX1.length > 0);
      btnGui.innerHTML = '<i class="ti ti-circle-check"></i> Đã gửi đủ dữ liệu (' + soLuongDaGuiHienTai + '/' + phienCX1.length + ')';
    }
  } catch (err) {
    const pending = docPendingCX1();
    rows.forEach(r => {
      if (!pending.some(p => p.id === r.id || (p.dot === r.dot && p.msp === r.msp && p.ngay === r.ngay && p.kg === r.kg))) {
        pending.push(r);
      }
    });
    luuPendingCX1(pending);
    showCanhBaoCX1("Mất mạng — đã lưu tạm trên máy, sẽ tự gửi lại sau", "warning");
    // [BẢO VỆ]: Khi lỗi KHÔNG đánh dấu đã gửi, để người dùng có thể thử lại
    luuVaoLichSuCX1();
    if (btnGui) {
      btnGui.disabled = false;
      btnGui.classList.remove("is-done");
      btnGui.classList.toggle("is-pending", phienCX1.length > 0);
      btnGui.innerHTML = '<i class="ti ti-cloud-upload"></i> Gửi dữ liệu lên Sheet';
    }
  } finally {
    dangGuiDuLieuCX1 = false;
    if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
  }
}
window.guiDuLieuCX1 = guiDuLieuCX1;

let cx1DangSuaDot = null;
let cx1DangSuaMsp = null;
let cx1DangSuaQc = null;

function nhapTayCX1(dot, msp, qc) {
  cx1DangSuaDot = dot;
  cx1DangSuaMsp = msp;
  cx1DangSuaQc = qc;
  let modal = document.getElementById("cx1-nhap-tay-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "cx1-nhap-tay-modal";
    modal.className = "overlay";
    modal.innerHTML = `
      <div class="overlay-card">
        <div class="overlay-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span id="cx1-sua-chitiet-title"></span>
          <button type="button" class="kq-btn kq-btn--danger kq-btn--sm" onclick="xoaTongCX1()"><i class="ti ti-trash"></i> Xóa tổng</button>
        </div>
        <div class="cx5-chitiet-kg" id="cx1-sua-chitiet-container" style="margin-top:10px">
        </div>
        <div style="display:flex;gap:8px;margin-top:14px;align-items:stretch;">
          <input type="text" id="cx1-them-kg" inputmode="none" data-vk="decimal" data-vk-label="Thêm số kg" data-vk-next="close" placeholder="Thêm số kg..." style="margin:0;flex:1;" onkeydown="if(event.key==='Enter'){event.preventDefault();themKgVaoDotCX1()}">
          <button class="kq-btn kq-btn--primary" data-vk-keep style="width:56px;flex-shrink:0" onclick="themKgVaoDotCX1()"><i class="ti ti-plus"></i></button>
        </div>
        <div class="kq-actions" style="margin-top:12px;"><button class="kq-btn kq-btn--new" onclick="dongNhapTayCX1()">Đóng</button></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  const titleEl = document.getElementById("cx1-sua-chitiet-title");
  if (titleEl) {
    titleEl.textContent = "Đợt " + cx1DangSuaDot + " - " + (cx1DangSuaQc || cx1DangSuaMsp);
  }

  renderSuaChiTietCX1();
  modal.classList.add("show");
}

function renderSuaChiTietCX1() {
  const container = document.getElementById("cx1-sua-chitiet-container");
  if (!container) return;
  const rows = phienCX1.filter(r => r.dotQuet === cx1DangSuaDot && ((r.qc || r.msp || "KHAC") === cx1DangSuaQc || r.msp === cx1DangSuaMsp));

  let listHtml = "";
  if (rows.length === 0) {
    listHtml = '<div style="color:var(--cream-soft);font-size:13px;text-align:center;padding:10px 0;">Chưa có dữ liệu.</div>';
  } else {
    listHtml = rows.map(r => {
      const idx = phienCX1.indexOf(r);
      return '<span class="cx5-so-sx">' + r.kg + ' <i class="ti ti-x" onclick="xoaMaCX1TrongSua(' + idx + ', event)"></i></span>';
    }).join("");
  }

  container.innerHTML = listHtml;
}

function themKgVaoDotCX1() {
  const inputEl = document.getElementById("cx1-them-kg");
  if (!inputEl) return;
  const kgStr = inputEl.value;
  if (!kgStr) return;
  const kg = parseFloat(kgStr);
  if (isNaN(kg) || kg <= 0) {
    showCanhBaoCX1("Số KG không hợp lệ!");
    return;
  }

  const id = "MANUAL_" + Date.now();
  phienCX1.push({
    id: id, msp: cx1DangSuaMsp, qc: cx1DangSuaQc,
    bao: 1,
    kg: kg, thoiGian: new Date(), dotQuet: cx1DangSuaDot,
    isManual: true
  });

  inputEl.value = "";
  luuPhienDoDangCX1();
  hienKetQuaCX1();
  renderSuaChiTietCX1();
  capNhatLogCX1();

  const demEl = document.getElementById("cx1-dem");
  if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
  inputEl.focus();
}

function xoaMaCX1TrongSua(index, ev) {
  if (ev) ev.stopPropagation();
  const target = phienCX1[index];
  if (!target) return;
  if (target.daGui || target.daDongBo) {
    showCanhBaoCX1("Mã này đã gửi lên Sheet, không thể xóa khỏi phiên!", "warning");
    return;
  }
  const doXoa = () => {
    const idxNow = phienCX1.indexOf(target);
    if (idxNow < 0) return;
    phienCX1.splice(idxNow, 1);
    const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
    demSoDot = maxDot > 0 ? maxDot : 1;
    luuPhienDoDangCX1();
    hienKetQuaCX1();
    renderSuaChiTietCX1();
    capNhatLogCX1();
    const demEl = document.getElementById("cx1-dem");
    if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
  };
  if (typeof moXacNhanApp === "function") {
    moXacNhanApp("Xóa bao " + target.kg + " kg (" + (target.qc || target.msp || target.id) + ")?", doXoa, "Xóa", null, "Hủy", "Xóa mã Chỉ X1");
  } else {
    doXoa();
  }
}

function xoaTongCX1() {
  const matchRows = phienCX1.filter(r => r.dotQuet === cx1DangSuaDot && ((r.qc || r.msp || "KHAC") === cx1DangSuaQc || r.msp === cx1DangSuaMsp));
  if (matchRows.some(r => r.daGui || r.daDongBo)) {
    showCanhBaoCX1("Nhóm này có mã đã gửi lên Sheet, không thể xóa tổng!", "warning");
    return;
  }
  if (typeof moXacNhanApp === "function") {
    moXacNhanApp("Xóa tất cả mã của quy cách này trong đợt " + cx1DangSuaDot + "?", () => {
      phienCX1 = phienCX1.filter(r => !(r.dotQuet === cx1DangSuaDot && ((r.qc || r.msp || "KHAC") === cx1DangSuaQc || r.msp === cx1DangSuaMsp)));
      const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
      demSoDot = maxDot > 0 ? maxDot : 1;
      luuPhienDoDangCX1();
      hienKetQuaCX1();
      renderSuaChiTietCX1();
      capNhatLogCX1();
      const demEl = document.getElementById("cx1-dem");
      if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
    }, "Xóa tất cả", null, "Hủy", "Xác nhận xóa");
  }
}

window.dongNhapTayCX1 = function () {
  const modal = document.getElementById("cx1-nhap-tay-modal");
  if (modal) modal.classList.remove("show");
  cx1DangSuaDot = null;
  cx1DangSuaMsp = null;
  cx1DangSuaQc = null;
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
};
window.nhapTayCX1 = nhapTayCX1;
window.themKgVaoDotCX1 = themKgVaoDotCX1;
window.xoaMaCX1TrongSua = xoaMaCX1TrongSua;
window.xoaTongCX1 = xoaTongCX1;

function xoaMaCX1(index, ev) {
  if (ev) ev.stopPropagation();
  if (index < 0 || index >= phienCX1.length) return;
  const item = phienCX1[index];
  const tenMa = item ? (item.msp || item.id) : "mã này";
  const dot = item.dotQuet;
  const msp = item.msp;

  const doXoa = () => {
    phienCX1.splice(index, 1);
    const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
    demSoDot = maxDot > 0 ? maxDot : 1;
    const lastItem = phienCX1.length > 0 ? phienCX1[phienCX1.length - 1] : null;
    maQRVuaQuetCX1 = lastItem ? lastItem.id : "";
    const lockStatusEl = document.getElementById("cx1-lock-status");
    if (lockStatusEl) lockStatusEl.textContent = maQRVuaQuetCX1 || "Chờ quét...";

    luuPhienDoDangCX1();
    capNhatLogCX1();
    const demEl = document.getElementById("cx1-dem");
    if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
    const statusEl = document.getElementById("cx1-status");
    if (statusEl) {
      statusEl.innerHTML = '<div class="cam-status-dot' + (dangQuetCX1 ? '' : ' paused') + '"></div><span>Đợt ' + demSoDot + '</span>';
    }
    if (document.getElementById("cx1-ketqua") && document.getElementById("cx1-ketqua").style.display !== "none") {
      hienKetQuaCX1();
    }
    showCanhBaoCX1("Đã xóa " + tenMa);
  };

  if (typeof moXacNhanApp === "function") {
    moXacNhanApp("Xóa mã " + tenMa + " khỏi phiên quét?", doXoa, "Xóa", null, "Hủy", "Xác nhận xóa");
  } else {
    doXoa();
  }
}
window.xoaMaCX1 = xoaMaCX1;

function xoaNhomDotCX1(dot, msp, qc) {
  const tenQC = qc || msp || "quy cách này";
  if (typeof moXacNhanApp === "function") {
    moXacNhanApp(
      "Xóa tất cả mã của " + tenQC + " trong đợt " + dot + "?",
      () => {
        phienCX1 = phienCX1.filter(r => !(r.dotQuet === dot && r.msp === msp));
        const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
        demSoDot = maxDot > 0 ? maxDot : 1;
        luuPhienDoDangCX1();
        hienKetQuaCX1();
        capNhatLogCX1();
        const demEl = document.getElementById("cx1-dem");
        if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
        showCanhBaoCX1("Đã xóa nhóm mã đợt " + dot, "success");
      },
      "Xóa nhóm",
      null,
      "Hủy",
      "Xác nhận xóa"
    );
  }
}
window.xoaNhomDotCX1 = xoaNhomDotCX1;

// ── Cập nhật Bảng Nhật Ký Trực Tiếp (Live Log) Nhóm Đợt + Accordion + Swipe to Delete CX1 ──
window.expandedCX1Groups = window.expandedCX1Groups || new Set();

function toggleChiTietCX1Group(groupKey) {
  if (window.expandedCX1Groups.has(groupKey)) {
    window.expandedCX1Groups.delete(groupKey);
  } else {
    window.expandedCX1Groups.add(groupKey);
  }
  const safeId = 'cx1-grp-' + btoa(encodeURIComponent(groupKey)).replace(/[^a-zA-Z0-9]/g, '');
  const detailsList = document.querySelectorAll('[id="details-' + safeId + '"]');
  const chevList = document.querySelectorAll('[id="chev-' + safeId + '"]');
  const isOpen = window.expandedCX1Groups.has(groupKey);
  if (detailsList.length > 0) {
    let canRenderLai = false;
    detailsList.forEach(el => {
      if (isOpen && el.innerHTML.trim() === "") canRenderLai = true;
      el.style.display = isOpen ? 'block' : 'none';
    });
    chevList.forEach(el => el.style.transform = isOpen ? 'rotate(180deg)' : 'none');
    if (canRenderLai) capNhatLogCX1();
  } else {
    capNhatLogCX1();
  }
}
window.toggleChiTietCX1Group = toggleChiTietCX1Group;

function onTapRowCX1(groupKey, event) {
  const content = event.currentTarget;
  if (content && content.classList.contains('swiped')) {
    content.style.transform = 'translateX(0px)';
    content.classList.remove('swiped');
    return;
  }
  toggleChiTietCX1Group(groupKey);
}
window.onTapRowCX1 = onTapRowCX1;

function xoaNhomCX1(groupKey, event) {
  if (event) event.stopPropagation();
  const parts = groupKey.split("___");
  const dotNum = parseInt(parts[0], 10) || 1;
  const qcVal = parts[1] || '—';

  const doXoa = () => {
    phienCX1 = phienCX1.filter(item => !((item.dotQuet || 1) === dotNum && String(item.qc || item.msp || '—') === qcVal));
    const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
    demSoDot = maxDot > 0 ? maxDot : 1;
    const demEl = document.getElementById("cx1-dem");
    if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
    const statusEl = document.getElementById("cx1-status");
    if (statusEl) {
      statusEl.innerHTML = '<div class="cam-status-dot' + (dangQuetCX1 ? '' : ' paused') + '"></div><span>Đợt ' + demSoDot + '</span>';
    }
    const lastItem = phienCX1.length > 0 ? phienCX1[phienCX1.length - 1] : null;
    maQRVuaQuetCX1 = lastItem ? lastItem.id : "";
    const lockStatusEl = document.getElementById("cx1-lock-status");
    if (lockStatusEl) lockStatusEl.textContent = maQRVuaQuetCX1 || "Chờ quét...";
    luuPhienDoDangCX1();
    capNhatLogCX1();
    if (typeof showCanhBaoCX1 === "function") showCanhBaoCX1("Đã xóa nhóm " + qcVal, "success");
  };

  if (typeof moXacNhanApp === "function") {
    moXacNhanApp("Xóa toàn bộ mã " + qcVal + " trong Đợt " + dotNum + "?", doXoa, "Xóa", null, "Hủy", "Xác nhận xóa");
  } else {
    doXoa();
  }
}
window.xoaNhomCX1 = xoaNhomCX1;

function xoaMaTrongLiveLogCX1(originalIndex, event) {
  if (event) event.stopPropagation();
  if (originalIndex >= 0 && originalIndex < phienCX1.length) {
    const item = phienCX1[originalIndex];
    const tenMa = item ? (item.qc || item.msp || "mã này") : "mã này";
    const doXoa = () => {
      phienCX1.splice(originalIndex, 1);
      const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
      demSoDot = maxDot > 0 ? maxDot : 1;
      const demEl = document.getElementById("cx1-dem");
      if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
      const statusEl = document.getElementById("cx1-status");
      if (statusEl) {
        statusEl.innerHTML = '<div class="cam-status-dot' + (dangQuetCX1 ? '' : ' paused') + '"></div><span>Đợt ' + demSoDot + '</span>';
      }
      const lastItem = phienCX1.length > 0 ? phienCX1[phienCX1.length - 1] : null;
      maQRVuaQuetCX1 = lastItem ? lastItem.id : "";
      const lockStatusEl = document.getElementById("cx1-lock-status");
      if (lockStatusEl) lockStatusEl.textContent = maQRVuaQuetCX1 || "Chờ quét...";
      luuPhienDoDangCX1();
      capNhatLogCX1();
      if (typeof showCanhBaoCX1 === "function") showCanhBaoCX1("Đã xóa " + tenMa);
    };
    if (typeof moXacNhanApp === "function") {
      moXacNhanApp("Xóa lần quét này của " + tenMa + "?", doXoa, "Xóa", null, "Hủy", "Xác nhận xóa");
    } else {
      doXoa();
    }
  }
}
window.xoaMaTrongLiveLogCX1 = xoaMaTrongLiveLogCX1;

function khoiTaoSuKienSwipeCX1(containerId) {
  if (window.ScannerCore && typeof window.ScannerCore.khoiTaoSwipe === "function") {
    window.ScannerCore.khoiTaoSwipe(containerId, ".btp-swipe-content", "__swipeInit");
  }
}

function capNhatLogCX1() {
  const containerQuet = document.getElementById("cx1-log-list");
  const containerNhap = document.getElementById("cx1-nhap-log-list");
  const countQuet = document.getElementById("cx1-log-count");
  const countNhap = document.getElementById("cx1-nhap-log-count");
  const demQuet = document.getElementById("cx1-dem");
  const demNhap = document.getElementById("cx1-nhap-dem");

  if (demQuet) demQuet.textContent = "Đã quét: " + phienCX1.length + " mã";
  if (demNhap) demNhap.textContent = "Đã nhập/quét: " + phienCX1.length + " mã";
  if (countQuet) countQuet.textContent = phienCX1.length + " mã";
  if (countNhap) countNhap.textContent = phienCX1.length + " mã";

  if (!containerQuet && !containerNhap) return;

  if (phienCX1.length === 0) {
    const emptyHtml = '<div class="btp-empty-log">Chưa có mã nào được quét</div>';
    if (containerQuet) containerQuet.innerHTML = emptyHtml;
    if (containerNhap) containerNhap.innerHTML = emptyHtml;
    return;
  }

  // Nhóm các mã theo ĐỢT (dotQuet) và QUY CÁCH (qc)
  const groupMap = new Map();
  phienCX1.forEach((item, originalIndex) => {
    const dot = item.dotQuet || 1;
    const qc = item.qc || item.msp || '—';
    const key = `${dot}___${qc}`;

    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key: key,
        dot: dot,
        qc: qc,
        items: [],
        lastThoiGian: item.thoiGian
      });
    }
    const g = groupMap.get(key);
    g.items.push({ item, originalIndex });
    g.lastThoiGian = item.thoiGian;
  });

  const MAX_LIVE_LOG = 30;
  const groups = Array.from(groupMap.values()).reverse();
  const displayedGroups = groups.slice(0, MAX_LIVE_LOG);

  let html = displayedGroups.map((g, idx) => {
    const safeQc = typeof escapeHtml === "function" ? escapeHtml(g.qc) : g.qc;
    const safeId = 'cx1-grp-' + btoa(encodeURIComponent(g.key)).replace(/[^a-zA-Z0-9]/g, '');
    const isExpanded = window.expandedCX1Groups.has(g.key);
    const countBadge = g.items.length > 1 ? `<span class="btp-badge-count">×${g.items.length}</span>` : '';
    const gio = g.lastThoiGian ? new Date(g.lastThoiGian).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
    const flashClass = idx === 0 ? ' scan-flash-new' : '';

    const tongKgNhom = g.items.reduce((sum, it) => sum + (Number(it.item.kg) || 0), 0);
    const kgText = tongKgNhom > 0 ? (Number.isInteger(tongKgNhom) ? tongKgNhom : tongKgNhom.toFixed(1)) : '—';
    const escapedKeyJs = String(g.key || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");

    // Lazy-render: chỉ dựng HTML các bao con khi nhóm đang mở
    let subItemsHtml = !isExpanded ? "" : g.items.map((it, subIdx) => {
      const subGio = it.item.thoiGian ? new Date(it.item.thoiGian).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
      const subKg = (it.item.kg !== undefined && it.item.kg !== null && Number(it.item.kg) > 0) ? it.item.kg : '0';
      const safeSubQc = typeof escapeHtml === "function" ? escapeHtml(it.item.qc || g.qc) : (it.item.qc || g.qc);
      return `<div class="btp-sub-item">
        <span class="btp-sub-stt">${subIdx + 1}</span>
        <span class="btp-sub-msp">${safeSubQc}</span>
        <span class="btp-sub-kg">${subKg}</span>
        <span class="btp-sub-gio">${subGio}</span>
        <button type="button" class="btp-sub-del-btn" onclick="xoaMaTrongLiveLogCX1(${it.originalIndex}, event)" title="Xóa lần quét này">
          <i class="ti ti-trash"></i>
        </button>
      </div>`;
    }).join("");

    return `<div class="btp-swipe-container${flashClass}">
      <div class="btp-swipe-row-wrap">
        <div class="btp-swipe-actions">
          <button type="button" class="btp-swipe-btn-del" onclick="xoaNhomCX1('${escapedKeyJs}', event)">
            <i class="ti ti-trash"></i>
            <span>Xóa</span>
          </button>
        </div>
        <div class="btp-swipe-content" onclick="onTapRowCX1('${escapedKeyJs}', event)">
          <span class="btp-col-dot">${g.dot}</span>
          <div class="btp-col-msp-wrap">
            <span class="btp-col-msp">${safeQc}</span>
            ${countBadge}
          </div>
          <span class="btp-col-kg">${kgText}</span>
          <span class="btp-col-gio">${gio}</span>
          <i id="chev-${safeId}" class="ti ti-chevron-down btp-chevron" style="transform:${isExpanded ? 'rotate(180deg)' : 'none'};"></i>
        </div>
      </div>
      <div id="details-${safeId}" class="btp-group-details" style="display:${isExpanded ? 'block' : 'none'};">
        ${subItemsHtml}
      </div>
    </div>`;
  }).join("");

  if (groups.length > MAX_LIVE_LOG) {
    const conLai = groups.length - MAX_LIVE_LOG;
    html += `<div style="text-align:center; padding:6px 0; font-size:11px; color:#64748b; font-style:italic;">... và ${conLai} loại mã trước đó (xem đầy đủ ở bảng kết quả)</div>`;
  }

  const camVisible = containerQuet && containerQuet.offsetParent !== null;
  const nhapVisible = containerNhap && containerNhap.offsetParent !== null;
  if (containerQuet && (camVisible || !nhapVisible)) containerQuet.innerHTML = html;
  if (containerNhap && (nhapVisible || !camVisible)) containerNhap.innerHTML = html;

  khoiTaoSuKienSwipeCX1("cx1-log-list");
  khoiTaoSuKienSwipeCX1("cx1-nhap-log-list");
}

// ── Quản lý trạng thái Accordion Bảng Kết Quả CX1 (An toàn Base64 chống lỗi dấu nháy & XSS) ──
window.expandedKQCX1 = window.expandedKQCX1 || new Set();

function toggleChiTietKQCX1(groupKeyParam, event) {
  if (event) {
    const content = event.currentTarget;
    if (content && content.classList.contains('swiped')) {
      content.style.transform = 'translateX(0px)';
      content.classList.remove('swiped');
      return;
    }
  }
  let groupKey = String(groupKeyParam || "");
  try {
    groupKey = decodeURIComponent(atob(groupKeyParam));
  } catch (e) {
    groupKey = String(groupKeyParam || "");
  }
  if (window.expandedKQCX1.has(groupKey)) {
    window.expandedKQCX1.delete(groupKey);
  } else {
    window.expandedKQCX1.add(groupKey);
  }
  const isOpen = window.expandedKQCX1.has(groupKey);
  const keyB64 = btoa(encodeURIComponent(groupKey));
  const rawId = keyB64.replace(/[^a-zA-Z0-9]/g, '');

  const container = (event && event.currentTarget) ? event.currentTarget.closest('.kq-swipe-container') : null;
  const detailsEl = container ? container.querySelector('.kq-group-details') : (document.getElementById('details-cx1-kq-grp-' + rawId) || document.getElementById('details-cx1-ls-grp-' + rawId));
  const chevEl = container ? container.querySelector('.kq-col-chevron i') : (document.getElementById('chev-cx1-kq-grp-' + rawId) || document.getElementById('chev-cx1-ls-grp-' + rawId));
  if (detailsEl && chevEl) {
    detailsEl.style.display = isOpen ? 'block' : 'none';
    if (isOpen) chevEl.classList.add('open'); else chevEl.classList.remove('open');
    chevEl.style.transform = isOpen ? 'rotate(180deg)' : 'none';
  } else {
    hienKetQuaCX1();
  }
}
window.toggleChiTietKQCX1 = toggleChiTietKQCX1;

function suaNhomDotCX1(dot, msp, qc, ev) {
  if (ev) {
    ev.stopPropagation();
    const wrap = ev.currentTarget ? ev.currentTarget.closest('.kq-swipe-row-wrap') : null;
    const content = wrap ? wrap.querySelector('.kq-swipe-content') : null;
    if (content) {
      content.style.transform = 'translateX(0px)';
      content.classList.remove('swiped');
    }
  }
  nhapTayCX1(dot, msp, qc);
}
window.suaNhomDotCX1 = suaNhomDotCX1;

function xoaNhomDotCX1ByB64(keyB64, ev) {
  if (ev) ev.stopPropagation();
  let groupKey = "";
  try {
    groupKey = decodeURIComponent(atob(keyB64));
  } catch (e) {
    groupKey = keyB64;
  }
  const parts = groupKey.split("___");
  const dotNum = parseInt(parts[0], 10) || 1;
  const qcVal = parts.slice(1).join("___") || '—';
  
  if (typeof moXacNhanApp === "function") {
    moXacNhanApp(
      "Xóa tất cả mã của " + qcVal + " trong đợt " + dotNum + "?",
      () => {
        phienCX1 = phienCX1.filter(r => !( (r.dotQuet || 1) === dotNum && (r.qc || r.msp || "KHAC") === qcVal ));
        const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
        demSoDot = maxDot > 0 ? maxDot : 1;
        luuPhienDoDangCX1();
        hienKetQuaCX1();
        capNhatLogCX1();
        const demEl = document.getElementById("cx1-dem");
        if (demEl) demEl.textContent = "Đã quét: " + phienCX1.length + " mã";
        showCanhBaoCX1("Đã xóa nhóm " + qcVal, "success");
      },
      "Xóa nhóm",
      null,
      "Hủy",
      "Xác nhận xóa"
    );
  }
}
window.xoaNhomDotCX1ByB64 = xoaNhomDotCX1ByB64;

function xoaItemKqCX1(originalIndex, ev) {
  if (ev) ev.stopPropagation();
  if (originalIndex >= 0 && originalIndex < phienCX1.length) {
    const item = phienCX1[originalIndex];
    const tenMa = item ? (item.qc || item.msp || "bao này") : "bao này";
    const doXoa = () => {
      phienCX1.splice(originalIndex, 1);
      luuPhienDoDangCX1();
      hienKetQuaCX1();
      capNhatLogCX1();
      if (typeof showCanhBaoCX1 === "function") showCanhBaoCX1("Đã xóa 1 bao " + tenMa, "success");
    };
    if (typeof moXacNhanApp === "function") {
      moXacNhanApp("Xóa lần quét này của " + tenMa + "?", doXoa, "Xóa", null, "Hủy", "Xác nhận xóa");
    } else {
      doXoa();
    }
  }
}
window.xoaItemKqCX1 = xoaItemKqCX1;

function khoiTaoSwipeKQCX1() {
  if (window.ScannerCore && typeof window.ScannerCore.khoiTaoSwipe === "function") {
    window.ScannerCore.khoiTaoSwipe("cx1-tbody-dot", ".kq-swipe-content", "__swipeKqInit");
  }
}

function taoHangKetQuaCX1(danhSach, isReadonly = false) {
  let tongDotCuaPhien = {};
  let tongGomLoaiMa = {};
  let tongQRAll = 0;
  let tongKGAll = 0;

  danhSach.forEach((r, originalIndex) => {
    const baoItem = parseInt(r.bao) || 1;
    tongQRAll += baoItem;
    tongKGAll += (r.kg || 0);

    // Bảng 1: Gom theo Đợt + Quy Cách
    const qcStr = r.qc || r.msp || "KHAC";
    const keyDot = r.dotQuet + "___" + qcStr;
    if (!tongDotCuaPhien[keyDot]) {
      tongDotCuaPhien[keyDot] = {
        key: keyDot,
        dot: r.dotQuet,
        msp: r.msp || "—",
        qc: qcStr,
        items: []
      };
    } else {
      if (r.qc && (!tongDotCuaPhien[keyDot].qc || r.qc.length < tongDotCuaPhien[keyDot].qc.length)) {
        tongDotCuaPhien[keyDot].qc = r.qc;
      }
    }
    tongDotCuaPhien[keyDot].items.push({ item: r, originalIndex });

    // Bảng 2: Gom theo Quy Cách toàn phiên
    const keyGom = r.msp || qcStr;
    if (!tongGomLoaiMa[keyGom]) {
      tongGomLoaiMa[keyGom] = { msp: r.msp, qc: qcStr, soLuong: 0, tongKG: 0 };
    } else {
      if (r.qc && (!tongGomLoaiMa[keyGom].qc || r.qc.length < tongGomLoaiMa[keyGom].qc.length)) {
        tongGomLoaiMa[keyGom].qc = r.qc;
      }
    }
    tongGomLoaiMa[keyGom].soLuong += baoItem;
    tongGomLoaiMa[keyGom].tongKG += (r.kg || 0);
  });

  // Render HTML Bảng Chi Tiết Accordion (theo Đợt)
  let hangDot = "";
  const dotGroups = Object.values(tongDotCuaPhien);

  if (dotGroups.length === 0) {
    hangDot = '<div style="text-align:center; padding:24px; color:var(--text-lighter); font-size:13px;">Chưa có dữ liệu quét</div>';
  } else {
    dotGroups.forEach(g => {
      const soBaoNhom = g.items.reduce((sum, it) => sum + (parseInt(it.item.bao) || 1), 0);
      const tongKgNhom = g.items.reduce((sum, it) => sum + (it.item.kg || 0), 0);
      const safeKey = String(g.key);
      const prefix = isReadonly ? 'cx1-ls-grp-' : 'cx1-kq-grp-';
      const safeId = prefix + btoa(encodeURIComponent(safeKey)).replace(/[^a-zA-Z0-9]/g, '');
      const isOpen = window.expandedKQCX1.has(safeKey);
      const safeQc = typeof escapeHtml === "function" ? escapeHtml(g.qc) : g.qc;
      const escapedMspParam = String(g.msp || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
      const escapedQcParam = String(g.qc || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");

      const keyB64 = btoa(encodeURIComponent(safeKey));

      let subItemsHtml = g.items.map((it, subIdx) => {
        const subGio = it.item.thoiGian ? new Date(it.item.thoiGian).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
        const subKg = it.item.kg ? Number(it.item.kg).toFixed(1) : "0.0";
        const safeSubName = typeof escapeHtml === "function" ? escapeHtml(it.item.qc || it.item.msp || "") : (it.item.qc || it.item.msp || "");

        return `<div class="kq-sub-item">
          <span class="kq-sub-stt">${subIdx + 1}</span>
          <span class="kq-sub-name">${safeSubName}</span>
          <span class="kq-sub-val">${subKg} kg</span>
          <span class="kq-sub-time">${subGio}</span>
          ${!isReadonly ? `
          <button type="button" class="kq-sub-del-btn" onclick="xoaItemKqCX1(${it.originalIndex}, event)" title="Xóa bao này">
            <i class="ti ti-trash"></i>
          </button>` : ''}
        </div>`;
      }).join("");

      hangDot += `
      <div class="kq-swipe-container">
        <div class="kq-swipe-row-wrap">
          ${!isReadonly ? `
          <div class="kq-swipe-actions kq-swipe-actions--dual">
            <button type="button" class="kq-swipe-btn-edit" onclick="suaNhomDotCX1(${g.dot}, '${escapedMspParam}', '${escapedQcParam}', event)">
              <i class="ti ti-edit"></i>
              <span>Sửa</span>
            </button>
            <button type="button" class="kq-swipe-btn-del" onclick="xoaNhomDotCX1ByB64('${keyB64}', event)">
              <i class="ti ti-trash"></i>
              <span>Xóa</span>
            </button>
          </div>` : ''}
          <div class="kq-swipe-content" onclick="toggleChiTietKQCX1('${keyB64}', event)">
            <span class="kq-col-dot">Đợt ${g.dot}</span>
            <div class="kq-col-name">
              <span>${safeQc}</span>

            </div>
            <span class="kq-col-count">${soBaoNhom}</span>
            <span class="kq-col-kg">${tongKgNhom.toFixed(1)}</span>
            <span class="kq-col-chevron"><i id="chev-${safeId}" class="ti ti-chevron-down ${isOpen ? 'open' : ''}"></i></span>
          </div>
        </div>
        <div id="details-${safeId}" class="kq-group-details" style="display:${isOpen ? 'block' : 'none'};">
          ${subItemsHtml}
        </div>
      </div>`;
    });
  }

  let footDot = `
    <div style="flex:0.8; font-weight:700; color:var(--row-text);">TỔNG</div>
    <div style="flex:1.8;">&nbsp;</div>
    <div style="flex:0.7; text-align:center; font-weight:800; font-family:'IBM Plex Mono', monospace;">${tongQRAll}</div>
    <div style="flex:1; text-align:right; font-weight:800; font-family:'IBM Plex Mono', monospace; color:var(--success);">${tongKGAll.toFixed(1)}</div>
    <div style="width:22px;"></div>`;

  // Render HTML Bảng Tổng Hợp (theo QC)
  let hangGom = "";
  const gomList = Object.values(tongGomLoaiMa);
  if (gomList.length === 0) {
    hangGom = '<div style="text-align:center; padding:24px; color:var(--text-lighter); font-size:13px;">Chưa có dữ liệu</div>';
  } else {
    gomList.forEach(item => {
      const safeQc = typeof escapeHtml === "function" ? escapeHtml(item.qc) : item.qc;
      hangGom += `
      <div class="kq-gom-row">
        <div style="flex:2.3; font-weight:600; color:var(--row-text);">${safeQc}</div>
        <div style="flex:0.7; text-align:center; font-weight:700; font-family:'IBM Plex Mono', monospace;">${item.soLuong}</div>
        <div style="flex:1; text-align:right; font-weight:700; font-family:'IBM Plex Mono', monospace; color:var(--success);">${item.tongKG.toFixed(1)}</div>
      </div>`;
    });
  }

  let footGom = `
    <div style="flex:2.3; font-weight:700; color:var(--row-text);">TỔNG</div>
    <div style="flex:0.7; text-align:center; font-weight:800; font-family:'IBM Plex Mono', monospace;">${tongQRAll}</div>
    <div style="flex:1; text-align:right; font-weight:800; font-family:'IBM Plex Mono', monospace; color:var(--success);">${tongKGAll.toFixed(1)}</div>`;

  return { hangDot, footDot, hangGom, footGom, tongQRAll, tongKGAll };
}

// ── Chuyển Đổi Tab Chi Tiết / Tổng Hợp CX1 ──────────────────────────────
function toggleCX1View(mode) {
  const wrapChitiet = document.getElementById("cx1-wrap-chitiet");
  const wrapGom = document.getElementById("cx1-wrap-gom");
  const tabChitiet = document.getElementById("cx1-tab-chitiet");
  const tabTonghop = document.getElementById("cx1-tab-tonghop");

  if (mode === "chitiet") {
    if (wrapChitiet) wrapChitiet.style.display = "block";
    if (wrapGom) wrapGom.style.display = "none";
    if (tabChitiet) {
      tabChitiet.style.background = "var(--surface)";
      tabChitiet.style.color = "var(--row-text)";
      tabChitiet.style.boxShadow = "0 2px 6px rgba(0,0,0,0.06)";
    }
    if (tabTonghop) {
      tabTonghop.style.background = "transparent";
      tabTonghop.style.color = "var(--row-muted)";
      tabTonghop.style.boxShadow = "none";
    }
  } else {
    if (wrapChitiet) wrapChitiet.style.display = "none";
    if (wrapGom) wrapGom.style.display = "block";
    if (tabTonghop) {
      tabTonghop.style.background = "var(--surface)";
      tabTonghop.style.color = "var(--row-text)";
      tabTonghop.style.boxShadow = "0 2px 6px rgba(0,0,0,0.06)";
    }
    if (tabChitiet) {
      tabChitiet.style.background = "transparent";
      tabChitiet.style.color = "var(--row-muted)";
      tabChitiet.style.boxShadow = "none";
    }
  }
}
window.toggleCX1View = toggleCX1View;

function hienKetQuaCX1() {
  if (typeof khoaCuonTrangQuet === "function") khoaCuonTrangQuet(false); else document.body.classList.remove("cam-active");
  const { hangDot, footDot, hangGom, footGom, tongQRAll, tongKGAll } = taoHangKetQuaCX1(phienCX1);
  const tbodyDot = document.getElementById("cx1-tbody-dot");
  const tfootDot = document.getElementById("cx1-tfoot-dot");
  const tbodyGom = document.getElementById("cx1-tbody-gom");
  const tfootGom = document.getElementById("cx1-tfoot-gom");
  if (tbodyDot) tbodyDot.innerHTML = hangDot;
  if (tfootDot) tfootDot.innerHTML = footDot;
  if (tbodyGom) tbodyGom.innerHTML = hangGom;
  if (tfootGom) tfootGom.innerHTML = footGom;
  khoiTaoSwipeKQCX1();
  
  const tongBaoEl = document.getElementById("cx1-tong-bao");
  if (tongBaoEl) tongBaoEl.textContent = tongQRAll;
  
  const tongKgEl = document.getElementById("cx1-tong-kg");
  if (tongKgEl) tongKgEl.textContent = tongKGAll.toFixed(1);

  if (document.getElementById("cx1-cam")) document.getElementById("cx1-cam").style.display = "none";
  if (document.getElementById("cx1-nhap")) document.getElementById("cx1-nhap").style.display = "none";
  document.getElementById("cx1-ketqua").style.display = "block";
  
  // Mặc định hiện Chi Tiết
  toggleCX1View("chitiet");

  if (!dangGuiDuLieuCX1) {
    const btnGui = document.getElementById("btn-gui-dulieu-cx1");
    if (btnGui) {
      const daGuiCount = phienCX1.filter(r => r.daGui || r.daDongBo).length;
      const daGuiHet = phienCX1.length > 0 && daGuiCount >= phienCX1.length;
      btnGui.disabled = false;
      btnGui.classList.toggle("is-done", daGuiHet);
      btnGui.classList.toggle("is-pending", !daGuiHet && phienCX1.length > 0);
      if (daGuiHet) {
        btnGui.innerHTML = '<i class="ti ti-circle-check"></i> Đã gửi đủ dữ liệu (' + daGuiCount + '/' + phienCX1.length + ')';
      } else {
        btnGui.innerHTML = '<i class="ti ti-cloud-upload"></i> Gửi dữ liệu lên Sheet';
      }
    }
  }
}

async function quetTiepCX1() {
  const maxDot = phienCX1.length > 0 ? Math.max(0, ...phienCX1.map(r => r.dotQuet || 1)) : 0;
  demSoDot = maxDot > 0 ? maxDot + 1 : 1;
  luuPhienDoDangCX1();

  document.getElementById("cx1-ketqua").style.display = "none";

  if (cheDoCX1 === "nhap") {
    chuyenSangNhapTayCX1();
    return;
  }

  // Quét camera
  dangQuetCX1 = true;
  window.dangQuetCX1 = true;
  denPinBat = false;
  document.getElementById("cx1-cam").style.display = "block";
  if (typeof khoaCuonTrangQuet === "function") khoaCuonTrangQuet(true); else document.body.classList.add("cam-active");
  const stEl1 = document.getElementById("cx1-status");
  if (stEl1) stEl1.innerHTML = '<div class="cam-status-dot"></div><span>Đợt ' + demSoDot + '</span>';

  const btnToggle = document.getElementById("btn-dung-tieptuc-cx1");
  if (btnToggle) {
    btnToggle.innerHTML = SVG_SHUTTER_PAUSE;
    btnToggle.className = "cam-shutter-center-btn";
    btnToggle.classList.remove("paused");
    btnToggle.title = "Dừng quét";
  }
  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "none";

  try {
    const cx1Vid = document.getElementById("cx1-reader");
    const cx1Track = cx1Vid && cx1Vid.srcObject ? cx1Vid.srcObject.getVideoTracks()[0] : null;
    const isCamRunningCX1 = cx1Track && cx1Track.readyState === 'live' && !(window.denPinGiuMap && window.denPinGiuMap["cx1-reader"]);
    if (!zxingReaderCX1 || !isCamRunningCX1) {
      if (zxingReaderCX1) {
        if (typeof dungCameraFast === "function") dungCameraFast("cx1-reader", zxingReaderCX1);
        zxingReaderCX1 = null;
      }
      zxingReaderCX1 = await khoiTaoCameraFast("cx1-reader", (txt) => {
        if (txt && dangQuetCX1) {
          khiQuetDuocMa({ getText: () => txt });
        }
      });
      window.zxingReaderCX1 = zxingReaderCX1;
    } else if (cx1Vid && cx1Vid.paused) {
      cx1Vid.play().catch(() => { });
    }
  } catch (e) {
    if (typeof showCanhBaoCX1 === "function") showCanhBaoCX1("Lỗi camera: " + e, "error");
    dungCX1();
  }
}

function quetMoiCX1() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  phienCX1 = [];
  mapKhoaCX1.clear();
  demSoDot = 0;
  idPhienHienTai = null;
  soLuongDaGuiHienTai = 0;
  qcKhoaCX1 = null;
  mspKhoaCX1 = null;
  moKhoaQCCX1();
  maQRVuaQuetCX1 = "";
  const lockStatusEl = document.getElementById("cx1-lock-status");
  if (lockStatusEl) lockStatusEl.textContent = "Chờ quét...";
  xoaPhienDoDangCX1();
  document.getElementById("cx1-ketqua").style.display = "none";
  if (document.getElementById("cx1-nhap")) document.getElementById("cx1-nhap").style.display = "none";
  if (document.getElementById("cx1-cam")) document.getElementById("cx1-cam").style.display = "none";
  document.getElementById("cx1-form").style.display = "block";
  capNhatLogCX1();
}

let timerCanhBaoCX1 = null;
function showCanhBaoCX1(text, type = "error") {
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

  if (timerCanhBaoCX1) clearTimeout(timerCanhBaoCX1);
  timerCanhBaoCX1 = setTimeout(() => {
    if (el) el.style.display = "none";
  }, 2000);
}

// Khôi phục lại 1 phiên Chỉ For đã lưu (từ banner "Phiên dở dang" ở Trang chủ,
// hoặc khi bấm Quét mà đang có phiên cũ chưa xử lý)
async function khoiPhucCX1(state) {
  phienCX1 = state.phienCX1.map(r => ({ ...r, thoiGian: new Date(r.thoiGian) }));
  demSoDot = state.demSoDot || 1;
  ngayCX1 = state.ngayCX1;
  idPhienHienTai = state.idPhienHienTai || (Date.now() + "-" + Math.random().toString(36).slice(2));
  soLuongDaGuiHienTai = state.soLuongDaGuiHienTai !== undefined ? state.soLuongDaGuiHienTai
    : (state.soLuongDaGui !== undefined ? state.soLuongDaGui : 0);
  denPinBat = false;
  cheDoCX1 = state.cheDoCX1 || "quet";
  luuPhienDoDangCX1();

  if (cheDoCX1 === "nhap") {
    chuyenSangNhapTayCX1();
    return;
  }

  dangQuetCX1 = true;
  window.dangQuetCX1 = true;
  if (typeof khoaCuonTrangQuet === "function") khoaCuonTrangQuet(true); else document.body.classList.add("cam-active");
  document.getElementById("cx1-form").style.display = "none";
  if (document.getElementById("cx1-nhap")) document.getElementById("cx1-nhap").style.display = "none";
  document.getElementById("cx1-cam").style.display = "block";
  document.getElementById("cx1-ketqua").style.display = "none";
  document.getElementById("cx1-dem").textContent = "Đã quét: " + phienCX1.length + " mã";
  const stEl2 = document.getElementById("cx1-status");
  if (stEl2) stEl2.innerHTML = '<div class="cam-status-dot"></div><span>Đợt ' + demSoDot + '</span>';
  const btnFlash = document.getElementById("btn-flash-cx1");
  if (btnFlash) {
    btnFlash.classList.remove("active-flash");
    btnFlash.title = "Bật/Tắt Đèn pin";
  }
  capNhatLogCX1();

  const btnToggle = document.getElementById("btn-dung-tieptuc-cx1");
  if (btnToggle) {
    btnToggle.innerHTML = SVG_SHUTTER_PAUSE;
    btnToggle.className = "cam-shutter-center-btn";
    btnToggle.classList.remove("paused");
    btnToggle.title = "Dừng quét";
  }
  const pauseOverlay = document.getElementById("cx1-cam-pause-overlay");
  if (pauseOverlay) pauseOverlay.style.display = "none";

  try {
    const cx1Vid = document.getElementById("cx1-reader");
    const cx1Track = cx1Vid && cx1Vid.srcObject ? cx1Vid.srcObject.getVideoTracks()[0] : null;
    const isCamRunningCX1 = cx1Track && cx1Track.readyState === 'live' && !(window.denPinGiuMap && window.denPinGiuMap["cx1-reader"]);
    if (!zxingReaderCX1 || !isCamRunningCX1) {
      if (zxingReaderCX1) {
        if (typeof dungCameraFast === "function") dungCameraFast("cx1-reader", zxingReaderCX1);
        zxingReaderCX1 = null;
      }
      zxingReaderCX1 = await khoiTaoCameraFast("cx1-reader", (txt) => {
        if (txt && dangQuetCX1) {
          khiQuetDuocMa({ getText: () => txt });
        }
      });
      window.zxingReaderCX1 = zxingReaderCX1;
    } else if (cx1Vid && cx1Vid.paused) {
      cx1Vid.play().catch(() => { });
    }
  } catch (e) {
    if (typeof showCanhBaoCX1 === "function") showCanhBaoCX1("Lỗi camera: " + e, "error");
    dungCX1();
  }
}

function tiepTucPhienChiFor() {
  let state = null;
  try { state = JSON.parse(localStorage.getItem("cx1_phien_dodang")); } catch (e) { }
  if (!state) return;
  if (typeof diToiTab === "function") diToiTab("chiFor");
  khoiPhucCX1(state);
}

function huyPhienChiFor() {
  xoaPhienDoDangCX1();
  if (typeof capNhatTrangChu === "function") capNhatTrangChu();
}

function capNhatNutGuiCX1_() {
  const btnGui = document.getElementById("btn-gui-dulieu-cx1");
  if (!btnGui) return;
  soLuongDaGuiHienTai = phienCX1.filter(r => r.daGui || r.daDongBo).length;
  const daGuiHet = phienCX1.length > 0 && phienCX1.every(r => r.daGui || r.daDongBo);
  btnGui.disabled = false;
  btnGui.classList.toggle("is-done", daGuiHet);
  btnGui.classList.toggle("is-pending", !daGuiHet && phienCX1.length > 0);
  if (daGuiHet) {
    btnGui.innerHTML = '<i class="ti ti-circle-check"></i> Đã gửi đủ dữ liệu (' + soLuongDaGuiHienTai + '/' + phienCX1.length + ')';
  } else {
    btnGui.innerHTML = '<i class="ti ti-cloud-upload"></i> Gửi dữ liệu lên Sheet';
  }
}

function danhDauDaGuiCX1TuPending_(sentRows) {
  if (!Array.isArray(sentRows) || sentRows.length === 0) return;
  const sentSrcKeys = new Set();
  const sentLegacySrcIds = new Set();
  const sentGroupKeys = new Set();
  sentRows.forEach(p => {
    if (Array.isArray(p._srcKeys) && p._srcKeys.length > 0) {
      p._srcKeys.forEach(k => sentSrcKeys.add(k));
    } else {
      if (Array.isArray(p._srcIds)) p._srcIds.forEach(id => sentLegacySrcIds.add(id));
      sentGroupKeys.add(String(p.dot || 1) + "|" + String(p.msp || "") + "|" + String(p.ngay || p.date || ""));
    }
  });

  const matchItem = (r, sessionNgay) => {
    const itemKey = (r.dotQuet || 1) + "|" + taoKhoaTrungQRCX1_(r.id, r.kg);
    if (sentSrcKeys.has(itemKey)) return true;
    if (r.id && sentLegacySrcIds.has(r.id)) return true;
    const gKey = String(r.dotQuet || 1) + "|" + String(r.msp || "") + "|" + String(sessionNgay || "");
    return sentGroupKeys.has(gKey);
  };

  let changedActive = false;
  phienCX1.forEach(r => {
    if (!r.daGui && !r.daDongBo && matchItem(r, ngayCX1)) {
      r.daGui = true;
      r.daDongBo = true;
      changedActive = true;
    }
  });
  if (changedActive) {
    soLuongDaGuiHienTai = phienCX1.filter(r => r.daGui || r.daDongBo).length;
    if (phienCX1.length > 0 && phienCX1.every(r => r.daGui || r.daDongBo)) {
      xoaPhienDoDangCX1();
    } else {
      luuPhienDoDangCX1();
    }
    luuVaoLichSuCX1();
    capNhatNutGuiCX1_();
  }

  try {
    const ls = docLichSuCX1();
    let changedLs = false;
    ls.forEach(s => {
      if (!s || !Array.isArray(s.phienCX1)) return;
      let sChanged = false;
      s.phienCX1.forEach(r => {
        if (!r.daGui && !r.daDongBo && matchItem(r, s.ngay)) {
          r.daGui = true;
          r.daDongBo = true;
          sChanged = true;
          changedLs = true;
        }
      });
      if (sChanged) {
        s.soLuongDaGui = s.phienCX1.filter(r => r.daGui || r.daDongBo).length;
      }
    });
    if (changedLs) {
      luuLichSuCX1(ls);
      if (typeof renderLichSuCX1 === "function") renderLichSuCX1();
    }
  } catch (e) {}
}

let dangDongBoCX1Lock = false;
async function dongBoOfflineCX1() {
  if (dangDongBoCX1Lock) return;
  const pending = docPendingCX1();
  if (!pending || pending.length === 0) return;

  dangDongBoCX1Lock = true;
  try {
    await guiLenSheetCX1(pending);
    // Chỉ trừ những bản ghi vừa gửi thành công, không ghi đè xóa mất bản ghi mới
    const sentIds = new Set(pending.map(p => p.requestId ? (p.requestId + "_" + p.msp + "_" + p.dot) : (p.id || (p.dot + "_" + p.msp + "_" + p.ngay + "_" + p.kg))));
    const cur = docPendingCX1();
    luuPendingCX1(cur.filter(p => !sentIds.has(p.requestId ? (p.requestId + "_" + p.msp + "_" + p.dot) : (p.id || (p.dot + "_" + p.msp + "_" + p.ngay + "_" + p.kg)))));
    danhDauDaGuiCX1TuPending_(pending);
  } catch (e) {
    // Vẫn còn lỗi mạng/timeout, giữ nguyên để thử lại lần tới
  } finally {
    dangDongBoCX1Lock = false;
    if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
  }
}
window.dongBoOfflineCX1 = dongBoOfflineCX1;

window.addEventListener("load", function () {
  const today = (typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : (function() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  })();
  const ngayInput = document.getElementById("cx1-ngay");
  if (ngayInput) ngayInput.value = today;
});
// Đồng bộ offline CX1 được điều phối duy nhất qua app.js (dongBoTatCaOfflineApp) để tránh chạy đúp.

function xuatCSVCX1() {
  if (phienCX1.length === 0) { showCanhBaoCX1("Chưa có dữ liệu để xuất"); return; }
  const safeExcel = (window.ScannerCore && typeof window.ScannerCore.anToanCongThucExcel === "function")
    ? window.ScannerCore.anToanCongThucExcel
    : (v => v);
  const header = ["Dot", "MSP", "QC", "KG", "ThoiGian"];
  const rows = phienCX1.map(r => [
    r.dotQuet,
    safeExcel(r.msp),
    safeExcel(r.qc),
    r.kg,
    r.thoiGian ? (typeof r.thoiGian.toISOString === "function" ? r.thoiGian.toISOString() : String(r.thoiGian)) : ""
  ]);
  const escapeCSV = v => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [header, ...rows].map(row => row.map(escapeCSV).join(",")).join("\r\n");
  const bom = "\uFEFF"; // giúp Excel đọc đúng tiếng Việt có dấu
  const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const ngay = ngayCX1 || (typeof layNgayHomNayLocal === "function" ? layNgayHomNayLocal() : (function() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  })());
  a.href = url;
  a.download = "chi-for-" + ngay + ".csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Lịch sử Chỉ For (lưu 30 ngày gần nhất, xem lại + tiếp tục quét) ─────
let dangXemLichSuId = null;

function docLichSuCX1() {
  const homNay = new Date();
  homNay.setHours(0, 0, 0, 0);
  const filterFn = s => {
    if (!s || !s.ngay) return false;
    // [BẢO VỆ DỮ LIỆU]: Nếu phiên CHƯA GỬI XONG thì TUYỆT ĐỐI KHÔNG ĐƯỢC XÓA khỏi lịch sử!
    const chuaGuiHet = (s.phienCX1 && s.phienCX1.some(r => !r.daGui && !r.daDongBo)) ||
                       (s.soLuongDaGui < (s.phienCX1 ? s.phienCX1.length : 0)) ||
                       (s.chuaGuiXong === true);
    if (chuaGuiHet) return true;

    const ngayPhien = new Date(s.ngay + "T00:00:00");
    const soNgayCach = Math.floor((homNay - ngayPhien) / 86400000);
    return soNgayCach >= 0 && soNgayCach < CX1_LICHSU_SO_NGAY_GIU;
  };
  if (window.ScannerCore && typeof window.ScannerCore.docLichSu === "function") {
    return window.ScannerCore.docLichSu(CX1_LICHSU_KEY, filterFn);
  }
  let list = [];
  try { list = JSON.parse(localStorage.getItem(CX1_LICHSU_KEY)) || []; } catch (e) { list = []; }
  return list.filter(filterFn);
}

function luuLichSuCX1(list) {
  if (window.ScannerCore && typeof window.ScannerCore.luuLichSu === "function") {
    window.ScannerCore.luuLichSu(CX1_LICHSU_KEY, list, () => {
      if (typeof showCanhBaoCX1 === "function") {
        showCanhBaoCX1("⚠️ BỘ NHỚ ĐẦY (5MB)! Không thể lưu lịch sử Chỉ X1. Vui lòng xóa bớt lịch sử cũ!", "error");
      }
    });
    return;
  }
  try {
    localStorage.setItem(CX1_LICHSU_KEY, JSON.stringify(list));
  } catch (e) {}
}

// Dọn phiên hết hạn. AN TOÀN: chỉ chạy SAU KHI lịch sử đã nạp xong từ IndexedDB và chỉ ghi khi
// thật sự có phiên bị loại (trước đây luôn ghi đè -> có thể ghi danh sách rỗng đè mất lịch sử).
function donDepLichSuCX1() {
  const sc = window.ScannerCore;
  const chay = () => {
    let tatCa = [];
    if (sc && typeof sc.docLichSu === "function") {
      if (typeof sc.isLoaded === "function" && !sc.isLoaded()) return; // chưa nạp xong -> bỏ qua lần dọn này
      tatCa = sc.docLichSu(CX1_LICHSU_KEY);
    } else {
      try { tatCa = JSON.parse(localStorage.getItem(CX1_LICHSU_KEY)) || []; } catch (e) { tatCa = []; }
    }
    const giuLai = docLichSuCX1();
    if (giuLai.length !== tatCa.length) luuLichSuCX1(giuLai);
  };
  if (sc && typeof sc.whenReady === "function") sc.whenReady().then(chay);
  else chay();
}

function luuVaoLichSuCX1() {
  if (!idPhienHienTai) return;
  const list = docLichSuCX1();
  if (phienCX1.length === 0) {
    const filtered = list.filter(s => s.idPhien !== idPhienHienTai);
    luuLichSuCX1(filtered);
    if (typeof renderLichSuCX1 === "function") renderLichSuCX1();
    return;
  }
  const idx = list.findIndex(s => s.idPhien === idPhienHienTai);
  const banGhi = {
    idPhien: idPhienHienTai,
    ngay: ngayCX1,
    capNhatLuc: new Date().toISOString(),
    phienCX1: phienCX1,
    demSoDot: demSoDot,
    soLuongDaGui: soLuongDaGuiHienTai
  };
  if (idx >= 0) list[idx] = banGhi; else list.push(banGhi);
  luuLichSuCX1(list);
  if (typeof renderLichSuCX1 === "function") renderLichSuCX1();
}

function moLichSuCX1() {
  renderLichSuCX1();
  if (typeof chuyenTrangKhongNav === "function") chuyenTrangKhongNav("lichSu");
}
window.moLichSuCX1 = moLichSuCX1;

function renderLichSuCX1() {
  const container = document.getElementById("lichsu-list");
  if (!container) return;
  const oTim = document.getElementById("lichsu-cx1-tim");
  const tuKhoa = oTim ? oTim.value.trim().toLowerCase() : "";

  let list = docLichSuCX1().slice().sort((a, b) => new Date(b.capNhatLuc) - new Date(a.capNhatLuc));
  if (tuKhoa) {
    list = list.filter(s =>
      (s.ngay && s.ngay.toLowerCase().includes(tuKhoa)) ||
      (s.phienCX1 && s.phienCX1.some(r => (r.qc || "").toLowerCase().includes(tuKhoa) || (r.msp || "").toLowerCase().includes(tuKhoa)))
    );
  }

  if (list.length === 0) {
    container.innerHTML = '<div style="text-align:center;color:var(--cream-soft);padding:20px 0;">'
      + (tuKhoa ? "Không tìm thấy phiên nào khớp" : "Chưa có phiên nào trong " + CX1_LICHSU_SO_NGAY_GIU + " ngày qua")
      + '</div>';
    return;
  }

  container.innerHTML = list.map(function (s) {
    const parts = s.ngay ? s.ngay.split("-") : [];
    const ngayNgan = parts.length === 3 ? parts[2] + "/" + parts[1] : s.ngay;
    const tongKg = s.phienCX1.reduce(function (t, r) { return t + (r.kg || 0); }, 0);
    const soBao = s.phienCX1.length;
    const daXongHet = (s.soLuongDaGui || 0) >= s.phienCX1.length && s.phienCX1.length > 0;
    const trangThai = daXongHet
      ? '<i class="ti ti-check cx5-trangthai-ok"></i>'
      : '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
    const gio = new Date(s.capNhatLuc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

    return '<div class="irow lichsu-row lichsu-card-row" onclick="xemChiTietLichSuCX1(\'' + s.idPhien + '\')">'
      + '<div class="ls-col-main">'
      + '<div class="ls-row-top"><span class="ls-date">' + ngayNgan + '</span><span class="ls-time">' + gio + '</span></div>'
      + '<div class="ls-row-metrics"><span class="ls-metric-pill"><b>' + soBao + '</b> bao</span><span class="ls-metric-pill ls-metric-kg"><b>' + Math.round(tongKg) + '</b> kg</span></div>'
      + '</div>'
      + '<div class="ls-col-actions">'
      + trangThai
      + '<button class="lichsu-del-btn" aria-label="Xóa phiên này" title="Xóa phiên này" onclick="xoaMotPhienLichSuCX1(\'' + s.idPhien + '\', event)"><i class="ti ti-trash"></i></button>'
      + '</div>'
      + '</div>';
  }).join("");
}
window.renderLichSuCX1 = renderLichSuCX1;

function xemChiTietLichSuCX1(idPhien) {
  const list = docLichSuCX1();
  const entry = list.find(s => s.idPhien === idPhien);
  if (!entry) return;

  dangXemLichSuId = idPhien;
  const { hangDot, footDot, hangGom, footGom, tongQRAll, tongKGAll } = taoHangKetQuaCX1(entry.phienCX1, true);
  const tbodyDot = document.getElementById("lichsu-tbody-dot");
  const tfootDot = document.getElementById("lichsu-tfoot-dot");
  const tbodyGom = document.getElementById("lichsu-tbody-gom");
  const tfootGom = document.getElementById("lichsu-tfoot-gom");
  if (tbodyDot) tbodyDot.innerHTML = hangDot;
  if (tfootDot) tfootDot.innerHTML = footDot;
  if (tbodyGom) tbodyGom.innerHTML = hangGom;
  if (tfootGom) tfootGom.innerHTML = footGom;
  document.getElementById("lichsu-chitiet-tieude").textContent = "Chỉ X1 — " + entry.ngay;
  const elBao = document.getElementById("ls-cx1-tong-bao");
  const elKg = document.getElementById("ls-cx1-tong-kg");
  if (elBao) elBao.textContent = (tongQRAll || 0).toLocaleString("vi-VN");
  if (elKg) elKg.textContent = Number(tongKGAll || 0).toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (typeof toggleLichSuCX1View === "function") toggleLichSuCX1View("chitiet");

  if (typeof chuyenTrangKhongNav === "function") chuyenTrangKhongNav("lichsuChiTiet");
}
window.xemChiTietLichSuCX1 = xemChiTietLichSuCX1;

function tiepTucLichSuCX1(idPhien) {
  const list = docLichSuCX1();
  const entry = list.find(s => s.idPhien === idPhien);
  if (!entry) return;

  if (typeof diToiTab === "function") diToiTab("chiFor");
  khoiPhucCX1({
    phienCX1: entry.phienCX1,
    demSoDot: entry.demSoDot,
    ngayCX1: entry.ngay,
    idPhienHienTai: entry.idPhien,
    soLuongDaGuiHienTai: entry.soLuongDaGui
  });
}

function tiepTucTuChiTietLichSu() {
  if (dangXemLichSuId) tiepTucLichSuCX1(dangXemLichSuId);
}
window.tiepTucTuChiTietLichSu = tiepTucTuChiTietLichSu;

function xoaMotPhienLichSuCX1(idPhien, ev) {
  if (ev) ev.stopPropagation();
  if (typeof moXacNhanApp === "function") {
    moXacNhanApp(
      "Xóa phiên lịch sử Chỉ X1 này? Không thể hoàn tác.",
      () => {
        luuLichSuCX1(docLichSuCX1().filter(s => s.idPhien !== idPhien));
        renderLichSuCX1();
      },
      "Xóa",
      null,
      "Hủy",
      "Xóa phiên lịch sử"
    );
  }
}
window.xoaMotPhienLichSuCX1 = xoaMotPhienLichSuCX1;

function xoaTatCaLichSuCX1() {
  const list = docLichSuCX1();
  if (list.length === 0) {
    showCanhBaoCX1("Không có lịch sử để xóa");
    return;
  }
  if (typeof moXacNhanApp === "function") {
    moXacNhanApp(
      "Xóa toàn bộ " + list.length + " phiên lịch sử Chỉ X1? Không thể hoàn tác.",
      () => {
        luuLichSuCX1([]);
        renderLichSuCX1();
      },
      "Xóa tất cả",
      null,
      "Hủy",
      "Xóa tất cả lịch sử"
    );
  }
}
window.xoaTatCaLichSuCX1 = xoaTatCaLichSuCX1;

function xuatExcelLichSuCX1(idPhien) {
  const targetId = idPhien || dangXemLichSuId;
  const list = docLichSuCX1();

  let exportData = [];
  let fileTitle = "LichSu_ChiX1";

  if (targetId) {
    const entry = list.find(s => s.idPhien === targetId);
    if (!entry || !entry.phienCX1 || entry.phienCX1.length === 0) {
      showCanhBaoCX1("Chưa có dữ liệu phiên này để xuất Excel!");
      return;
    }
    const dateStr = entry.ngay || (typeof layNgayHomNayLocal === "function" ? layNgayHomNayLocal() : (function() {
      const d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    })());
    fileTitle = "LichSu_ChiX1_" + dateStr;
    exportData = entry.phienCX1.map((item, idx) => ({
      "STT": idx + 1,
      "Ngày": entry.ngay,
      "Đợt quét": item.dotQuet || 1,
      "Mã ID": item.id,
      "Mã MSP": item.msp,
      "Quy cách": item.qc,
      "Khối lượng (Kg)": item.kg,
      "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
    }));
  } else {
    // Xuất toàn bộ tất cả các phiên trong lịch sử
    if (list.length === 0) {
      showCanhBaoCX1("Chưa có dữ liệu lịch sử để xuất Excel!");
      return;
    }
    let stt = 1;
    list.forEach(entry => {
      (entry.phienCX1 || []).forEach(item => {
        exportData.push({
          "STT": stt++,
          "Ngày": entry.ngay,
          "Đợt quét": item.dotQuet || 1,
          "Mã ID": item.id,
          "Mã MSP": item.msp,
          "Quy cách": item.qc,
          "Khối lượng (Kg)": item.kg,
          "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
        });
      });
    });
    const todayStr = (typeof layNgayHomNayLocal === "function" ? layNgayHomNayLocal() : (function() {
      const d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    })());
    fileTitle = "LichSu_ChiX1_ToanBo_" + todayStr;
  }

  if (typeof exportToExcel === "function") {
    exportToExcel(fileTitle, "Chi X1", exportData);
  }
}
window.xuatExcelLichSuCX1 = xuatExcelLichSuCX1;

function xuatExcelCX1() {
  if (phienCX1.length === 0) {
    showCanhBaoCX1("Chưa có dữ liệu để xuất Excel!");
    return;
  }
  const dateStr = ngayCX1 || (typeof layNgayHomNayLocal === "function" ? layNgayHomNayLocal() : (function() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  })());
  const exportData = phienCX1.map((item, idx) => ({
    "STT": idx + 1,
    "Ngày": ngayCX1,
    "Đợt quét": item.dotQuet || 1,
    "Mã ID": item.id,
    "Mã MSP": item.msp,
    "Quy cách": item.qc,
    "Khối lượng (Kg)": item.kg,
    "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
  }));
  if (typeof exportToExcel === "function") {
    exportToExcel("KetQua_ChiX1_" + dateStr, "Chi X1", exportData);
  }
}
window.xuatExcelCX1 = xuatExcelCX1;


function toggleLichSuCX1View(mode) {
    const wrapChitiet = document.getElementById("ls-cx1-wrap-chitiet");
    const wrapGom = document.getElementById("ls-cx1-wrap-gom");
    const tabChitiet = document.getElementById("ls-cx1-tab-chitiet");
    const tabTonghop = document.getElementById("ls-cx1-tab-tonghop");
  
    if (!wrapChitiet || !wrapGom) return;
  
    if (mode === "chitiet") {
      wrapChitiet.style.display = "block";
      wrapGom.style.display = "none";
      if (tabChitiet) {
        tabChitiet.style.background = "var(--surface)";
        tabChitiet.style.color = "var(--row-text)";
        tabChitiet.style.boxShadow = "0 2px 6px rgba(0,0,0,0.06)";
      }
      if (tabTonghop) {
        tabTonghop.style.background = "transparent";
        tabTonghop.style.color = "var(--row-muted)";
        tabTonghop.style.boxShadow = "none";
      }
    } else {
      wrapChitiet.style.display = "none";
      wrapGom.style.display = "block";
      if (tabTonghop) {
        tabTonghop.style.background = "var(--surface)";
        tabTonghop.style.color = "var(--row-text)";
        tabTonghop.style.boxShadow = "0 2px 6px rgba(0,0,0,0.06)";
      }
      if (tabChitiet) {
        tabChitiet.style.background = "transparent";
        tabChitiet.style.color = "var(--row-muted)";
        tabChitiet.style.boxShadow = "none";
      }
    }
}
window.toggleLichSuCX1View = toggleLichSuCX1View;
