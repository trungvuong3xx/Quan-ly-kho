const API_CX5 = "https://script.google.com/macros/s/AKfycbyOhUM1KCg0eUsj-tBPDFnyJXS_PDlxcsRWRqzR7ZdoX9ZCMRlvPApouk9Jn6yghVS1xg/exec";
const API_CX1_FOR_CX5 = "https://script.google.com/macros/s/AKfycbzk7afcuHDOTnL6QSIQ0ZgT-CSiIDNZ8h5S8_IkGXahc7PQRvqZKpLpjkBphioXAyzDKQ/exec";

const CX5_LICHSU_KEY = "cx5_lich_su";
const CX5_LICHSU_SO_NGAY_GIU = 30;
const CX5_KG_MAX = 2000;

const CX5_LOAI_META = {
  NHAP_SX:      { label: "Nhập SX",       isXuat: false },
  NHAP_TRA:     { label: "Nhập Trả",      isXuat: false },
  NHAP_FOR:     { label: "Nhập For",      isXuat: false },
  XUAT_SX:      { label: "Xuất SX",       isXuat: true },
  XUAT_TRA:     { label: "Xuất Trả",      isXuat: true },
  XUAT_GIACONG: { label: "Xuất Gia Công", isXuat: true },
  XUAT_VA:      { label: "Xuất Vá",       isXuat: true },
  XUAT_BAN:     { label: "Xuất Bán",      isXuat: true },
  XUAT_BT:      { label: "Bình Thuận",    isXuat: true },
  XUAT_FOR:     { label: "Xuất For",      isXuat: true }
};

function chuanHoaLoaiCX5_(loai) {
  const k = String(loai || "").trim();
  if (k === "XUAT_PHE") return "XUAT_VA";
  return k || "NHAP_SX";
}

function soBaoDongCX5_(r) {
  const n = parseInt(r && r.bao, 10);
  return (isFinite(n) && n >= 1) ? n : 1;
}

let phienCX5 = [];
let ngayCX5 = null;
let loaiCX5 = "NHAP_SX";
let ghiChuCX5 = "";
let idPhienHienTaiC5 = null;
let seqCX5 = 0;
let dangKetThucCX5 = false;
let luotDemCX5 = 0;
let luotHienTaiCX5 = null;

let mspDataCX5 = [];
let mspDataFullCX5 = [];
let mspCacheX5 = {};
let mspCacheFullX5 = {};
let filteredCX5 = [];
let activeIndexCX5 = -1;
let dangHienGoiYCX5 = false;

let tonChuaXuatLSC5Map = {};
let tonChuaXuatCX1Map = {};
let dangTaiTonChuaXuatCX5 = false;
let tonLSC5LastFetchTs = 0;
let filteredKgCandidatesCX5 = [];
let selectedKgCandidateCX5 = null;
const CX5_PENDING_MARKS_KEY = "cx5_pending_marks";

let doiChieuCX5 = {};
let doiChieuMoKhoaCX5 = {};

function laQCBaoKhoaDoiChieuCX5_(key, gomOpt) {
  const gom = gomOpt || tomTatCX5();
  const kho = gom[key] || { bao: 0, kg: 0, baoDaDongBo: 0 };
  const daDongBoHet = kho.bao > 0 && (kho.baoDaDongBo || 0) >= kho.bao;
  return daDongBoHet && !doiChieuMoKhoaCX5[key];
}

function laLuotDaDongBoCX5_(luotId) {
  return phienCX5.some(r => r.luot === luotId && (r.daDongBo || r.daDongBoLSC5));
}

let tongKgDataCX5 = {};
let tongKetPhienCX5 = [];
let dangTaiUngVienCX5 = false;
let loiTaiUngVienCX5 = false;
let tokenUngVienCX5 = 0;

function isXuatCX5(loai) {
  const k = chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX");
  return !!(CX5_LOAI_META[k] && CX5_LOAI_META[k].isXuat);
}

function layNhanLoaiCX5(loai) {
  const k = chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX");
  return (CX5_LOAI_META[k] && CX5_LOAI_META[k].label) ? CX5_LOAI_META[k].label : k;
}

function locMspTheoLoaiCX5_(fullList, loai) {
  const arr = Array.isArray(fullList) ? fullList : [];
  const loaiChuan = chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX");
  if (isXuatCX5(loaiChuan)) return arr.slice();
  if (loaiChuan === "NHAP_SX") return arr.filter(i => i.vung !== "FOR");
  const normalMspSet = new Set(arr.filter(i => i.vung === "NORMAL").map(i => i.msp));
  return arr.filter(i => i.vung !== "FOR" || !normalMspSet.has(i.msp));
}

function capNhatChiBaoVungCX5_(vung, daChon) {
  const el = document.getElementById("cx5-vung-indicator");
  if (!el) return;
  const mspVal = document.getElementById("cx5-msp") ? document.getElementById("cx5-msp").value.trim() : "";
  const isSelected = (daChon !== undefined) ? !!daChon : !!mspVal;
  if (!isXuatCX5(loaiCX5) || !isSelected) {
    el.style.display = "none";
    el.className = "cx5-vung-indicator";
    el.innerHTML = "";
    return;
  }
  const v = vung || (document.getElementById("cx5-vung") ? document.getElementById("cx5-vung").value : "NORMAL");
  if (v === "FOR") {
    el.className = "cx5-vung-indicator is-x1";
    el.innerHTML = '<i class="ti ti-package"></i> VÙNG XUẤT: CHỈ X1';
  } else {
    el.className = "cx5-vung-indicator is-x5";
    el.innerHTML = '<i class="ti ti-package"></i> VÙNG XUẤT: CHỈ X5';
  }
  el.style.display = "flex";
}

function toggleDropdownLoaiCX5(ev) {
  if (ev) ev.stopPropagation();
  const list = document.getElementById("cx5-loai-list");
  if (!list) return;
  const isOpen = list.style.display === "block";
  list.style.display = isOpen ? "none" : "block";
}
window.toggleDropdownLoaiCX5 = toggleDropdownLoaiCX5;

function chonLoaiCX5(val, label, ev) {
  if (ev) ev.stopPropagation();
  const valChuan = chuanHoaLoaiCX5_(val);
  const hidden = document.getElementById("cx5-loai");
  if (hidden) hidden.value = valChuan;
  const btnSpan = document.querySelector("#cx5-loai-btn span");
  if (btnSpan) btnSpan.textContent = label || layNhanLoaiCX5(valChuan);
  const list = document.getElementById("cx5-loai-list");
  if (list) list.style.display = "none";
}
window.chonLoaiCX5 = chonLoaiCX5;

function capNhatGiaoDienTheoLoaiCX5() {
  loaiCX5 = chuanHoaLoaiCX5_(loaiCX5);
  const badge = document.getElementById("cx5-loai-badge");
  const isXuat = isXuatCX5(loaiCX5);
  const isNhapSX = (loaiCX5 === "NHAP_SX");
  if (badge) {
    badge.textContent = layNhanLoaiCX5(loaiCX5);
    if (isXuat) {
      badge.style.background = "var(--brass-bg)";
      badge.style.color = "var(--warning-text)";
      badge.style.borderColor = "var(--warning)";
    } else {
      badge.style.background = "var(--primary-soft)";
      badge.style.color = "var(--primary-text)";
      badge.style.borderColor = "var(--border-strong)";
    }
  }
  const ghichuWrap = document.getElementById("cx5-ghichu-wrap");
  if (ghichuWrap) ghichuWrap.style.display = isNhapSX ? "none" : "block";
  const ghichuInput = document.getElementById("cx5-ghichu");
  if (ghichuInput && ghichuInput.value !== (ghiChuCX5 || "")) {
    ghichuInput.value = ghiChuCX5 || "";
  }
  const titleChiTiet = document.getElementById("cx5-box-chitiet-title");
  if (titleChiTiet) {
    titleChiTiet.textContent = isXuat ? "Bảng chi tiết xuất kho" : "Bảng chi tiết lượt nhập";
  }
  const thChev = document.getElementById("cx5-th-chev");
  if (thChev) thChev.style.display = isXuat ? "none" : "";

  const actNhapSX = document.getElementById("cx5-actions-nhapsx");
  const actTrucTiep = document.getElementById("cx5-actions-tructiep");
  if (actNhapSX) actNhapSX.style.display = isNhapSX ? "" : "none";
  if (actTrucTiep) actTrucTiep.style.display = isNhapSX ? "none" : "";

  // Cập nhật danh sách QC hiệu lực theo loại
  if (mspDataFullCX5 && mspDataFullCX5.length > 0) {
    mspDataCX5 = locMspTheoLoaiCX5_(mspDataFullCX5, loaiCX5);
  }
  if (!isXuat) closeDropdownKgCX5();
  capNhatChiBaoVungCX5_();
  capNhatNutDongBoTrucTiepCX5();
}

function capNhatNutDongBoTrucTiepCX5() {
  const isXuat = isXuatCX5(loaiCX5);
  const btn = document.getElementById("cx5-btn-dongbo-tructiep");
  if (btn) {
    const chuaDongBo = phienCX5.filter(r => !r.daDongBo);
    const soBaoChuaDongBo = chuaDongBo.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    const coChuaDongBo = chuaDongBo.length > 0;
    btn.disabled = !coChuaDongBo && phienCX5.length > 0;
    btn.classList.toggle("is-pending", coChuaDongBo);
    btn.classList.toggle("is-done", !coChuaDongBo && phienCX5.length > 0);
    if (!coChuaDongBo && phienCX5.length > 0) {
      btn.innerHTML = '<i class="ti ti-check"></i> ' + (isXuat ? 'Đã gửi Sheet tháng' : 'Đã đồng bộ đủ');
    } else {
      const nhan = isXuat ? 'Gửi lên Sheet tháng' : 'Đồng bộ lên Sheet';
      btn.innerHTML = '<i class="ti ti-cloud-upload"></i> ' + nhan + (coChuaDongBo ? ' (' + soBaoChuaDongBo + ' bao)' : '');
    }
  }

  const btnLsc5 = document.getElementById("cx5-btn-dongbo-lsc5");
  if (btnLsc5) {
    if (!isXuat) {
      btnLsc5.style.display = "none";
    } else {
      btnLsc5.style.display = "";
      const chuaMark = phienCX5.filter(r => r.lsc5Mark && !r.daDongBoLSC5);
      const daMark = phienCX5.filter(r => r.lsc5Mark && r.daDongBoLSC5);
      btnLsc5.disabled = (chuaMark.length === 0 && daMark.length > 0);
      btnLsc5.classList.toggle("is-pending", chuaMark.length > 0);
      btnLsc5.classList.toggle("is-done", chuaMark.length === 0 && daMark.length > 0);
      if (chuaMark.length > 0) {
        btnLsc5.innerHTML = '<i class="ti ti-checklist"></i> Gửi sang Sheet LSC5 (' + chuaMark.length + ' lô)';
      } else if (daMark.length > 0) {
        btnLsc5.innerHTML = '<i class="ti ti-check"></i> Đã gửi Sheet LSC5';
      } else {
        btnLsc5.innerHTML = '<i class="ti ti-checklist"></i> Gửi sang Sheet LSC5 (0 lô)';
      }
    }
  }
}

function quayVeFormCX5() {
  closeDropdownCX5();
  closeDropdownKgCX5();
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-nhap").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-form").style.display = "block";
}
window.quayVeFormCX5 = quayVeFormCX5;

async function callApiCX5(body, timeoutMs = 30000) {
  const payloadBody = Object.assign({}, body);
  if (!payloadBody.requestId && payloadBody.action && /^(submitEntryX5|batchSubmitEntryX5|ghiGhepCX5|xoaUngVienGhepCX5|danhDauXuatLSC5)$/.test(payloadBody.action)) {
    payloadBody.requestId = (window.ScannerCore && typeof window.ScannerCore.taoRequestId === "function")
      ? window.ScannerCore.taoRequestId("cx5_" + payloadBody.action)
      : ("cx5_" + Date.now());
  }
  if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
    try {
      return await window.APP_CONFIG.postGas("TON_KHO_CX5", payloadBody, { timeoutMs });
    } catch (err) {
      if (err && err.isTimeout) throw new Error("TIMEOUT_ERR: " + err.message);
      if (err && err.isNetwork) throw new Error("NETWORK_ERR: " + err.message);
      throw err;
    }
  }
  const endpoint = (window.APP_CONFIG && window.APP_CONFIG.ENDPOINTS && window.APP_CONFIG.ENDPOINTS.TON_KHO_CX5) || API_CX5;
  if (!payloadBody.appToken && window.APP_CONFIG && typeof window.APP_CONFIG.getAppToken === "function") {
    payloadBody.appToken = window.APP_CONFIG.getAppToken();
  }
  if (!payloadBody.nguoiThaoTac && window.APP_CONFIG && typeof window.APP_CONFIG.getNguoiThaoTac === "function") {
    payloadBody.nguoiThaoTac = window.APP_CONFIG.getNguoiThaoTac();
  }
  const res = await fetch(endpoint, { method: "POST", body: JSON.stringify(payloadBody) });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    if (text.includes("<!DOCTYPE") || text.includes("<html") || text.includes("504") || text.includes("502")) {
      throw new Error("TIMEOUT_ERR: Máy chủ phản hồi chậm hoặc gián đoạn (Timeout)");
    }
    throw new Error("Dữ liệu phản hồi không hợp lệ");
  }
}

async function callApiCX1FromCX5_(body, timeoutMs = 25000) {
  const payloadBody = Object.assign({}, body);
  if (!payloadBody.requestId && payloadBody.action === "danhDauXuatCX1") {
    payloadBody.requestId = (window.ScannerCore && typeof window.ScannerCore.taoRequestId === "function")
      ? window.ScannerCore.taoRequestId("cx5_cx1mark")
      : ("cx5_cx1mark_" + Date.now());
  }
  if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
    return await window.APP_CONFIG.postGas("CX1_CX5_QR", payloadBody, { timeoutMs });
  }
  const endpoint = (window.APP_CONFIG && window.APP_CONFIG.ENDPOINTS && window.APP_CONFIG.ENDPOINTS.CX1_CX5_QR) || API_CX1_FOR_CX5;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payloadBody)
  });
  const text = await res.text();
  return JSON.parse(text);
}

function boDauCX5(str) {
  return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
}

// Escape dữ liệu trước khi chèn vào innerHTML (tên quy cách đến từ Sheet — không
// nên tin tưởng tuyệt đối là an toàn để chèn thẳng vào HTML).
function escHtmlCX5(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function keyQCX5(msp, ten) {
  return msp + "|" + ten;
}

function luuPhienDoDangCX5() {
  const ghichuEl = document.getElementById("cx5-ghichu");
  if (ghichuEl && loaiCX5 !== "NHAP_SX") ghiChuCX5 = ghichuEl.value || "";
  try {
    localStorage.setItem("cx5_phien_dodang", JSON.stringify({
      phienCX5, ngayCX5, loaiCX5, ghiChuCX5, capNhat: new Date().toISOString(),
      idPhienHienTaiC5, seqCX5, doiChieuCX5, doiChieuMoKhoaCX5, dangKetThucCX5,
      luotDemCX5, luotHienTaiCX5, tongKgDataCX5, tongKetPhienCX5
    }));
  } catch (e) {
    if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
      if (typeof showCanhBaoCX5 === "function") {
        showCanhBaoCX5("Bộ nhớ trình duyệt bị đầy! Hãy xóa bớt lịch sử cũ để tiếp tục lưu phiên dở dang.", "error");
      }
    }
  }
  luuPhienVaoLichSuCX5();
  if (typeof kichHoatKiemTraAutoBackup === "function") kichHoatKiemTraAutoBackup(4000);
}

function xoaPhienDoDangCX5() {
  try { localStorage.removeItem("cx5_phien_dodang"); } catch (e) { }
}

// Cache danh sách quy cách xuống localStorage — sống qua cả lần tải lại trang/mở
// lại app (khác mspCacheX5 chỉ sống trong bộ nhớ, mất khi refresh). Hết hạn sau
// 4 tiếng để khớp với cache phía Apps Script (CacheService, cũng 4 tiếng).
const CX5_MSP_CACHE_TTL_MS = 4 * 60 * 60 * 1000;

function docMspCacheLocalCX5(monthKey, boQuaHanSuDung) {
  try {
    const raw = localStorage.getItem("cx5_msp_cache_full_" + monthKey) || localStorage.getItem("cx5_msp_cache_" + monthKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;
    if (!boQuaHanSuDung && Date.now() - parsed.savedAt > CX5_MSP_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch (e) { return null; }
}

function luuMspCacheLocalCX5(monthKey, data) {
  try { localStorage.setItem("cx5_msp_cache_full_" + monthKey, JSON.stringify({ data, savedAt: Date.now() })); } catch (e) { }
}

function apDungMspListTheoLoaiCX5(fullList, monthKey) {
  mspDataFullCX5 = Array.isArray(fullList) ? fullList : [];
  if (monthKey) {
    mspCacheFullX5[monthKey] = mspDataFullCX5;
    mspCacheX5[monthKey] = mspDataFullCX5.filter(i => i.vung !== "FOR");
  }
  mspDataCX5 = locMspTheoLoaiCX5_(mspDataFullCX5, loaiCX5);
}

let taiDanhSachTokenCX5 = 0;

async function taiDanhSachQCX5(dateStr, forceRefresh) {
  const myToken = ++taiDanhSachTokenCX5;
  const monthKey = new Date(dateStr).getMonth() + 1;

  // 1. Nếu đã có trong RAM -> Nạp ngay lập tức 0ms
  if (!forceRefresh && mspCacheFullX5[monthKey] && mspCacheFullX5[monthKey].length > 0) {
    apDungMspListTheoLoaiCX5(mspCacheFullX5[monthKey], monthKey);
    return;
  }

  // 2. Nếu có trong LocalStorage -> Nạp ngay lập tức 0ms (kể cả quá 4h cũ), mở UI ngay không bắt chờ
  if (!forceRefresh) {
    const local = docMspCacheLocalCX5(monthKey, true); // Nạp tức thì cache local
    if (local && local.length > 0) {
      apDungMspListTheoLoaiCX5(local, monthKey);

      // Cập nhật ngầm danh sách mới từ Apps Script server (không chặn UI)
      callApiCX5({ action: "khoiTaoForm", dateStr, forceRefresh: false }).then(res => {
        if (myToken !== taiDanhSachTokenCX5) return;
        if (res && res.mspList && Array.isArray(res.mspList) && res.mspList.length > 0) {
          apDungMspListTheoLoaiCX5(res.mspList, monthKey);
          luuMspCacheLocalCX5(monthKey, res.mspList);
        }
      }).catch(() => { });
      return;
    }
  }

  // 3. Chỉ khi chưa có dữ liệu local (lần đầu tải app), mới hiện loading chờ server
  if (typeof showLoading === "function") showLoading(true);
  const tenEl = document.getElementById("cx5-ten");
  if (tenEl) {
    tenEl.placeholder = "Đang tải danh sách...";
    tenEl.disabled = true;
  }

  try {
    const res = await callApiCX5({ action: "khoiTaoForm", dateStr, forceRefresh: !!forceRefresh });
    if (myToken !== taiDanhSachTokenCX5) return;
    if (res.error) { showCanhBaoCX5(res.error); mspDataCX5 = []; mspDataFullCX5 = []; }
    else if (!res.exists) { showCanhBaoCX5('Chưa có sheet tháng "' + res.sheetName + '"'); mspDataCX5 = []; mspDataFullCX5 = []; }
    else {
      const fullList = res.mspList || [];
      apDungMspListTheoLoaiCX5(fullList, monthKey);
      luuMspCacheLocalCX5(monthKey, fullList);
    }
  } catch (e) {
    if (myToken !== taiDanhSachTokenCX5) return;
    const duPhong = docMspCacheLocalCX5(monthKey, true);
    if (duPhong) {
      apDungMspListTheoLoaiCX5(duPhong, monthKey);
      showCanhBaoCX5("Mất mạng — đang dùng danh sách quy cách đã lưu trước đó");
    } else {
      showCanhBaoCX5("Không tải được danh sách quy cách");
      mspDataCX5 = [];
      mspDataFullCX5 = [];
    }
  } finally {
    if (typeof showLoading === "function") showLoading(false);
    if (myToken === taiDanhSachTokenCX5 && tenEl) {
      tenEl.disabled = false;
      tenEl.placeholder = "Gõ để tìm...";
    }
  }
}

function showCanhBaoCX5(text, type = "error") {
  if (typeof showCanhBao === "function") {
    showCanhBao(text, type);
    return;
  }
  const el = document.getElementById("canh-bao");
  if (!el) return;
  text = typeof rutGonThongBaoLoi === "function" ? rutGonThongBaoLoi(text) : text;
  el.textContent = text;
  
  if (type === "success") {
    el.style.backgroundColor = "var(--success)";
    el.style.boxShadow = "0 8px 24px rgba(16, 185, 129, .25)";
  } else {
    el.style.backgroundColor = "var(--danger)";
    el.style.boxShadow = "0 8px 24px rgba(220, 38, 38, .25)";
  }
  
  el.style.display = "block";
  setTimeout(() => { el.style.display = "none"; }, 2200);
}

function batDauCX5() {
  const inputEl = document.getElementById("cx5-ngay");
  if (inputEl && !inputEl.value) {
    inputEl.value = (typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : new Date().toISOString().split("T")[0];
  }
  ngayCX5 = inputEl ? inputEl.value : ((typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : new Date().toISOString().split("T")[0]);

  const loaiEl = document.getElementById("cx5-loai");
  const chonLoai = chuanHoaLoaiCX5_((loaiEl && loaiEl.value) ? loaiEl.value : "NHAP_SX");

  // Nhập For nối thẳng vào Chỉ X1 hiện tại
  if (chonLoai === "NHAP_FOR") {
    const cx1Ngay = document.getElementById("cx1-ngay");
    if (cx1Ngay) cx1Ngay.value = ngayCX5;
    if (typeof diToiTab === "function") diToiTab("chiFor");
    if (typeof batDauCX1 === "function") batDauCX1("quet");
    return;
  }

  loaiCX5 = chonLoai;

  let phienCu = null;
  try { phienCu = JSON.parse(localStorage.getItem("cx5_phien_dodang")); } catch (e) { }
  if (phienCu && Array.isArray(phienCu.phienCX5) && phienCu.phienCX5.length > 0) {
    const tenLoaiCu = layNhanLoaiCX5(phienCu.loaiCX5 || "NHAP_SX");
    moXacNhanCX5(
      "Bạn đang có phiên Chỉ X5 (" + tenLoaiCu + ") dở dang (" + phienCu.phienCX5.length + " dòng, ngày " + phienCu.ngayCX5 + "). Tiếp tục phiên đó hay bắt đầu phiên mới?",
      () => { xoaPhienDoDangCX5(); batDauPhienMoiCX5(); },
      "Bắt đầu mới",
      () => { khoiPhucCX5(phienCu); },
      "Tiếp tục"
    );
    return;
  }

  batDauPhienMoiCX5();
}

function batDauPhienMoiCX5() {
  const loaiEl = document.getElementById("cx5-loai");
  loaiCX5 = chuanHoaLoaiCX5_((loaiEl && loaiEl.value) ? loaiEl.value : (loaiCX5 || "NHAP_SX"));
  ghiChuCX5 = "";
  const ghichuEl = document.getElementById("cx5-ghichu");
  if (ghichuEl) ghichuEl.value = "";
  selectedKgCandidateCX5 = null;

  phienCX5 = [];
  seqCX5 = 0;
  idPhienHienTaiC5 = Date.now() + "-" + Math.random().toString(36).slice(2);
  dangKetThucCX5 = false;
  doiChieuCX5 = {};
  doiChieuMoKhoaCX5 = {};
  luotDemCX5 = 0;
  luotHienTaiCX5 = null;
  tongKgDataCX5 = {};
  tongKetPhienCX5 = [];
  dangTaiUngVienCX5 = false;
  loiTaiUngVienCX5 = false;

  document.getElementById("cx5-form").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
  document.getElementById("cx5-ngay-hienthi").textContent = ngayCX5;
  resetKhoaQCCX5();
  capNhatGiaoDienTheoLoaiCX5();

  renderBangChiTietCX5();
  renderBangTongHopCX5();

  // Nạp danh sách QC ngầm phía sau (0ms không chặn UI)
  taiDanhSachQCX5(ngayCX5, false).catch(() => {});
  if (isXuatCX5(loaiCX5)) {
    taiTonChuaXuatCX5(false).catch(() => {});
  }
}

async function khoiPhucCX5(state) {
  phienCX5 = state.phienCX5.map(r => ({ ...r, thoiGian: new Date(r.thoiGian) }));
  ngayCX5 = state.ngayCX5;
  loaiCX5 = chuanHoaLoaiCX5_(state.loaiCX5 || "NHAP_SX");
  ghiChuCX5 = state.ghiChuCX5 || "";
  selectedKgCandidateCX5 = null;

  const loaiEl = document.getElementById("cx5-loai");
  if (loaiEl) loaiEl.value = loaiCX5;
  const btnSpan = document.querySelector("#cx5-loai-btn span");
  if (btnSpan) btnSpan.textContent = layNhanLoaiCX5(loaiCX5);

  idPhienHienTaiC5 = state.idPhienHienTaiC5 || (Date.now() + "-" + Math.random().toString(36).slice(2));
  seqCX5 = state.seqCX5 || phienCX5.reduce((m, r) => Math.max(m, r.seq), 0);
  doiChieuCX5 = state.doiChieuCX5 || {};
  doiChieuMoKhoaCX5 = state.doiChieuMoKhoaCX5 || {};
  dangKetThucCX5 = !!state.dangKetThucCX5;
  luotDemCX5 = state.luotDemCX5 || phienCX5.reduce((m, r) => Math.max(m, r.luot || 0), 0);
  luotHienTaiCX5 = state.luotHienTaiCX5 || null;
  tongKgDataCX5 = state.tongKgDataCX5 || {};
  tongKetPhienCX5 = state.tongKetPhienCX5 || [];

  document.getElementById("cx5-form").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
  document.getElementById("cx5-ngay-hienthi").textContent = ngayCX5;
  resetKhoaQCCX5();
  capNhatGiaoDienTheoLoaiCX5();

  await taiDanhSachQCX5(ngayCX5, false);
  if (isXuatCX5(loaiCX5)) {
    taiTonChuaXuatCX5(false).catch(() => {});
  }

  renderBangChiTietCX5();
  renderBangTongHopCX5();
}

// ── Khoá/mở ô Quy cách: 1 lượt giữ nguyên quy cách, chỉ đổi số kg ──
function khoaQCCX5(msp, ten, vung) {
  document.getElementById("cx5-qc-tim-wrap").style.display = "none";
  const khoa = document.getElementById("cx5-qc-khoa");
  khoa.style.display = "flex";
  document.getElementById("cx5-qc-khoa-ten").textContent = ten;
  capNhatChiBaoVungCX5_(vung, true);
}

function moKhoaQCCX5() {
  document.getElementById("cx5-qc-khoa").style.display = "none";
  document.getElementById("cx5-qc-tim-wrap").style.display = "block";
  const ten = document.getElementById("cx5-ten");
  ten.value = "";
  document.getElementById("cx5-msp").value = "";
  const vungEl = document.getElementById("cx5-vung");
  if (vungEl) vungEl.value = "NORMAL";
  selectedKgCandidateCX5 = null;
  capNhatChiBaoVungCX5_("NORMAL", false);
  closeDropdownCX5();
  closeDropdownKgCX5();
  setTimeout(function () { ten.focus(); }, 0);
}

function resetKhoaQCCX5() {
  document.getElementById("cx5-qc-khoa").style.display = "none";
  document.getElementById("cx5-qc-tim-wrap").style.display = "block";
  document.getElementById("cx5-ten").value = "";
  document.getElementById("cx5-msp").value = "";
  const vungEl = document.getElementById("cx5-vung");
  if (vungEl) vungEl.value = "NORMAL";
  selectedKgCandidateCX5 = null;
  capNhatChiBaoVungCX5_("NORMAL", false);
  closeDropdownKgCX5();
}

function onInputCX5() {
  document.getElementById("cx5-msp").value = "";
  capNhatChiBaoVungCX5_("NORMAL", false);
  const query = document.getElementById("cx5-ten").value.trim();
  if (!query) { hienGoiYQCCX5(); return; }
  dangHienGoiYCX5 = false;
  const isXuat = isXuatCX5(loaiCX5);
  if (typeof tkLocDanhSach === "function") {
    filteredCX5 = tkLocDanhSach(mspDataCX5, query, 50, isXuat);
  } else {
    const q = boDauCX5(query).toUpperCase();
    const freqMap = typeof tkLayLichSuTanSuat === "function" ? tkLayLichSuTanSuat() : (() => {
      try { return JSON.parse(localStorage.getItem("tk_search_freq") || "{}"); } catch (e) { return {}; }
    })();
    filteredCX5 = mspDataCX5
      .filter(item => boDauCX5(item.ten).toUpperCase().includes(q))
      .sort((a, b) => sapXepQCCX5(a, b, freqMap))
      .slice(0, 50);
  }
  activeIndexCX5 = -1;
  renderDropdownCX5();
}

function sapXepQCCX5(a, b, freqMap) {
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

function hienGoiYQCCX5() {
  if (!mspDataCX5.length) return;
  dangHienGoiYCX5 = true;
  const freqMap = typeof tkLayLichSuTanSuat === "function" ? tkLayLichSuTanSuat() : (() => {
    try { return JSON.parse(localStorage.getItem("tk_search_freq") || "{}"); } catch (e) { return {}; }
  })();
  filteredCX5 = mspDataCX5.slice().sort((a, b) => sapXepQCCX5(a, b, freqMap)).slice(0, 8);
  activeIndexCX5 = -1;
  renderDropdownCX5();
}

function renderDropdownCX5() {
  const el = document.getElementById("cx5-dropdown");
  const kgKhu = document.getElementById("cx5-kg-khu");
  if (filteredCX5.length === 0) {
    el.classList.remove("open"); el.innerHTML = "";
    if (kgKhu) kgKhu.style.display = "";
    return;
  }
  if (kgKhu) kgKhu.style.display = "none";
  const tieuDe = dangHienGoiYCX5
    ? '<div class="cx5-dropdown-title">Gợi ý quy cách thường dùng</div>'
    : "";
  el.innerHTML = tieuDe + filteredCX5.map((item, idx) => {
    const x1Tag = (item.vung === "FOR") ? '<span class="cx5-x1-tag">X1</span>' : "";
    return '<div class="cx5-dropdown-item' + (idx === activeIndexCX5 ? " active" : "") + '" data-idx="' + idx + '">' + escHtmlCX5(item.ten) + x1Tag + "</div>";
  }).join("");
  el.classList.add("open");
  Array.from(el.children).forEach(child => {
    child.addEventListener("mousedown", e => {
      e.preventDefault();
      chonQCX5(filteredCX5[parseInt(child.getAttribute("data-idx"), 10)]);
    });
  });
}

function closeDropdownCX5() {
  filteredCX5 = [];
  activeIndexCX5 = -1;
  dangHienGoiYCX5 = false;
  document.getElementById("cx5-dropdown").classList.remove("open");
  document.getElementById("cx5-dropdown").innerHTML = "";
  const kgKhu = document.getElementById("cx5-kg-khu");
  if (kgKhu) kgKhu.style.display = "";
}

function chonQCX5(item) {
  document.getElementById("cx5-ten").value = item.ten;
  document.getElementById("cx5-msp").value = item.msp;
  const vungEl = document.getElementById("cx5-vung");
  const itemVung = (item.vung === "FOR") ? "FOR" : "NORMAL";
  if (vungEl) vungEl.value = itemVung;
  selectedKgCandidateCX5 = null;
  if (typeof tkGhiNhanTanSuat === "function") {
    tkGhiNhanTanSuat(item.ten);
  }
  item.count = (Number(item.count) || 0) + 1;
  closeDropdownCX5();
  khoaQCCX5(item.msp, item.ten, itemVung);

  // Mỗi lần chọn quy cách (kể cả chọn lại đúng QC cũ sau khi bấm "Đổi") là 1 lượt mới
  luotDemCX5 += 1;
  luotHienTaiCX5 = { msp: item.msp, ten: item.ten, vung: itemVung, id: luotDemCX5 };

  const kgEl = document.getElementById("cx5-kg");
  if (kgEl) {
    kgEl.focus();
    if (isXuatCX5(loaiCX5)) {
      hienGoiYKgCX5();
    }
  }
}

async function taiTonChuaXuatCX5(forceRefresh) {
  const now = Date.now();
  if (!forceRefresh && tonLSC5LastFetchTs > 0 && (now - tonLSC5LastFetchTs) < 120000) return;
  dangTaiTonChuaXuatCX5 = true;
  try {
    const pLSC5 = callApiCX5({ action: "layTonChuaXuatLSC5", payload: {} }).then(res => {
      if (res && res.itemsByMsp) {
        tonChuaXuatLSC5Map = res.itemsByMsp;
        tonLSC5LastFetchTs = Date.now();
      }
    }).catch(() => {});

    const pCX1 = callApiCX1FromCX5_({ action: "layTonChuaXuatCX1", payload: {} }, 20000).then(j => {
      if (j && j.itemsByMsp) tonChuaXuatCX1Map = j.itemsByMsp;
    }).catch(() => {});

    await Promise.all([pLSC5, pCX1]);
  } finally {
    dangTaiTonChuaXuatCX5 = false;
    const kgEl = document.getElementById("cx5-kg");
    if (isXuatCX5(loaiCX5) && kgEl && (document.activeElement === kgEl || banPhimActiveElCX5 === kgEl)) {
      onInputKgCX5();
    }
  }
}
window.taiTonChuaXuatCX5 = taiTonChuaXuatCX5;

function resolveMspFromTenCX5(mspVal, tenVal) {
  let mspClean = String(mspVal || "").trim();
  const tenClean = String(tenVal || "").trim();
  if (!mspClean && tenClean && Array.isArray(mspDataCX5) && mspDataCX5.length > 0) {
    const tenUpper = boDauCX5(tenClean).toUpperCase();
    const found = mspDataCX5.find(i => i && i.ten && boDauCX5(i.ten).toUpperCase() === tenUpper);
    if (found && found.msp) {
      mspClean = String(found.msp).trim();
      const mspEl = document.getElementById("cx5-msp");
      if (mspEl) mspEl.value = mspClean;
      if (found.vung) {
        const vungEl = document.getElementById("cx5-vung");
        if (vungEl) vungEl.value = found.vung;
      }
    }
  }
  return mspClean;
}

function layUngVienKgChoQCCX5(msp, vung, queryStr) {
  const tenEl = document.getElementById("cx5-ten");
  const tenClean = tenEl ? tenEl.value.trim() : "";
  const mspClean = resolveMspFromTenCX5(msp, tenClean);
  if (!mspClean && !tenClean) return [];
  const isFor = (vung === "FOR");
  const rawLots = isFor
    ? ((mspClean && tonChuaXuatCX1Map[mspClean]) || (tenClean && tonChuaXuatCX1Map[tenClean]) || [])
    : ((mspClean && tonChuaXuatLSC5Map[mspClean]) || (tenClean && tonChuaXuatLSC5Map[tenClean]) || []);
  const q = String(queryStr || "").trim().toLowerCase();

  // Tập các lô và bao lẻ đã được chọn vào phienCX5 trong phiên hiện tại
  const usedLotRows = new Set();
  const usedBagKeys = new Set();
  phienCX5.forEach(r => {
    if (r.lsc5Mark) {
      const m = r.lsc5Mark;
      const src = m.source || "LSC5";
      if ((isFor && src === "CX1") || (!isFor && src === "LSC5")) {
        if (m.type === "LOT" && m.row) usedLotRows.add(Number(m.row));
        if (m.type === "BAG" && m.bagRow && m.bagCol) {
          usedBagKeys.add(Number(m.bagRow) + "_" + Number(m.bagCol));
        }
      }
    }
  });

  const lotCandidates = [];
  const bagCandidates = [];

  for (let i = 0; i < rawLots.length; i++) {
    const lot = rawLots[i];
    if (!lot) continue;
    const lotRow = Number(lot.row);
    if (usedLotRows.has(lotRow)) continue;

    const bags = Array.isArray(lot.bags) ? lot.bags : [];
    const availBags = bags.filter(b => !usedBagKeys.has(Number(b.row) + "_" + Number(b.col)));

    let effBao = Number(lot.bao) || 0;
    let effKg = Number(lot.kg) || 0;
    if (!isFor && bags.length > 0) {
      if (availBags.length === 0) continue;
      if (availBags.length < bags.length) {
        effBao = availBags.length;
        effKg = Math.round(availBags.reduce((s, b) => s + (Number(b.kg) || 0), 0) * 100) / 100;
      }
    }
    if (effBao <= 0 || effKg <= 0) continue;

    const ngayNgan = lot.ngayNgan || "";
    const lotLabel = effKg + "(" + effBao + ")" + (ngayNgan ? " " + ngayNgan : "");

    if (!q || String(effKg).includes(q) || lotLabel.toLowerCase().includes(q)) {
      lotCandidates.push({
        kind: "LOT",
        source: isFor ? "CX1" : "LSC5",
        row: lotRow,
        lotRow: lotRow,
        msp: mspClean,
        bao: effBao,
        kg: effKg,
        ngayNgan: ngayNgan,
        label: lotLabel
      });
    }

    // Nếu người dùng đang gõ tìm số kg (VD số kg lẻ 50.2), hiển thị cả từng bao lẻ E-P khớp số kg kèm ngày
    if (q && !isFor && availBags.length > 0) {
      availBags.forEach(b => {
        const bKg = Number(b.kg) || 0;
        const bNgay = b.ngayNgan || ngayNgan;
        const bLabel = bKg + "(1)" + (bNgay ? " " + bNgay : "");
        // Tránh trùng dòng nếu cả lô chỉ có 1 bao duy nhất trùng hệt
        if (effBao === 1 && Math.abs(effKg - bKg) < 0.01) return;
        if (String(bKg).includes(q) || bLabel.toLowerCase().includes(q)) {
          bagCandidates.push({
            kind: "BAG",
            source: "LSC5",
            row: lotRow,
            lotRow: lotRow,
            bagRow: Number(b.row),
            bagCol: Number(b.col),
            msp: mspClean,
            bao: 1,
            kg: bKg,
            ngayNgan: bNgay,
            label: bLabel
          });
        }
      });
    }
  }

  return lotCandidates.concat(bagCandidates).slice(0, 35);
}

function hienGoiYKgCX5() {
  if (!isXuatCX5(loaiCX5)) {
    closeDropdownKgCX5();
    return;
  }
  const ten = document.getElementById("cx5-ten") ? document.getElementById("cx5-ten").value.trim() : "";
  const mspRaw = document.getElementById("cx5-msp") ? document.getElementById("cx5-msp").value : "";
  const msp = resolveMspFromTenCX5(mspRaw, ten);
  if (!msp && !ten) {
    closeDropdownKgCX5();
    return;
  }
  const expired = tonLSC5LastFetchTs === 0 || (Date.now() - tonLSC5LastFetchTs) >= 120000;
  if (expired && !dangTaiTonChuaXuatCX5) {
    taiTonChuaXuatCX5(false).catch(() => {});
  }
  onInputKgCX5();
}
window.hienGoiYKgCX5 = hienGoiYKgCX5;

function onInputKgCX5() {
  if (!isXuatCX5(loaiCX5)) {
    closeDropdownKgCX5();
    return;
  }
  const ten = document.getElementById("cx5-ten") ? document.getElementById("cx5-ten").value.trim() : "";
  const mspRaw = document.getElementById("cx5-msp") ? document.getElementById("cx5-msp").value : "";
  const msp = resolveMspFromTenCX5(mspRaw, ten);
  const vung = document.getElementById("cx5-vung") ? document.getElementById("cx5-vung").value : "NORMAL";
  const kgEl = document.getElementById("cx5-kg");
  const query = kgEl ? kgEl.value.trim() : "";

  if (selectedKgCandidateCX5 && String(selectedKgCandidateCX5.kg) !== query) {
    selectedKgCandidateCX5 = null;
  }

  if (!msp && !ten) {
    closeDropdownKgCX5();
    return;
  }

  filteredKgCandidatesCX5 = layUngVienKgChoQCCX5(msp, vung, query);
  renderDropdownKgCX5();
}
window.onInputKgCX5 = onInputKgCX5;

function renderDropdownKgCX5() {
  const el = document.getElementById("cx5-kg-dropdown");
  if (!el) return;
  if (!isXuatCX5(loaiCX5)) {
    el.classList.remove("open");
    el.innerHTML = "";
    return;
  }
  if (dangTaiTonChuaXuatCX5 && filteredKgCandidatesCX5.length === 0) {
    el.innerHTML = '<div class="cx5-dropdown-title" style="display:flex;align-items:center;gap:6px;"><i class="ti ti-refresh spin"></i> Đang tải danh sách tồn LSC5...</div>';
    el.classList.add("open");
    return;
  }
  if (filteredKgCandidatesCX5.length === 0) {
    el.classList.remove("open");
    el.innerHTML = "";
    return;
  }
  const titleHtml = '<div class="cx5-dropdown-title">Tồn chưa xuất — chọn hoặc bấm X nếu đã xuất</div>';
  el.innerHTML = titleHtml + filteredKgCandidatesCX5.map((cand, idx) => {
    const tagBag = cand.kind === "BAG" ? ' <span style="font-size:11px;color:var(--brass);font-weight:600;">(bao lẻ)</span>' : '';
    return '<div class="cx5-dropdown-item" data-idx="' + idx + '" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
      '<span class="cx5-kg-cand-text" style="flex:1;font-family:var(--font-mono);font-weight:700;">' + escHtmlCX5(cand.label) + tagBag + '</span>' +
      '<button type="button" class="cx5-kg-del-btn" data-del-idx="' + idx + '" title="Đánh dấu đã xuất / xóa khỏi gợi ý" style="background:rgba(239,68,68,0.12);color:#ef4444;border:none;border-radius:6px;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button>' +
      '</div>';
  }).join("");
  el.classList.add("open");

  Array.from(el.querySelectorAll(".cx5-dropdown-item")).forEach(rowEl => {
    rowEl.addEventListener("mousedown", e => {
      e.preventDefault();
      e.stopPropagation();
      const delBtn = e.target.closest(".cx5-kg-del-btn");
      const idx = parseInt(rowEl.getAttribute("data-idx"), 10);
      const cand = filteredKgCandidatesCX5[idx];
      if (!cand) return;
      if (delBtn) {
        xoaNhanhTonKgCX5(cand);
      } else {
        chonUngVienKgCX5(cand);
      }
    });
  });
}

function closeDropdownKgCX5() {
  filteredKgCandidatesCX5 = [];
  const el = document.getElementById("cx5-kg-dropdown");
  if (el) {
    el.classList.remove("open");
    el.innerHTML = "";
  }
}
window.closeDropdownKgCX5 = closeDropdownKgCX5;

function chonUngVienKgCX5(cand) {
  if (!cand) return;
  selectedKgCandidateCX5 = cand;
  const kgEl = document.getElementById("cx5-kg");
  const baoEl = document.getElementById("cx5-bao");
  if (kgEl) kgEl.value = String(cand.kg);
  if (baoEl) baoEl.value = String(cand.bao || 1);
  closeDropdownKgCX5();
}

function xoaBoUngVienKhoiCacheLocalCX5(cand) {
  if (!cand || !cand.msp) return;
  if (cand.source === "CX1") {
    const list = tonChuaXuatCX1Map[cand.msp] || [];
    tonChuaXuatCX1Map[cand.msp] = list.filter(it => Number(it.row) !== Number(cand.row));
  } else {
    const list = tonChuaXuatLSC5Map[cand.msp] || [];
    if (cand.kind === "BAG") {
      list.forEach(lot => {
        if (Number(lot.row) === Number(cand.lotRow) && Array.isArray(lot.bags)) {
          lot.bags = lot.bags.filter(b => !(Number(b.row) === Number(cand.bagRow) && Number(b.col) === Number(cand.bagCol)));
          lot.bao = lot.bags.length;
          lot.kg = Math.round(lot.bags.reduce((s, b) => s + (Number(b.kg) || 0), 0) * 100) / 100;
        }
      });
      tonChuaXuatLSC5Map[cand.msp] = list.filter(lot => (Number(lot.bao) || 0) > 0 && (Number(lot.kg) || 0) > 0);
    } else {
      tonChuaXuatLSC5Map[cand.msp] = list.filter(lot => Number(lot.row) !== Number(cand.row));
    }
  }
}

async function xoaNhanhTonKgCX5(cand) {
  if (!cand) return;

  const markItem = cand.kind === "BAG"
    ? { type: "BAG", source: cand.source, msp: cand.msp || "", row: cand.lotRow, lotRow: cand.lotRow, bagRow: cand.bagRow, bagCol: cand.bagCol, bao: 1, kg: cand.kg }
    : { type: "LOT", source: cand.source, msp: cand.msp || "", row: cand.row, lotRow: cand.row, bao: cand.bao, kg: cand.kg };

  const loaiText = layNhanLoaiCX5(loaiCX5);
  const reqId = (window.ScannerCore && typeof window.ScannerCore.taoRequestId === "function")
    ? window.ScannerCore.taoRequestId("cx5_qmark")
    : ("cx5_qmark_" + Date.now());

  try {
    let res;
    if (cand.source === "CX1") {
      res = await callApiCX1FromCX5_({
        action: "danhDauXuatCX1",
        requestId: reqId,
        payload: { marks: [markItem], dateStr: ngayCX5, loaiText: loaiText }
      }, 20000);
    } else {
      res = await callApiCX5({
        action: "danhDauXuatLSC5",
        requestId: reqId,
        payload: { marks: [markItem], dateStr: ngayCX5, loaiText: loaiText }
      }, 20000);
    }

    if (res && res.success !== false && !res.error) {
      xoaBoUngVienKhoiCacheLocalCX5(cand);
      onInputKgCX5();
      showCanhBaoCX5("✅ Đã đánh dấu xuất: " + cand.label, "success");
    } else {
      showCanhBaoCX5("❌ Không thể đánh dấu xuất: " + ((res && (res.message || res.error)) || "Máy chủ từ chối"), "error");
    }
  } catch (err) {
    // Mất mạng / timeout -> xếp hàng chờ pending marks và thông báo rõ trạng thái chờ đồng bộ
    try {
      const pendingMarks = docPendingMarksCX5();
      pendingMarks.push({
        id: reqId,
        requestId: reqId,
        dateStr: ngayCX5,
        loaiText: loaiText,
        lsc5Marks: cand.source === "CX1" ? [] : [markItem],
        cx1Marks: cand.source === "CX1" ? [markItem] : []
      });
      luuPendingMarksCX5(pendingMarks);
      if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
    } catch (eP) {}
    xoaBoUngVienKhoiCacheLocalCX5(cand);
    onInputKgCX5();
    showCanhBaoCX5("⚠️ Mất mạng — đã xếp hàng chờ đánh dấu xuất: " + cand.label, "warning");
  }
}

function timMarkTuDongKhiThemCX5(msp, vung, bao, kg) {
  if (!isXuatCX5(loaiCX5)) return null;
  if (selectedKgCandidateCX5 && selectedKgCandidateCX5.msp === msp &&
      Math.abs(Number(selectedKgCandidateCX5.kg) - kg) < 0.05 &&
      Number(selectedKgCandidateCX5.bao) === bao) {
    const c = selectedKgCandidateCX5;
    return c.kind === "BAG"
      ? { type: "BAG", source: c.source, row: c.lotRow, lotRow: c.lotRow, bagRow: c.bagRow, bagCol: c.bagCol, bao: 1, kg: c.kg, label: c.label }
      : { type: "LOT", source: c.source, row: c.row, lotRow: c.row, bao: c.bao, kg: c.kg, label: c.label };
  }
  // Nếu không bấm chọn nhưng gõ đúng y hệt 1 lô hoặc 1 bao lẻ duy nhất đang tồn
  const mspKey = resolveMspFromTenCX5(msp, document.getElementById("cx5-ten") ? document.getElementById("cx5-ten").value.trim() : "");
  const cands = layUngVienKgChoQCCX5(mspKey, vung, String(kg));
  const exactLot = cands.find(c => c.kind === "LOT" && Number(c.bao) === bao && Math.abs(Number(c.kg) - kg) < 0.05);
  if (exactLot) {
    return { type: "LOT", source: exactLot.source, row: exactLot.row, lotRow: exactLot.row, bao: exactLot.bao, kg: exactLot.kg, label: exactLot.label };
  }
  if (bao === 1) {
    const exactBag = cands.find(c => c.kind === "BAG" && Math.abs(Number(c.kg) - kg) < 0.05);
    if (exactBag) {
      return { type: "BAG", source: exactBag.source, row: exactBag.lotRow, lotRow: exactBag.lotRow, bagRow: exactBag.bagRow, bagCol: exactBag.bagCol, bao: 1, kg: exactBag.kg, label: exactBag.label };
    }
  }
  return null;
}

function onKeydownCX5(e) {
  if (e.key === "ArrowDown") {
    if (!filteredCX5.length) return;
    e.preventDefault();
    activeIndexCX5 = Math.min(activeIndexCX5 + 1, filteredCX5.length - 1);
    renderDropdownCX5();
  } else if (e.key === "ArrowUp") {
    if (!filteredCX5.length) return;
    e.preventDefault();
    activeIndexCX5 = Math.max(activeIndexCX5 - 1, 0);
    renderDropdownCX5();
  } else if (e.key === "Enter" || (e.key === "Tab" && !e.shiftKey)) {
    if (filteredCX5.length) {
      e.preventDefault();
      chonQCX5(filteredCX5[activeIndexCX5 >= 0 ? activeIndexCX5 : 0]);
    }
  } else if (e.key === "Escape") {
    closeDropdownCX5();
  }
}

function themDongCX5() {
  const ten = document.getElementById("cx5-ten").value.trim();
  const msp = resolveMspFromTenCX5(document.getElementById("cx5-msp").value, ten);
  const vungEl = document.getElementById("cx5-vung");
  const vung = (vungEl && vungEl.value === "FOR") ? "FOR" : "NORMAL";
  const kg = parseFloat(document.getElementById("cx5-kg").value);
  let bao = parseInt(document.getElementById("cx5-bao") ? document.getElementById("cx5-bao").value : "1", 10);
  if (isNaN(bao) || bao < 1) bao = 1;
  if (bao > 500) { showCanhBaoCX5("Số bao không được vượt quá 500 bao/lần"); return; }

  if (!msp || !ten) { showCanhBaoCX5("Chưa chọn quy cách hợp lệ"); return; }
  if (!kg || kg <= 0) { showCanhBaoCX5("Nhập số kg hợp lệ"); return; }
  if (kg > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const isXuat = isXuatCX5(loaiCX5);
  if (isXuat || !luotHienTaiCX5 || luotHienTaiCX5.msp !== msp || luotHienTaiCX5.ten !== ten || (luotHienTaiCX5.vung || "NORMAL") !== vung) {
    luotDemCX5 += 1;
    luotHienTaiCX5 = { msp, ten, vung, id: luotDemCX5 };
  }

  const autoMark = timMarkTuDongKhiThemCX5(msp, vung, bao, kg);
  selectedKgCandidateCX5 = null;
  closeDropdownKgCX5();

  if (isXuat) {
    // Phần Xuất: ghi nguyên số bao & số kg vào đúng 1 dòng duy nhất, không chia chi tiết từng bao
    seqCX5 += 1;
    phienCX5.push({
      seq: seqCX5,
      msp,
      ten,
      vung,
      bao: bao,
      kg: Math.round(kg * 100) / 100,
      luot: luotHienTaiCX5.id,
      lsc5Mark: autoMark || null,
      thoiGian: new Date(),
      daDongBo: false,
      daDongBoLSC5: false
    });
  } else {
    const kgMoiBao = Math.round((kg / bao) * 100) / 100;
    let kgTong = 0;
    for (let i = 0; i < bao - 1; i++) {
      seqCX5 += 1;
      phienCX5.push({
        seq: seqCX5, msp, ten, vung, bao: 1, kg: kgMoiBao, luot: luotHienTaiCX5.id,
        lsc5Mark: (i === 0 && autoMark) ? autoMark : null,
        thoiGian: new Date(), daDongBo: false
      });
      kgTong += kgMoiBao;
    }
    const kgCuoiCung = Math.round((kg - kgTong) * 100) / 100;
    seqCX5 += 1;
    phienCX5.push({
      seq: seqCX5, msp, ten, vung, bao: 1, kg: kgCuoiCung, luot: luotHienTaiCX5.id,
      lsc5Mark: (bao === 1 && autoMark) ? autoMark : null,
      thoiGian: new Date(), daDongBo: false
    });
  }

  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();

  document.getElementById("cx5-kg").value = "";
  if (document.getElementById("cx5-bao")) document.getElementById("cx5-bao").value = "1";
  document.getElementById("cx5-kg").focus();
  if (isXuatCX5(loaiCX5)) {
    hienGoiYKgCX5();
  }
}

function donCardTongKgMoCoiCX5_() {
  if (phienCX5.length === 0) {
    tongKgDataCX5 = {};
    tongKetPhienCX5 = [];
  } else if (tongKgDataCX5 && typeof tongKgDataCX5 === "object") {
    const activeLotIds = new Set(phienCX5.map(r => idPhienHienTaiC5 + "_" + r.luot));
    const activeQcKeys = new Set(phienCX5.map(r => String(r.msp || "").trim() + "|" + String(r.ten || "").trim()));
    Object.keys(tongKgDataCX5).forEach(k => {
      const card = tongKgDataCX5[k];
      if (!card) { delete tongKgDataCX5[k]; return; }
      const qcKey = String(card.msp || "").trim() + "|" + String(card.ten || "").trim();
      const lotId = card.homNay && card.homNay.lotId;
      if (!activeQcKeys.has(qcKey) || (lotId && !activeLotIds.has(lotId))) {
        delete tongKgDataCX5[k];
      }
    });
  }
}

function xoaDongCX5(seq, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const dong = phienCX5.find(r => r.seq === seq);
  if (!dong) return;
  if (dong.daDongBo || dong.daDongBoLSC5) { showCanhBaoCX5("Đã đồng bộ, không thể xoá"); return; }
  phienCX5 = phienCX5.filter(r => r.seq !== seq);
  donCardTongKgMoCoiCX5_();
  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  if (isXuatCX5(loaiCX5)) {
    onInputKgCX5();
  }
}
window.xoaDongCX5 = xoaDongCX5;

function dongSwipeTrenNutCX5_(ev) {
  if (!ev) return;
  ev.stopPropagation();
  const wrap = ev.currentTarget ? ev.currentTarget.closest(".kq-swipe-row-wrap") : null;
  const content = wrap ? wrap.querySelector(".kq-swipe-content") : null;
  if (content) {
    content.style.transform = "translateX(0px)";
    content.classList.remove("swiped");
  }
}

function suaLuotTuSwipeCX5(luotId, ev) {
  dongSwipeTrenNutCX5_(ev);
  moSuaLuotCX5(luotId);
}
window.suaLuotTuSwipeCX5 = suaLuotTuSwipeCX5;

function xoaLuotCX5(luotId, ev) {
  dongSwipeTrenNutCX5_(ev);
  const rows = phienCX5.filter(r => r.luot === luotId);
  if (rows.length === 0) return;
  const chuaDongBo = rows.filter(r => !r.daDongBo && !r.daDongBoLSC5);
  if (chuaDongBo.length === 0) {
    showCanhBaoCX5("Lượt này đã đồng bộ, không thể xoá");
    return;
  }
  const first = rows[0];
  const soBao = chuaDongBo.reduce((s, r) => s + soBaoDongCX5_(r), 0);
  const tongKg = Math.round(chuaDongBo.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 100) / 100;
  const msg = (chuaDongBo.length < rows.length)
    ? ("Lượt " + luotId + " (" + first.ten + ") có phần đã đồng bộ. Xóa " + soBao + " bao (" + tongKg.toFixed(1) + " kg) chưa đồng bộ?")
    : ("Xóa lượt " + luotId + " — " + first.ten + " (" + soBao + " bao, " + tongKg.toFixed(1) + " kg)?");

  moXacNhanCX5(
    msg,
    () => {
      phienCX5 = phienCX5.filter(r => !(r.luot === luotId && !r.daDongBo && !r.daDongBoLSC5));
      if (luotHienTaiCX5 && luotHienTaiCX5.id === luotId) {
        luotHienTaiCX5 = null;
      }
      expandedChiTietCX5.delete(luotId);
      donCardTongKgMoCoiCX5_();
      luuPhienDoDangCX5();
      renderBangChiTietCX5();
      renderBangTongHopCX5();
      if (isXuatCX5(loaiCX5)) {
        onInputKgCX5();
      }
    },
    "Xóa"
  );
}
window.xoaLuotCX5 = xoaLuotCX5;

const expandedChiTietCX5 = new Set();

function toggleChiTietLuotCX5(luotId, ev) {
  const content = (ev && ev.currentTarget) ? ev.currentTarget : null;
  if (content && content.classList.contains("swiped")) {
    content.style.transform = "translateX(0px)";
    content.classList.remove("swiped");
    return;
  }
  // Phần Xuất không chia chi tiết từng bao -> không xổ Accordion
  if (isXuatCX5(loaiCX5)) return;

  if (expandedChiTietCX5.has(luotId)) expandedChiTietCX5.delete(luotId);
  else expandedChiTietCX5.add(luotId);

  const isOpen = expandedChiTietCX5.has(luotId);
  const container = content ? content.closest(".kq-swipe-container") : null;
  const detailsEl = container ? container.querySelector(".kq-group-details") : null;
  const chevEl = container ? container.querySelector(".kq-col-chevron i") : null;
  if (detailsEl && chevEl) {
    detailsEl.style.display = isOpen ? "block" : "none";
    chevEl.classList.toggle("open", isOpen);
    chevEl.style.transform = isOpen ? "rotate(180deg)" : "none";
  } else {
    renderBangChiTietCX5();
  }
}
window.toggleChiTietLuotCX5 = toggleChiTietLuotCX5;

function khoiTaoSwipeChiTietCX5() {
  if (window.ScannerCore && typeof window.ScannerCore.khoiTaoSwipe === "function") {
    window.ScannerCore.khoiTaoSwipe("cx5-tbody-chitiet", ".kq-swipe-content", "__swipeCx5Init");
  }
}

function toggleCX5NhapView(mode) {
  const tabChitiet = document.getElementById("cx5-tab-chitiet");
  const tabTonghop = document.getElementById("cx5-tab-tonghop");
  const boxChitiet = document.getElementById("cx5-box-chitiet");
  const boxTonghop = document.getElementById("cx5-box-tonghop");

  if (!boxChitiet || !boxTonghop) return;

  if (mode === "chitiet") {
    boxChitiet.style.display = "block";
    boxTonghop.style.display = "none";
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
    boxChitiet.style.display = "none";
    boxTonghop.style.display = "block";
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
window.toggleCX5NhapView = toggleCX5NhapView;

function renderBangChiTietCX5() {
  const isXuat = isXuatCX5(loaiCX5);
  const elDem = document.getElementById("cx5-dem");
  const tbody = document.getElementById("cx5-tbody-chitiet");
  const tfoot = document.getElementById("cx5-tfoot-chitiet");
  const elTongBao = document.getElementById("cx5-tong-bao");
  const elTongKg = document.getElementById("cx5-tong-kg");
  const thChev = document.getElementById("cx5-th-chev");
  if (thChev) thChev.style.display = isXuat ? "none" : "";

  const tongBao = phienCX5.reduce((s, r) => s + soBaoDongCX5_(r), 0);
  const tongKg = phienCX5.reduce((s, r) => s + (Number(r.kg) || 0), 0);

  if (elDem) {
    elDem.textContent = isXuat
      ? ("Đã chọn: " + phienCX5.length + " dòng")
      : ("Đã nhập: " + tongBao + " bao");
  }
  capNhatNutDongBoTrucTiepCX5();

  if (elTongBao) elTongBao.textContent = tongBao.toLocaleString("vi-VN");
  if (elTongKg) elTongKg.textContent = tongKg.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  if (phienCX5.length === 0) {
    if (tbody) tbody.innerHTML = '<div style="text-align:center; padding:20px; color:var(--row-muted); font-size:13px; font-style:italic;">Chưa có dòng nào</div>';
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  const luotMap = new Map();
  const thuTuLuot = [];
  phienCX5.forEach(r => {
    if (!luotMap.has(r.luot)) { luotMap.set(r.luot, []); thuTuLuot.push(r.luot); }
    luotMap.get(r.luot).push(r);
  });

  if (tbody) {
    tbody.innerHTML = thuTuLuot.slice().reverse().map((lid, idx) => {
      const flashClass = idx === 0 ? " scan-flash-new" : "";
      const rows = luotMap.get(lid);
      const first = rows[0];
      const bao = rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
      const kg = Math.round(rows.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 100) / 100;
      const coTheXoa = rows.some(r => !r.daDongBo && !r.daDongBoLSC5);
      const x1Tag = (first.vung === "FOR") ? '<span class="cx5-x1-tag">X1</span>' : "";
      const isOpen = !isXuat && expandedChiTietCX5.has(lid);

      const actionsHtml = coTheXoa
        ? '<div class="kq-swipe-actions kq-swipe-actions--icon-dual">' +
            '<button type="button" class="kq-swipe-btn-edit" onclick="suaLuotTuSwipeCX5(' + lid + ', event)" title="Sửa" aria-label="Sửa"><i class="ti ti-edit"></i></button>' +
            '<button type="button" class="kq-swipe-btn-del" onclick="xoaLuotCX5(' + lid + ', event)" title="Xóa" aria-label="Xóa"><i class="ti ti-trash"></i></button>' +
          '</div>'
        : '<div class="kq-swipe-actions kq-swipe-actions--icon-single">' +
            '<button type="button" class="kq-swipe-btn-edit" onclick="suaLuotTuSwipeCX5(' + lid + ', event)" title="Sửa / Xem" aria-label="Sửa"><i class="ti ti-edit"></i></button>' +
          '</div>';

      const chevHtml = isXuat
        ? ""
        : '<span class="kq-col-chevron"><i class="ti ti-chevron-down' + (isOpen ? " open" : "") + '"></i></span>';

      let detailsHtml = "";
      if (!isXuat) {
        const blocksHtml = [];
        const totalBlocks = Math.ceil(rows.length / 10);
        const renderCell_ = (r, sttNum) => {
          const gio = r.thoiGian ? new Date(r.thoiGian).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
          const delSub = r.daDongBo
            ? ""
            : '<button type="button" class="cx5-pallet-del" onclick="xoaDongCX5(' + r.seq + ', event)" title="Xóa bao này" aria-label="Xóa"><i class="ti ti-trash"></i></button>';
          return '<div class="cx5-pallet-cell">' +
            '<span class="cx5-pallet-stt">' + sttNum + '</span>' +
            '<span class="cx5-pallet-val">' + Number(r.kg || 0).toFixed(1) + '</span>' +
            delSub +
            '<span class="cx5-pallet-time">' + gio + '</span>' +
          '</div>';
        };
        for (let bStart = 0; bStart < rows.length; bStart += 10) {
          const slice = rows.slice(bStart, bStart + 10);
          const leftLen = Math.ceil(slice.length / 2);
          const leftCol = slice.slice(0, leftLen).map((r, i) => renderCell_(r, bStart + i + 1)).join("");
          const rightCol = slice.slice(leftLen).map((r, i) => renderCell_(r, bStart + leftLen + i + 1)).join("");
          const tierLbl = totalBlocks > 1 ? '<div class="cx5-pallet-tier-lbl">Tầng ' + (Math.floor(bStart / 10) + 1) + '</div>' : '';
          blocksHtml.push(
            '<div class="cx5-pallet-block">' +
              tierLbl +
              '<div class="cx5-pallet-grid">' +
                '<div class="cx5-pallet-col">' + leftCol + '</div>' +
                '<div class="cx5-pallet-col">' + rightCol + '</div>' +
              '</div>' +
            '</div>'
          );
        }
        detailsHtml = '<div class="kq-group-details" style="display:' + (isOpen ? "block" : "none") + ';padding:6px;">' + blocksHtml.join("") + '</div>';
      }

      return '<div class="kq-swipe-container' + flashClass + '">' +
        '<div class="kq-swipe-row-wrap">' +
          actionsHtml +
          '<div class="kq-swipe-content" onclick="toggleChiTietLuotCX5(' + lid + ', event)">' +
            '<span class="kq-col-dot" style="flex:0.65;">' + lid + '</span>' +
            '<div class="kq-col-name" style="flex:2;"><span>' + escHtmlCX5(first.ten) + '</span>' + x1Tag + '</div>' +
            '<span class="kq-col-count" style="flex:0.65;">' + bao + '</span>' +
            '<span class="kq-col-kg" style="flex:0.95;">' + kg.toFixed(1) + '</span>' +
            chevHtml +
          '</div>' +
        '</div>' +
        detailsHtml +
      '</div>';
    }).join("");
    khoiTaoSwipeChiTietCX5();
  }

  if (tfoot) {
    tfoot.innerHTML =
      '<div style="flex:0.65; font-weight:700; color:var(--row-text);">TỔNG</div>' +
      '<div style="flex:2; font-size:12px; color:var(--row-muted);">' + thuTuLuot.length + (isXuat ? ' dòng' : ' lượt') + '</div>' +
      '<div style="flex:0.65; text-align:center; font-weight:800; font-family:var(--font-mono);">' + tongBao + '</div>' +
      '<div style="flex:0.95; text-align:right; font-weight:800; font-family:var(--font-mono); color:var(--success);">' + tongKg.toFixed(1) + '</div>' +
      (isXuat ? '' : '<div style="width:22px;"></div>');
  }
}

// ── Sửa lượt (Nhập: hỗ trợ 1 lượt hoặc đa lượt từ Đối chiếu SX; Xuất: sửa trực tiếp Bao & Kg) ──
let luotDangSuaCX5 = null;
let suaNhieuLuotKeyCX5 = null;

function capNhatDoiChieuNeuDangMoCX5_() {
  const dcEl = document.getElementById("cx5-doichieu");
  if (dcEl && dcEl.style.display !== "none" && typeof renderDoiChieuCX5 === "function") {
    renderDoiChieuCX5();
  }
}

function moSuaLuotCX5(luotId) {
  suaNhieuLuotKeyCX5 = null;
  luotDangSuaCX5 = luotId;
  const wrapDoiQc = document.getElementById("cx5-sl-doi-qc-wrap");
  if (wrapDoiQc) wrapDoiQc.style.display = "none";
  const hint = document.getElementById("cx5-sl-doi-qc-hint");
  if (hint) hint.style.display = "none";
  renderSuaLuotCX5();
  const themKgEl = document.getElementById("cx5-sl-them-kg");
  if (themKgEl) themKgEl.value = "";
  document.getElementById("cx5-overlay-luot").classList.add("show");
}

function dongSuaLuotCX5() {
  document.getElementById("cx5-overlay-luot").classList.remove("show");
  luotDangSuaCX5 = null;
  suaNhieuLuotKeyCX5 = null;
}

function chonLuotThemKgCX5(luotId) {
  luotDangSuaCX5 = luotId;
  renderSuaLuotCX5();
}
window.chonLuotThemKgCX5 = chonLuotThemKgCX5;

function quayLaiDcTuSuaKhoCX5() {
  const k = suaNhieuLuotKeyCX5;
  dongSuaLuotCX5();
  if (k && typeof moDcChiTietCX5 === "function") {
    moDcChiTietCX5(k);
  }
}
window.quayLaiDcTuSuaKhoCX5 = quayLaiDcTuSuaKhoCX5;

function renderSuaLuotCX5() {
  const isXuat = isXuatCX5(loaiCX5);
  const isMulti = !isXuat && !!suaNhieuLuotKeyCX5;

  const nhapWrap = document.getElementById("cx5-sl-nhap-wrap");
  const xuatWrap = document.getElementById("cx5-sl-xuat-wrap");
  const btnSuaQcHeader = document.getElementById("cx5-sl-btn-sua-qc");
  const summaryEl = document.getElementById("cx5-sl-dc-summary");
  const pickerEl = document.getElementById("cx5-sl-lot-picker");
  const footerEl = document.getElementById("cx5-sl-footer-actions");
  const themKgEl = document.getElementById("cx5-sl-them-kg");
  const box = document.getElementById("cx5-sl-chitiet");

  if (nhapWrap) nhapWrap.style.display = isXuat ? "none" : "";
  if (xuatWrap) xuatWrap.style.display = isXuat ? "block" : "none";

  // ── Chế độ ĐA LƯỢT (mở từ "Sửa bên Kho" trong Đối chiếu SX) ──
  if (isMulti) {
    const key = suaNhieuLuotKeyCX5;
    const allRows = phienCX5.filter(r => keyQCX5(String(r.msp || "").trim(), String(r.ten || "").trim()) === key);
    if (allRows.length === 0) {
      if (btnSuaQcHeader) btnSuaQcHeader.style.display = "none";
      if (summaryEl) summaryEl.style.display = "none";
      if (pickerEl) pickerEl.style.display = "none";
      if (box) box.innerHTML = '<div style="text-align:center;color:var(--row-muted);padding:16px;font-size:13px;">Đã xóa hết bao bên Kho cho quy cách này</div>';
      if (footerEl) {
        footerEl.innerHTML = '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--next" onclick="quayLaiDcTuSuaKhoCX5()"><i class="ti ti-arrow-left"></i> Đối chiếu</button>' +
          '<button type="button" class="kq-btn kq-btn--new" onclick="dongSuaLuotCX5()">Đóng</button>' +
        '</div>';
      }
      return;
    }

    const dc = doiChieuCX5[key] || { ten: allRows[0].ten, sxEntries: [] };
    const sxEntries = Array.isArray(dc.sxEntries) ? dc.sxEntries : [];
    const sxTong = Math.round(sxEntries.reduce((s, v) => s + v, 0) * 10) / 10;

    // Gom theo từng lượt giữ đúng thứ tự
    const luotMap = new Map();
    const thuTuLuot = [];
    allRows.forEach(r => {
      if (!luotMap.has(r.luot)) { luotMap.set(r.luot, []); thuTuLuot.push(r.luot); }
      luotMap.get(r.luot).push(r);
    });
    if (!luotMap.has(luotDangSuaCX5)) {
      luotDangSuaCX5 = thuTuLuot[thuTuLuot.length - 1];
    }

    const tongBao = allRows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    const tongKho = Math.round(allRows.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 10) / 10;
    const diff = Math.round((sxTong - tongKho) * 10) / 10;
    const isMatch = Math.abs(diff) < 0.05 && tongKho > 0 && sxTong > 0;

    document.getElementById("cx5-sl-ten").textContent = allRows[0].ten;
    if (btnSuaQcHeader) btnSuaQcHeader.style.display = "none";

    // Thanh tóm tắt Kho nhập vs Sản xuất + độ lệch
    if (summaryEl) {
      let deltaCls = "is-warn", deltaIcon = "ti-info-circle", deltaTxt = "SX chưa báo số liệu";
      if (sxTong > 0) {
        if (isMatch) {
          deltaCls = "is-ok"; deltaIcon = "ti-check";
          deltaTxt = "Khớp hoàn toàn với Sản xuất!";
        } else {
          deltaCls = "is-diff"; deltaIcon = "ti-alert-triangle";
          deltaTxt = "Lệch " + (diff > 0 ? "+" : "-") + Math.abs(diff).toFixed(1) + " kg · " + (diff > 0 ? "SX nhiều hơn Kho" : "Kho nhiều hơn SX");
        }
      }
      summaryEl.style.display = "block";
      summaryEl.innerHTML =
        '<div class="cx5-dc-cmp-grid" style="margin-bottom:8px;">' +
          '<div class="cx5-dc-stat" style="padding:8px 10px;">' +
            '<div class="cx5-dc-stat-lbl">Kho nhập (' + thuTuLuot.length + ' lượt)</div>' +
            '<div class="cx5-dc-stat-val" style="font-size:17px;">' + tongKho.toFixed(1) + ' <small>kg</small></div>' +
            '<div class="cx5-dc-stat-sub">' + tongBao + ' bao</div>' +
          '</div>' +
          '<div class="cx5-dc-stat" style="padding:8px 10px;">' +
            '<div class="cx5-dc-stat-lbl">Sản xuất</div>' +
            '<div class="cx5-dc-stat-val is-sx" style="font-size:17px;">' + sxTong.toFixed(1) + ' <small>kg</small></div>' +
            '<div class="cx5-dc-stat-sub">' + (sxEntries.length > 0 ? (sxEntries.length + ' lần báo') : 'Chưa báo') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="cx5-dc-banner ' + deltaCls + '" style="margin-bottom:8px;padding:7px 10px;font-size:12.5px;"><i class="ti ' + deltaIcon + '"></i><span>' + deltaTxt + '</span></div>';
    }

    // Hiển thị ĐẦY ĐỦ tất cả các lượt nhập của quy cách
    if (box) {
      box.innerHTML = thuTuLuot.map(lid => {
        const lRows = luotMap.get(lid);
        const lKg = Math.round(lRows.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 10) / 10;
        const allSynced = lRows.every(r => r.daDongBo);
        const isTarget = thuTuLuot.length >= 2 && lid === luotDangSuaCX5;

        const chips = lRows.map(r => {
          if (r.daDongBo) {
            return '<span class="cx5-dc-chip is-synced"><span>' + r.kg + '</span><i class="ti ti-lock" style="font-size:13px"></i></span>';
          }
          return '<span class="cx5-dc-chip"><span>' + r.kg + '</span>' +
            '<button type="button" class="cx5-dc-chip-del" onclick="xoaDongTrongLuotCX5(' + r.seq + ')" title="Xóa bao này" aria-label="Xóa"><i class="ti ti-x"></i></button>' +
          '</span>';
        }).join("");

        const rightHead = allSynced
          ? '<span style="font-size:11.5px;font-weight:700;color:var(--success);display:inline-flex;align-items:center;gap:3px;"><i class="ti ti-lock"></i> Đã ĐB</span>'
          : '<button type="button" class="cx5-sl-lot-btn-qc" onclick="moDoiQCLuotCX5(' + lid + ')"><i class="ti ti-pencil"></i> Sửa QC</button>';

        return '<div class="cx5-sl-lot-card' + (isTarget ? ' is-target' : '') + '">' +
          '<div class="cx5-sl-lot-head">' +
            '<div><span class="cx5-sl-lot-title">Lượt ' + lid + '</span><span class="cx5-sl-lot-meta">· ' + lRows.length + ' bao · ' + lKg.toFixed(1) + ' kg</span></div>' +
            rightHead +
          '</div>' +
          '<div class="cx5-dc-chips-wrap">' + chips + '</div>' +
        '</div>';
      }).join("");
    }

    // Thanh chọn lượt thêm bao nếu có >= 2 lượt
    if (pickerEl) {
      if (thuTuLuot.length >= 2) {
        pickerEl.style.display = "flex";
        pickerEl.innerHTML = '<span>Thêm bao vào:</span>' + thuTuLuot.map(lid =>
          '<button type="button" class="cx5-sl-lot-pill' + (lid === luotDangSuaCX5 ? ' active' : '') + '" onclick="chonLuotThemKgCX5(' + lid + ')">Lượt ' + lid + '</button>'
        ).join("");
      } else {
        pickerEl.style.display = "none";
        pickerEl.innerHTML = "";
      }
    }

    if (themKgEl) {
      const luotTargetKhoa = laLuotDaDongBoCX5_(luotDangSuaCX5);
      themKgEl.disabled = luotTargetKhoa;
      themKgEl.placeholder = luotTargetKhoa
        ? ("Lượt " + luotDangSuaCX5 + " đã đồng bộ — tạo lượt mới để thêm")
        : ("Thêm số kg vào Lượt " + luotDangSuaCX5 + "...");
    }
    if (footerEl) {
      footerEl.innerHTML = '<div class="row">' +
        '<button type="button" class="kq-btn kq-btn--next" onclick="quayLaiDcTuSuaKhoCX5()"><i class="ti ti-arrow-left"></i> Đối chiếu</button>' +
        '<button type="button" class="kq-btn kq-btn--new" onclick="dongSuaLuotCX5()">Đóng</button>' +
      '</div>';
    }
    return;
  }

  // ── Chế độ 1 LƯỢT (mở từ Bảng chi tiết nhập hoặc xuất) ──
  const rows = phienCX5.filter(r => r.luot === luotDangSuaCX5);
  if (rows.length === 0) { dongSuaLuotCX5(); return; }
  const first = rows[0];
  const luotDaKhoa = rows.some(r => r.daDongBo || r.daDongBoLSC5);

  if (summaryEl) { summaryEl.style.display = "none"; summaryEl.innerHTML = ""; }
  if (pickerEl) { pickerEl.style.display = "none"; pickerEl.innerHTML = ""; }
  if (btnSuaQcHeader) btnSuaQcHeader.style.display = luotDaKhoa ? "none" : "";
  if (footerEl) {
    footerEl.innerHTML = '<button type="button" class="kq-btn kq-btn--new" onclick="dongSuaLuotCX5()">Đóng</button>';
  }
  if (themKgEl) {
    themKgEl.disabled = luotDaKhoa;
    themKgEl.placeholder = luotDaKhoa ? "Lượt đã đồng bộ — tạo lượt mới để thêm" : "Thêm số kg...";
  }
  document.getElementById("cx5-sl-ten").textContent = first.ten;

  if (isXuat) {
    const bao = rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    const kg = Math.round(rows.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 100) / 100;
    const daKhoa = rows.some(r => r.daDongBo || r.daDongBoLSC5);
    const baoEl = document.getElementById("cx5-sl-xuat-bao");
    const kgEl = document.getElementById("cx5-sl-xuat-kg");
    if (baoEl) { baoEl.value = String(bao); baoEl.disabled = daKhoa; }
    if (kgEl) { kgEl.value = String(kg); kgEl.disabled = daKhoa; }
    return;
  }

  if (box) {
    const lKg = Math.round(rows.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 10) / 10;
    const chips = rows.map(r => {
      if (r.daDongBo) {
        return '<span class="cx5-dc-chip is-synced"><span>' + r.kg + '</span><i class="ti ti-lock" style="font-size:13px"></i></span>';
      }
      return '<span class="cx5-dc-chip"><span>' + r.kg + '</span>' +
        '<button type="button" class="cx5-dc-chip-del" onclick="xoaDongTrongLuotCX5(' + r.seq + ')" title="Xóa bao này" aria-label="Xóa"><i class="ti ti-x"></i></button>' +
      '</span>';
    }).join("");
    box.innerHTML = '<div class="cx5-sl-lot-card">' +
      '<div class="cx5-sl-lot-head">' +
        '<div><span class="cx5-sl-lot-title">Lượt ' + luotDangSuaCX5 + '</span><span class="cx5-sl-lot-meta">· ' + rows.length + ' bao · ' + lKg.toFixed(1) + ' kg</span></div>' +
      '</div>' +
      '<div class="cx5-dc-chips-wrap">' + chips + '</div>' +
    '</div>';
  }
}

function luuSuaLuotXuatCX5() {
  if (luotDangSuaCX5 == null) return;
  const rows = phienCX5.filter(r => r.luot === luotDangSuaCX5);
  if (rows.length === 0) { dongSuaLuotCX5(); return; }
  if (rows.some(r => r.daDongBo || r.daDongBoLSC5)) {
    showCanhBaoCX5("Dòng này đã đồng bộ, không thể sửa số lượng");
    return;
  }
  const baoEl = document.getElementById("cx5-sl-xuat-bao");
  const kgEl = document.getElementById("cx5-sl-xuat-kg");
  const bao = parseInt(baoEl ? baoEl.value : "1", 10);
  const kg = parseFloat(kgEl ? kgEl.value : "0");
  if (isNaN(bao) || bao < 1 || bao > 500) { showCanhBaoCX5("Số bao phải từ 1 đến 500"); return; }
  if (!kg || kg <= 0) { showCanhBaoCX5("Nhập số kg hợp lệ"); return; }
  if (kg > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const first = rows[0];
  const kgClean = Math.round(kg * 100) / 100;
  // Giữ đúng 1 dòng duy nhất cho lượt Xuất
  const giuSeq = first.seq;
  phienCX5 = phienCX5.filter(r => r.luot !== luotDangSuaCX5 || r.seq === giuSeq);
  first.bao = bao;
  first.kg = kgClean;
  // Nếu sửa bao/kg lệch khỏi mark cũ thì tự tìm lại mark khớp mới (hoặc bỏ mark cũ tránh đánh dấu nhầm)
  if (first.lsc5Mark && (Number(first.lsc5Mark.bao) !== bao || Math.abs(Number(first.lsc5Mark.kg) - kgClean) >= 0.05)) {
    first.lsc5Mark = timMarkTuDongKhiThemCX5(first.msp, first.vung || "NORMAL", bao, kgClean);
  }

  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  onInputKgCX5();
  dongSuaLuotCX5();
  showCanhBaoCX5("Đã cập nhật " + bao + " bao — " + kgClean + " kg", "success");
}
window.luuSuaLuotXuatCX5 = luuSuaLuotXuatCX5;

function xoaDongTrongLuotCX5(seq) {
  const dong = phienCX5.find(r => r.seq === seq);
  if (!dong) return;
  if (dong.daDongBo || dong.daDongBoLSC5) { showCanhBaoCX5("Đã đồng bộ, không thể xoá"); return; }
  moXacNhanCX5(
    "Xóa bao " + dong.kg + " kg khỏi Lượt " + dong.luot + " (" + dong.ten + ")?",
    () => {
      xoaDongCX5(seq);
      capNhatDoiChieuNeuDangMoCX5_();
      renderSuaLuotCX5();
    },
    "Xóa"
  );
}

function themKgVaoLuotCX5() {
  if (luotDangSuaCX5 == null) return;
  const rows = phienCX5.filter(r => r.luot === luotDangSuaCX5);
  if (rows.length === 0) { dongSuaLuotCX5(); return; }
  if (rows.some(r => r.daDongBo || r.daDongBoLSC5)) {
    showCanhBaoCX5("Lượt " + luotDangSuaCX5 + " đã đồng bộ lên Sheet — vui lòng tạo lượt mới để bổ sung!", "warning");
    return;
  }
  const input = document.getElementById("cx5-sl-them-kg");
  const kg = parseFloat(input.value);
  if (!kg || kg <= 0) { showCanhBaoCX5("Nhập số kg hợp lệ"); return; }
  if (kg > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const first = rows[0];
  seqCX5 += 1;
  phienCX5.push({ seq: seqCX5, msp: first.msp, ten: first.ten, vung: first.vung || "NORMAL", bao: 1, kg, luot: luotDangSuaCX5, thoiGian: new Date(), daDongBo: false });
  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  capNhatDoiChieuNeuDangMoCX5_();
  renderSuaLuotCX5();

  input.value = "";
  input.focus();
}

function tomTatCX5() {
  const gom = {};
  phienCX5.forEach(r => {
    const mspNorm = String(r.msp || "").trim();
    const tenNorm = String(r.ten || "").trim();
    const vungNorm = (r.vung === "FOR") ? "FOR" : "NORMAL";
    const key = keyQCX5(mspNorm, tenNorm);
    const soBao = soBaoDongCX5_(r);
    if (!gom[key]) gom[key] = { msp: mspNorm, ten: tenNorm, vung: vungNorm, bao: 0, kg: 0, baoDaDongBo: 0, kgDaDongBo: 0 };
    gom[key].bao += soBao;
    gom[key].kg += Number(r.kg) || 0;
    if (r.daDongBo) { gom[key].baoDaDongBo += soBao; gom[key].kgDaDongBo += Number(r.kg) || 0; }
  });
  return gom;
}

function renderBangTongHopCX5() {
  const gom = tomTatCX5();
  const tbody = document.getElementById("cx5-tbody-tonghop");
  const tfoot = document.getElementById("cx5-tfoot-tonghop");
  const keys = Object.keys(gom);
  if (keys.length === 0) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--row-muted);font-style:italic">Chưa có dữ liệu</td></tr>';
    if (tfoot) tfoot.innerHTML = '';
    return;
  }
  let tongBaoGom = 0;
  let tongKgGom = 0;
  if (tbody) {
    tbody.innerHTML = keys.map(key => {
      const item = gom[key];
      tongBaoGom += item.bao;
      tongKgGom += item.kg;
      let trangThai;
      if (item.baoDaDongBo === 0) trangThai = '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
      else if (item.baoDaDongBo === item.bao) trangThai = '<i class="ti ti-check cx5-trangthai-ok"></i>';
      else trangThai = '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
      return "<tr>" +
        "<td>" + escHtmlCX5(item.ten) + "</td>" +
        '<td style="text-align:center;">' + item.bao + "</td>" +
        '<td style="text-align:right;">' + item.kg.toFixed(1) + "</td>" +
        '<td style="text-align:center;">' + trangThai + "</td>" +
        "</tr>";
    }).join("");
  }
  if (tfoot) {
    tfoot.innerHTML = '<tr>' +
      '<td style="font-weight:700;">TỔNG</td>' +
      '<td style="text-align:center;font-weight:800;font-family:var(--font-mono);">' + tongBaoGom + '</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + tongKgGom.toFixed(1) + '</td>' +
      '<td></td>' +
      '</tr>';
  }
}

// ── Xem rộng (xoay ngang): chuyển hẳn bảng vào overlay toàn màn hình,
// chỉ 1 bảng được xoay tại 1 thời điểm nên không thể đè lên nhau, và nút
// đóng luôn nổi cố định trên cùng nên không bao giờ bị che ──
let cx5XoayMocGoc = null;

function xoayBangCX5(id) {
  const wrap = document.getElementById(id + "-wrap");
  const overlay = document.getElementById("cx5-overlay-xoay");
  const content = document.getElementById("cx5-overlay-xoay-content");
  if (!wrap || !overlay || !content) return;

  wrap.querySelectorAll(".kq-swipe-content.swiped").forEach(el => {
    el.style.transform = "translateX(0px)";
    el.classList.remove("swiped");
  });

  const tieude = document.getElementById("cx5-xoay-tieude");
  if (tieude) tieude.textContent = id === "cx5-bang-chitiet" ? "Chi tiết" : "Tổng hợp";

  cx5XoayMocGoc = document.createComment("cx5-xoay-moc:" + id);
  wrap.parentNode.insertBefore(cx5XoayMocGoc, wrap);
  content.appendChild(wrap);
  overlay.classList.add("show");
}

function dongXoayCX5() {
  const overlay = document.getElementById("cx5-overlay-xoay");
  const content = document.getElementById("cx5-overlay-xoay-content");
  if (!overlay || !content) return;
  const wrap = content.firstElementChild;
  if (wrap && cx5XoayMocGoc && cx5XoayMocGoc.parentNode) {
    cx5XoayMocGoc.parentNode.insertBefore(wrap, cx5XoayMocGoc);
    cx5XoayMocGoc.parentNode.removeChild(cx5XoayMocGoc);
  }
  cx5XoayMocGoc = null;
  overlay.classList.remove("show");
}
window.dongXoayCX5 = dongXoayCX5;

function ketThucPhienCX5() {
  if (phienCX5.length === 0) { showCanhBaoCX5("Chưa có dữ liệu để kết thúc phiên"); return; }
  dangKetThucCX5 = true;
  luuPhienDoDangCX5();
  moDoiChieuCX5();
}

function dongDoiChieuCX5() {
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
}
window.dongDoiChieuCX5 = dongDoiChieuCX5;

function chuyenTrangCX5Nhap() {
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
}
window.chuyenTrangCX5Nhap = chuyenTrangCX5Nhap;

function moDoiChieuCX5() {
  document.getElementById("cx5-nhap").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "block";
  document.getElementById("cx5-sx-ten").value = "";
  document.getElementById("cx5-sx-msp").value = "";
  document.getElementById("cx5-sx-kg").value = "";
  renderDoiChieuCX5();
}

let filteredSXCX5 = [];
let activeIndexSXCX5 = -1;

function onInputSXCX5() {
  document.getElementById("cx5-sx-msp").value = "";
  const query = document.getElementById("cx5-sx-ten").value.trim();
  if (!query) { closeDropdownSXCX5(); return; }
  if (typeof tkLocDanhSach === "function") {
    filteredSXCX5 = tkLocDanhSach(mspDataCX5, query, 30);
  } else {
    const q = boDauCX5(query).toUpperCase();
    filteredSXCX5 = mspDataCX5.filter(item => boDauCX5(item.ten).toUpperCase().includes(q)).slice(0, 30);
  }
  activeIndexSXCX5 = -1;
  renderDropdownSXCX5();
}

function renderDropdownSXCX5() {
  const el = document.getElementById("cx5-sx-dropdown");
  if (!el) return;
  if (filteredSXCX5.length === 0) {
    el.classList.remove("open"); el.innerHTML = "";
    return;
  }
  el.innerHTML = filteredSXCX5.map((item, idx) =>
    '<div class="cx5-dropdown-item' + (idx === activeIndexSXCX5 ? " active" : "") + '" data-idx="' + idx + '">' + escHtmlCX5(item.ten) + '</div>'
  ).join("");
  el.classList.add("open");
  Array.from(el.children).forEach(child => {
    child.addEventListener("mousedown", e => {
      e.preventDefault();
      chonQCSXCX5(filteredSXCX5[parseInt(child.getAttribute("data-idx"), 10)]);
    });
  });
}

function closeDropdownSXCX5() {
  filteredSXCX5 = [];
  activeIndexSXCX5 = -1;
  const el = document.getElementById("cx5-sx-dropdown");
  if (el) { el.classList.remove("open"); el.innerHTML = ""; }
}

function chonQCSXCX5(item) {
  document.getElementById("cx5-sx-ten").value = item.ten;
  document.getElementById("cx5-sx-msp").value = item.msp;
  closeDropdownSXCX5();
  document.getElementById("cx5-sx-kg").focus();
}

function themDongSXCX5() {
  const msp = document.getElementById("cx5-sx-msp").value;
  const ten = document.getElementById("cx5-sx-ten").value.trim();
  const kg = parseFloat(document.getElementById("cx5-sx-kg").value);
  if (!ten) { showCanhBaoCX5("Chưa chọn quy cách SX hợp lệ"); return; }
  if (!kg || kg <= 0) { showCanhBaoCX5("Nhập số kg SX hợp lệ"); return; }
  if (kg > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const key = keyQCX5(msp || "NO_MSP", ten);
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ & khóa đối chiếu. Bấm vào dòng QC để chọn 'Mở khóa chỉnh sửa' nếu cần bổ sung.", "warning");
    return;
  }
  if (!doiChieuCX5[key]) {
    doiChieuCX5[key] = { msp: msp || "NO_MSP", ten: ten, sxEntries: [] };
  }
  doiChieuCX5[key].sxEntries.push(Math.round(kg * 100) / 100);
  luuPhienDoDangCX5();
  renderDoiChieuCX5();

  document.getElementById("cx5-sx-kg").value = "";
  document.getElementById("cx5-sx-ten").value = "";
  document.getElementById("cx5-sx-msp").value = "";
  document.getElementById("cx5-sx-ten").focus();
}

function themSoSXCX5(key, inputEl) {
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa", "warning");
    return;
  }
  const val = parseFloat(inputEl.value);
  if (!val || val <= 0) return;
  if (!doiChieuCX5[key]) doiChieuCX5[key] = { sxEntries: [] };
  doiChieuCX5[key].sxEntries.push(Math.round(val * 100) / 100);
  inputEl.value = "";
  luuPhienDoDangCX5();
  renderDoiChieuCX5();
}

function xoaSoSXCX5(key, idx) {
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa", "warning");
    return;
  }
  if (!doiChieuCX5[key]) return;
  doiChieuCX5[key].sxEntries.splice(idx, 1);
  luuPhienDoDangCX5();
  renderDoiChieuCX5();
}

function xoaHangDoiChieuCX5(key) {
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa", "warning");
    return;
  }
  moXacNhanCX5("Xóa dữ liệu SX của quy cách này?", () => {
    delete doiChieuCX5[key];
    luuPhienDoDangCX5();
    renderDoiChieuCX5();
  });
}
window.xoaHangDoiChieuCX5 = xoaHangDoiChieuCX5;

let cx5DoiChieuFilter = "ALL";

function datFilterDoiChieuCX5(filterKey) {
  if (cx5DoiChieuFilter === filterKey) {
    cx5DoiChieuFilter = "ALL";
  } else {
    cx5DoiChieuFilter = filterKey;
  }
  const tabs = ["KHOP", "LECH", "KHO_ONLY", "SX_ONLY"];
  tabs.forEach(t => {
    const el = document.getElementById("cx5-tab-" + t);
    if (el) el.classList.toggle("active", t === cx5DoiChieuFilter);
  });
  renderDoiChieuCX5();
}
window.datFilterDoiChieuCX5 = datFilterDoiChieuCX5;

function themKgKhoDoiChieuCX5(key, inputEl) {
  const kg = parseFloat(inputEl.value);
  if (!kg || kg <= 0) { showCanhBaoCX5("Nhập số kg Kho hợp lệ"); return; }
  const parts = key.split("|");
  const msp = parts[0] || "";
  const ten = parts[1] || key;

  luotDemCX5 += 1;
  const luotId = luotDemCX5;
  seqCX5 += 1;
  phienCX5.push({ seq: seqCX5, msp, ten, kg, luot: luotId, thoiGian: new Date(), daDongBo: false });
  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  renderDoiChieuCX5();
  inputEl.value = "";
}
window.themKgKhoDoiChieuCX5 = themKgKhoDoiChieuCX5;

function moSuaLuotKhoDoiChieuCX5(key) {
  const rows = phienCX5.filter(r => keyQCX5(String(r.msp || "").trim(), String(r.ten || "").trim()) === key);
  if (rows.length === 0) { showCanhBaoCX5("Chưa có lượt Kho nào cho quy cách này"); return; }
  suaNhieuLuotKeyCX5 = key;
  luotDangSuaCX5 = rows[rows.length - 1].luot;
  const wrapDoiQc = document.getElementById("cx5-sl-doi-qc-wrap");
  if (wrapDoiQc) wrapDoiQc.style.display = "none";
  const hint = document.getElementById("cx5-sl-doi-qc-hint");
  if (hint) hint.style.display = "none";
  renderSuaLuotCX5();
  const themKgEl = document.getElementById("cx5-sl-them-kg");
  if (themKgEl) themKgEl.value = "";
  document.getElementById("cx5-overlay-luot").classList.add("show");
}
window.moSuaLuotKhoDoiChieuCX5 = moSuaLuotKhoDoiChieuCX5;

function renderDoiChieuCX5() {
  const gom = tomTatCX5();
  const allKeys = Array.from(new Set([...Object.keys(gom), ...Object.keys(doiChieuCX5)]));

  allKeys.forEach(key => {
    if (!doiChieuCX5[key]) {
      const g = gom[key];
      doiChieuCX5[key] = { msp: g ? g.msp : "", ten: g ? g.ten : key.split("|")[1] || key, sxEntries: [] };
    }
  });

  const container = document.getElementById("cx5-doichieu-list");
  let coTheDongBo = false;
  let coDaDongBoGi = false;

  let countKhop = 0, countLech = 0, countKhoOnly = 0, countSxOnly = 0;

  const items = allKeys.map(key => {
    const kho = gom[key] || { bao: 0, kg: 0, baoDaDongBo: 0 };
    const dc = doiChieuCX5[key] || { ten: key, sxEntries: [] };
    const sxTong = Math.round(dc.sxEntries.reduce((s, v) => s + v, 0) * 10) / 10;
    const khoKgNorm = Math.round(kho.kg * 10) / 10;
    const khop = Math.round(sxTong * 10) === Math.round(khoKgNorm * 10) && khoKgNorm > 0;
    const conDeDongBo = (kho.bao - (kho.baoDaDongBo || 0)) > 0;

    if (khop && conDeDongBo) coTheDongBo = true;
    if ((kho.baoDaDongBo || 0) > 0) coDaDongBoGi = true;

    let loaiTrangThai = "OTHER";
    if (kho.bao === 0 && sxTong > 0) { loaiTrangThai = "SX_ONLY"; countSxOnly++; }
    else if (kho.bao > 0 && sxTong === 0) { loaiTrangThai = "KHO_ONLY"; countKhoOnly++; }
    else if (khop) { loaiTrangThai = "KHOP"; countKhop++; }
    else { loaiTrangThai = "LECH"; countLech++; }

    return { key, kho, dc, sxTong, khoKgNorm, khop, conDeDongBo, loaiTrangThai };
  });

  // Cập nhật số đếm trên các Tab Filter
  const elKhop = document.getElementById("cx5-cnt-KHOP"); if (elKhop) elKhop.textContent = countKhop;
  const elLech = document.getElementById("cx5-cnt-LECH"); if (elLech) elLech.textContent = countLech;
  const elKho = document.getElementById("cx5-cnt-KHO_ONLY"); if (elKho) elKho.textContent = countKhoOnly;
  const elSx = document.getElementById("cx5-cnt-SX_ONLY"); if (elSx) elSx.textContent = countSxOnly;

  const filteredItems = items.filter(it => {
    if (cx5DoiChieuFilter === "ALL") return true;
    return it.loaiTrangThai === cx5DoiChieuFilter;
  });

  let html = "";
  if (filteredItems.length === 0) {
    html += '<div style="text-align:center;color:var(--cream-soft);padding:16px 0">Không có quy cách nào trong mục này</div>';
  } else {
    html += '<div class="kq-card-wrap"><div class="cx5-scroll" style="max-height: 380px;"><table class="cx5-kq-table cx5-dc-table">' +
      '<thead><tr><th>QC</th><th style="text-align:right;">Kho</th><th style="text-align:right;">SX</th><th style="text-align:center;">Loại</th></tr></thead><tbody>';
    html += filteredItems.map(it => {
      const { key, kho, dc, sxTong, khoKgNorm, khop, conDeDongBo, loaiTrangThai } = it;
      const ten = escHtmlCX5(dc.ten || kho.ten);

      let iconHtml;
      if (loaiTrangThai === "KHOP") {
        if (!conDeDongBo) {
          iconHtml = '<i class="ti ti-checks" style="color:var(--success);font-size:17px;" title="Đã đồng bộ"></i>';
        } else {
          iconHtml = '<i class="ti ti-check" style="color:var(--success);font-size:17px;" title="Khớp"></i>';
        }
      } else if (loaiTrangThai === "LECH") {
        iconHtml = '<i class="ti ti-alert-triangle" style="color:var(--danger);font-size:17px;" title="Lệch"></i>';
      } else if (loaiTrangThai === "KHO_ONLY") {
        iconHtml = '<i class="ti ti-box" style="color:#3b82f6;font-size:17px;" title="Kho chưa có SX"></i>';
      } else if (loaiTrangThai === "SX_ONLY") {
        iconHtml = '<i class="ti ti-building-factory-2" style="color:#a855f7;font-size:17px;" title="SX chưa có Kho"></i>';
      } else {
        iconHtml = '—';
      }

      const keyB64 = btoa(encodeURIComponent(key));
      return '<tr class="cx5-dc-row" onclick="moDcChiTietCX5ByB64(\'' + keyB64 + '\')">' +
        '<td>' + ten + '</td>' +
        '<td style="text-align:right;">' + khoKgNorm.toFixed(1) + '</td>' +
        '<td style="text-align:right;">' + sxTong.toFixed(1) + '</td>' +
        '<td style="text-align:center">' + iconHtml + '</td>' +
        '</tr>';
    }).join("");
    
    let sumKho = 0;
    let sumSx = 0;
    filteredItems.forEach(it => {
      sumKho += it.khoKgNorm;
      sumSx += it.sxTong;
    });

    let tfootHtml = '<tfoot>' +
      '<tr>' +
      '<td style="font-weight:700;">TỔNG</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + sumKho.toFixed(1) + '</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--brass);">' + sumSx.toFixed(1) + '</td>' +
      '<td></td>' +
      '</tr>' +
      '</tfoot>';

    html += '</tbody>' + tfootHtml + '</table></div></div>';
  }

  container.innerHTML = html;

  const btnDongBo = document.getElementById("cx5-btn-dongbo-tatca");
  if (btnDongBo) {
    const conChuaDongBo = phienCX5.some(r => !r.daDongBo);
    const daDongBoDu = phienCX5.length > 0 && !conChuaDongBo && countLech === 0 && countKhoOnly === 0 && countSxOnly === 0;
    btnDongBo.disabled = !coTheDongBo;
    btnDongBo.classList.toggle("is-pending", coTheDongBo);
    btnDongBo.classList.toggle("is-done", daDongBoDu);
    if (coTheDongBo) {
      btnDongBo.innerHTML = '<i class="ti ti-cloud-upload"></i> Đồng bộ lên Sheet';
    } else if (daDongBoDu) {
      btnDongBo.innerHTML = '<i class="ti ti-check"></i> Đã đồng bộ đủ';
    } else if (phienCX5.length > 0) {
      const lyDo = countLech > 0
        ? ('Còn ' + countLech + ' QC lệch — chưa thể gửi')
        : 'Chưa có dòng khớp để đồng bộ';
      btnDongBo.innerHTML = '<i class="ti ti-alert-triangle"></i> ' + lyDo;
    } else {
      btnDongBo.innerHTML = '<i class="ti ti-cloud-upload"></i> Đồng bộ lên Sheet';
    }
  }
}

// ── Overlay chi tiết đối chiếu (khi click hàng trong bảng, hỗ trợ Base64 key) ──
function moDcChiTietCX5ByB64(keyB64) {
  let realKey = "";
  try {
    realKey = decodeURIComponent(atob(keyB64));
  } catch (e) {
    realKey = keyB64;
  }
  moDcChiTietCX5(realKey);
}
window.moDcChiTietCX5ByB64 = moDcChiTietCX5ByB64;

function giaiMaKeyB64CX5_(keyB64) {
  try {
    return decodeURIComponent(atob(keyB64));
  } catch (e) {
    return keyB64;
  }
}

let dcChiTietKeyHienTaiCX5 = null;

function moKhoaDoiChieuCX5ByB64(keyB64) {
  const realKey = giaiMaKeyB64CX5_(keyB64);
  const gom = tomTatCX5();
  const kho = gom[realKey] || {};
  const dc = doiChieuCX5[realKey] || {};
  const ten = dc.ten || kho.ten || realKey;
  moXacNhanCX5(
    "Mở khóa chỉnh sửa đối chiếu cho " + ten + "?\nLưu ý: số liệu đã đồng bộ lên Google Sheets sẽ KHÔNG tự thay đổi.",
    () => {
      doiChieuMoKhoaCX5[realKey] = true;
      luuPhienDoDangCX5();
      renderDoiChieuCX5();
      moDcChiTietCX5(realKey);
      showCanhBaoCX5("Đã mở khóa chỉnh sửa đối chiếu: " + ten, "warning");
    },
    "Mở khóa"
  );
}
window.moKhoaDoiChieuCX5ByB64 = moKhoaDoiChieuCX5ByB64;

function khoaLaiDoiChieuCX5ByB64(keyB64) {
  const realKey = giaiMaKeyB64CX5_(keyB64);
  delete doiChieuMoKhoaCX5[realKey];
  luuPhienDoDangCX5();
  renderDoiChieuCX5();
  moDcChiTietCX5(realKey);
  showCanhBaoCX5("Đã khóa lại đối chiếu", "success");
}
window.khoaLaiDoiChieuCX5ByB64 = khoaLaiDoiChieuCX5ByB64;

function xoaSoSXCX5ByB64(keyB64, idx) {
  const realKey = giaiMaKeyB64CX5_(keyB64);
  const gom = tomTatCX5();
  const kho = gom[realKey] || { bao: 0, kg: 0, baoDaDongBo: 0 };
  if (laQCBaoKhoaDoiChieuCX5_(realKey, gom)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa — bấm 'Mở khóa' nếu cần chỉnh lại", "warning");
    return;
  }
  const dc = doiChieuCX5[realKey];
  if (!dc || !Array.isArray(dc.sxEntries) || idx < 0 || idx >= dc.sxEntries.length) return;
  const val = dc.sxEntries[idx];
  const ten = dc.ten || kho.ten || realKey;
  moXacNhanCX5(
    "Xóa số SX " + val + " kg khỏi " + ten + "?",
    () => {
      xoaSoSXCX5(realKey, idx);
      moDcChiTietCX5(realKey);
    },
    "Xóa"
  );
}
window.xoaSoSXCX5ByB64 = xoaSoSXCX5ByB64;

function xoaHangDoiChieuCX5ByB64(keyB64) {
  const realKey = giaiMaKeyB64CX5_(keyB64);
  const gom = tomTatCX5();
  const kho = gom[realKey] || { bao: 0, kg: 0, baoDaDongBo: 0 };
  if (laQCBaoKhoaDoiChieuCX5_(realKey, gom)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa — bấm 'Mở khóa' nếu cần chỉnh lại", "warning");
    return;
  }
  const dc = doiChieuCX5[realKey];
  if (!dc || !Array.isArray(dc.sxEntries) || dc.sxEntries.length === 0) return;
  const soLan = dc.sxEntries.length;
  const tongKg = Math.round(dc.sxEntries.reduce((s, v) => s + v, 0) * 10) / 10;
  const ten = dc.ten || kho.ten || realKey;
  moXacNhanCX5(
    "Xóa toàn bộ " + soLan + " lần báo SX (" + tongKg.toFixed(1) + " kg) của " + ten + "?",
    () => {
      delete doiChieuCX5[realKey];
      luuPhienDoDangCX5();
      renderDoiChieuCX5();
      dongDcChiTietCX5();
    },
    "Xóa"
  );
}
window.xoaHangDoiChieuCX5ByB64 = xoaHangDoiChieuCX5ByB64;

function themSoSXTrongPopupCX5(keyB64) {
  const realKey = keyB64 ? giaiMaKeyB64CX5_(keyB64) : dcChiTietKeyHienTaiCX5;
  if (!realKey) return;
  const gom = tomTatCX5();
  const kho = gom[realKey] || { bao: 0, kg: 0, baoDaDongBo: 0 };
  if (laQCBaoKhoaDoiChieuCX5_(realKey, gom)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa — bấm 'Mở khóa' nếu cần chỉnh lại", "warning");
    return;
  }
  const inputEl = document.getElementById("cx5-dcc-add-sx");
  if (!inputEl) return;
  const val = parseFloat(inputEl.value);
  if (!val || val <= 0) {
    showCanhBaoCX5("Nhập số kg SX hợp lệ");
    return;
  }
  if (val > CX5_KG_MAX) {
    showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại");
    return;
  }
  if (!doiChieuCX5[realKey]) {
    doiChieuCX5[realKey] = { msp: kho.msp || "", ten: kho.ten || realKey, sxEntries: [] };
  }
  doiChieuCX5[realKey].sxEntries.push(Math.round(val * 100) / 100);
  luuPhienDoDangCX5();
  renderDoiChieuCX5();
  moDcChiTietCX5(realKey);
}
window.themSoSXTrongPopupCX5 = themSoSXTrongPopupCX5;

function suaKhoTuDcChiTietCX5(keyB64) {
  const realKey = giaiMaKeyB64CX5_(keyB64);
  dongDcChiTietCX5();
  moSuaLuotKhoDoiChieuCX5(realKey);
}
window.suaKhoTuDcChiTietCX5 = suaKhoTuDcChiTietCX5;

function moDcChiTietCX5(key) {
  dcChiTietKeyHienTaiCX5 = key;
  const gom = tomTatCX5();
  const kho = gom[key] || { bao: 0, kg: 0, baoDaDongBo: 0 };
  const dc = doiChieuCX5[key] || { ten: kho.ten || key, sxEntries: [] };
  const sxEntries = Array.isArray(dc.sxEntries) ? dc.sxEntries : [];
  const sxTong = Math.round(sxEntries.reduce((s, v) => s + v, 0) * 10) / 10;
  const khoKgNorm = Math.round((kho.kg || 0) * 10) / 10;
  const baoDaDongBo = kho.baoDaDongBo || 0;
  // Tách bạch trạng thái ĐÃ ĐỒNG BỘ và ĐÃ KHÓA CHỈNH SỬA
  const daDongBoHet = kho.bao > 0 && baoDaDongBo >= kho.bao;
  const daMoKhoaThuCong = !!doiChieuMoKhoaCX5[key];
  const daKhoa = daDongBoHet && !daMoKhoaThuCong;
  const dongBoMotPhan = kho.bao > 0 && baoDaDongBo > 0 && baoDaDongBo < kho.bao;
  const lech = Math.round((sxTong - khoKgNorm) * 10) / 10;
  const khop = Math.abs(lech) < 0.05 && khoKgNorm > 0 && sxTong > 0;
  const keyB64 = btoa(encodeURIComponent(key));

  document.getElementById("cx5-dcc-tieude").textContent = dc.ten || kho.ten || key;

  // 1. Banner trạng thái: TUYỆT ĐỐI KHÔNG che giấu trạng thái LỆCH dưới nhãn "Đã đồng bộ"
  let bannerCls = "is-ok";
  let bannerIcon = "ti-check";
  let bannerText = "";
  if (daDongBoHet && !khop) {
    bannerCls = "is-diff";
    bannerIcon = "ti-alert-triangle";
    if (sxTong === 0) {
      bannerText = "Đã đồng bộ nhưng SX chưa báo · Kho " + khoKgNorm.toFixed(1) + " kg";
    } else {
      const chieu = lech > 0 ? "SX nhiều hơn Kho" : "Kho nhiều hơn SX";
      const dau = lech > 0 ? "+" : "-";
      bannerText = "Đã đồng bộ nhưng ĐANG LỆCH " + dau + Math.abs(lech).toFixed(1) + " kg · " + chieu;
    }
  } else if (daDongBoHet && daKhoa) {
    bannerCls = "is-lock";
    bannerIcon = "ti-lock";
    bannerText = "Đã đồng bộ · Khớp 100% · Đã khóa chỉnh sửa";
  } else if (daDongBoHet && daMoKhoaThuCong) {
    bannerCls = "is-warn";
    bannerIcon = "ti-lock-open";
    bannerText = "Đã đồng bộ · Đang mở khóa chỉnh sửa đối chiếu";
  } else if (kho.bao === 0) {
    bannerCls = "is-warn";
    bannerIcon = "ti-info-circle";
    bannerText = sxTong > 0
      ? ("Kho chưa nhập · SX đã báo " + sxTong.toFixed(1) + " kg")
      : "Chưa có số liệu Kho và Sản xuất";
  } else if (sxTong === 0) {
    bannerCls = "is-warn";
    bannerIcon = "ti-info-circle";
    bannerText = "SX chưa báo · Kho đã nhập " + khoKgNorm.toFixed(1) + " kg";
  } else if (khop) {
    bannerCls = dongBoMotPhan ? "is-warn" : "is-ok";
    bannerIcon = dongBoMotPhan ? "ti-progress-check" : "ti-check";
    bannerText = dongBoMotPhan
      ? ("Khớp 100% · Đã đồng bộ " + baoDaDongBo + "/" + kho.bao + " bao")
      : "Khớp hoàn toàn — Sẵn sàng đồng bộ";
  } else {
    bannerCls = "is-diff";
    bannerIcon = "ti-alert-triangle";
    const chieu = lech > 0 ? "SX nhiều hơn Kho" : "Kho nhiều hơn SX";
    const dau = lech > 0 ? "+" : "-";
    bannerText = "Lệch " + dau + Math.abs(lech).toFixed(1) + " kg · " + chieu;
  }

  // 2. Hai cột số liệu: KHO NHẬP vs SẢN XUẤT
  const khoSub = dongBoMotPhan
    ? (kho.bao + " bao · ĐB " + baoDaDongBo + "/" + kho.bao)
    : (kho.bao + " bao" + (daDongBoHet ? " · Đã ĐB" : ""));
  const sxSub = sxEntries.length > 0 ? (sxEntries.length + " lần báo") : "Chưa báo";
  const khoHighlight = (bannerCls === "is-diff" && lech < 0) ? " is-highlight" : "";
  const sxHighlight = (bannerCls === "is-diff" && lech > 0) ? " is-highlight" : "";

  // 3. Khung Chi tiết sản xuất (chip rõ ràng, dễ chạm; ẩn nút xóa khi đang khóa)
  const chipsHtml = sxEntries.length > 0
    ? sxEntries.map((v, idx) =>
        '<span class="cx5-dc-chip' + (daKhoa ? ' is-readonly' : '') + '">' +
          '<span>' + v + ' kg</span>' +
          (daKhoa ? '' : '<button type="button" class="cx5-dc-chip-del" onclick="xoaSoSXCX5ByB64(\'' + keyB64 + '\',' + idx + ')" title="Xóa số này" aria-label="Xóa"><i class="ti ti-x"></i></button>') +
        '</span>'
      ).join("")
    : '<span style="font-size:13px;color:var(--row-muted);font-style:italic">Chưa có số liệu sản xuất</span>';

  // 4. Vùng thao tác theo trạng thái khóa / mở khóa
  let actionsHtml = "";
  if (daKhoa) {
    actionsHtml =
      '<div class="kq-actions" style="margin-top:4px">' +
        '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--next" onclick="moKhoaDoiChieuCX5ByB64(\'' + keyB64 + '\')"><i class="ti ti-lock-open"></i> Mở khóa</button>' +
          '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>' +
        '</div>' +
      '</div>';
  } else {
    const coSuaKho = kho.bao > 0 && !daDongBoHet;
    const coXoaSx = sxEntries.length > 0;
    let footerBtns = "";
    if (daDongBoHet && daMoKhoaThuCong) {
      footerBtns =
        '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--primary" onclick="khoaLaiDoiChieuCX5ByB64(\'' + keyB64 + '\')"><i class="ti ti-lock"></i> Khóa lại</button>' +
          (coXoaSx
            ? '<button type="button" class="kq-btn kq-btn--danger" onclick="xoaHangDoiChieuCX5ByB64(\'' + keyB64 + '\')"><i class="ti ti-trash"></i> Xóa SX</button>'
            : '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>') +
        '</div>' +
        (coXoaSx ? '<button type="button" class="kq-btn kq-btn--new" style="margin-top:6px" onclick="dongDcChiTietCX5()">Đóng</button>' : '');
    } else if (coSuaKho && coXoaSx) {
      footerBtns =
        '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--next" onclick="suaKhoTuDcChiTietCX5(\'' + keyB64 + '\')"><i class="ti ti-pencil"></i> Sửa bên Kho</button>' +
          '<button type="button" class="kq-btn kq-btn--danger" onclick="xoaHangDoiChieuCX5ByB64(\'' + keyB64 + '\')"><i class="ti ti-trash"></i> Xóa SX</button>' +
        '</div>';
    } else if (coSuaKho) {
      footerBtns =
        '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--next" onclick="suaKhoTuDcChiTietCX5(\'' + keyB64 + '\')"><i class="ti ti-pencil"></i> Sửa bên Kho</button>' +
          '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>' +
        '</div>';
    } else if (coXoaSx) {
      footerBtns =
        '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>' +
          '<button type="button" class="kq-btn kq-btn--danger" onclick="xoaHangDoiChieuCX5ByB64(\'' + keyB64 + '\')"><i class="ti ti-trash"></i> Xóa SX</button>' +
        '</div>';
    } else {
      footerBtns = '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>';
    }

    actionsHtml =
      '<div class="cx5-dc-add-row">' +
        '<input type="text" id="cx5-dcc-add-sx" inputmode="none" autocomplete="off" placeholder="Thêm số kg SX..." onkeydown="if(event.key===\'Enter\'){event.preventDefault();themSoSXTrongPopupCX5(\'' + keyB64 + '\')}">' +
        '<button type="button" class="kq-btn kq-btn--primary" style="width:52px;flex-shrink:0" onclick="themSoSXTrongPopupCX5(\'' + keyB64 + '\')" title="Thêm số SX"><i class="ti ti-plus"></i></button>' +
      '</div>' +
      '<div class="kq-actions" style="margin-top:0">' + footerBtns + '</div>';
  }

  const nd = document.getElementById("cx5-dcc-noidung");
  nd.innerHTML =
    '<div class="cx5-dc-banner ' + bannerCls + '"><i class="ti ' + bannerIcon + '"></i><span>' + bannerText + '</span></div>' +
    '<div class="cx5-dc-cmp-grid">' +
      '<div class="cx5-dc-stat' + khoHighlight + '">' +
        '<div class="cx5-dc-stat-lbl"><i class="ti ti-box" style="color:var(--primary)"></i> Kho nhập</div>' +
        '<div class="cx5-dc-stat-val">' + khoKgNorm.toFixed(1) + ' <small>kg</small></div>' +
        '<div class="cx5-dc-stat-sub">' + khoSub + '</div>' +
      '</div>' +
      '<div class="cx5-dc-stat' + sxHighlight + '">' +
        '<div class="cx5-dc-stat-lbl"><i class="ti ti-building-factory-2" style="color:var(--primary-text)"></i> Sản xuất</div>' +
        '<div class="cx5-dc-stat-val is-sx">' + sxTong.toFixed(1) + ' <small>kg</small></div>' +
        '<div class="cx5-dc-stat-sub">' + sxSub + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="cx5-dc-chips-box">' +
      '<div class="cx5-dc-chips-head"><span>Chi tiết sản xuất</span>' + (daKhoa ? '<span>Chỉ xem</span>' : '') + '</div>' +
      '<div class="cx5-dc-chips-wrap">' + chipsHtml + '</div>' +
    '</div>' +
    actionsHtml;

  document.getElementById("cx5-overlay-dc-chitiet").classList.add("show");
}
window.moDcChiTietCX5 = moDcChiTietCX5;

function dongDcChiTietCX5() {
  document.getElementById("cx5-overlay-dc-chitiet").classList.remove("show");
  dcChiTietKeyHienTaiCX5 = null;
}
window.dongDcChiTietCX5 = dongDcChiTietCX5;

window.onInputSXCX5 = onInputSXCX5;
window.themDongSXCX5 = themDongSXCX5;

function xemTongKgGhepPalletCX5() {
  const gom = tomTatCX5();
  const dsQC = Object.keys(gom)
    .filter(key => gom[key] && (gom[key].bao > 0 || (gom[key].baoDaDongBo || 0) > 0))
    .map(key => ({ msp: gom[key].msp, ten: gom[key].ten }));
  if (dsQC.length === 0) {
    phienCX5.forEach(r => {
      if (!dsQC.some(q => q.msp === r.msp)) dsQC.push({ msp: r.msp, ten: r.ten });
    });
  }
  moTongKgCX5(dsQC);
}
window.xemTongKgGhepPalletCX5 = xemTongKgGhepPalletCX5;

function docPendingCX5() {
  try { return JSON.parse(localStorage.getItem("cx5_pending_saves")) || []; } catch (e) { return []; }
}

function luuPendingCX5(list) {
  try { 
    localStorage.setItem("cx5_pending_saves", JSON.stringify(list)); 
  } catch (e) {
    if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
      if (typeof showCanhBaoCX5 === "function") {
        showCanhBaoCX5("Bộ nhớ trình duyệt bị đầy! Không thể lưu hàng chờ offline.", "error");
      }
    }
  }
  capNhatDongPendingCX5();
}

function docPendingMarksCX5() {
  try { return JSON.parse(localStorage.getItem(CX5_PENDING_MARKS_KEY)) || []; } catch (e) { return []; }
}

function luuPendingMarksCX5(list) {
  try {
    localStorage.setItem(CX5_PENDING_MARKS_KEY, JSON.stringify(list || []));
  } catch (e) {}
}

function capNhatDongPendingCX5() {
  const soLuong = docPendingCX5().length;
  const noiDung = "Còn " + soLuong + " mục chưa đồng bộ — sẽ tự gửi lại khi có mạng";
  [document.getElementById("cx5-pending-line"), document.getElementById("cx5-pending-line-dc")].forEach(el => {
    if (!el) return;
    if (soLuong > 0) { el.textContent = noiDung; el.style.display = "block"; }
    else { el.style.display = "none"; }
  });
}

async function dongBoMotQC_(key) {
  const dc = doiChieuCX5[key];
  if (!dc) return true;
  const chuaDongBo = phienCX5.filter(r => keyQCX5(r.msp, r.ten) === key && !r.daDongBo);
  if (chuaDongBo.length === 0) return true;

  const bao = chuaDongBo.reduce((s, r) => s + soBaoDongCX5_(r), 0);
  const kg = chuaDongBo.reduce((s, r) => s + (Number(r.kg) || 0), 0);
  const kgList = chuaDongBo.map(r => r.kg);

  const lotMap = new Map();
  const lotOrder = [];
  chuaDongBo.forEach(r => {
    if (!lotMap.has(r.luot)) { lotMap.set(r.luot, []); lotOrder.push(r.luot); }
    lotMap.get(r.luot).push(r.kg);
  });
  const lots = lotOrder.map(lid => ({ lotId: (idPhienHienTaiC5 || "P") + "_" + lid, kgList: lotMap.get(lid) }));

  const cleanTen = String(dc.ten || "").replace(/[^a-zA-Z0-9]/g, "");
  const idQC = "CX5_" + (idPhienHienTaiC5 || "P") + "_" + (dc.msp || "") + "_" + cleanTen + "_" + bao;

  const payload = {
    id: idQC,
    requestId: idQC,
    idPhien: idPhienHienTaiC5 || "",
    key: key,
    seqList: chuaDongBo.map(r => r.seq),
    dateStr: ngayCX5,
    loai: chuanHoaLoaiCX5_(loaiCX5),
    msp: dc.msp,
    ten: dc.ten,
    bao: Math.round(bao * 100) / 100,
    kg: Math.round(kg * 100) / 100,
    kgList,
    lots
  };

  try {
    const r = await callApiCX5({ action: "submitEntryX5", requestId: payload.requestId, payload });
    if (!r || !r.success) {
      showCanhBaoCX5((dc.ten || "Mã") + ": " + (r && r.message ? r.message : "Đồng bộ thất bại"), "error");
      return false;
    }
    chuaDongBo.forEach(row => { row.daDongBo = true; });
    return true;
  } catch (e) {
    const pending = docPendingCX5();
    if (!pending.some(p => p.id === payload.id || (p.dateStr === payload.dateStr && p.msp === payload.msp && p.ten === payload.ten))) {
      pending.push(payload);
      luuPendingCX5(pending);
    }
    // [BẢO VỆ DỮ LIỆU]: Lỗi mạng KHÔNG ĐƯỢC đánh dấu daDongBo = true, và phải trả về false
    showCanhBaoCX5((dc.ten || "Mã") + ": Lỗi gửi — đã lưu vào hàng chờ trên máy", "warning");
    return false;
  }
}

let dangDongBoCX5Lock = false;

async function dongBoTatCaCX5() {
  if (dangDongBoCX5Lock) return;
  const gom = tomTatCX5();

  // CHỐNG ĐỒNG BỘ TRÙNG 100%: Chỉ lọc quy cách có chứa dòng CHƯA ĐỒNG BỘ (daDongBo !== true)
  // [ĐỒNG BỘ NGƯỠNG KHỚP]: Dùng cùng chuẩn làm tròn 0.1 kg như renderDoiChieuCX5
  const dsCanDongBo = Object.keys(doiChieuCX5).filter(key => {
    const kho = gom[key];
    if (!kho) return false;
    const dc = doiChieuCX5[key];
    const sxTong = dc.sxEntries.reduce((s, v) => s + v, 0);
    const khop = Math.round(sxTong * 10) === Math.round(kho.kg * 10) && kho.kg > 0;
    
    // Nếu tất cả các dòng của quy cách này đã được đồng bộ trước đó -> Loại bỏ ngay
    const chuaDongBoRows = phienCX5.filter(r => keyQCX5(r.msp, r.ten) === key && !r.daDongBo);
    return khop && chuaDongBoRows.length > 0;
  });

  if (dsCanDongBo.length === 0) {
    showCanhBaoCX5("Tất cả mã chọn đã được đồng bộ trước đó hoặc chưa khớp khối lượng!");
    return;
  }

  dangDongBoCX5Lock = true;
  const btn = document.getElementById("cx5-btn-dongbo-tatca");
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-refresh spin"></i> Đang đồng bộ...'; }
  showLoading(true);

  let thanhCong = 0, thatBai = 0;
  let itemsToSubmit = [];
  try {
    itemsToSubmit = dsCanDongBo.map(key => {
      const kho = gom[key];
      const dc = doiChieuCX5[key];
      const chuaDongBo = phienCX5.filter(r => keyQCX5(r.msp, r.ten) === key && !r.daDongBo);
      const bao = chuaDongBo.reduce((s, r) => s + soBaoDongCX5_(r), 0);
      const kg = chuaDongBo.reduce((s, r) => s + (Number(r.kg) || 0), 0);
      const tenQC = dc ? dc.ten : kho.ten;
      const mspQC = dc ? dc.msp : kho.msp;
      const cleanTen = String(tenQC || "").replace(/[^a-zA-Z0-9]/g, "");
      const idItem = "CX5_" + (idPhienHienTaiC5 || "P") + "_" + mspQC + "_" + cleanTen + "_" + bao + "_" + Math.round(kg * 10);
      return {
        id: idItem,
        requestId: idItem,
        idPhien: idPhienHienTaiC5 || "",
        key: key,
        seqList: chuaDongBo.map(r => r.seq),
        dateStr: ngayCX5,
        loai: chuanHoaLoaiCX5_(loaiCX5),
        vung: kho.vung || "NORMAL",
        msp: mspQC,
        ten: tenQC,
        bao: Math.round(bao * 100) / 100,
        kg: Math.round(kg * 100) / 100
      };
    });

    const batchReqId = "cx5b_" + (idPhienHienTaiC5 || "P") + "_" + itemsToSubmit.map(it => it.msp + it.bao).join("_").slice(0, 50);
    const res = await callApiCX5({ action: "batchSubmitEntryX5", requestId: batchReqId, payload: { items: itemsToSubmit } });
    if (res && res.results && Array.isArray(res.results)) {
      res.results.forEach(r => {
        if (r.success) {
          thanhCong++;
          // [BẢO VỆ CHÍNH XÁC]: Chỉ đánh dấu đúng quy cách theo keyQCX5, KHÔNG được dùng || row.msp === r.msp
          phienCX5.filter(row => keyQCX5(row.msp, row.ten) === r.key).forEach(row => { row.daDongBo = true; });
          delete doiChieuMoKhoaCX5[r.key];
        } else {
          thatBai++;
        }
      });
    } else if (res && res.success) {
      thanhCong = itemsToSubmit.length;
      // [BẢO VỆ]: Chỉ đánh dấu những dòng nằm trong itemsToSubmit, KHÔNG đánh dấu toàn bộ phienCX5
      const submittedKeys = new Set(itemsToSubmit.map(it => it.key));
      phienCX5.filter(row => submittedKeys.has(keyQCX5(row.msp, row.ten))).forEach(row => { row.daDongBo = true; });
      submittedKeys.forEach(k => delete doiChieuMoKhoaCX5[k]);
    } else {
      thatBai = itemsToSubmit.length;
    }
  } catch (e) {
    thatBai = itemsToSubmit.length;
    try {
      const pending = docPendingCX5();
      itemsToSubmit.forEach(payload => {
        if (!pending.some(p => p.id === payload.id || (p.dateStr === payload.dateStr && p.msp === payload.msp && p.ten === payload.ten))) {
          pending.push(payload);
        }
      });
      luuPendingCX5(pending);
    } catch (ePend) {}
    const errMsg = String(e.message || "");
    if (errMsg.includes("TIMEOUT_ERR") || errMsg.includes("Timeout")) {
      showCanhBaoCX5("Máy chủ phản hồi chậm hoặc gián đoạn (Timeout)! Dữ liệu đã lưu hàng chờ, vui lòng thử lại.", "warning");
    } else if (errMsg.includes("NETWORK_ERR") || errMsg.includes("Mất kết nối")) {
      showCanhBaoCX5("Lỗi mạng! Đang ngoại tuyến. Đã lưu vào hàng chờ để tự gửi lại.", "warning");
    } else {
      showCanhBaoCX5("Lỗi đồng bộ: " + errMsg, "error");
    }
  } finally {
    dangDongBoCX5Lock = false;
    showLoading(false);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-refresh"></i> Đồng bộ'; }
  }

  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  renderDoiChieuCX5();
  if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();

  if (thatBai === 0 && thanhCong > 0) {
    showCanhBaoCX5("Đồng bộ thành công " + thanhCong + " quy cách!", "success");
  } else if (thatBai > 0) {
    showCanhBaoCX5("Đồng bộ: " + thanhCong + " thành công, " + thatBai + " thất bại.", "error");
  }
}

async function dongBoTrucTiepCX5() {
  if (dangDongBoCX5Lock) return;
  const chuaDongBoRows = phienCX5.filter(r => !r.daDongBo);
  if (chuaDongBoRows.length === 0) {
    showCanhBaoCX5("Tất cả dữ liệu đã được đồng bộ trước đó!");
    return;
  }

  const ghichuEl = document.getElementById("cx5-ghichu");
  if (ghichuEl) ghiChuCX5 = ghichuEl.value.trim();

  // Gom nhóm theo msp + ten + vung
  const groupMap = new Map();
  chuaDongBoRows.forEach(r => {
    const msp = String(r.msp || "").trim();
    const ten = String(r.ten || "").trim();
    const vung = (r.vung === "FOR") ? "FOR" : "NORMAL";
    const key = msp + "|" + ten + "|" + vung;
    if (!groupMap.has(key)) groupMap.set(key, { key, msp, ten, vung, rows: [] });
    groupMap.get(key).rows.push(r);
  });

  const isXuat = isXuatCX5(loaiCX5);
  const loaiGui = chuanHoaLoaiCX5_(loaiCX5);
  const itemsToSubmit = [];
  Array.from(groupMap.values()).forEach(g => {
    const bao = g.rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    const kg = g.rows.reduce((s, r) => s + (Number(r.kg) || 0), 0);
    const cleanTen = String(g.ten || "").replace(/[^a-zA-Z0-9]/g, "");
    const idItem = "CX5_" + loaiGui + "_" + (idPhienHienTaiC5 || "P") + "_" + g.msp + "_" + cleanTen + "_" + bao + "_" + Math.round(kg * 10);
    itemsToSubmit.push({
      id: idItem,
      requestId: idItem,
      idPhien: idPhienHienTaiC5 || "",
      key: g.key,
      seqList: g.rows.map(r => r.seq),
      dateStr: ngayCX5,
      loai: loaiGui,
      vung: g.vung,
      msp: g.msp,
      ten: g.ten,
      bao: Math.round(bao * 100) / 100,
      kg: Math.round(kg * 100) / 100,
      ghiChu: ghiChuCX5 || ""
    });
  });

  // 1) Nếu là NHAP_TRA vùng NORMAL (X5) -> ghi các lô vào LSC5
  const lsc5SessionEntries = [];
  if (loaiGui === "NHAP_TRA") {
    const normalRows = chuaDongBoRows.filter(r => (r.vung || "NORMAL") !== "FOR" && !r.daDongBoLSC5);
    const sessionMap = new Map();
    normalRows.forEach(r => {
      const k = keyQCX5(r.msp, r.ten);
      if (!sessionMap.has(k)) sessionMap.set(k, { msp: r.msp, ten: r.ten, lotMap: new Map(), lotOrder: [] });
      const entry = sessionMap.get(k);
      if (!entry.lotMap.has(r.luot)) { entry.lotMap.set(r.luot, []); entry.lotOrder.push(r.luot); }
      entry.lotMap.get(r.luot).push(r.kg);
    });
    Array.from(sessionMap.values()).forEach(e => {
      lsc5SessionEntries.push({
        dateStr: ngayCX5,
        msp: e.msp,
        ten: e.ten,
        lots: e.lotOrder.map(lid => ({ lotId: idPhienHienTaiC5 + "_" + lid, kgList: e.lotMap.get(lid) }))
      });
    });
  }

  // 2) Ở phần XUẤT: nút này CHỈ gửi dữ liệu lên Sheet tháng (đánh dấu LSC5/CX1 dùng nút riêng)
  const loaiText = layNhanLoaiCX5(loaiGui);

  dangDongBoCX5Lock = true;
  const btn = document.getElementById("cx5-btn-dongbo-tructiep");
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-refresh spin"></i> Đang gửi Sheet tháng...'; }
  if (typeof showLoading === "function") showLoading(true);

  let thanhCong = 0, thatBai = 0;
  let lsc5WarnMsg = "";
  try {
    const batchReqId = "cx5tt_" + loaiGui + "_" + (idPhienHienTaiC5 || "P") + "_" + itemsToSubmit.length + "_" + itemsToSubmit.map(it => it.bao).join("-");
    const res = await callApiCX5({
      action: "batchSubmitEntryX5",
      requestId: batchReqId,
      payload: {
        dateStr: ngayCX5,
        loaiText: loaiText,
        items: itemsToSubmit,
        lsc5SessionEntries: lsc5SessionEntries,
        lsc5Marks: []
      }
    });

    const lsc5WriteOk = !res || res.lsc5WriteOk !== false;
    if (!lsc5WriteOk) {
      lsc5WarnMsg = (res && res.message) || "Đã ghi Sheet tháng nhưng lỗi ghi LSC5";
    }

    if (res && res.results && Array.isArray(res.results)) {
      res.results.forEach(r => {
        if (r.success) {
          thanhCong++;
          const grp = groupMap.get(r.key);
          if (grp && grp.rows) {
            grp.rows.forEach(row => {
              row.daDongBo = true;
              if (loaiGui === "NHAP_TRA" && lsc5WriteOk) row.daDongBoLSC5 = true;
            });
          }
        } else {
          thatBai++;
          if (r.message) showCanhBaoCX5((r.ten || r.msp) + ": " + r.message, "error");
        }
      });
    } else if (res && res.success) {
      thanhCong = itemsToSubmit.length;
      chuaDongBoRows.forEach(row => {
        row.daDongBo = true;
        if (loaiGui === "NHAP_TRA" && lsc5WriteOk) row.daDongBoLSC5 = true;
      });
    } else {
      thatBai = itemsToSubmit.length;
      if (res && res.message) showCanhBaoCX5(res.message, "error");
    }
    if (lsc5WarnMsg) {
      showCanhBaoCX5("⚠️ " + lsc5WarnMsg, "error");
    }
  } catch (e) {
    thatBai = itemsToSubmit.length;
    try {
      const pending = docPendingCX5();
      itemsToSubmit.forEach(payload => {
        if (!pending.some(p => p.id === payload.id)) {
          pending.push(payload);
        }
      });
      luuPendingCX5(pending);
      // Bảo toàn lsc5SessionEntries khi NHAP_TRA rơi vào chế độ offline
      if (lsc5SessionEntries.length > 0) {
        const pendingMarks = docPendingMarksCX5();
        const lsc5Id = "LSC5_NT_" + (idPhienHienTaiC5 || "P") + "_" + ngayCX5;
        if (!pendingMarks.some(m => m.id === lsc5Id)) {
          pendingMarks.push({
            id: lsc5Id,
            requestId: lsc5Id,
            idPhien: idPhienHienTaiC5 || "",
            dateStr: ngayCX5,
            loaiText: loaiText,
            lsc5SessionEntries: lsc5SessionEntries,
            lsc5Marks: [],
            cx1Marks: []
          });
          luuPendingMarksCX5(pendingMarks);
        }
      }
    } catch (ePend) {}
    showCanhBaoCX5("Lỗi mạng khi gửi Sheet tháng — đã lưu vào hàng chờ trên máy", "warning");
  } finally {
    dangDongBoCX5Lock = false;
    if (typeof showLoading === "function") showLoading(false);
    capNhatNutDongBoTrucTiepCX5();
  }

  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();

  if (thatBai === 0 && thanhCong > 0 && !lsc5WarnMsg) {
    showCanhBaoCX5((isXuat ? "Đã gửi lên Sheet tháng" : ("Đồng bộ " + loaiText)) + " thành công (" + thanhCong + " QC)!", "success");
  }
}
window.dongBoTrucTiepCX5 = dongBoTrucTiepCX5;

let dangDongBoLSC5Lock = false;

async function dongBoLSC5XuatCX5() {
  if (!isXuatCX5(loaiCX5) || dangDongBoLSC5Lock) return;
  const targetRows = phienCX5.filter(r => r.lsc5Mark && !r.daDongBoLSC5);
  if (targetRows.length === 0) {
    const daMark = phienCX5.some(r => r.lsc5Mark && r.daDongBoLSC5);
    showCanhBaoCX5(
      daMark ? "Tất cả các lô đã được gửi sang Sheet LSC5!" : "Chưa có lô/bao nào khớp tồn LSC5/CX1 để gửi!",
      "warning"
    );
    return;
  }

  const lsc5Rows = targetRows.filter(r => (r.lsc5Mark.source || "LSC5") !== "CX1");
  const cx1Rows = targetRows.filter(r => r.lsc5Mark.source === "CX1");
  const lsc5Marks = lsc5Rows.map(r => Object.assign({}, r.lsc5Mark, { msp: r.msp || r.lsc5Mark.msp || "" }));
  const cx1Marks = cx1Rows.map(r => Object.assign({}, r.lsc5Mark, { msp: r.msp || r.lsc5Mark.msp || "" }));
  const loaiText = layNhanLoaiCX5(loaiCX5);

  dangDongBoLSC5Lock = true;
  const btnLsc5 = document.getElementById("cx5-btn-dongbo-lsc5");
  if (btnLsc5) { btnLsc5.disabled = true; btnLsc5.innerHTML = '<i class="ti ti-refresh spin"></i> Đang gửi LSC5...'; }
  if (typeof showLoading === "function") showLoading(true);

  let okCount = 0;
  let errCount = 0;
  const failedLsc5Marks = [];
  const failedCx1Marks = [];

  try {
    if (lsc5Marks.length > 0) {
      try {
        const res = await callApiCX5({
          action: "danhDauXuatLSC5",
          payload: { marks: lsc5Marks, dateStr: ngayCX5, loaiText: loaiText }
        });
        if (res && res.success !== false && !res.error) {
          lsc5Rows.forEach(r => {
            r.daDongBoLSC5 = true;
            okCount++;
            const m = r.lsc5Mark;
            xoaBoUngVienKhoiCacheLocalCX5({
              kind: m.type, source: "LSC5", msp: r.msp,
              row: m.row, lotRow: m.lotRow || m.row, bagRow: m.bagRow, bagCol: m.bagCol
            });
          });
        } else {
          errCount += lsc5Rows.length;
          failedLsc5Marks.push(...lsc5Marks);
          if (res && (res.message || res.error)) showCanhBaoCX5(res.message || res.error, "error");
        }
      } catch (eLsc5) {
        errCount += lsc5Rows.length;
        failedLsc5Marks.push(...lsc5Marks);
      }
    }

    if (cx1Marks.length > 0) {
      try {
        const jCx1 = await callApiCX1FromCX5_({
          action: "danhDauXuatCX1",
          payload: { marks: cx1Marks, dateStr: ngayCX5, loaiText: loaiText }
        }, 25000);
        if (jCx1 && jCx1.success !== false && !jCx1.error) {
          cx1Rows.forEach(r => {
            r.daDongBoLSC5 = true;
            okCount++;
            const m = r.lsc5Mark;
            xoaBoUngVienKhoiCacheLocalCX5({
              kind: m.type, source: "CX1", msp: r.msp,
              row: m.row, lotRow: m.lotRow || m.row
            });
          });
        } else {
          errCount += cx1Rows.length;
          failedCx1Marks.push(...cx1Marks);
          if (jCx1 && (jCx1.message || jCx1.error)) showCanhBaoCX5(jCx1.message || jCx1.error, "error");
        }
      } catch (eCx1) {
        errCount += cx1Rows.length;
        failedCx1Marks.push(...cx1Marks);
      }
    }

    if (failedLsc5Marks.length > 0 || failedCx1Marks.length > 0) {
      try {
        const pendingMarks = docPendingMarksCX5();
        pendingMarks.push({
          id: "MARKS_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          dateStr: ngayCX5,
          loaiText: loaiText,
          lsc5Marks: failedLsc5Marks,
          cx1Marks: failedCx1Marks
        });
        luuPendingMarksCX5(pendingMarks);
      } catch (ePend) {}
    }
  } finally {
    dangDongBoLSC5Lock = false;
    if (typeof showLoading === "function") showLoading(false);
    capNhatNutDongBoTrucTiepCX5();
  }

  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  onInputKgCX5();
  if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();

  if (errCount === 0 && okCount > 0) {
    showCanhBaoCX5("Đã gửi sang Sheet LSC5 thành công (" + okCount + " lô)!", "success");
  } else if (errCount > 0) {
    showCanhBaoCX5("Gửi LSC5 bị gián đoạn (" + errCount + " lô đã lưu hàng chờ)", "warning");
  }
}
window.dongBoLSC5XuatCX5 = dongBoLSC5XuatCX5;

function buildLocalTongKgDataCX5(dsQC) {
  if (!dsQC || dsQC.length === 0) {
    tongKgDataCX5 = {};
    tongKetPhienCX5 = [];
    return;
  }
  const oldState = Object.assign({}, tongKgDataCX5);
  tongKgDataCX5 = {};
  const daXuLyQC = new Set();

  dsQC.forEach(function (q) {
    const mspNorm = String(q.msp || "").trim();
    const tenNorm = String(q.ten || "").trim();
    const key = mspNorm + "|" + tenNorm;
    if (daXuLyQC.has(key)) return;
    daXuLyQC.add(key);

    const luotMapLocal = new Map();
    phienCX5.forEach(function (r) {
      if (String(r.msp || "").trim() === mspNorm && String(r.ten || "").trim() === tenNorm) {
        if (!luotMapLocal.has(r.luot)) luotMapLocal.set(r.luot, []);
        luotMapLocal.get(r.luot).push(r);
      }
    });

    const thuTuLocal = Array.from(luotMapLocal.keys());
    const localCandidates = [];
    for (let i = 0; i < thuTuLocal.length; i++) {
      const rows = luotMapLocal.get(thuTuLocal[i]);
      if (rows.length > 0) {
        const rowDaGhepBao = (rows[0] && rows[0].daGhepBao) || 0;
        const rowDaGhepKg = (rows[0] && rows[0].daGhepKg) || 0;
        localCandidates.push({
          lotId: idPhienHienTaiC5 + "_" + thuTuLocal[i],
          bao: rows.length,
          kg: Math.round(rows.reduce(function (s, r) { return s + r.kg; }, 0) * 10) / 10,
          daGhepBao: rowDaGhepBao,
          daGhepKg: rowDaGhepKg,
          rows: rows
        });
      }
    }

    if (localCandidates.length === 0) {
      localCandidates.push({ lotId: null, bao: 0, kg: 0, daGhepBao: 0, daGhepKg: 0, rows: null });
    }

    localCandidates.forEach((lc, idx) => {
      if (lc.bao > 0) {
        const cardKey = key + "|" + idx;
        const existingCard = oldState[cardKey] || Object.values(oldState).find(c => c && c.homNay && c.homNay.lotId === lc.lotId);
        const daGhepBao = (existingCard && existingCard.daGhepBao) ? existingCard.daGhepBao : (lc.daGhepBao || 0);
        const daGhepKg = (existingCard && existingCard.daGhepKg) ? existingCard.daGhepKg : (lc.daGhepKg || 0);
        const tongBao = lc.bao + daGhepBao;
        const tongKg = Math.round((lc.kg + daGhepKg) * 10) / 10;
        tongKgDataCX5[cardKey] = {
          ten: tenNorm,
          msp: mspNorm,
          homNay: {
            row: (existingCard && existingCard.homNay) ? existingCard.homNay.row : null,
            lotId: lc.lotId,
            bao: tongBao,
            kg: tongKg,
            baoGoc: lc.bao,
            kgGoc: lc.kg,
            rows: lc.rows
          },
          cu: (existingCard && existingCard.cu) ? existingCard.cu : [],
          daGhepBao: daGhepBao,
          daGhepKg: daGhepKg
        };
      }
    });
  });
}

function moTongKgCX5(dsQC) {
  // CHUYỂN THẺ TỨC THÌ (0ms Delay): Không chặn UI chờ mạng
  document.getElementById("cx5-form").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "block";

  // Tự động suy luận dsQC nếu chưa truyền vào (ví dụ gọi từ lịch sử)
  if (!dsQC || dsQC.length === 0) {
    const gom = tomTatCX5();
    dsQC = Object.keys(gom)
      .filter(key => gom[key] && (gom[key].bao > 0 || (gom[key].baoDaDongBo || 0) > 0))
      .map(key => ({ msp: gom[key].msp, ten: gom[key].ten }));
    if (dsQC.length === 0) {
      phienCX5.forEach(r => {
        const mspNorm = String(r.msp || "").trim();
        const tenNorm = String(r.ten || "").trim();
        if (!dsQC.some(q => q.msp === mspNorm && q.ten === tenNorm)) {
          dsQC.push({ msp: mspNorm, ten: tenNorm });
        }
      });
    }
  }

  // BƯỚC 1: Xây dựng thẻ pallet cục bộ NGAY LẬP TỨC từ phienCX5 trên RAM (0ms, không phụ thuộc mạng)
  buildLocalTongKgDataCX5(dsQC);

  dangTaiUngVienCX5 = true;
  loiTaiUngVienCX5 = false;
  renderTongKgCX5();

  // BƯỚC 2: Tải danh sách ứng viên ghép pallet ngày cũ ngầm không chặn UI
  if (dsQC && dsQC.length > 0) {
    const phienHienTaiKhiGoi = idPhienHienTaiC5;
    const myUngVienToken = ++tokenUngVienCX5;
    callApiCX5({ action: "layUngVienGhepCX5", payload: { dsQC: dsQC, dateStr: ngayCX5 } }).then(res => {
      if (myUngVienToken !== tokenUngVienCX5 || phienHienTaiKhiGoi !== idPhienHienTaiC5) return;
      dangTaiUngVienCX5 = false;
      if (!res || res.error) {
        loiTaiUngVienCX5 = true;
        renderTongKgCX5();
        return;
      }
      
      const oldState = Object.assign({}, tongKgDataCX5);
      tongKgDataCX5 = {};
      tongKetPhienCX5 = [];
      const daXuLyQC = new Set();
      dsQC.forEach(function (q) {
        const mspNorm = String(q.msp || "").trim();
        const tenNorm = String(q.ten || "").trim();
        const key = mspNorm + "|" + tenNorm;
        if (daXuLyQC.has(key)) return;
        daXuLyQC.add(key);
        const duLieuQC = res[key] || res[q.msp + "|" + q.ten] || { homNay: [], cu: [] };
        
        const homNayList = (duLieuQC.homNay || []).filter(function (c) {
          return c.v !== "X";
        });

        const cu = (duLieuQC.cu || []).filter(function (c) {
          const effBao = c.effBao !== undefined ? c.effBao : c.bao;
          return effBao > 0 && effBao < 10 && c.v !== "X";
        });

        const luotMapLocal = new Map();
        phienCX5.forEach(function (r) {
          if (String(r.msp || "").trim() === mspNorm && String(r.ten || "").trim() === tenNorm) {
            if (!luotMapLocal.has(r.luot)) luotMapLocal.set(r.luot, []);
            luotMapLocal.get(r.luot).push(r);
          }
        });
        
        const anchorCandidates = [];
        
        const thuTuLocal = Array.from(luotMapLocal.keys());
        const localCandidates = [];
        for (let i = 0; i < thuTuLocal.length; i++) {
          const rows = luotMapLocal.get(thuTuLocal[i]);
          if (rows.length > 0) {
            const rowDaGhepBao = (rows[0] && rows[0].daGhepBao) || 0;
            const rowDaGhepKg = (rows[0] && rows[0].daGhepKg) || 0;
            localCandidates.push({
              lotId: idPhienHienTaiC5 + "_" + thuTuLocal[i],
              bao: rows.length,
              kg: Math.round(rows.reduce(function (s, r) { return s + r.kg; }, 0) * 10) / 10,
              daGhepBao: rowDaGhepBao,
              daGhepKg: rowDaGhepKg,
              matched: false,
              rows: rows
            });
          }
        }
        
        // Pass 1: Khớp chính xác (exact match)
        homNayList.forEach(c => {
           const cBao = c.effBao !== undefined ? c.effBao : c.bao;
           const cKg = c.effKg !== undefined ? c.effKg : c.kg;
           
           let matchedRows = null;
           let matchedLotId = null;
           let matchedDaGhepBao = 0;
           let matchedDaGhepKg = 0;

           const lIdx = localCandidates.findIndex(lc => {
             if (lc.matched) return false;
             const khopHieuLuc = (lc.bao + lc.daGhepBao === cBao && Math.abs((lc.kg + lc.daGhepKg) - cKg) <= 0.2);
             const khopGoc = (lc.bao === c.bao && Math.abs(lc.kg - c.kg) <= 0.2);
             const khopScanned = (lc.bao === cBao && Math.abs(lc.kg - cKg) <= 0.2);
             return khopHieuLuc || khopGoc || khopScanned;
           });

           if (lIdx >= 0) {
               localCandidates[lIdx].matched = true;
               matchedLotId = localCandidates[lIdx].lotId;
               matchedRows = localCandidates[lIdx].rows;
               matchedDaGhepBao = localCandidates[lIdx].daGhepBao;
               matchedDaGhepKg = localCandidates[lIdx].daGhepKg;
           }

           const sheetGhepBao = (c.effBao !== undefined && c.bao !== undefined && c.effBao > c.bao) ? (c.effBao - c.bao) : 0;
           const sheetGhepKg = (c.effKg !== undefined && c.kg !== undefined && c.effKg > c.kg) ? Math.round((c.effKg - c.kg) * 10) / 10 : 0;

           anchorCandidates.push({
             row: c.row,
             lotId: matchedLotId,
             bao: cBao,
             kg: cKg,
             baoGoc: c.bao,
             kgGoc: c.kg,
             daGhepBao: Math.max(matchedDaGhepBao, sheetGhepBao),
             daGhepKg: Math.max(matchedDaGhepKg, sheetGhepKg),
             rows: matchedRows
           });
        });

        // Pass 2: Khớp bù (fallback match) cho các pallet đã bị thay đổi số bao/kg (ví dụ: đã ghép)
        anchorCandidates.forEach(anchor => {
           if (!anchor.rows) {
               const lIdx = localCandidates.findIndex(lc => !lc.matched);
               if (lIdx >= 0) {
                   localCandidates[lIdx].matched = true;
                   anchor.lotId = localCandidates[lIdx].lotId;
                   anchor.rows = localCandidates[lIdx].rows;
                   if (!anchor.daGhepBao && localCandidates[lIdx].daGhepBao) {
                     anchor.daGhepBao = localCandidates[lIdx].daGhepBao;
                     anchor.daGhepKg = localCandidates[lIdx].daGhepKg;
                   }
               }
           }
        });

        localCandidates.forEach(lc => {
            if (!lc.matched) {
                anchorCandidates.push({
                  row: null,
                  lotId: lc.lotId,
                  bao: lc.bao + lc.daGhepBao,
                  kg: Math.round((lc.kg + lc.daGhepKg) * 10) / 10,
                  baoGoc: lc.bao,
                  kgGoc: lc.kg,
                  daGhepBao: lc.daGhepBao,
                  daGhepKg: lc.daGhepKg,
                  rows: lc.rows
                });
            }
        });

        if (anchorCandidates.length === 0) {
           anchorCandidates.push({ row: null, lotId: null, bao: 0, kg: 0, daGhepBao: 0, daGhepKg: 0, rows: null });
        }

        anchorCandidates.forEach((anchor, idx) => {
          if (anchor.bao > 0 || cu.length > 0) {
            const cardKey = key + "|" + idx;
            
            // Ưu tiên 1: Khớp existingCard theo lotId chính xác
            let existingCard = null;
            if (anchor.lotId) {
              const kByLot = Object.keys(oldState).find(k => oldState[k] && oldState[k].homNay && oldState[k].homNay.lotId === anchor.lotId);
              if (kByLot) {
                existingCard = oldState[kByLot];
                delete oldState[kByLot];
              }
            }
            // Ưu tiên 2: Khớp theo cardKey
            if (!existingCard && oldState[cardKey]) {
              existingCard = oldState[cardKey];
              delete oldState[cardKey];
            }
            // Ưu tiên 3: Khớp theo cùng quy cách
            if (!existingCard) {
              const foundKey = Object.keys(oldState).find(k => k.startsWith(key + "|") && oldState[k]);
              if (foundKey) {
                existingCard = oldState[foundKey];
                delete oldState[foundKey];
              }
            }

            const rowDaGhepBao = (anchor.rows && anchor.rows[0] && anchor.rows[0].daGhepBao) || 0;
            const rowDaGhepKg = (anchor.rows && anchor.rows[0] && anchor.rows[0].daGhepKg) || 0;
            const daGhepBao = Math.max(
              anchor.daGhepBao || 0,
              existingCard ? (existingCard.daGhepBao || 0) : 0,
              rowDaGhepBao
            );
            const daGhepKg = Math.max(
              anchor.daGhepKg || 0,
              existingCard ? (existingCard.daGhepKg || 0) : 0,
              rowDaGhepKg
            );

            tongKgDataCX5[cardKey] = {
              ten: tenNorm,
              msp: mspNorm,
              homNay: anchor,
              cu: cu.map(function (c) {
                let isChecked = false;
                if (existingCard && existingCard.cu) {
                    const oldCu = existingCard.cu.find(oc => oc.row === c.row);
                    if (oldCu) isChecked = oldCu.checked;
                }
                return {
                  row: c.row, ngay: c.ngay,
                  bao: c.effBao !== undefined ? c.effBao : c.bao,
                  kg: c.effKg !== undefined ? c.effKg : c.kg,
                  checked: isChecked
                };
              }),
              daGhepBao: daGhepBao,
              daGhepKg: daGhepKg
            };
          }
        });
      });

      renderTongKgCX5();
      luuPhienDoDangCX5();
    }).catch(() => {
      if (myUngVienToken !== tokenUngVienCX5 || phienHienTaiKhiGoi !== idPhienHienTaiC5) return;
      dangTaiUngVienCX5 = false;
      loiTaiUngVienCX5 = true;
      renderTongKgCX5();
    });
  } else {
    dangTaiUngVienCX5 = false;
    renderTongKgCX5();
  }
}

function renderTongKgCX5() {
  const container = document.getElementById("cx5-tongkg-list");
  const keys = Object.keys(tongKgDataCX5);

  if (keys.length === 0) {
    container.innerHTML = '<div style="text-align:center;color:var(--cream-soft);padding:16px 0">Phiên này chưa có quy cách nào được quét</div>';
    renderTongKetPhienTongKgCX5();
    return;
  }

  let bannerHtml = "";
  if (dangTaiUngVienCX5) {
    bannerHtml = '<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--primary-soft);border-radius:8px;color:var(--primary-text);font-size:13px;margin-bottom:12px;"><i class="ti ti-loader spin"></i> Đang tìm ứng viên ngày cũ từ Sheet...</div>';
  } else if (loiTaiUngVienCX5) {
    bannerHtml = '<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--danger-soft);border-radius:8px;color:var(--danger);font-size:13px;margin-bottom:12px;line-height:1.4;"><i class="ti ti-cloud-off" style="font-size:18px"></i> Lỗi kết nối máy chủ: 4G bị chặn hoặc đang ngoại tuyến. (Vuốt tắt app mở lại hoặc dùng Wi-Fi)</div>';
  }

  const html = keys.map(function (key) {
    const d = tongKgDataCX5[key];
    const b64Key = btoa(encodeURIComponent(key));
    let tongBao = d.homNay.bao, tongKg = d.homNay.kg;
    if (d.cu) {
      d.cu.forEach(function (c) {
        if (c.checked) {
          tongBao += c.effBao !== undefined ? c.effBao : c.bao;
          tongKg += c.effKg !== undefined ? c.effKg : c.kg;
        }
      });
    }

    const dsCu = (d.cu && d.cu.length > 0) ? d.cu.map(function (c, idx) {
      const daChonOKhoiKhac = dangDuocChonODauKhacCX5(c.row, key);
      const disabled = daChonOKhoiKhac ? " disabled" : "";
      const lopMo = daChonOKhoiKhac ? " cx5-tk-row-disabled" : "";
      const hienBao = c.effBao !== undefined ? c.effBao : c.bao;
      const hienKg = c.effKg !== undefined ? c.effKg : c.kg;
      const parts = c.ngay.split('-');
      const ngayHienThi = parts.length === 3 ? parts[2] + '-' + parts[1] : c.ngay;
      return '<div class="cx5-tk-row" style="display:flex;align-items:center;gap:8px;padding:6px 0">' +
        '<input type="checkbox" ' + (c.checked ? "checked" : "") + disabled + ' onchange="toggleGhepCX5ByB64(\'' + b64Key + '\',' + idx + ')">' +
        '<span class="' + lopMo + '" style="flex:1;font-size:13px">' + ngayHienThi + ': ' +
        '<span class="cx5-tk-kg-chip" onclick="xemNguonGocCX5(' + c.row + ')">' + hienKg.toFixed(1) + '(' + hienBao + ')</span>' +
        (daChonOKhoiKhac ? ' (đã chọn)' : '') + '</span>' +
        '<button type="button" class="cx5-tk-xoa"' + disabled + ' title="Ẩn vĩnh viễn" aria-label="Ẩn" onclick="xoaUngVienGhepCX5ByB64(\'' + b64Key + '\',' + idx + ')"><i class="ti ti-x"></i></button>' +
        '</div>';
    }).join("") : "";

    let bagInfoText = "";
    if (d.homNay.rows) {
      const len = d.homNay.rows.length;
      if (len === 1) bagInfoText = d.homNay.rows[0].kg.toFixed(1);
      else if (len === 2) bagInfoText = d.homNay.rows[0].kg.toFixed(1) + "-" + d.homNay.rows[1].kg.toFixed(1);
      else if (len === 3 || len === 4) bagInfoText = d.homNay.rows[0].kg.toFixed(1) + "-" + d.homNay.rows[2].kg.toFixed(1);
      else if (len === 5 || len === 6) bagInfoText = d.homNay.rows[0].kg.toFixed(1) + "-" + d.homNay.rows[3].kg.toFixed(1);
      else if (len === 7 || len === 8) bagInfoText = d.homNay.rows[0].kg.toFixed(1) + "-" + d.homNay.rows[4].kg.toFixed(1);
      else if (len >= 9) bagInfoText = d.homNay.rows[0].kg.toFixed(1) + "-" + d.homNay.rows[5].kg.toFixed(1);
    }

    const isDuPallet = d.homNay.bao >= 10;
    const tagHtml = isDuPallet 
      ? '<span style="font-size:11px;padding:2px 6px;border-radius:4px;background:rgba(34,197,94,0.15);color:var(--success);font-weight:600"><i class="ti ti-check"></i> Đủ 10 bao</span>'
      : '<span style="font-size:11px;padding:2px 6px;border-radius:4px;background:rgba(234,179,8,0.15);color:var(--brass);font-weight:600"><i class="ti ti-layers-intersect"></i> Cần ghép</span>';

    return '<div class="cx5-dc-card" style="margin-bottom:12px;background:var(--card-raised);border:1px solid var(--line);border-radius:12px;padding:12px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">' +
        '<div>' +
          '<div style="font-weight:600;color:var(--text-main);font-size:15px;display:flex;align-items:center;gap:6px;">' +
            '<i class="ti ti-box" style="color:var(--accent-2);font-size:17px"></i>' +
            '<span>' + escHtmlCX5(d.ten) + '</span>' +
            tagHtml +
          '</div>' +
          (bagInfoText ? '<div style="font-size:12px;color:var(--accent-2);margin-top:2px;">KG: ' + bagInfoText + '</div>' : '') +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-weight:700;color:var(--brass);font-size:15px;">' + d.homNay.kg.toFixed(1) + ' kg</div>' +
          '<div style="font-size:12px;color:var(--steel);font-weight:600;">' + d.homNay.bao + ' bao</div>' +
        '</div>' +
      '</div>' +
      (dsCu ? (
        '<div style="border-top:1px dashed var(--line-soft);padding-top:8px;margin-top:6px;">' +
          '<div style="font-size:12px;color:var(--cream-soft);margin-bottom:4px;font-weight:600;"><i class="ti ti-history"></i> Ghép với:</div>' +
          dsCu +
          '<div style="margin-top:8px;text-align:right;font-size:14px;border-top:1px solid var(--line-soft);padding-top:6px;">' +
            'Tổng: <b style="color:var(--brass);font-size:15px;">' + tongKg.toFixed(1) + ' (' + tongBao + ')</b>' +
          '</div>' +
        '</div>'
      ) : (
        dangTaiUngVienCX5 ? (
          '<div style="border-top:1px dashed var(--line-soft);padding-top:6px;margin-top:6px;font-size:12px;color:var(--cream-soft);font-style:italic;">' +
            '<i class="ti ti-loader spin"></i> Đang tìm ngày cũ từ Sheet...' +
          '</div>'
        ) : (
          '<div style="border-top:1px dashed var(--line-soft);padding-top:6px;margin-top:6px;font-size:12px;color:var(--cream-soft);font-style:italic;">' +
            (isDuPallet ? '✓ Đủ 10 bao' : 'Không có ngày cũ') +
          '</div>'
        )
      )) +
    '</div>';
  }).join("");

  container.innerHTML = bannerHtml + html;
  renderTongKetPhienTongKgCX5();
}
window.renderTongKgCX5 = renderTongKgCX5;

function dangDuocChonODauKhacCX5(row, keyHienTai) {
  return Object.keys(tongKgDataCX5).some(function (key) {
    return key !== keyHienTai && tongKgDataCX5[key].cu && tongKgDataCX5[key].cu.some(function (c) { return c.row === row && c.checked; });
  });
}

function renderTongKetPhienTongKgCX5() {
  const tbody = document.getElementById("cx5-tbody-tongkg-phien");
  if (!tbody) return;

  const danhSach = [];

  // 1) Hiển thị tách biệt từng LƯỢT nhập (khớp từng dòng với Bảng chi tiết)
  const luotMap = new Map();
  const thuTuLuot = [];
  phienCX5.forEach(r => {
    if (!luotMap.has(r.luot)) { luotMap.set(r.luot, []); thuTuLuot.push(r.luot); }
    luotMap.get(r.luot).push(r);
  });

  const appliedCards = new Set(); // Lưu vết để mỗi thẻ chỉ gắn 1 lượt

  thuTuLuot.slice().reverse().forEach(function (lid) {
    const rows = luotMap.get(lid);
    const first = rows[0];

    let bao = rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    let kg = rows.reduce((s, r) => s + r.kg, 0);
    let trangThaiHtml = '<i class="ti ti-minus" style="color:var(--cream-soft);font-size:18px" title="Chưa ghép"></i>';

    const expectedLotId = (typeof idPhienHienTaiC5 !== 'undefined' && idPhienHienTaiC5 ? idPhienHienTaiC5 : '') + '_' + lid;

    // Ưu tiên 1: Khớp chính xác theo lotId của lượt
    let cardKey = Object.keys(tongKgDataCX5).find(function (k) {
      const c = tongKgDataCX5[k];
      return c && c.homNay && c.homNay.lotId === expectedLotId && !appliedCards.has(k);
    });

    // Ưu tiên 2: Khớp theo tên quy cách, số bao và số kg gốc (trước ghép)
    if (!cardKey) {
      cardKey = Object.keys(tongKgDataCX5).find(function (k) {
        const c = tongKgDataCX5[k];
        if (!c || !c.homNay || appliedCards.has(k)) return false;
        const kBao = c.homNay.baoGoc !== undefined ? c.homNay.baoGoc : (c.homNay.bao - (c.daGhepBao || 0));
        const kKg = c.homNay.kgGoc !== undefined ? c.homNay.kgGoc : (c.homNay.kg - (c.daGhepKg || 0));
        return c.ten === first.ten && kBao === bao && Math.abs(kKg - kg) < 0.2;
      });
    }

    // Ưu tiên 3: Khớp theo tên quy cách chưa được gán
    if (!cardKey) {
      cardKey = Object.keys(tongKgDataCX5).find(function (k) {
        const c = tongKgDataCX5[k];
        return c && c.ten === first.ten && !appliedCards.has(k);
      });
    }

    let extraBao = (first && first.daGhepBao) || 0;
    let extraKg = (first && first.daGhepKg) || 0;

    if (cardKey && tongKgDataCX5[cardKey]) {
      appliedCards.add(cardKey); // Luôn đánh dấu thẻ này đã gán cho lượt này
      const card = tongKgDataCX5[cardKey];
      const chosen = (card.cu || []).filter(function (c) { return c.checked; });
      if (chosen.length > 0) {
        extraBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
        extraKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
      } else if (card.daGhepBao) {
        extraBao = Math.max(extraBao, card.daGhepBao);
        extraKg = Math.max(extraKg, card.daGhepKg);
      } else if (card.homNay && card.homNay.bao > bao) {
        extraBao = Math.max(extraBao, card.homNay.bao - bao);
        extraKg = Math.max(extraKg, Math.round((card.homNay.kg - kg) * 10) / 10);
      }
    }

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--accent-2);font-size:18px" title="Đã ghép"></i>';
    } else if (bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    } else if (first.daDongBo || first.daDongBoLSC5) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="Đã đồng bộ"></i>';
    }

    let bagInfo = "";
    if (rows.length >= 1) {
      bagInfo = rows[0].kg.toFixed(1);
      if (rows.length >= 6) {
        bagInfo += "-" + rows[5].kg.toFixed(1);
      }
    }

    danhSach.push({
      ten: first.ten,
      bao: bao,
      kg: Math.round(kg * 10) / 10,
      trangThaiHtml: trangThaiHtml,
      bagInfo: bagInfo
    });
  });

  // 2) Các thẻ pallet còn lại trong tongKgDataCX5 chưa được gán vào lượt nào (ví dụ tải từ Google Sheet hoặc pallet dư)
  Object.keys(tongKgDataCX5).forEach(function (cardKey) {
    if (appliedCards.has(cardKey)) return;
    appliedCards.add(cardKey);
    const card = tongKgDataCX5[cardKey];
    if (!card) return;
    const homNay = card.homNay || { bao: 0, kg: 0 };
    const daGhep = card.daGhepBao || 0;
    const daGhepK = card.daGhepKg || 0;
    let bao = homNay.baoGoc !== undefined ? homNay.baoGoc : (homNay.bao - daGhep);
    let kg = homNay.kgGoc !== undefined ? homNay.kgGoc : (homNay.kg - daGhepK);
    if (bao <= 0 && homNay.bao > 0) { bao = homNay.bao; kg = homNay.kg; }
    if (bao === 0 && (!card.cu || card.cu.length === 0)) return;

    let trangThaiHtml = '<i class="ti ti-minus" style="color:var(--cream-soft);font-size:18px" title="Chưa ghép"></i>';
    const chosen = (card.cu || []).filter(function (c) { return c.checked; });
    let extraBao = 0, extraKg = 0;
    if (chosen.length > 0) {
      extraBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
      extraKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
    } else if (daGhep > 0) {
      extraBao = daGhep;
      extraKg = daGhepK;
    }

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--accent-2);font-size:18px" title="Đã ghép"></i>';
    } else if (bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    }

    let bagInfo = "";
    if (homNay.rows && homNay.rows.length >= 1) {
      bagInfo = homNay.rows[0].kg.toFixed(1);
      if (homNay.rows.length >= 6) {
        bagInfo += "-" + homNay.rows[5].kg.toFixed(1);
      }
    }

    danhSach.push({
      ten: card.ten,
      bao: bao,
      kg: Math.round(kg * 10) / 10,
      trangThaiHtml: trangThaiHtml,
      bagInfo: bagInfo
    });
  });

  const tfoot = document.getElementById("cx5-tfoot-tongkg-phien");
  if (danhSach.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--row-muted);font-style:italic">Chưa có dữ liệu</td></tr>';
    if (tfoot) tfoot.innerHTML = '';
    return;
  }

  let sumBao = 0;
  let sumKg = 0;
  tbody.innerHTML = danhSach.map(function (item) {
    sumBao += Number(item.bao) || 0;
    sumKg += Number(item.kg) || 0;
    let tenHtml = escHtmlCX5(item.ten);
    if (item.bagInfo) {
      tenHtml += '<br><span style="font-size:11px;color:var(--row-muted)">' + item.bagInfo + '</span>';
    }
    return "<tr>" +
      "<td>" + tenHtml + "</td>" +
      '<td style="text-align:center;">' + item.bao + "</td>" +
      '<td style="text-align:right;">' + item.kg.toFixed(1) + "</td>" +
      '<td style="text-align:center;">' + item.trangThaiHtml + "</td>" +
      "</tr>";
  }).join("");

  if (tfoot) {
    tfoot.innerHTML = '<tr>' +
      '<td style="font-weight:700;">TỔNG</td>' +
      '<td style="text-align:center;font-weight:800;font-family:var(--font-mono);">' + sumBao + '</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + sumKg.toFixed(1) + '</td>' +
      '<td></td>' +
      '</tr>';
  }

  const btnGhep = document.getElementById("cx5-btn-ghep");
  if (btnGhep) {
    btnGhep.classList.toggle("is-pending", danhSach.length > 0);
  }
}

function toggleGhepCX5(key, idx) {
  const d = tongKgDataCX5[key];
  if (!d || !d.cu[idx]) return;
  d.cu[idx].checked = !d.cu[idx].checked;
  renderTongKgCX5();
  luuPhienDoDangCX5();
}
window.toggleGhepCX5 = toggleGhepCX5;

function xoaUngVienGhepCX5(key, idx) {
  const d = tongKgDataCX5[key];
  const candidate = d && d.cu[idx];
  if (!candidate) return;

  moXacNhanCX5("Ẩn ứng viên ghép pallet này khỏi danh sách? Muốn khôi phục phải sửa lại từ sheet gốc.", () => {
    // Optimistic UI update: Ẩn ngay lập tức trên UI
    Object.keys(tongKgDataCX5).forEach(function (keyKhoi) {
      tongKgDataCX5[keyKhoi].cu = tongKgDataCX5[keyKhoi].cu.filter(function (c) { return c.row !== candidate.row; });
    });
    renderTongKgCX5();
    luuPhienDoDangCX5();

    // Chạy ngầm API xóa để không block UI 5s
    callApiCX5({ action: "xoaUngVienGhepCX5", payload: { row: candidate.row } }).then(r => {
      if (!r.success) {
        showCanhBaoCX5("Lỗi khi ẩn: " + (r.message || "không rõ nguyên nhân"));
      }
    }).catch(e => {
      showCanhBaoCX5("Mất mạng khi ẩn – thử lại: " + e.message);
    });
  }, "Ẩn ứng viên");
}
window.xoaUngVienGhepCX5 = xoaUngVienGhepCX5;

function toggleGhepCX5ByB64(b64Key, idx) {
  try {
    const key = decodeURIComponent(atob(b64Key));
    toggleGhepCX5(key, idx);
  } catch (e) {
    console.error("Lỗi toggleGhepCX5ByB64:", e);
  }
}
window.toggleGhepCX5ByB64 = toggleGhepCX5ByB64;

function xoaUngVienGhepCX5ByB64(b64Key, idx) {
  try {
    const key = decodeURIComponent(atob(b64Key));
    xoaUngVienGhepCX5(key, idx);
  } catch (e) {
    console.error("Lỗi xoaUngVienGhepCX5ByB64:", e);
  }
}
window.xoaUngVienGhepCX5ByB64 = xoaUngVienGhepCX5ByB64;

let dangDongBoGhepCX5Lock = false;

async function dongBoGhepCX5() {
  if (dangDongBoGhepCX5Lock) return;

  const groups = [];
  Object.keys(tongKgDataCX5).forEach(function (key) {
    const d = tongKgDataCX5[key];
    const chosen = d.cu.filter(function (c) { return c.checked; });
    if (chosen.length === 0) return;

    let tongBao = d.homNay ? d.homNay.bao : 0;
    let tongKg = d.homNay ? d.homNay.kg : 0;
    chosen.forEach(function (c) { tongBao += c.bao; tongKg += c.kg; });

    groups.push({
      key: key,
      rowNeo: d.homNay ? d.homNay.row : null,
      lotIdNeo: d.homNay ? d.homNay.lotId : null,
      baoNeo: d.homNay ? d.homNay.bao : 0,
      kgNeo: d.homNay ? d.homNay.kg : 0,
      tongBao: tongBao,
      tongKg: Math.round(tongKg * 100) / 100,
      cuList: chosen.map(function (c) { return { row: c.row, bao: c.bao, kg: c.kg }; })
    });
  });

  // Gom sessionEntries CHƯA ĐỒNG BỘ LSC5 của phiên hiện tại
  const chuaDongBoLSC5Rows = phienCX5.filter(r => !r.daDongBoLSC5);
  const sessionMap = new Map();
  chuaDongBoLSC5Rows.forEach(r => {
    const key = keyQCX5(r.msp, r.ten);
    if (!sessionMap.has(key)) sessionMap.set(key, { msp: r.msp, ten: r.ten, lotMap: new Map(), lotOrder: [] });
    const entry = sessionMap.get(key);
    if (!entry.lotMap.has(r.luot)) { entry.lotMap.set(r.luot, []); entry.lotOrder.push(r.luot); }
    entry.lotMap.get(r.luot).push(r.kg);
  });

  const sessionEntries = Array.from(sessionMap.values()).map(e => ({
    dateStr: ngayCX5,
    msp: e.msp,
    ten: e.ten,
    lots: e.lotOrder.map(lid => ({ lotId: idPhienHienTaiC5 + "_" + lid, kgList: e.lotMap.get(lid) }))
  }));

  if (groups.length === 0 && sessionEntries.length === 0) {
    showCanhBaoCX5("Dữ liệu phiên và các chọn ghép đã được đồng bộ trước đó!");
    return;
  }

  dangDongBoGhepCX5Lock = true;
  const btn = document.getElementById("cx5-btn-ghep");
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-refresh spin"></i> Đang đồng bộ LSC5...'; }
  showLoading(true);

  try {
    const payloadGroups = groups.map(function (g) {
      return { key: g.key, rowNeo: g.rowNeo, lotIdNeo: g.lotIdNeo, baoNeo: g.baoNeo, kgNeo: g.kgNeo, tongBao: g.tongBao, tongKg: g.tongKg, cuList: g.cuList };
    });
    const r = await callApiCX5({
      action: "ghiGhepCX5",
      payload: { dateStr: ngayCX5, groups: payloadGroups, sessionEntries: sessionEntries }
    });
    showLoading(false);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-refresh"></i> Đồng bộ Bảng Tổng kết'; }
    if (!r.success) { showCanhBaoCX5("Lỗi đồng bộ LSC5: " + (r.message || "không rõ nguyên nhân")); return; }

    // Đánh dấu các dòng phienCX5 đã đồng bộ LSC5 thành công
    chuaDongBoLSC5Rows.forEach(r => { r.daDongBoLSC5 = true; });

    groups.forEach(function (g) {
      const d = tongKgDataCX5[g.key];
      if (!d || !d.homNay) return;
      
      const extraBaoMoi = g.tongBao - (d.homNay.baoGoc || (d.homNay.bao - (d.daGhepBao || 0)));
      const extraKgMoi = Math.round((g.tongKg - (d.homNay.kgGoc || (d.homNay.kg - (d.daGhepKg || 0)))) * 10) / 10;

      d.daGhepBao = Math.max(d.daGhepBao || 0, extraBaoMoi, g.tongBao - d.homNay.bao);
      d.daGhepKg = Math.max(d.daGhepKg || 0, extraKgMoi, Math.round((g.tongKg - d.homNay.kg) * 10) / 10);

      d.homNay.bao = g.tongBao;
      d.homNay.kg = g.tongKg;

      // Lưu vết trực tiếp vào phienCX5 để bất cứ khi nào render lại cũng không bị mất
      const targetLotId = d.homNay.lotId;
      phienCX5.forEach(function (r) {
        const rLotId = idPhienHienTaiC5 + "_" + r.luot;
        if (targetLotId && rLotId === targetLotId) {
          r.daGhepBao = d.daGhepBao;
          r.daGhepKg = d.daGhepKg;
          r.tongBaoGhep = g.tongBao;
          r.tongKgGhep = g.tongKg;
          r.daDongBoLSC5 = true;
        }
      });
      if (d.homNay.rows && Array.isArray(d.homNay.rows)) {
        d.homNay.rows.forEach(function (r) {
          r.daGhepBao = d.daGhepBao;
          r.daGhepKg = d.daGhepKg;
          r.tongBaoGhep = g.tongBao;
          r.tongKgGhep = g.tongKg;
          r.daDongBoLSC5 = true;
        });
      }

      const rowsDaGhep = g.cuList.map(function (c) { return c.row; });
      Object.keys(tongKgDataCX5).forEach(function (k) {
        if (tongKgDataCX5[k].cu) {
          tongKgDataCX5[k].cu = tongKgDataCX5[k].cu.filter(function (c) { return rowsDaGhep.indexOf(c.row) === -1; });
        }
      });

      const phien = tongKetPhienCX5.find(function (x) { return x.row === d.homNay.row; });
      if (phien) { phien.bao = g.tongBao; phien.kg = g.tongKg; }
    });

    showCanhBaoCX5("Đồng bộ LSC5 thành công!", "success");
    renderTongKgCX5();
    luuPhienDoDangCX5();
  } catch (e) {
    showLoading(false);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-refresh"></i> Đồng bộ Bảng Tổng kết'; }
    const msgLow = String(e && e.message || "").toLowerCase();
    if (msgLow.includes("timeout") || msgLow.includes("mạng") || msgLow.includes("chậm")) {
      showCanhBaoCX5("Mạng chậm hoặc gián đoạn khi đồng bộ LSC5. Vui lòng kiểm tra kết nối rồi bấm Đồng bộ lại.", "warning");
    } else {
      showCanhBaoCX5("Lỗi mạng khi ghép LSC5: " + (e && e.message || e), "error");
    }
  } finally {
    dangDongBoGhepCX5Lock = false;
  }
}
window.dongBoGhepCX5 = dongBoGhepCX5;

function quayLaiDoiChieuCX5() {
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "block";
}
window.quayLaiDoiChieuCX5 = quayLaiDoiChieuCX5;

function boQuaTongKgCX5() {
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-form").style.display = "block";
  if (typeof diToiTab === "function") diToiTab("trangChu");
}
window.boQuaTongKgCX5 = boQuaTongKgCX5;

// Bấm vào số kg của 1 dòng "ngày cũ" -> xổ chi tiết theo từng dòng nguồn gốc
// (chính dòng đó + mọi dòng trong cột W, đã làm phẳng sẵn ở phía server).
async function xemNguonGocCX5(row) {
  showLoading(true);
  let res;
  try {
    res = await callApiCX5({ action: "layChiTietNguonGocCX5", payload: { row: row } });
  } catch (e) {
    showLoading(false);
    showCanhBaoCX5("Lỗi tải chi tiết nguồn gốc: " + e.message);
    return;
  }
  showLoading(false);
  if (res.error) { showCanhBaoCX5("Lỗi: " + res.error); return; }

  const nd = document.getElementById("cx5-ng-noidung");
  nd.innerHTML = (res.nguon || []).map(function (n) {
    const tongDong = n.kgList.reduce(function (s, v) { return s + v; }, 0);
    return '<div style="margin-bottom:10px">' +
      '<div style="font-size:12px;font-weight:600;color:var(--cream-soft)">Ngày ' + escHtmlCX5(n.ngay) + ' (dòng gốc) — ' + n.kgList.length + ' bao, ' + (Math.round(tongDong * 100) / 100) + 'kg</div>' +
      '<div style="margin-top:4px">' + (n.kgList.map(function (v) { return escHtmlCX5(v); }).join(" · ") || "—") + '</div>' +
      '</div>';
  }).join("") || '<div style="color:var(--cream-soft)">Không có dữ liệu</div>';

  document.getElementById("cx5-overlay-nguongoc").classList.add("show");
}
window.xemNguonGocCX5 = xemNguonGocCX5;

function dongNguonGocCX5() {
  document.getElementById("cx5-overlay-nguongoc").classList.remove("show");
}
window.dongNguonGocCX5 = dongNguonGocCX5;

function danhDauDaDongBoCX5TuPending_(succeededPayloads, markLsc5Sessions) {
  const payloadList = Array.isArray(succeededPayloads) ? succeededPayloads : [];
  const lsc5Ids = new Set(Array.isArray(markLsc5Sessions) ? markLsc5Sessions : []);
  if (payloadList.length === 0 && lsc5Ids.size === 0) return;

  const matchRowWithPayload = (row, p, sessionNgay, sessionId) => {
    if (p.idPhien && sessionId && p.idPhien !== sessionId) return false;
    if (p.dateStr && sessionNgay && p.dateStr !== sessionNgay) return false;
    if (Array.isArray(p.seqList) && p.seqList.length > 0) {
      return p.seqList.indexOf(row.seq) !== -1;
    }
    const rowKey = keyQCX5(row.msp, row.ten);
    if (p.key && (rowKey === p.key || (rowKey + "|" + (row.vung || "NORMAL")) === p.key)) return true;
    return String(row.msp || "").trim() === String(p.msp || "").trim() && String(row.ten || "").trim() === String(p.ten || "").trim();
  };

  let changedActive = false;
  phienCX5.forEach(row => {
    if (!row.daDongBo && payloadList.some(p => matchRowWithPayload(row, p, ngayCX5, idPhienHienTaiC5))) {
      row.daDongBo = true;
      changedActive = true;
    }
    if (!row.daDongBoLSC5 && idPhienHienTaiC5 && lsc5Ids.has(idPhienHienTaiC5)) {
      row.daDongBoLSC5 = true;
      changedActive = true;
    }
  });

  if (changedActive) {
    luuPhienDoDangCX5();
    renderBangChiTietCX5();
    renderBangTongHopCX5();
    renderDoiChieuCX5();
    capNhatNutDongBoTrucTiepCX5();
  }

  // Cập nhật ngược vào các phiên đã lưu trong lịch sử CX5
  try {
    const ls = docLichSuCX5();
    let changedLs = false;
    ls.forEach(s => {
      if (!s || !Array.isArray(s.phienCX5)) return;
      s.phienCX5.forEach(row => {
        if (!row.daDongBo && payloadList.some(p => matchRowWithPayload(row, p, s.ngay, s.idPhien))) {
          row.daDongBo = true;
          changedLs = true;
        }
        if (!row.daDongBoLSC5 && s.idPhien && lsc5Ids.has(s.idPhien)) {
          row.daDongBoLSC5 = true;
          changedLs = true;
        }
      });
    });
    if (changedLs) {
      luuLichSuCX5(ls);
      renderLichSuCX5();
    }
  } catch (e) {}
}

let dangDongBoOfflineCX5Lock = false;

async function dongBoOfflineCX5() {
  if (dangDongBoOfflineCX5Lock) return { thanhCong: 0, thatBai: 0 };
  dangDongBoOfflineCX5Lock = true;
  let thanhCong = 0;
  let thatBai = 0;
  try {
    const pending = docPendingCX5();
    const pendingMarks = docPendingMarksCX5();
    if ((!pending || pending.length === 0) && (!pendingMarks || pendingMarks.length === 0)) {
      return { thanhCong: 0, thatBai: 0 };
    }
    
    const thanhCongIds = new Set();
    const succeededPayloads = [];
    for (const payload of (pending || [])) {
      try {
        const payloadGui = Object.assign({}, payload, { loai: chuanHoaLoaiCX5_(payload.loai) });
        const fixedReqId = payload.requestId || payload.id || ("cx5_off_" + payload.dateStr + "_" + payload.msp + "_" + payload.bao);
        const r = await callApiCX5({ action: "submitEntryX5", requestId: fixedReqId, payload: payloadGui });
        if (r && r.success) {
          thanhCong++;
          const itemId = payload.id || (payload.dateStr + "_" + payload.msp + "_" + (payload.ten || ""));
          thanhCongIds.add(itemId);
          succeededPayloads.push(payload);
        } else {
          thatBai++;
        }
      } catch (e) {
        thatBai++;
      }
    }
    
    if (thanhCongIds.size > 0) {
      const pendingMoiNhat = docPendingCX5();
      const conLai = pendingMoiNhat.filter(p => {
        const pId = p.id || (p.dateStr + "_" + p.msp + "_" + (p.ten || ""));
        return !thanhCongIds.has(pId);
      });
      luuPendingCX5(conLai);
    }

    // Đồng bộ bù các đánh dấu LSC5 / CX1 và các lô NHAP_TRA LSC5 bị lưu hàng chờ khi mất mạng
    const doneLsc5Sessions = [];
    if (pendingMarks && pendingMarks.length > 0) {
      const doneMarkIds = new Set();
      for (const mk of pendingMarks) {
        try {
          let ok = true;
          const fixedMarkReqId = mk.requestId || mk.id || ("cx5_mk_" + Date.now());
          if (mk.lsc5SessionEntries && mk.lsc5SessionEntries.length > 0) {
            const rGhep = await callApiCX5({
              action: "ghiGhepCX5",
              requestId: fixedMarkReqId + "_ghep",
              payload: { dateStr: mk.dateStr, sessionEntries: mk.lsc5SessionEntries, groups: [] }
            });
            if (!rGhep || rGhep.success === false) ok = false;
            else if (mk.idPhien) doneLsc5Sessions.push(mk.idPhien);
          }
          if (mk.lsc5Marks && mk.lsc5Marks.length > 0) {
            const rLsc = await callApiCX5({
              action: "danhDauXuatLSC5",
              requestId: fixedMarkReqId + "_lsc5",
              payload: { marks: mk.lsc5Marks, dateStr: mk.dateStr, loaiText: mk.loaiText }
            });
            if (!rLsc || rLsc.success === false) ok = false;
          }
          if (mk.cx1Marks && mk.cx1Marks.length > 0) {
            const rCx1 = await callApiCX1FromCX5_({
              action: "danhDauXuatCX1",
              requestId: fixedMarkReqId + "_cx1",
              payload: { marks: mk.cx1Marks, dateStr: mk.dateStr, loaiText: mk.loaiText }
            }, 25000).catch(() => null);
            if (!rCx1 || rCx1.success === false) ok = false;
          }
          if (ok && mk.id) doneMarkIds.add(mk.id);
        } catch (eMk) {}
      }
      if (doneMarkIds.size > 0) {
        const curMarks = docPendingMarksCX5();
        luuPendingMarksCX5(curMarks.filter(m => !doneMarkIds.has(m.id)));
      }
    }

    if (succeededPayloads.length > 0 || doneLsc5Sessions.length > 0) {
      danhDauDaDongBoCX5TuPending_(succeededPayloads, doneLsc5Sessions);
    }
  } finally {
    dangDongBoOfflineCX5Lock = false;
  }
  if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
  return { thanhCong, thatBai };
}
window.dongBoOfflineCX5 = dongBoOfflineCX5;

async function guiLaiPendingCX5() {
  return await dongBoOfflineCX5();
}
window.guiLaiPendingCX5 = guiLaiPendingCX5;
// Đồng bộ offline CX5 được điều phối duy nhất qua app.js (dongBoTatCaOfflineApp) để tránh chạy đúp.

function xuatExcelLichSuCX5(idPhien) {
  const list = docLichSuCX5();
  const safeExcel = (window.ScannerCore && typeof window.ScannerCore.anToanCongThucExcel === "function")
    ? window.ScannerCore.anToanCongThucExcel
    : (v => v);
  let exportData = [];
  let dateStr = "";

  if (idPhien) {
    const entry = list.find(s => s.idPhien === idPhien || s.id === idPhien);
    const dataList = entry ? entry.phienCX5 : ((idPhien === idPhienHienTaiC5 && Array.isArray(phienCX5)) ? phienCX5 : []);
    if (!dataList || dataList.length === 0) {
      if (typeof showCanhBaoCX5 === "function") showCanhBaoCX5("Chưa có dữ liệu Chỉ X5 để xuất Excel!", "warning");
      return;
    }
    dateStr = (entry && entry.ngay) || ngayCX5 || ((typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : "Ngay");
    exportData = dataList.map((item, idx) => ({
      "STT": idx + 1,
      "Lượt": item.luot || item.seq,
      "Mã MSP": safeExcel(item.msp),
      "Quy cách": safeExcel(item.ten),
      "Số bao": soBaoDongCX5_(item),
      "Khối lượng (Kg)": item.kg,
      "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
    }));
  } else {
    // Xuất toàn bộ tất cả các phiên trong lịch sử
    if (!list || list.length === 0) {
      if (phienCX5 && phienCX5.length > 0) {
        dateStr = ngayCX5 || ((typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : "HienTai");
        exportData = phienCX5.map((item, idx) => ({
          "STT": idx + 1,
          "Phiên": "Hiện tại",
          "Ngày": dateStr,
          "Lượt": item.luot || item.seq,
          "Mã MSP": safeExcel(item.msp),
          "Quy cách": safeExcel(item.ten),
          "Số bao": soBaoDongCX5_(item),
          "Khối lượng (Kg)": item.kg,
          "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
        }));
      } else {
        if (typeof showCanhBaoCX5 === "function") showCanhBaoCX5("Không có lịch sử Chỉ X5 nào để xuất Excel!", "warning");
        return;
      }
    } else {
      dateStr = (typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : "ToanBo";
      let stt = 1;
      list.forEach((entry, pIdx) => {
        const pNgay = entry.ngay || "";
        const pTen = entry.idPhien || `Phiên ${pIdx + 1}`;
        if (Array.isArray(entry.phienCX5)) {
          entry.phienCX5.forEach(item => {
            exportData.push({
              "STT": stt++,
              "Phiên": safeExcel(pTen),
              "Ngày": pNgay,
              "Lượt": item.luot || item.seq,
              "Mã MSP": safeExcel(item.msp),
              "Quy cách": safeExcel(item.ten),
              "Số bao": soBaoDongCX5_(item),
              "Khối lượng (Kg)": item.kg,
              "Thời gian": item.thoiGian ? new Date(item.thoiGian).toLocaleTimeString("vi-VN") : ""
            });
          });
        }
      });
    }
  }

  if (typeof exportToExcel === "function") {
    exportToExcel("LichSu_ChiX5_" + dateStr, "Chi X5 " + dateStr, exportData);
  }
}
window.xuatExcelLichSuCX5 = xuatExcelLichSuCX5;
window.xuatExcelCX5 = xuatExcelLichSuCX5;

function docLichSuCX5() {
  const homNay = new Date();
  homNay.setHours(0, 0, 0, 0);
  const filterFn = s => {
    if (!s || !s.ngay || !Array.isArray(s.phienCX5)) return false;
    // BẢO VỆ PHIÊN CHƯA GỬI XONG: Không bao giờ xóa phiên còn dữ liệu chưa đồng bộ
    const chuaGuiXong = s.phienCX5.some(r => !r.daDongBo && !r.daDongBoLSC5);
    if (chuaGuiXong) return true;
    const ngayPhien = new Date(s.ngay + "T00:00:00");
    const soNgayCach = Math.floor((homNay - ngayPhien) / 86400000);
    return soNgayCach >= 0 && soNgayCach < CX5_LICHSU_SO_NGAY_GIU;
  };
  if (window.ScannerCore && typeof window.ScannerCore.docLichSu === "function") {
    return window.ScannerCore.docLichSu(CX5_LICHSU_KEY, filterFn);
  }
  let list = [];
  try { list = JSON.parse(localStorage.getItem(CX5_LICHSU_KEY)) || []; } catch (e) { list = []; }
  return list.filter(filterFn);
}

function luuLichSuCX5(list) {
  if (window.ScannerCore && typeof window.ScannerCore.luuLichSu === "function") {
    window.ScannerCore.luuLichSu(CX5_LICHSU_KEY, list, () => {
      if (typeof showCanhBaoCX5 === "function") {
        showCanhBaoCX5("Bộ nhớ trình duyệt bị đầy! Hãy xóa bớt lịch sử cũ.", "error");
      }
    });
    return;
  }
  try { 
    localStorage.setItem(CX5_LICHSU_KEY, JSON.stringify(list)); 
  } catch (e) {}
}

let _cx5XacNhanCallback = null;
let _cx5XacNhanCallbackHuy = null;

function moXacNhanCX5(noiDung, callback, nhanNutOk, callbackHuy, nhanNutHuy) {
  document.getElementById("cx5-xacnhan-noidung").textContent = noiDung;
  document.getElementById("cx5-xacnhan-nut-ok").textContent = nhanNutOk || "Xóa";
  document.getElementById("cx5-xacnhan-nut-huy").textContent = nhanNutHuy || "Hủy";
  _cx5XacNhanCallback = callback;
  _cx5XacNhanCallbackHuy = callbackHuy || null;
  document.getElementById("cx5-overlay-xacnhan").classList.add("show");
}

function dongXacNhanCX5(dongY) {
  document.getElementById("cx5-overlay-xacnhan").classList.remove("show");
  const cb = _cx5XacNhanCallback;
  const cbHuy = _cx5XacNhanCallbackHuy;
  _cx5XacNhanCallback = null;
  _cx5XacNhanCallbackHuy = null;
  if (dongY && cb) cb();
  else if (!dongY && cbHuy) cbHuy();
}

function xoaMotPhienLichSuCX5(idPhien, ev) {
  if (ev) ev.stopPropagation();
  moXacNhanCX5("Xóa phiên lịch sử này? Không thể hoàn tác.", () => {
    luuLichSuCX5(docLichSuCX5().filter(s => s.idPhien !== idPhien));
    renderLichSuCX5();
  });
}

function xoaTatCaLichSuCX5() {
  const list = docLichSuCX5();
  if (list.length === 0) { showCanhBaoCX5("Không có lịch sử để xóa"); return; }
  moXacNhanCX5("Xóa toàn bộ " + list.length + " phiên lịch sử Chỉ X5? Không thể hoàn tác.", () => {
    luuLichSuCX5([]);
    renderLichSuCX5();
  });
}

// Dọn phiên hết hạn. AN TOÀN: chỉ chạy SAU KHI lịch sử đã nạp xong từ IndexedDB và chỉ ghi khi
// thật sự có phiên bị loại (trước đây luôn ghi đè -> có thể ghi danh sách rỗng đè mất lịch sử).
function donDepLichSuCX5() {
  const sc = window.ScannerCore;
  const chay = () => {
    let tatCa = [];
    if (sc && typeof sc.docLichSu === "function") {
      if (typeof sc.isLoaded === "function" && !sc.isLoaded()) return; // chưa nạp xong -> bỏ qua lần dọn này
      tatCa = sc.docLichSu(CX5_LICHSU_KEY);
    } else {
      try { tatCa = JSON.parse(localStorage.getItem(CX5_LICHSU_KEY)) || []; } catch (e) { tatCa = []; }
    }
    const giuLai = docLichSuCX5();
    if (giuLai.length !== tatCa.length) luuLichSuCX5(giuLai);
  };
  if (sc && typeof sc.whenReady === "function") sc.whenReady().then(chay);
  else chay();
}

// Lưu/cập nhật (upsert) TOÀN BỘ phiên hiện tại vào Lịch sử, theo idPhien —
// giống cơ chế luuVaoLichSuCX1() bên Chỉ For, khác với bản cũ (lưu rời từng
// lần đồng bộ 1 quy cách, làm mất ranh giới giữa các lượt cùng quy cách).
function luuPhienVaoLichSuCX5() {
  if (phienCX5.length === 0 || !idPhienHienTaiC5) return;
  const list = docLichSuCX5();
  const idx = list.findIndex(s => s.idPhien === idPhienHienTaiC5);
  
  // Tối ưu hóa dung lượng: Loại bỏ mảng rows trùng lặp trong tongKgDataCX5 khi lưu lịch sử
  const compactTongKgData = {};
  if (tongKgDataCX5 && typeof tongKgDataCX5 === "object") {
    Object.keys(tongKgDataCX5).forEach(k => {
      const card = tongKgDataCX5[k];
      if (card) {
        compactTongKgData[k] = {
          ten: card.ten,
          daGhepBao: card.daGhepBao,
          daGhepKg: card.daGhepKg,
          homNay: card.homNay ? { bao: card.homNay.bao, kg: card.homNay.kg, baoGoc: card.homNay.baoGoc, kgGoc: card.homNay.kgGoc, lotId: card.homNay.lotId } : undefined,
          cu: card.cu ? card.cu.map(c => ({ row: c.row, ngay: c.ngay, bao: c.bao, kg: c.kg, effBao: c.effBao, effKg: c.effKg, checked: c.checked })) : []
        };
      }
    });
  }

  const banGhi = {
    idPhien: idPhienHienTaiC5,
    ngay: ngayCX5,
    loaiCX5: loaiCX5 || "NHAP_SX",
    ghiChuCX5: ghiChuCX5 || "",
    capNhatLuc: new Date().toISOString(),
    phienCX5: phienCX5,
    seqCX5: seqCX5,
    doiChieuCX5: doiChieuCX5,
    doiChieuMoKhoaCX5: doiChieuMoKhoaCX5,
    dangKetThucCX5: dangKetThucCX5,
    luotDemCX5: luotDemCX5,
    luotHienTaiCX5: luotHienTaiCX5,
    tongKgDataCX5: compactTongKgData,
    tongKetPhienCX5: tongKetPhienCX5
  };
  if (idx >= 0) list[idx] = banGhi; else list.push(banGhi);
  luuLichSuCX5(list);
  if (typeof renderLichSuCX5 === "function") renderLichSuCX5();
}

function moLichSuCX5() {
  renderLichSuCX5();
  if (typeof chuyenTrangKhongNav === "function") chuyenTrangKhongNav("lichSuX5");
}
window.moLichSuCX5 = moLichSuCX5;

function renderLichSuCX5() {
  const container = document.getElementById("lichsu-x5-list");
  if (!container) return;
  const oTim = document.getElementById("lichsu-x5-tim");
  const tuKhoa = oTim ? oTim.value.trim().toLowerCase() : "";
  let list = docLichSuCX5().slice().sort((a, b) => new Date(b.capNhatLuc) - new Date(a.capNhatLuc));
  if (tuKhoa) {
    list = list.filter(s =>
      s.ngay.toLowerCase().includes(tuKhoa) ||
      s.phienCX5.some(r => (r.ten || "").toLowerCase().includes(tuKhoa) || (r.msp || "").toLowerCase().includes(tuKhoa))
    );
  }
  if (list.length === 0) {
    container.innerHTML = '<div style="text-align:center;color:var(--cream-soft);padding:20px 0;">'
      + (tuKhoa ? "Không tìm thấy phiên nào khớp" : "Chưa có phiên nào trong " + CX5_LICHSU_SO_NGAY_GIU + " ngày qua")
      + '</div>';
    return;
  }
  container.innerHTML = list.map(s => {
    const parts = s.ngay.split("-");
    const ngayNgan = parts.length === 3 ? parts[2] + "/" + parts[1] : s.ngay;
    const tongKg = s.phienCX5.reduce((t, r) => t + r.kg, 0);
    const soBao = s.phienCX5.reduce((t, r) => t + soBaoDongCX5_(r), 0);
    const soLuot = new Set(s.phienCX5.map(r => r.luot)).size;
    const daXongHet = s.phienCX5.every(r => r.daDongBo);
    const trangThai = daXongHet
      ? '<i class="ti ti-check cx5-trangthai-ok"></i>'
      : '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
    const gio = new Date(s.capNhatLuc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    const loaiNhan = layNhanLoaiCX5(s.loaiCX5 || "NHAP_SX");
    return '<div class="irow lichsu-row lichsu-card-row" onclick="xemChiTietLichSuCX5(\'' + s.idPhien + '\')">'
      + '<div class="ls-col-main">'
      + '<div class="ls-row-top"><span class="ls-date">' + ngayNgan + '</span><span class="ls-time">' + gio + '</span><span class="ls-loai-badge ' + (isXuatCX5(s.loaiCX5) ? 'ls-loai-xuat' : 'ls-loai-nhap') + '">' + escHtmlCX5(loaiNhan) + ' · ' + soLuot + ' lượt</span></div>'
      + '<div class="ls-row-metrics"><span class="ls-metric-pill"><b>' + soBao + '</b> bao</span><span class="ls-metric-pill ls-metric-kg"><b>' + Math.round(tongKg) + '</b> kg</span></div>'
      + '</div>'
      + '<div class="ls-col-actions">'
      + trangThai
      + '<button class="lichsu-del-btn" aria-label="Xóa phiên này" title="Xóa phiên này" onclick="xoaMotPhienLichSuCX5(\'' + s.idPhien + '\', event)"><i class="ti ti-trash"></i></button>'
      + '</div>'
      + '</div>';
  }).join("");
}
window.renderLichSuCX5 = renderLichSuCX5;

function xemChiTietLichSuCX5(idPhien) {
  const list = docLichSuCX5();
  const entry = list.find(s => s.idPhien === idPhien);
  if (!entry) return;

  const tieudeEl = document.getElementById("cx5-ctls-tieude");
  const noidungEl = document.getElementById("cx5-ctls-noidung");
  const btnTiepTuc = document.getElementById("cx5-ctls-tieptuc");

  const parts = (entry.ngay || "").split("-");
  const ngayNgan = parts.length === 3 ? parts[2] + "/" + parts[1] + "/" + parts[0] : (entry.ngay || "");
  const tongKg = entry.phienCX5 ? entry.phienCX5.reduce((t, r) => t + r.kg, 0) : 0;
  const soLuot = entry.phienCX5 ? new Set(entry.phienCX5.map(r => r.luot)).size : 0;

  if (tieudeEl) {
    tieudeEl.textContent = "Chi tiết Lịch sử X5 — " + ngayNgan;
  }

  // Tái tạo BẢNG TỔNG KẾT của trang Tổng kg pallet chuẩn 100% theo logic renderTongKetPhienTongKgCX5
  const luotMap = new Map();
  const thuTuLuot = [];
  (entry.phienCX5 || []).forEach(r => {
    if (!luotMap.has(r.luot)) { luotMap.set(r.luot, []); thuTuLuot.push(r.luot); }
    luotMap.get(r.luot).push(r);
  });

  const tkData = entry.tongKgDataCX5 || {};
  const tkPhien = entry.tongKetPhienCX5 || [];
  const appliedCards = new Set();
  const danhSach = [];

  thuTuLuot.slice().reverse().forEach(function (lid) {
    const rows = luotMap.get(lid);
    const first = rows[0];
    let bao = rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    let kg = rows.reduce((s, r) => s + r.kg, 0);
    let trangThaiHtml = '<i class="ti ti-minus" style="color:var(--row-muted);font-size:18px" title="Chưa ghép"></i>';

    const expectedLotId = (idPhien || '') + '_' + lid;

    // Ưu tiên 1: Khớp chính xác theo lotId của lượt
    let cardKey = Object.keys(tkData).find(function (k) {
      const c = tkData[k];
      return c && c.homNay && c.homNay.lotId === expectedLotId && !appliedCards.has(k);
    });

    // Ưu tiên 2: Khớp theo tên quy cách, số bao và số kg gốc (trước ghép)
    if (!cardKey) {
      cardKey = Object.keys(tkData).find(function (k) {
        const c = tkData[k];
        if (!c || !c.homNay || appliedCards.has(k)) return false;
        const kBao = c.homNay.baoGoc !== undefined ? c.homNay.baoGoc : (c.homNay.bao - (c.daGhepBao || 0));
        const kKg = c.homNay.kgGoc !== undefined ? c.homNay.kgGoc : (c.homNay.kg - (c.daGhepKg || 0));
        return c.ten === first.ten && kBao === bao && Math.abs(kKg - kg) < 0.2;
      });
    }

    // Ưu tiên 3: Khớp theo tên quy cách chưa được gán
    if (!cardKey) {
      cardKey = Object.keys(tkData).find(function (k) {
        const c = tkData[k];
        return c && c.ten === first.ten && !appliedCards.has(k);
      });
    }

    let extraBao = (first && first.daGhepBao) || 0;
    let extraKg = (first && first.daGhepKg) || 0;

    if (cardKey && tkData[cardKey]) {
      appliedCards.add(cardKey);
      const card = tkData[cardKey];
      const chosen = (card.cu || []).filter(function (c) { return c.checked; });
      if (chosen.length > 0) {
        extraBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
        extraKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
      } else if (card.daGhepBao) {
        extraBao = Math.max(extraBao, card.daGhepBao);
        extraKg = Math.max(extraKg, card.daGhepKg);
      } else if (card.homNay && card.homNay.bao > bao) {
        extraBao = Math.max(extraBao, card.homNay.bao - bao);
        extraKg = Math.max(extraKg, Math.round((card.homNay.kg - kg) * 10) / 10);
      }
    }

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--brass);font-size:18px" title="Đã ghép"></i>';
    } else if (bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    } else if (first.daDongBo || first.daDongBoLSC5) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="Đã đồng bộ"></i>';
    }

    let bagInfo = "";
    if (rows.length >= 1) {
      bagInfo = rows[0].kg.toFixed(1);
      if (rows.length >= 6) {
        bagInfo += "-" + rows[5].kg.toFixed(1);
      }
    }

    danhSach.push({
      ten: first.ten,
      bao: bao,
      kg: Math.round(kg * 10) / 10,
      trangThaiHtml: trangThaiHtml,
      bagInfo: bagInfo
    });
  });

  // 2) Các thẻ pallet còn lại trong tkData chưa gán vào lượt
  Object.keys(tkData).forEach(function (cardKey) {
    if (appliedCards.has(cardKey)) return;
    appliedCards.add(cardKey);
    const card = tkData[cardKey];
    if (!card) return;
    const homNay = card.homNay || { bao: 0, kg: 0 };
    const daGhep = card.daGhepBao || 0;
    const daGhepK = card.daGhepKg || 0;
    let bao = homNay.baoGoc !== undefined ? homNay.baoGoc : (homNay.bao - daGhep);
    let kg = homNay.kgGoc !== undefined ? homNay.kgGoc : (homNay.kg - daGhepK);
    if (bao <= 0 && homNay.bao > 0) { bao = homNay.bao; kg = homNay.kg; }
    if (bao === 0 && (!card.cu || card.cu.length === 0)) return;

    let trangThaiHtml = '<i class="ti ti-minus" style="color:var(--row-muted);font-size:18px"></i>';
    const chosen = (card.cu || []).filter(function (c) { return c.checked; });
    let extraBao = 0, extraKg = 0;
    if (chosen.length > 0) {
      extraBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
      extraKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
    } else if (daGhep > 0) {
      extraBao = daGhep;
      extraKg = daGhepK;
    }

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--brass);font-size:18px"></i>';
    } else if (bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    }

    let bagInfo = "";
    if (homNay.rows && homNay.rows.length >= 1) {
      bagInfo = homNay.rows[0].kg.toFixed(1);
      if (homNay.rows.length >= 6) {
        bagInfo += "-" + homNay.rows[5].kg.toFixed(1);
      }
    }

    danhSach.push({
      ten: card.ten,
      bao: bao,
      kg: Math.round(kg * 10) / 10,
      trangThaiHtml: trangThaiHtml,
      bagInfo: bagInfo
    });
  });

  let sumBao = 0;
  let sumKg = 0;
  danhSach.forEach(item => {
    sumBao += Number(item.bao) || 0;
    sumKg += Number(item.kg) || 0;
  });

  let statGridHtml = '<div class="kq-stat-grid" style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">' +
    '<div style="background:var(--surface-2); border:1px solid var(--border-card); border-radius:12px; padding:10px; text-align:center;">' +
      '<div style="font-size:11px; color:var(--row-muted); font-weight:700; text-transform:uppercase; margin-bottom:2px;">Bao</div>' +
      '<div style="font-family:var(--font-mono); font-size:22px; font-weight:800; color:var(--brass);">' + sumBao.toLocaleString("vi-VN") + '</div>' +
    '</div>' +
    '<div style="background:var(--surface-2); border:1px solid var(--border-card); border-radius:12px; padding:10px; text-align:center;">' +
      '<div style="font-size:11px; color:var(--row-muted); font-weight:700; text-transform:uppercase; margin-bottom:2px;">KG</div>' +
      '<div style="font-family:var(--font-mono); font-size:22px; font-weight:800; color:var(--success);">' + sumKg.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '</div>' +
    '</div>' +
  '</div>';

  let html = statGridHtml;
  if (danhSach.length === 0) {
    html += '<div style="text-align:center;color:var(--row-muted);padding:16px 0">Chưa có dữ liệu chi tiết</div>';
  } else {
    html += '<div class="kq-card-wrap">';
    html += '<div class="cx5-scroll" style="max-height:42vh;">';
    html += '<table class="cx5-kq-table">';
    html += '<thead><tr><th>QC</th><th style="text-align:center;">Bao</th><th style="text-align:right;">Kg</th><th style="text-align:center;">Trạng thái</th></tr></thead><tbody>';
    html += danhSach.map(function (item) {
      let tenHtml = escHtmlCX5(item.ten);
      if (item.bagInfo) {
        tenHtml += '<br><span style="font-size:11px;color:var(--row-muted)">' + item.bagInfo + '</span>';
      }
      return '<tr>' +
        '<td>' + tenHtml + '</td>' +
        '<td style="text-align:center;font-weight:700;">' + item.bao + '</td>' +
        '<td style="text-align:right;font-weight:700;color:var(--row-text);">' + item.kg.toFixed(1) + '</td>' +
        '<td style="text-align:center;">' + item.trangThaiHtml + '</td>' +
        '</tr>';
    }).join('');
    html += '</tbody>';
    html += '<tfoot><tr>' +
      '<td style="font-weight:700;">TỔNG</td>' +
      '<td style="text-align:center;font-weight:800;font-family:var(--font-mono);">' + sumBao + '</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + sumKg.toFixed(1) + '</td>' +
      '<td></td>' +
      '</tr></tfoot>';
    html += '</table></div></div>';
  }

  if (noidungEl) noidungEl.innerHTML = html;

  if (btnTiepTuc) {
    btnTiepTuc.onclick = function() {
      dongChiTietLichSuCX5();
      tiepTucLichSuCX5(idPhien);
    };
  }

  const btnExcel = document.getElementById("cx5-ctls-excel");
  if (btnExcel) {
    btnExcel.onclick = function() {
      xuatExcelLichSuCX5(idPhien);
    };
  }

  const overlay = document.getElementById("cx5-overlay-chitiet-lichsu");
  if (overlay) overlay.classList.add("show");
}
window.xemChiTietLichSuCX5 = xemChiTietLichSuCX5;

function dongChiTietLichSuCX5() {
  const overlay = document.getElementById("cx5-overlay-chitiet-lichsu");
  if (overlay) overlay.classList.remove("show");
}
window.dongChiTietLichSuCX5 = dongChiTietLichSuCX5;

// Bấm vào 1 phiên trong Lịch sử → mở thẳng màn hình nhập liệu CX5 của phiên
// đó để sửa/thêm/xoá lượt, y như bấm "Tiếp tục" ở Chỉ For.
function tiepTucLichSuCX5(idPhien) {
  const list = docLichSuCX5();
  const entry = list.find(s => s.idPhien === idPhien);
  if (!entry) return;

  if (typeof diToiTab === "function") diToiTab("chiX5");
  khoiPhucCX5({
    phienCX5: entry.phienCX5,
    ngayCX5: entry.ngay,
    loaiCX5: entry.loaiCX5 || "NHAP_SX",
    ghiChuCX5: entry.ghiChuCX5 || "",
    idPhienHienTaiC5: entry.idPhien,
    seqCX5: entry.seqCX5,
    doiChieuCX5: entry.doiChieuCX5,
    doiChieuMoKhoaCX5: entry.doiChieuMoKhoaCX5 || {},
    dangKetThucCX5: entry.dangKetThucCX5,
    luotDemCX5: entry.luotDemCX5,
    luotHienTaiCX5: entry.luotHienTaiCX5,
    tongKgDataCX5: entry.tongKgDataCX5,
    tongKetPhienCX5: entry.tongKetPhienCX5
  });
  // Coi phiên vừa mở từ lịch sử là phiên "đang dở dang" hiện tại, để nếu
  // thoát app giữa chừng thì lần sau vẫn thấy banner tiếp tục đúng phiên này.
  luuPhienDoDangCX5();
  if ((entry.loaiCX5 || "NHAP_SX") === "NHAP_SX") {
    moTongKgCX5(); // Nhảy thẳng vào bảng tổng kết đối với Nhập SX
  }

}
window.tiepTucLichSuCX5 = tiepTucLichSuCX5;

function tiepTucPhienChiX5() {
  let state = null;
  try { state = JSON.parse(localStorage.getItem("cx5_phien_dodang")); } catch (e) { }
  if (!state) return;
  if (typeof diToiTab === "function") diToiTab("chiX5");
  khoiPhucCX5(state);
}
window.tiepTucPhienChiX5 = tiepTucPhienChiX5;

function huyPhienChiX5() {
  xoaPhienDoDangCX5();
  if (typeof capNhatTrangChu === "function") capNhatTrangChu();
}
window.huyPhienChiX5 = huyPhienChiX5;

window.batDauCX5 = batDauCX5;
window.themDongCX5 = themDongCX5;
window.xoaDongCX5 = xoaDongCX5;
window.moKhoaQCCX5 = moKhoaQCCX5;
window.moSuaLuotCX5 = moSuaLuotCX5;
window.dongSuaLuotCX5 = dongSuaLuotCX5;
window.xoaDongTrongLuotCX5 = xoaDongTrongLuotCX5;
window.themKgVaoLuotCX5 = themKgVaoLuotCX5;
window.xoayBangCX5 = xoayBangCX5;
window.ketThucPhienCX5 = ketThucPhienCX5;
window.dongDoiChieuCX5 = dongDoiChieuCX5;
window.themSoSXCX5 = themSoSXCX5;
window.xoaSoSXCX5 = xoaSoSXCX5;
window.dongBoTatCaCX5 = dongBoTatCaCX5;

window.addEventListener("load", function () {
  const today = (typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : (new Date().getFullYear() + '-' + String(new Date().getMonth()+1).padStart(2,'0') + '-' + String(new Date().getDate()).padStart(2,'0'));
  const ngayInput = document.getElementById("cx5-ngay");
  if (ngayInput) ngayInput.value = today;
  donDepLichSuCX5();

  const tenInput = document.getElementById("cx5-ten");
  const sxKgInput = document.getElementById("cx5-sx-kg");
  if (tenInput) {
    tenInput.addEventListener("input", onInputCX5);
    tenInput.addEventListener("keydown", onKeydownCX5);
    tenInput.addEventListener("focus", hienGoiYQCCX5);
  }
  document.addEventListener("click", e => {
    const trongOTimKiem = e.target.closest(".cx5-ten-wrap, #cx5-kg-wrap, #cx1-qc-tim-wrap, #qr-qc-tim-wrap, #cx1-dropdown, #qr-dropdown, #cx5-dropdown, #cx5-kg-dropdown");
    const trongBanPhim = e.target.closest(".cx5-bp-panel");
    const trongLoaiCX5 = e.target.closest("#cx5-loai-btn, #cx5-loai-list");
    if (!trongLoaiCX5) {
      const loaiList = document.getElementById("cx5-loai-list");
      if (loaiList) loaiList.style.display = "none";
    }
    if (!trongOTimKiem && !trongBanPhim) {
      closeDropdownCX5();
      closeDropdownKgCX5();
      if (typeof closeDropdownCX1 === "function") closeDropdownCX1();
      if (typeof closeDropdownQR === "function") closeDropdownQR();
    }
    if (banPhimActiveElCX5 && !trongOTimKiem && !trongBanPhim && e.target !== banPhimActiveElCX5) {
      dongBanPhimCX5();
    }
  });
});

const CX5_BP_QC_MAP = { "7": "A", "8": "B", "9": "D", "4": "E", "5": "R", "6": "X", "1": "/", "2": "-", "3": "M" };
const CX5_BP_DOUBLE_TAP_MS = 300;

let banPhimActiveElCX5 = null;
let banPhimLoaiCX5 = null;
let banPhimQCPendingCX5 = null;

function toggleOneHandCX5() {
  const kg = document.getElementById("cx5-bp-kg");
  const isOneHand = kg && kg.classList.contains("one-handed");
  setOneHandCX5(!isOneHand);
}
window.toggleOneHandCX5 = toggleOneHandCX5;

function setOneHandCX5(enable) {
  const kg = document.getElementById("cx5-bp-kg");
  const qc = document.getElementById("cx5-bp-qc");
  const btnKg = document.getElementById("cx5-onehand-btn");
  const btnQc = document.getElementById("cx5-onehand-qc-btn");
  if (kg) kg.classList.toggle("one-handed", enable);
  if (qc) qc.classList.toggle("one-handed", enable);
  if (btnKg) btnKg.classList.toggle("active", enable);
  if (btnQc) btnQc.classList.toggle("active", enable);
  try { localStorage.setItem("cx5_bp_onehand", enable ? "1" : "0"); } catch (e) {}
}
window.setOneHandCX5 = setOneHandCX5;

(function themBanPhimCX5() {
  const kgPanel = document.createElement("div");
  kgPanel.id = "cx5-bp-kg";
  kgPanel.className = "cx5-bp-panel";
  kgPanel.innerHTML =
    '<div class="cx5-bp-header">' +
    '<span class="cx5-bp-close" onclick="dongBanPhimCX5()"><i class="ti ti-chevron-down"></i> Đóng</span>' +
    '<button id="cx5-onehand-btn" class="cx5-bp-onehand-btn" onclick="toggleOneHandCX5()"><i class="ti ti-hand-stop"></i> 1 Tay</button>' +
    '</div>' +
    '<div class="cx5-bp-grid">' +
    '<div class="cx5-bp-key" data-action="so" data-val="7">7</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="8">8</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="9">9</div>' +
    '<div class="cx5-bp-key cx5-bp-key-fn" data-action="del">⌫</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="4">4</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="5">5</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="6">6</div>' +
    '<div class="cx5-bp-key cx5-bp-key-fn" data-action="clear">C</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="1">1</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="2">2</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="3">3</div>' +
    '<div class="cx5-bp-key cx5-bp-key-enter" data-action="enter">Enter</div>' +
    '<div class="cx5-bp-key cx5-bp-key-zero-kg" data-action="so" data-val="0">0</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val=".">.</div>' +
    '<div class="cx5-bp-key cx5-bp-key-next" data-action="next">QC ⇦</div>' +
    '</div>';
  document.body.appendChild(kgPanel);

  const qcPanel = document.createElement("div");
  qcPanel.id = "cx5-bp-qc";
  qcPanel.className = "cx5-bp-panel";
  const letters = ["A", "B", "D", "E", "R", "X", "/", ".", "P", "M"];
  const letterBarHtml = '<div class="cx5-bp-letter-bar">' +
    letters.map(l => '<div class="cx5-bp-letter-key" data-action="letter" data-val="' + l + '">' + l + '</div>').join("") +
    '</div>';
  qcPanel.innerHTML =
    '<div class="cx5-bp-header">' +
    '<span class="cx5-bp-close" onclick="dongBanPhimCX5()"><i class="ti ti-chevron-down"></i> Đóng</span>' +
    '<button id="cx5-onehand-qc-btn" class="cx5-bp-onehand-btn" onclick="toggleOneHandCX5()"><i class="ti ti-hand-stop"></i> 1 Tay</button>' +
    '</div>' +
    letterBarHtml +
    '<div class="cx5-bp-grid">' +
    '<div class="cx5-bp-key" data-action="so" data-val="7">7</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="8">8</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="9">9</div>' +
    '<div class="cx5-bp-key cx5-bp-key-fn" data-action="del">⌫</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="4">4</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="5">5</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="6">6</div>' +
    '<div class="cx5-bp-key cx5-bp-key-fn" data-action="clear">C</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="1">1</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="2">2</div>' +
    '<div class="cx5-bp-key" data-action="so" data-val="3">3</div>' +
    '<div class="cx5-bp-key cx5-bp-key-enter" data-action="enter">Enter</div>' +
    '<div class="cx5-bp-key cx5-bp-key-zero" data-action="so" data-val="0">0</div>' +
    '</div>';
  document.body.appendChild(qcPanel);

  // Tạo bong bóng phóng to phím (Key Preview Bubble)
  let bpBubble = document.getElementById("cx5-bp-bubble");
  if (!bpBubble) {
    bpBubble = document.createElement("div");
    bpBubble.id = "cx5-bp-bubble";
    bpBubble.className = "cx5-bp-bubble";
    document.body.appendChild(bpBubble);
  }

  function hienBongBongPhim(key, val) {
    if (!bpBubble || !key) return;
    if (val === "enter" || val === "next") return;
    const hienThi = (val === "del") ? "⌫" : (val === "clear") ? "C" : val;
    bpBubble.textContent = hienThi;
    const rect = key.getBoundingClientRect();
    bpBubble.style.left = (rect.left + rect.width / 2) + "px";
    bpBubble.style.top = (rect.top - 8) + "px";
    bpBubble.classList.add("show");
  }

  function anBongBongPhim() {
    if (bpBubble) bpBubble.classList.remove("show");
  }

  // Đăng ký sự kiện pointerdown (0ms delay & chống mất focus & hiện bong bóng)
  function ganPointerEvent(panel, loai) {
    panel.addEventListener("pointerdown", function(e) {
      const key = e.target.closest(".cx5-bp-key, .cx5-bp-letter-key");
      if (!key) return;
      e.preventDefault();
      const act = key.getAttribute("data-action");
      const val = key.getAttribute("data-val");

      // Hiện bong bóng phóng to phím ngay khi chạm
      if (val || act === "del" || act === "clear") {
        hienBongBongPhim(key, val || act);
      }

      if (loai === "kg") {
        if (act === "so") bpKgSoCX5(val);
        else if (act === "del") bpKgXoaLuiCX5();
        else if (act === "clear") bpKgXoaHetCX5();
        else if (act === "enter") bpKgEnterCX5();
        else if (act === "next") bpKgNextCX5();
      } else {
        if (act === "letter" || act === "so") bpQcSoCX5(val);
        else if (act === "del") bpQcXoaLuiCX5();
        else if (act === "clear") bpQcXoaHetCX5();
        else if (act === "enter") bpQcEnterCX5();
      }
    });

    panel.addEventListener("pointerup", anBongBongPhim);
    panel.addEventListener("pointercancel", anBongBongPhim);
    panel.addEventListener("pointerleave", anBongBongPhim);
  }
  document.addEventListener("pointerup", anBongBongPhim);
  ganPointerEvent(kgPanel, "kg");
  ganPointerEvent(qcPanel, "qc");

  // Khôi phục trạng thái 1 tay đã lưu
  try {
    if (localStorage.getItem("cx5_bp_onehand") === "1") {
      setOneHandCX5(true);
    }
  } catch (e) {}

  function xuLyMoBanPhimInput(el) {
    if (!el || el.tagName !== "INPUT" || el.offsetParent === null) return;
    if (el.id === "cx5-kg" || el.id === "cx5-bao" || el.id === "cx1-kg" || el.id === "cx1-bao" || el.id === "qr-kg" || el.id === "qr-bao" || el.id === "cx5-sl-them-kg" || el.id === "cx5-sl-xuat-bao" || el.id === "cx5-sl-xuat-kg" || el.id === "cx5-dcc-add-sx" || el.id === "cx5-sx-kg" || el.id === "cx1-them-kg" || el.id === "qr-them-kg" || el.classList.contains("cx5-sx-input")) {
      moBanPhimCX5(el, "kg");
    } else if (el.id === "cx5-ten" || el.id === "cx1-ten" || el.id === "qr-ten" || el.id === "cx5-sx-ten" || el.id === "cx5-sl-ten-tim") {
      moBanPhimCX5(el, "qc");
    }
  }
  document.addEventListener("focus", function (e) {
    xuLyMoBanPhimInput(e.target);
  }, true);
  document.addEventListener("click", function (e) {
    xuLyMoBanPhimInput(e.target);
  }, true);
})();

function moBanPhimCX5(el, loai) {
  banPhimActiveElCX5 = el;
  banPhimLoaiCX5 = loai;
  banPhimQCPendingCX5 = null;
  const kgPanel = document.getElementById("cx5-bp-kg");
  const qcPanel = document.getElementById("cx5-bp-qc");
  const daMoTruocDo = kgPanel.classList.contains("show") || qcPanel.classList.contains("show");
  kgPanel.classList.toggle("show", loai === "kg");
  qcPanel.classList.toggle("show", loai === "qc");
  const panelHienTai = loai === "kg" ? kgPanel : qcPanel;
  
  const h = panelHienTai.offsetHeight || panelHienTai.getBoundingClientRect().height || 280;
  document.body.style.paddingBottom = h + "px";

  // Tự động đẩy tất cả Pop-up Overlay đang mở lên trên bàn phím
  document.querySelectorAll(".overlay.show").forEach(ol => {
    ol.style.paddingBottom = h + "px";
  });

  // Chỉ push state 1 lần khi bàn phím chuyển từ đóng sang mở
  if (!daMoTruocDo && typeof pushChanThoatState === "function") {
    pushChanThoatState();
  }
  setTimeout(() => {
    if (el && el.getBoundingClientRect) {
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight - h;
      if (rect.bottom > viewportH || rect.top < 0) {
        if (el.scrollIntoView) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }, 120);
}

function dongBanPhimCX5() {
  document.getElementById("cx5-bp-kg").classList.remove("show");
  document.getElementById("cx5-bp-qc").classList.remove("show");
  document.body.style.paddingBottom = "";
  document.querySelectorAll(".overlay").forEach(ol => {
    ol.style.paddingBottom = "";
  });
  if (banPhimActiveElCX5) banPhimActiveElCX5.blur();
  banPhimActiveElCX5 = null;
  banPhimLoaiCX5 = null;
  banPhimQCPendingCX5 = null;
  closeDropdownCX5();
  closeDropdownKgCX5();
  closeDropdownSXCX5();
  if (typeof closeDropdownCX1 === "function") closeDropdownCX1();
  else if (typeof dongDropdownCX1 === "function") dongDropdownCX1();
  else {
    const dropCX1 = document.getElementById("cx1-dropdown");
    if (dropCX1) { dropCX1.classList.remove("open"); dropCX1.style.display = "none"; dropCX1.innerHTML = ""; }
    const kgKhuCX1 = document.getElementById("cx1-kg-khu");
    if (kgKhuCX1) kgKhuCX1.style.display = "";
  }
}
window.dongBanPhimCX5 = dongBanPhimCX5;

// --- TÍNH NĂNG GIỌNG NÓI CX5 ĐÃ ĐƯỢC GỠ BỎ HOÀN TOÀN ---

function moDoiQCLuotCX5(luotId) {
  const wrap = document.getElementById("cx5-sl-doi-qc-wrap");
  const hint = document.getElementById("cx5-sl-doi-qc-hint");
  if (!wrap) return;
  const targetLuot = luotId != null ? luotId : luotDangSuaCX5;
  if (laLuotDaDongBoCX5_(targetLuot)) {
    showCanhBaoCX5("Lượt " + targetLuot + " đã đồng bộ lên Sheet, không thể đổi quy cách!", "warning");
    wrap.style.display = "none";
    if (hint) hint.style.display = "none";
    return;
  }
  const doiLuotKhac = (luotId != null && luotId !== luotDangSuaCX5);
  if (luotId != null) luotDangSuaCX5 = luotId;
  const dangMo = wrap.style.display !== "none";
  const nenMo = doiLuotKhac ? true : !dangMo;
  wrap.style.display = nenMo ? "block" : "none";
  if (hint) {
    if (nenMo && suaNhieuLuotKeyCX5) {
      hint.textContent = "Đang đổi quy cách cho Lượt " + luotDangSuaCX5 + ":";
      hint.style.display = "block";
    } else {
      hint.style.display = "none";
    }
  }
  if (nenMo) {
    const input = document.getElementById("cx5-sl-ten-tim");
    if (input) { input.value = ""; setTimeout(() => { input.focus(); }, 50); }
  }
}
window.moDoiQCLuotCX5 = moDoiQCLuotCX5;

let filteredSLLuotCX5 = [];
let activeIndexSLLuotCX5 = -1;

function onInputSLLuotCX5() {
  const input = document.getElementById("cx5-sl-ten-tim");
  if (!input) return;
  const query = input.value.trim();
  if (!query) { closeDropdownSLLuotCX5(); return; }
  if (typeof tkLocDanhSach === "function") {
    filteredSLLuotCX5 = tkLocDanhSach(mspDataCX5, query, 30, isXuatCX5(loaiCX5));
  } else {
    const q = boDauCX5(query).toUpperCase();
    filteredSLLuotCX5 = mspDataCX5.filter(item => boDauCX5(item.ten).toUpperCase().includes(q)).slice(0, 30);
  }
  activeIndexSLLuotCX5 = -1;
  renderDropdownSLLuotCX5();
}

function renderDropdownSLLuotCX5() {
  const el = document.getElementById("cx5-sl-dropdown");
  if (!el) return;
  if (filteredSLLuotCX5.length === 0) {
    el.classList.remove("open"); el.innerHTML = "";
    return;
  }
  el.innerHTML = filteredSLLuotCX5.map((item, idx) => {
    const x1Tag = (item.vung === "FOR") ? '<span class="cx5-x1-tag">X1</span>' : "";
    return '<div class="cx5-dropdown-item' + (idx === activeIndexSLLuotCX5 ? " active" : "") + '" data-idx="' + idx + '">' + escHtmlCX5(item.ten) + x1Tag + '</div>';
  }).join("");
  el.classList.add("open");
  Array.from(el.children).forEach(child => {
    child.addEventListener("mousedown", e => {
      e.preventDefault();
      chonQCSLLuotCX5(filteredSLLuotCX5[parseInt(child.getAttribute("data-idx"), 10)]);
    });
  });
}

function closeDropdownSLLuotCX5() {
  filteredSLLuotCX5 = [];
  activeIndexSLLuotCX5 = -1;
  const el = document.getElementById("cx5-sl-dropdown");
  if (el) { el.classList.remove("open"); el.innerHTML = ""; }
}

function chonQCSLLuotCX5(item) {
  if (luotDangSuaCX5 == null) return;
  if (laLuotDaDongBoCX5_(luotDangSuaCX5)) {
    showCanhBaoCX5("Lượt " + luotDangSuaCX5 + " đã đồng bộ lên Sheet, không thể đổi quy cách!", "warning");
    closeDropdownSLLuotCX5();
    return;
  }
  phienCX5.forEach(r => {
    if (r.luot === luotDangSuaCX5 && !r.daDongBo && !r.daDongBoLSC5) {
      r.msp = item.msp;
      r.ten = item.ten;
      r.vung = (item.vung === "FOR") ? "FOR" : "NORMAL";
      if (isXuatCX5(loaiCX5) && !r.daDongBoLSC5) {
        r.lsc5Mark = timMarkTuDongKhiThemCX5(r.msp, r.vung, soBaoDongCX5_(r), r.kg);
      }
    }
  });
  if (luotHienTaiCX5 && luotHienTaiCX5.id === luotDangSuaCX5) {
    luotHienTaiCX5.msp = item.msp;
    luotHienTaiCX5.ten = item.ten;
    luotHienTaiCX5.vung = (item.vung === "FOR") ? "FOR" : "NORMAL";
  }
  donCardTongKgMoCoiCX5_();
  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  renderDoiChieuCX5();
  renderSuaLuotCX5();
  closeDropdownSLLuotCX5();
  const wrap = document.getElementById("cx5-sl-doi-qc-wrap");
  if (wrap) wrap.style.display = "none";
  const hint = document.getElementById("cx5-sl-doi-qc-hint");
  if (hint) hint.style.display = "none";
  showCanhBaoCX5("Đã đổi QC Lượt " + luotDangSuaCX5 + ": " + item.ten, "success");
}

function bpGiaTriCX5() {
  return banPhimActiveElCX5 ? banPhimActiveElCX5.value : "";
}

function bpDatGiaTriCX5(v) {
  if (!banPhimActiveElCX5) return;
  banPhimActiveElCX5.value = v;
}

function bpKgSoCX5(ky) {
  if (!banPhimActiveElCX5) return;
  const cur = bpGiaTriCX5();
  if (ky === "." && cur.includes(".")) return;
  bpDatGiaTriCX5(cur + ky);
  if (banPhimActiveElCX5.id === "cx5-kg") onInputKgCX5();
}
window.bpKgSoCX5 = bpKgSoCX5;

function bpKgXoaLuiCX5() {
  if (!banPhimActiveElCX5) return;
  bpDatGiaTriCX5(bpGiaTriCX5().slice(0, -1));
  if (banPhimActiveElCX5.id === "cx5-kg") onInputKgCX5();
}
window.bpKgXoaLuiCX5 = bpKgXoaLuiCX5;

function bpKgXoaHetCX5() {
  bpDatGiaTriCX5("");
  if (banPhimActiveElCX5 && banPhimActiveElCX5.id === "cx5-kg") onInputKgCX5();
}
window.bpKgXoaHetCX5 = bpKgXoaHetCX5;

function bpKgEnterCX5() {
  if (!banPhimActiveElCX5) return;
  const id = banPhimActiveElCX5.id;
  if (id === "cx5-kg") {
    themDongCX5();
  } else if (id === "cx5-bao") {
    const kgEl = document.getElementById("cx5-kg");
    if (kgEl) { kgEl.focus(); moBanPhimCX5(kgEl, "kg"); hienGoiYKgCX5(); }
  } else if (id === "cx1-kg") {
    if (typeof themDongNhapTayCX1 === "function") themDongNhapTayCX1();
  } else if (id === "cx1-bao") {
    const kgEl = document.getElementById("cx1-kg");
    if (kgEl) { kgEl.focus(); moBanPhimCX5(kgEl, "kg"); }
  } else if (id === "qr-kg") {
    if (typeof themMaNhapTayQR === "function") themMaNhapTayQR();
  } else if (id === "qr-bao") {
    const kgEl = document.getElementById("qr-kg");
    if (kgEl) { kgEl.focus(); moBanPhimCX5(kgEl, "kg"); }
  } else if (id === "cx5-sl-them-kg") {
    themKgVaoLuotCX5();
  } else if (id === "cx5-sl-xuat-bao") {
    const kgEl = document.getElementById("cx5-sl-xuat-kg");
    if (kgEl) { kgEl.focus(); moBanPhimCX5(kgEl, "kg"); }
  } else if (id === "cx5-sl-xuat-kg") {
    luuSuaLuotXuatCX5();
  } else if (id === "cx5-dcc-add-sx") {
    themSoSXTrongPopupCX5();
  } else if (id === "cx5-sx-kg") {
    themDongSXCX5();
  } else if (id === "cx1-them-kg") {
    if (typeof themKgVaoDotCX1 === "function") themKgVaoDotCX1();
  } else if (id === "qr-them-kg") {
    if (typeof themKgVaoDotQR === "function") themKgVaoDotQR();
  } else if (banPhimActiveElCX5.classList.contains("cx5-sx-input")) {
    const key = banPhimActiveElCX5.getAttribute("data-key");
    themSoSXCX5(key, banPhimActiveElCX5);
  }
}
window.bpKgEnterCX5 = bpKgEnterCX5;

function bpKgNextCX5() {
  // 0. Kiểm tra nếu đang ở màn hình nhập tay CX1 (cx1-nhap)
  if (banPhimActiveElCX5 && (banPhimActiveElCX5.id === "cx1-kg" || banPhimActiveElCX5.id === "cx1-bao")) {
    if (typeof moKhoaQCCX1 === "function") moKhoaQCCX1();
    const ten = document.getElementById("cx1-ten");
    if (ten) { ten.focus(); moBanPhimCX5(ten, "qc"); }
    return;
  }
  // 0.1 Kiểm tra nếu đang ở màn hình nhập tay Quét QR (qr-nhap)
  if (banPhimActiveElCX5 && (banPhimActiveElCX5.id === "qr-kg" || banPhimActiveElCX5.id === "qr-bao")) {
    if (typeof moKhoaQCQR === "function") moKhoaQCQR();
    const ten = document.getElementById("qr-ten");
    if (ten) { ten.focus(); moBanPhimCX5(ten, "qc"); }
    return;
  }

  // 1. Kiểm tra nếu đang ở màn hình Đối Chiếu (cx5-doichieu) hoặc đang ở ô nhập kg SX (cx5-sx-kg)
  const dcCard = document.getElementById("cx5-doichieu");
  const isDoiChieu = (dcCard && dcCard.style.display !== "none") || (banPhimActiveElCX5 && banPhimActiveElCX5.id === "cx5-sx-kg");
  if (isDoiChieu) {
    const sxTen = document.getElementById("cx5-sx-ten");
    const sxMsp = document.getElementById("cx5-sx-msp");
    const sxKg = document.getElementById("cx5-sx-kg");
    if (sxKg) sxKg.value = "";
    if (sxTen) {
      sxTen.value = "";
      if (sxMsp) sxMsp.value = "";
      if (typeof closeDropdownSXCX5 === "function") closeDropdownSXCX5();
      sxTen.focus();
      moBanPhimCX5(sxTen, "qc");
      return;
    }
  }

  // 2. Kiểm tra nếu đang ở popup Sửa Lượt (cx5-sl-doi-qc-wrap)
  const slWrap = document.getElementById("cx5-sl-doi-qc-wrap");
  if (slWrap && slWrap.style.display !== "none") {
    const slTen = document.getElementById("cx5-sl-ten-tim");
    if (slTen) { slTen.focus(); moBanPhimCX5(slTen, "qc"); return; }
  }

  // 3. Mặc định ở màn hình nhập kho CX5 chính (cx5-nhap)
  if (typeof moKhoaQCCX5 === "function") {
    moKhoaQCCX5();
    const ten = document.getElementById("cx5-ten");
    if (ten) moBanPhimCX5(ten, "qc");
  } else {
    const ten = document.getElementById("cx5-ten");
    if (ten) { ten.focus(); moBanPhimCX5(ten, "qc"); }
  }
}
window.bpKgNextCX5 = bpKgNextCX5;

function bpQcSoCX5(ky) {
  if (!banPhimActiveElCX5) return;
  bpDatGiaTriCX5(bpGiaTriCX5() + ky);
  bpKichHoatLocCX5();
}
window.bpQcSoCX5 = bpQcSoCX5;

function bpQcXoaLuiCX5() {
  if (!banPhimActiveElCX5) return;
  bpDatGiaTriCX5(bpGiaTriCX5().slice(0, -1));
  banPhimQCPendingCX5 = null;
  bpKichHoatLocCX5();
}
window.bpQcXoaLuiCX5 = bpQcXoaLuiCX5;

function bpQcXoaHetCX5() {
  bpDatGiaTriCX5("");
  banPhimQCPendingCX5 = null;
  bpKichHoatLocCX5();
}
window.bpQcXoaHetCX5 = bpQcXoaHetCX5;

function bpKichHoatLocCX5() {
  if (!banPhimActiveElCX5) return;
  if (banPhimActiveElCX5.id === "cx5-ten") onInputCX5();
  if (banPhimActiveElCX5.id === "cx1-ten" && typeof onInputCX1 === "function") onInputCX1();
  if (banPhimActiveElCX5.id === "qr-ten" && typeof onInputQR === "function") onInputQR();
  if (banPhimActiveElCX5.id === "cx5-sx-ten") onInputSXCX5();
  if (banPhimActiveElCX5.id === "cx5-sl-ten-tim") onInputSLLuotCX5();
}

function bpQcEnterCX5() {
  if (!banPhimActiveElCX5) return;
  if (banPhimActiveElCX5.id === "cx1-ten") {
    if (typeof filteredCX1 !== "undefined" && filteredCX1.length && typeof chonQCX1 === "function") {
      chonQCX1(filteredCX1[activeIndexCX1 >= 0 ? activeIndexCX1 : 0]);
    }
  } else if (banPhimActiveElCX5.id === "qr-ten") {
    if (typeof filteredQR !== "undefined" && filteredQR.length && typeof chonQCQR === "function") {
      chonQCQR(filteredQR[activeIndexQR >= 0 ? activeIndexQR : 0]);
    }
  } else if (banPhimActiveElCX5.id === "cx5-ten") {
    if (filteredCX5.length) chonQCX5(filteredCX5[activeIndexCX5 >= 0 ? activeIndexCX5 : 0]);
  } else if (banPhimActiveElCX5.id === "cx5-sx-ten") {
    if (filteredSXCX5.length) chonQCSXCX5(filteredSXCX5[activeIndexSXCX5 >= 0 ? activeIndexSXCX5 : 0]);
  } else if (banPhimActiveElCX5.id === "cx5-sl-ten-tim") {
    if (filteredSLLuotCX5.length) chonQCSLLuotCX5(filteredSLLuotCX5[activeIndexSLLuotCX5 >= 0 ? activeIndexSLLuotCX5 : 0]);
  }
}
window.bpQcEnterCX5 = bpQcEnterCX5;

window.addEventListener("load", function () {
  const todayStr = (typeof layNgayHomNayLocal === "function") ? layNgayHomNayLocal() : new Date().toISOString().split("T")[0];
  const ngayInput = document.getElementById("cx5-ngay");
  if (ngayInput) ngayInput.value = todayStr;

  const now = new Date();
  const monthKey = now.getMonth() + 1;
  const local = docMspCacheLocalCX5(monthKey, true);
  if (local && local.length > 0) {
    apDungMspListTheoLoaiCX5(local, monthKey);
  }
});