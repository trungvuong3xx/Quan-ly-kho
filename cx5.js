const API_CX5 = "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec";
const API_CX1_FOR_CX5 = "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec";

const CX5_LICHSU_KEY = "cx5_lich_su";
const CX5_LICHSU_SO_NGAY_GIU = 30;
const CX5_KG_MAX = 2000;

const CX5_LOAI_META = {
  NHAP_SX:     { label: "Nhập SX",      isXuat: false, fixedVung: "X5" },
  NHAP_X1:     { label: "Nhập X1",      isXuat: false, fixedVung: "X1" },
  X1_TRA:      { label: "X1 Trả",       isXuat: false, fixedVung: "X5" },
  MUA_NGOAI:   { label: "Mua ngoài",    isXuat: false, fixedVung: "X5" },
  NHAP_TRA:    { label: "Nhập Trả Dệt", isXuat: false, fixedVung: null },
  NHAP_TRA_SS: { label: "Nhập Trả SS",  isXuat: false, fixedVung: null },
  NHAP_TRA_VL: { label: "Nhập Trả VL",  isXuat: false, fixedVung: null },
  NHAP_TRA_NM: { label: "Nhập Trả NM",  isXuat: false, fixedVung: null },
  NHAP_TRA_GC: { label: "Nhập Trả GC",  isXuat: false, fixedVung: null },
  NHAP_TRA_KH: { label: "Nhập Trả KH",  isXuat: false, fixedVung: null },
  XUAT_55:     { label: "Xuất 55",      isXuat: true },
  XUAT_X1:     { label: "Xuất X1",      isXuat: true },
  XUAT_BT:     { label: "Xuất BT",      isXuat: true },
  XUAT_BAN:    { label: "Xuất Bán",     isXuat: true },
  GIA_CONG:    { label: "Gia Công",     isXuat: true },
  VA_LUOI:     { label: "Vá Lưới",      isXuat: true },
  XU_LY:       { label: "Xử Lý",        isXuat: true },
  NHA_MAY:     { label: "Nhà may",      isXuat: true },
  MAU:         { label: "Mẫu",          isXuat: true },
  XUAT_TRA_X1: { label: "Xuất Trả X1",  isXuat: true },
  XUAT_TRA_SS: { label: "Xuất Trả SS",  isXuat: true }
};

function chuanHoaLoaiCX5_(loai) {
  const k = String(loai || "").trim();
  if (CX5_LOAI_META[k]) return k;
  const legacyMap = {
    NHAP_FOR: "NHAP_X1",
    NHAP_TRA_DET: "NHAP_TRA",
    XUAT_SX: "XUAT_55",
    XUAT_TRA: "XUAT_TRA_X1",
    XUAT_GIACONG: "GIA_CONG",
    XUAT_VA: "VA_LUOI",
    XUAT_PHE: "VA_LUOI",
    XUAT_FOR: "XUAT_X1"
  };
  return legacyMap[k] || "NHAP_SX";
}

function isNhapTraCX5_(loai) {
  return chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX").indexOf("NHAP_TRA") === 0;
}

function isVungX1CX5_(v) {
  const s = String(v || "").trim().toUpperCase();
  return s === "X1" || s === "FOR";
}

function chuanHoaVungCX5_(v) {
  return isVungX1CX5_(v) ? "X1" : "X5";
}

function isLscxSourceCX5_(src) {
  return src === "LSCX" || src === "CX1";
}

function soBaoDongCX5_(r) {
  const n = parseInt(r && r.bao, 10);
  return (isFinite(n) && n >= 1) ? n : 1;
}

function parseKgInputCX5_(raw) {
  if (raw == null) return NaN;
  const s = String(raw).trim().replace(",", ".");
  if (!s) return NaN;
  const n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}

function round1CX5_(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

function toKgCentsCX5_(n) {
  return Math.round((Number(n) || 0) * 100);
}

function fmtKgExactCX5_(n) {
  const c = toKgCentsCX5_(n);
  const val = c / 100;
  return (Math.abs(c) % 10 !== 0) ? val.toFixed(2) : val.toFixed(1);
}

function coThapPhanThu2CX5_(rawVal) {
  const s = String(rawVal == null ? "" : rawVal).trim().replace(",", ".");
  if (!/^\d+\.\d{2,}$/.test(s)) return false;
  const frac = s.split(".")[1] || "";
  return /[1-9]/.test(frac.slice(1));
}

function xacNhanThapPhanThu2CX5_(rawVal, inputEl, onProceed) {
  if (!coThapPhanThu2CX5_(rawVal)) {
    if (typeof onProceed === "function") onProceed();
    return;
  }
  const cleanStr = String(rawVal == null ? "" : rawVal).trim().replace(",", ".");
  const focusBack = () => {
    if (!inputEl) return;
    try { inputEl.focus(); } catch (e) {}
    if (window.VirtualKeyboard && typeof window.VirtualKeyboard.open === "function") {
      try { window.VirtualKeyboard.open(inputEl, "decimal"); } catch (e) {}
    }
  };
  if (typeof moXacNhanCX5 !== "function") {
    if (typeof onProceed === "function") onProceed();
    return;
  }
  moXacNhanCX5(
    "Số kg " + cleanStr + " có đến 2 chữ số thập phân (thường chỉ nhập 1 số lẻ). Bạn có chắc chắn muốn nhập không?",
    onProceed,
    "Vẫn nhập",
    focusBack,
    "Sửa lại"
  );
}

function laKhopDoiChieuCX5_(khoKg, sxTong) {
  const k = Math.round((Number(khoKg) || 0) * 100);
  const s = Math.round((Number(sxTong) || 0) * 100);
  return k > 0 && s > 0 && k === s;
}

function hashStrCX5_(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function layNgayLocalCX5_() {
  if (typeof layNgayHomNayLocal === "function") return layNgayHomNayLocal();
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function tachThangTuNgayCX5_(dateStr) {
  const m = String(dateStr || "").trim().match(/^(\d{4})-(\d{1,2})-/);
  if (m) {
    const mm = parseInt(m[2], 10);
    if (mm >= 1 && mm <= 12) return mm;
  }
  return (new Date()).getMonth() + 1;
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
const mspSyncedFromServerCX5 = {};
let filteredCX5 = [];
let activeIndexCX5 = -1;
let dangHienGoiYCX5 = false;

let tonChuaXuatLSC5Map = {};
let tonChuaXuatCX1Map = {};
let dangTaiTonChuaXuatCX5 = false;
let tonLSC5LastFetchTs = 0;
let tonCX1LastFetchTs = 0;
let tonLSC5LastErrTs = 0;
let tonCX1LastErrTs = 0;
let filteredKgCandidatesCX5 = [];
let selectedKgCandidateCX5 = null;
const CX5_PENDING_MARKS_KEY = "cx5_pending_marks";

let doiChieuCX5 = {};
let doiChieuMoKhoaCX5 = {};
let doiChieuNgayListCX5 = [];
let doiChieuNgayActiveCX5 = "";
let doiChieuNgayDangSuaCX5 = null;
const expandedDcKeysCX5 = new Set();
let expandedDcFooterCX5 = false;

function nextDateStrCX5_(ymd) {
  const p = String(ymd || "").trim().split("-");
  const d = (p.length === 3)
    ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + 1)
    : new Date(Date.now() + 86400000);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function fmtNgayNganCX5_(ymd, kemThu) {
  const p = String(ymd || "").trim().split("-");
  if (p.length !== 3) return String(ymd || "");
  if (!kemThu) return p[2] + "/" + p[1];
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  const dow = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][d.getDay()] || "";
  return p[2] + "/" + p[1] + (dow ? (" (" + dow + ")") : "");
}

function damBaoNgayDoiChieuCX5_() {
  const baseDate = String(ngayCX5 || layNgayLocalCX5_()).trim();
  const seen = new Set();
  const next = [];
  if (baseDate) {
    next.push(baseDate);
    seen.add(baseDate);
  }
  if (Array.isArray(doiChieuNgayListCX5)) {
    doiChieuNgayListCX5.forEach(d => {
      const s = String(d || "").trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(s) && !seen.has(s)) {
        seen.add(s);
        next.push(s);
      }
    });
  }
  if (doiChieuCX5 && typeof doiChieuCX5 === "object") {
    Object.keys(doiChieuCX5).forEach(k => {
      const dc = doiChieuCX5[k];
      if (!dc || !Array.isArray(dc.sxEntries)) return;
      dc.sxEntries.forEach(raw => {
        if (raw && typeof raw === "object" && /^\d{4}-\d{2}-\d{2}$/.test(String(raw.dateStr || "").trim())) {
          const s = String(raw.dateStr).trim();
          if (!seen.has(s)) { seen.add(s); next.push(s); }
        }
      });
    });
  }
  if (next.length === 0) next.push(layNgayLocalCX5_());
  doiChieuNgayListCX5 = next;
  if (!doiChieuNgayActiveCX5 || !seen.has(doiChieuNgayActiveCX5)) {
    doiChieuNgayActiveCX5 = doiChieuNgayListCX5[0];
  }
  return doiChieuNgayListCX5;
}

function laCheDoDaNgayDoiChieuCX5_() {
  return damBaoNgayDoiChieuCX5_().length > 1;
}

function chuanHoaEntrySXCX5_(raw, fallbackDate, idx) {
  const fb = String(fallbackDate || ngayCX5 || layNgayLocalCX5_()).trim();
  if (raw && typeof raw === "object") {
    const ds = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.dateStr || "").trim()) ? String(raw.dateStr).trim() : fb;
    const baoNum = parseInt(raw.bao, 10);
    return {
      id: raw.id ? String(raw.id) : ("sx_" + idx),
      dateStr: ds,
      bao: (isFinite(baoNum) && baoNum > 0) ? baoNum : null,
      kg: Math.round((Number(raw.kg) || 0) * 100) / 100,
      daDongBo: !!raw.daDongBo
    };
  }
  return {
    id: "legacy_" + idx,
    dateStr: fb,
    bao: null,
    kg: Math.round((Number(raw) || 0) * 100) / 100,
    daDongBo: false
  };
}

function layDanhSachEntrySXCX5_(dc) {
  const arr = (dc && Array.isArray(dc.sxEntries)) ? dc.sxEntries : [];
  const fb = String(ngayCX5 || layNgayLocalCX5_()).trim();
  return arr.map((raw, idx) => chuanHoaEntrySXCX5_(raw, fb, idx));
}

function damBaoEntryObjListSXCX5_(key) {
  if (!doiChieuCX5[key]) return [];
  const fb = String(ngayCX5 || layNgayLocalCX5_()).trim();
  const arr = Array.isArray(doiChieuCX5[key].sxEntries) ? doiChieuCX5[key].sxEntries : [];
  doiChieuCX5[key].sxEntries = arr.map((raw, idx) => chuanHoaEntrySXCX5_(raw, fb, idx));
  return doiChieuCX5[key].sxEntries;
}

function tomTatDoiChieuQCCX5_(key, kho, dc, isMultiOpt) {
  const isMulti = (isMultiOpt !== undefined) ? !!isMultiOpt : laCheDoDaNgayDoiChieuCX5_();
  const entries = layDanhSachEntrySXCX5_(dc);
  const khoBao = Number(kho && kho.bao) || 0;
  const khoCents = toKgCentsCX5_(kho && kho.kg);
  const sxCents = entries.reduce((s, e) => s + toKgCentsCX5_(e.kg), 0);
  const sxTong = sxCents / 100;
  const sxBao = entries.reduce((s, e) => s + (e.bao && e.bao > 0 ? e.bao : 0), 0);
  const thieuBao = isMulti && entries.some(e => !(e.bao && e.bao > 0));
  const kgKhop = khoCents > 0 && sxCents > 0 && khoCents === sxCents;
  const baoKhop = !isMulti || (!thieuBao && sxBao === khoBao);
  const khop = kgKhop && baoKhop;

  const byDate = {};
  entries.forEach(e => {
    const ds = e.dateStr || String(ngayCX5 || layNgayLocalCX5_()).trim();
    if (!byDate[ds]) {
      byDate[ds] = { dateStr: ds, bao: 0, kgCents: 0, kg: 0, missingBao: false, syncedAll: true, entries: [], unsyncedEntries: [] };
    }
    byDate[ds].kgCents += toKgCentsCX5_(e.kg);
    byDate[ds].kg = byDate[ds].kgCents / 100;
    if (e.bao && e.bao > 0) byDate[ds].bao += e.bao;
    else byDate[ds].missingBao = true;
    if (!e.daDongBo) {
      byDate[ds].syncedAll = false;
      byDate[ds].unsyncedEntries.push(e);
    }
    byDate[ds].entries.push(e);
  });

  const dayList = damBaoNgayDoiChieuCX5_();
  const dayRows = [];
  const added = new Set();
  dayList.forEach(d => {
    if (byDate[d]) { dayRows.push(byDate[d]); added.add(d); }
  });
  Object.keys(byDate).sort().forEach(d => {
    if (!added.has(d)) dayRows.push(byDate[d]);
  });

  const unsyncedEntries = entries.filter(e => !e.daDongBo);
  return {
    entries,
    khoBao,
    khoCents,
    khoKg: khoCents / 100,
    sxCents,
    sxTong,
    sxBao,
    thieuBao,
    kgKhop,
    baoKhop,
    khop,
    dayRows,
    unsyncedEntries,
    hasUnsynced: unsyncedEntries.length > 0
  };
}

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
const expandedPalletKeysCX5 = new Set();
const expandedCandDetailCX5 = new Set();
const nguonGocCacheCX5 = {};
const UNG_VIEN_CACHE_TTL_MS = 30000;
const UNG_VIEN_PRELOAD_TTL_MS = 30 * 60 * 1000;
const UNG_VIEN_PRELOAD_STALE_MS = 3 * 60 * 1000;
const UNG_VIEN_PRELOAD_LS_KEY = "cx5_ungvien_preload_v1";
let ungVienCacheCX5 = { key: "", data: null, fetchedAt: 0 };
let ungVienPreloadCX5 = { dateStr: "", data: null, fetchedAt: 0, promise: null, supported: true };
let preloadTokenCX5 = 0;
let lastTongKgDsQcCX5 = [];

function xoaCacheUngVienCX5_(giuPreload) {
  ungVienCacheCX5 = { key: "", data: null, fetchedAt: 0 };
  if (!giuPreload) {
    preloadTokenCX5++;
    ungVienPreloadCX5 = { dateStr: "", data: null, fetchedAt: 0, promise: null, supported: ungVienPreloadCX5.supported };
    try { localStorage.removeItem(UNG_VIEN_PRELOAD_LS_KEY); } catch (e) {}
  }
}

function docPreloadLocalCX5_(dateStr) {
  if (!dateStr) return null;
  try {
    const raw = localStorage.getItem(UNG_VIEN_PRELOAD_LS_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || obj.dateStr !== dateStr || !obj.data || !obj.data._allMode) return null;
    if ((Date.now() - Number(obj.fetchedAt || 0)) >= UNG_VIEN_PRELOAD_TTL_MS) return null;
    return obj;
  } catch (e) {
    return null;
  }
}

function luuPreloadLocalCX5_(dateStr, data, fetchedAt) {
  if (!dateStr || !data || !data._allMode) return;
  try {
    localStorage.setItem(UNG_VIEN_PRELOAD_LS_KEY, JSON.stringify({
      dateStr: dateStr,
      fetchedAt: fetchedAt || Date.now(),
      data: data
    }));
  } catch (e) {}
}

function napNguonGocTuMapCX5_(res) {
  if (!res || typeof res !== "object") return;
  Object.keys(res).forEach(function (k) {
    const entry = res[k];
    if (!entry || !Array.isArray(entry.cu)) return;
    entry.cu.forEach(function (c) {
      if (c && c.row && Array.isArray(c.nguon) && c.nguon.length > 0) {
        nguonGocCacheCX5[c.row] = c.nguon;
      }
    });
  });
}

function taoKeyCacheUngVienCX5_(dsQC) {
  const list = Array.isArray(dsQC) ? dsQC : [];
  const norm = list
    .map(q => String((q && q.msp) || "").trim() + "|" + String((q && q.ten) || "").trim())
    .sort()
    .join(",");
  return String(ngayCX5 || "") + "::" + String(idPhienHienTaiC5 || "") + "::" + norm;
}

function formatBagPreviewFromNumsCX5_(kgList) {
  if (!Array.isArray(kgList) || kgList.length === 0) return "";
  const len = kgList.length;
  const firstVal = (Number(kgList[0]) || 0).toFixed(1);
  if (len === 1) return firstVal;
  const rightIdx = Math.min(5, Math.ceil(len / 2));
  if (kgList[rightIdx] !== undefined) {
    return firstVal + "-" + (Number(kgList[rightIdx]) || 0).toFixed(1);
  }
  return firstVal;
}

// Định dạng 2 bao đại diện 2 cột pallet (đầu cột trái - đầu cột phải) thống nhất cho Thẻ, Bảng Tổng kết & Lịch sử
function formatBagPreviewCX5_(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const len = rows.length;
  const firstVal = Number((rows[0] && rows[0].kg) || 0).toFixed(1);
  if (len === 1) return firstVal;
  const rightIdx = Math.min(5, Math.ceil(len / 2));
  if (rows[rightIdx] !== undefined) {
    return firstVal + "-" + Number((rows[rightIdx] && rows[rightIdx].kg) || 0).toFixed(1);
  }
  return firstVal;
}

// Nạp trước toàn bộ ứng viên ngày cũ (kèm chi tiết kg từng bao) ngay khi vào CX5 — không chặn UI
function preloadUngVienNgayCuCX5(dateStrOpt, forceRefresh) {
  const dateEl = typeof document !== "undefined" ? document.getElementById("cx5-ngay") : null;
  const dateStr = String(dateStrOpt || ngayCX5 || (dateEl && dateEl.value) || "").trim();
  if (!dateStr) return Promise.resolve(null);
  if (!ungVienPreloadCX5.supported && !forceRefresh) return Promise.resolve(null);

  const now = Date.now();
  if (!forceRefresh) {
    if (ungVienPreloadCX5.data && ungVienPreloadCX5.dateStr === dateStr && (now - ungVienPreloadCX5.fetchedAt) < UNG_VIEN_PRELOAD_TTL_MS) {
      return Promise.resolve(ungVienPreloadCX5.data);
    }
    if (ungVienPreloadCX5.promise && ungVienPreloadCX5.dateStr === dateStr) {
      return ungVienPreloadCX5.promise;
    }
    const localHit = docPreloadLocalCX5_(dateStr);
    if (localHit) {
      ungVienPreloadCX5 = {
        dateStr: dateStr,
        data: localHit.data,
        fetchedAt: localHit.fetchedAt,
        promise: null,
        supported: true
      };
      napNguonGocTuMapCX5_(localHit.data);
      // Nếu cache local còn rất mới (<30s) không cần gọi mạng thêm; nếu cũ hơn 30s âm thầm làm mới nền
      if ((now - localHit.fetchedAt) < UNG_VIEN_CACHE_TTL_MS) {
        return Promise.resolve(localHit.data);
      }
    }
  }

  if (ungVienPreloadCX5.dateStr !== dateStr || forceRefresh) {
    ungVienPreloadCX5.data = null;
    ungVienPreloadCX5.fetchedAt = 0;
  }
  const myPreToken = ++preloadTokenCX5;
  const p = callApiCX5({ action: "layUngVienGhepCX5", payload: { all: true, dateStr: dateStr } }).then(res => {
    if (ungVienPreloadCX5.promise === p) ungVienPreloadCX5.promise = null;
    if (myPreToken !== preloadTokenCX5) return null;
    if (!res || res.error) return null;
    if (res._allMode === true) {
      const ts = Date.now();
      ungVienPreloadCX5 = { dateStr: dateStr, data: res, fetchedAt: ts, promise: null, supported: true };
      napNguonGocTuMapCX5_(res);
      luuPreloadLocalCX5_(dateStr, res, ts);
      return res;
    }
    // GAS bản cũ chưa hỗ trợ chế độ all -> đánh dấu fallback an toàn về truy vấn theo dsQC
    ungVienPreloadCX5.supported = false;
    return null;
  }).catch(() => {
    if (ungVienPreloadCX5.promise === p) ungVienPreloadCX5.promise = null;
    return null;
  });

  ungVienPreloadCX5.dateStr = dateStr;
  ungVienPreloadCX5.promise = p;
  return p;
}
window.preloadUngVienNgayCuCX5 = preloadUngVienNgayCuCX5;

function isXuatCX5(loai) {
  const k = chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX");
  return !!(CX5_LOAI_META[k] && CX5_LOAI_META[k].isXuat);
}

function layNhanLoaiCX5(loai) {
  const k = chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX");
  return (CX5_LOAI_META[k] && CX5_LOAI_META[k].label) ? CX5_LOAI_META[k].label : k;
}
window.layNhanLoaiCX5 = layNhanLoaiCX5;

function locMspTheoLoaiCX5_(fullList, loai) {
  const arr = Array.isArray(fullList) ? fullList : [];
  const loaiChuan = chuanHoaLoaiCX5_(loai || loaiCX5 || "NHAP_SX");
  if (isXuatCX5(loaiChuan) || isNhapTraCX5_(loaiChuan)) return arr.slice();
  const meta = CX5_LOAI_META[loaiChuan];
  if (meta && meta.fixedVung === "X1") return arr.filter(i => isVungX1CX5_(i.vung));
  if (meta && meta.fixedVung === "X5") return arr.filter(i => !isVungX1CX5_(i.vung));
  const x5MspSet = new Set(arr.filter(i => !isVungX1CX5_(i.vung)).map(i => i.msp));
  return arr.filter(i => !isVungX1CX5_(i.vung) || !x5MspSet.has(i.msp));
}

function capNhatChiBaoVungCX5_(vung, daChon) {
  const el = document.getElementById("cx5-vung-indicator");
  if (!el) return;
  const mspVal = document.getElementById("cx5-msp") ? document.getElementById("cx5-msp").value.trim() : "";
  const isSelected = (daChon !== undefined) ? !!daChon : !!mspVal;
  const loaiChuan = chuanHoaLoaiCX5_(loaiCX5);
  const isXuat = isXuatCX5(loaiChuan);
  const hienVung = isXuat || isNhapTraCX5_(loaiChuan);
  if (!hienVung || !isSelected) {
    el.style.display = "none";
    el.className = "cx5-vung-indicator";
    el.innerHTML = "";
    return;
  }
  const v = chuanHoaVungCX5_(vung || (document.getElementById("cx5-vung") ? document.getElementById("cx5-vung").value : "X5"));
  const matchedItem = mspVal && Array.isArray(mspDataFullCX5)
    ? mspDataFullCX5.find(i => i && String(i.msp) === mspVal && chuanHoaVungCX5_(i.vung) === v)
    : null;
  let tonStr = "";
  if (matchedItem) {
    const tObj = (v === "X1") ? matchedItem.tonX1 : matchedItem.tonX5;
    if (tObj && (tObj.bao != null || tObj.kg != null)) {
      tonStr = ' <span style="margin-left:auto;font-family:var(--font-mono);font-size:11.5px;opacity:0.9;">Tồn: ' + (Number(tObj.bao) || 0) + 'b / ' + (Number(tObj.kg) || 0) + 'kg</span>';
    }
  }
  const nhanVung = isXuat ? "VÙNG XUẤT" : "VÙNG NHẬP";
  if (v === "X1") {
    el.className = "cx5-vung-indicator is-x1";
    el.innerHTML = '<i class="ti ti-package"></i> ' + nhanVung + ': CHỈ X1' + tonStr;
  } else {
    el.className = "cx5-vung-indicator is-x5";
    el.innerHTML = '<i class="ti ti-package"></i> ' + nhanVung + ': CHỈ X5' + tonStr;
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
  ghiChuCX5 = "";
  const ghichuWrap = document.getElementById("cx5-ghichu-wrap");
  if (ghichuWrap) ghichuWrap.style.display = "none";
  const ghichuInput = document.getElementById("cx5-ghichu");
  if (ghichuInput && ghichuInput.value !== "") {
    ghichuInput.value = "";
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
  const loaiChuan = chuanHoaLoaiCX5_(loaiCX5);
  const btn = document.getElementById("cx5-btn-dongbo-tructiep");
  if (btn) {
    const chuaDongBo = phienCX5.filter(r => !r.daDongBo);
    const chuaLscx = (!isXuat && loaiChuan !== "NHAP_SX")
      ? phienCX5.filter(r => !r.daDongBoLSC5)
      : [];
    const soBaoChuaDongBo = chuaDongBo.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    const coChuaDongBo = chuaDongBo.length > 0 || chuaLscx.length > 0;
    btn.disabled = !coChuaDongBo && phienCX5.length > 0;
    btn.classList.toggle("is-pending", coChuaDongBo);
    btn.classList.toggle("is-done", !coChuaDongBo && phienCX5.length > 0);
    if (!coChuaDongBo && phienCX5.length > 0) {
      btn.innerHTML = '<i class="ti ti-check"></i> ' + (isXuat ? 'Đã gửi Sheet XUẤT' : 'Đã đồng bộ đủ');
    } else if (chuaDongBo.length === 0 && chuaLscx.length > 0) {
      const soBaoLscx = chuaLscx.reduce((s, r) => s + soBaoDongCX5_(r), 0);
      btn.innerHTML = '<i class="ti ti-cloud-upload"></i> Gửi bù LSCX (' + soBaoLscx + ' bao)';
    } else {
      const nhan = isXuat ? 'Gửi lên Sheet XUẤT' : 'Đồng bộ lên Sheet';
      btn.innerHTML = '<i class="ti ti-cloud-upload"></i> ' + nhan + (soBaoChuaDongBo > 0 ? ' (' + soBaoChuaDongBo + ' bao)' : '');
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
        btnLsc5.innerHTML = '<i class="ti ti-checklist"></i> Gửi sang Sheet LSC5/LSCX (' + chuaMark.length + ' lô)';
      } else if (daMark.length > 0) {
        btnLsc5.innerHTML = '<i class="ti ti-check"></i> Đã gửi Sheet LSC5/LSCX';
      } else {
        btnLsc5.innerHTML = '<i class="ti ti-checklist"></i> Gửi sang Sheet LSC5/LSCX (0 lô)';
      }
    }
  }
}

function quayVeFormCX5() {
  if (typeof phienCX5 !== "undefined" && Array.isArray(phienCX5) && phienCX5.length > 0 && typeof luuPhienDoDangCX5 === "function") {
    luuPhienDoDangCX5();
  }
  closeDropdownCX5();
  closeDropdownKgCX5();
  const loaiList = document.getElementById("cx5-loai-list");
  if (loaiList) loaiList.style.display = "none";
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-nhap").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-form").style.display = "block";
  if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
    window.scrollTo(0, 0);
  }
}
window.quayVeFormCX5 = quayVeFormCX5;

async function callApiCX5(body, timeoutMs = 30000) {
  const payloadBody = Object.assign({}, body);
  if (!payloadBody.requestId && payloadBody.action && /^(submitEntryX5|batchSubmitEntryX5|ghiGhepCX5|xoaUngVienGhepCX5|danhDauXuatLSC5|ghiLSCX|danhDauXuatLSCX|danhDauXuatCX1)$/.test(payloadBody.action)) {
    payloadBody.requestId = (window.ScannerCore && typeof window.ScannerCore.taoRequestId === "function")
      ? window.ScannerCore.taoRequestId("cx5_" + payloadBody.action)
      : ("cx5_" + Date.now());
  }
  if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
    try {
      return await window.APP_CONFIG.postGas("CHI_2027", payloadBody, { timeoutMs });
    } catch (err) {
      if (err && err.isTimeout) throw new Error("TIMEOUT_ERR: " + err.message);
      if (err && err.isNetwork) throw new Error("NETWORK_ERR: " + err.message);
      throw err;
    }
  }
  const endpoint = (window.APP_CONFIG && window.APP_CONFIG.ENDPOINTS && (window.APP_CONFIG.ENDPOINTS.CHI_2027 || window.APP_CONFIG.ENDPOINTS.TON_KHO_CX5)) || API_CX5;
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
  // Kiến trúc CHỈ 2027: LSCX nằm ngay trong cùng file CHỈ 2027 nên gọi thẳng về endpoint CHI_2027
  return await callApiCX5(body, timeoutMs);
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
  return String(msp == null ? "" : msp).trim() + "|" + String(ten == null ? "" : ten).trim();
}

function luuPhienDoDangCX5() {
  const ghichuEl = document.getElementById("cx5-ghichu");
  if (ghichuEl && loaiCX5 !== "NHAP_SX") ghiChuCX5 = ghichuEl.value || "";
  try {
    localStorage.setItem("cx5_phien_dodang", JSON.stringify({
      phienCX5, ngayCX5, loaiCX5, ghiChuCX5, capNhat: new Date().toISOString(),
      idPhienHienTaiC5, seqCX5, doiChieuCX5, doiChieuMoKhoaCX5,
      doiChieuNgayListCX5, doiChieuNgayActiveCX5, dangKetThucCX5,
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
    const raw = localStorage.getItem("cx5_msp_cache_2027_" + monthKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;
    if (!boQuaHanSuDung && Date.now() - parsed.savedAt > CX5_MSP_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch (e) { return null; }
}

function luuMspCacheLocalCX5(monthKey, data) {
  try { localStorage.setItem("cx5_msp_cache_2027_" + monthKey, JSON.stringify({ data, savedAt: Date.now() })); } catch (e) { }
}

function apDungMspListTheoLoaiCX5(fullList, monthKey) {
  mspDataFullCX5 = Array.isArray(fullList) ? fullList : [];
  if (typeof tkChuanBiChiMucDanhSach === "function") {
    tkChuanBiChiMucDanhSach(mspDataFullCX5);
  }
  if (monthKey) {
    mspCacheFullX5[monthKey] = mspDataFullCX5;
    mspCacheX5[monthKey] = mspDataFullCX5.filter(i => !isVungX1CX5_(i.vung));
  }
  mspDataCX5 = locMspTheoLoaiCX5_(mspDataFullCX5, loaiCX5);
}

let taiDanhSachTokenCX5 = 0;

async function taiDanhSachQCX5(dateStr, forceRefresh) {
  const myToken = ++taiDanhSachTokenCX5;
  const monthKey = tachThangTuNgayCX5_(dateStr);
  const tenEl = document.getElementById("cx5-ten");
  const unlockTenEl = () => {
    if (tenEl) {
      tenEl.disabled = false;
      tenEl.placeholder = "";
    }
  };

  // 1. Nếu đã có trong RAM VÀ đã từng sync từ server trong phiên app -> Nạp ngay 0ms
  if (!forceRefresh && mspSyncedFromServerCX5[monthKey] && mspCacheFullX5[monthKey] && mspCacheFullX5[monthKey].length > 0) {
    apDungMspListTheoLoaiCX5(mspCacheFullX5[monthKey], monthKey);
    unlockTenEl();
    return;
  }

  // 2. Nếu có trong RAM (preload từ localStorage lúc load) hoặc LocalStorage -> Nạp ngay 0ms + cập nhật ngầm từ server
  if (!forceRefresh) {
    const local = (mspCacheFullX5[monthKey] && mspCacheFullX5[monthKey].length > 0)
      ? mspCacheFullX5[monthKey]
      : docMspCacheLocalCX5(monthKey, true);
    if (local && local.length > 0) {
      apDungMspListTheoLoaiCX5(local, monthKey);
      unlockTenEl();

      // Cập nhật ngầm danh sách mới từ Apps Script server (không chặn UI)
      callApiCX5({ action: "khoiTaoForm", dateStr, forceRefresh: false }).then(res => {
        if (myToken !== taiDanhSachTokenCX5) return;
        if (res && res.mspList && Array.isArray(res.mspList) && res.mspList.length > 0) {
          mspSyncedFromServerCX5[monthKey] = true;
          apDungMspListTheoLoaiCX5(res.mspList, monthKey);
          luuMspCacheLocalCX5(monthKey, res.mspList);
          const ddEl = document.getElementById("cx5-dropdown");
          if (ddEl && ddEl.classList.contains("open")) {
            if (tenEl && tenEl.value.trim()) onInputCX5();
            else if (dangHienGoiYCX5) hienGoiYQCCX5();
          }
        }
      }).catch(() => { });
      return;
    }
  }

  // 3. Chỉ khi chưa có dữ liệu local (hoặc bấm forceRefresh), mới hiện loading chờ server
  if (typeof showLoading === "function") showLoading(true);
  if (tenEl) {
    tenEl.placeholder = "";
    tenEl.disabled = true;
  }

  try {
    const res = await callApiCX5({ action: "khoiTaoForm", dateStr, forceRefresh: !!forceRefresh });
    if (myToken !== taiDanhSachTokenCX5) return;
    if (res.error) { showCanhBaoCX5(res.error); mspDataCX5 = []; mspDataFullCX5 = []; }
    else if (!res.exists) { showCanhBaoCX5('Chưa có sheet tháng "' + res.sheetName + '"'); mspDataCX5 = []; mspDataFullCX5 = []; }
    else {
      const fullList = res.mspList || [];
      mspSyncedFromServerCX5[monthKey] = true;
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
    if (myToken === taiDanhSachTokenCX5) {
      if (typeof showLoading === "function") showLoading(false);
      unlockTenEl();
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

function resetTrangThaiUIPhienCX5_() {
  cx5DoiChieuFilter = "ALL";
  ["KHOP", "LECH", "KHO_ONLY", "SX_ONLY"].forEach(t => {
    const el = document.getElementById("cx5-tab-" + t);
    if (el) el.classList.remove("active");
  });
  expandedChiTietCX5.clear();
  expandedPalletKeysCX5.clear();
  expandedCandDetailCX5.clear();
  expandedDcKeysCX5.clear();
  expandedDcFooterCX5 = false;
  doiChieuNgayDangSuaCX5 = null;
  tokenUngVienCX5++;
  dangTaiUngVienCX5 = false;
  loiTaiUngVienCX5 = false;
}

function batDauCX5() {
  const inputEl = document.getElementById("cx5-ngay");
  if (inputEl && !inputEl.value) {
    inputEl.value = layNgayLocalCX5_();
  }
  const chonNgay = inputEl ? inputEl.value : layNgayLocalCX5_();

  const loaiEl = document.getElementById("cx5-loai");
  const chonLoai = chuanHoaLoaiCX5_((loaiEl && loaiEl.value) ? loaiEl.value : "NHAP_SX");

  // Nhập X1 nối thẳng vào màn quét Chỉ X1 hiện tại (không ghi đè ngayCX5/loaiCX5 của phiên X5 đang có)
  if (chonLoai === "NHAP_X1") {
    const cx1Ngay = document.getElementById("cx1-ngay");
    if (cx1Ngay) cx1Ngay.value = chonNgay;
    if (typeof diToiTab === "function") diToiTab("chiFor");
    if (typeof batDauCX1 === "function") batDauCX1("quet");
    return;
  }

  let phienCu = null;
  try { phienCu = JSON.parse(localStorage.getItem("cx5_phien_dodang")); } catch (e) { }
  if (phienCu && Array.isArray(phienCu.phienCX5) && phienCu.phienCX5.length > 0) {
    const tenLoaiCu = layNhanLoaiCX5(phienCu.loaiCX5 || "NHAP_SX");
    moXacNhanCX5(
      "Bạn đang có phiên Chỉ X5 (" + tenLoaiCu + ") dở dang (" + phienCu.phienCX5.length + " dòng, ngày " + phienCu.ngayCX5 + "). Tiếp tục phiên đó hay bắt đầu phiên mới?",
      () => { xoaPhienDoDangCX5(); batDauPhienMoiCX5(chonNgay, chonLoai); },
      "Bắt đầu mới",
      () => { khoiPhucCX5(phienCu); },
      "Tiếp tục",
      { isChoice: true }
    );
    return;
  }

  batDauPhienMoiCX5(chonNgay, chonLoai);
}

function batDauPhienMoiCX5(ngayOpt, loaiOpt) {
  const inputEl = document.getElementById("cx5-ngay");
  ngayCX5 = ngayOpt || (inputEl && inputEl.value) || layNgayLocalCX5_();
  const loaiEl = document.getElementById("cx5-loai");
  loaiCX5 = chuanHoaLoaiCX5_(loaiOpt || ((loaiEl && loaiEl.value) ? loaiEl.value : (loaiCX5 || "NHAP_SX")));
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
  doiChieuNgayListCX5 = [ngayCX5];
  doiChieuNgayActiveCX5 = ngayCX5;
  doiChieuNgayDangSuaCX5 = null;
  luotDemCX5 = 0;
  luotHienTaiCX5 = null;
  tongKgDataCX5 = {};
  tongKetPhienCX5 = [];
  resetTrangThaiUIPhienCX5_();
  xoaCacheUngVienCX5_(true);

  document.getElementById("cx5-form").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
  document.getElementById("cx5-ngay-hienthi").textContent = ngayCX5;
  resetKhoaQCCX5();
  capNhatGiaoDienTheoLoaiCX5();
  capNhatDongPendingCX5();

  renderBangChiTietCX5();
  renderBangTongHopCX5();

  // Nạp danh sách QC ngầm phía sau (0ms không chặn UI)
  taiDanhSachQCX5(ngayCX5, false).catch(() => {});
  if (isXuatCX5(loaiCX5)) {
    taiTonChuaXuatCX5(false).catch(() => {});
  } else {
    // Load sẵn ứng viên ngày cũ toàn kho ngay khi bắt đầu phiên Nhập SX
    preloadUngVienNgayCuCX5(ngayCX5, false);
  }
}

async function khoiPhucCX5(state) {
  if (!state || typeof state !== "object") return;
  const rawList = Array.isArray(state.phienCX5) ? state.phienCX5 : [];
  phienCX5 = rawList.map(r => ({ ...r, thoiGian: r && r.thoiGian ? new Date(r.thoiGian) : new Date() }));
  ngayCX5 = state.ngayCX5 || layNgayLocalCX5_();
  loaiCX5 = chuanHoaLoaiCX5_(state.loaiCX5 || "NHAP_SX");
  ghiChuCX5 = state.ghiChuCX5 || "";
  selectedKgCandidateCX5 = null;

  const loaiEl = document.getElementById("cx5-loai");
  if (loaiEl) loaiEl.value = loaiCX5;
  const btnSpan = document.querySelector("#cx5-loai-btn span");
  if (btnSpan) btnSpan.textContent = layNhanLoaiCX5(loaiCX5);

  idPhienHienTaiC5 = state.idPhienHienTaiC5 || (Date.now() + "-" + Math.random().toString(36).slice(2));
  const phienLucKhoiPhuc = idPhienHienTaiC5;
  seqCX5 = Number(state.seqCX5) || phienCX5.reduce((m, r) => Math.max(m, Number(r && r.seq) || 0), 0);
  doiChieuCX5 = state.doiChieuCX5 && typeof state.doiChieuCX5 === "object" ? state.doiChieuCX5 : {};
  doiChieuMoKhoaCX5 = state.doiChieuMoKhoaCX5 && typeof state.doiChieuMoKhoaCX5 === "object" ? state.doiChieuMoKhoaCX5 : {};
  doiChieuNgayListCX5 = Array.isArray(state.doiChieuNgayListCX5) ? state.doiChieuNgayListCX5.slice() : [ngayCX5];
  doiChieuNgayActiveCX5 = state.doiChieuNgayActiveCX5 || ngayCX5;
  damBaoNgayDoiChieuCX5_();
  dangKetThucCX5 = !!state.dangKetThucCX5;
  luotDemCX5 = Number(state.luotDemCX5) || phienCX5.reduce((m, r) => Math.max(m, Number(r && r.luot) || 0), 0);
  luotHienTaiCX5 = state.luotHienTaiCX5 || null;
  tongKgDataCX5 = state.tongKgDataCX5 && typeof state.tongKgDataCX5 === "object" ? state.tongKgDataCX5 : {};
  tongKetPhienCX5 = Array.isArray(state.tongKetPhienCX5) ? state.tongKetPhienCX5 : [];
  resetTrangThaiUIPhienCX5_();
  xoaCacheUngVienCX5_(true);

  document.getElementById("cx5-form").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
  document.getElementById("cx5-ngay-hienthi").textContent = ngayCX5;
  resetKhoaQCCX5();
  capNhatGiaoDienTheoLoaiCX5();
  capNhatDongPendingCX5();

  // Render ngay lập tức 0ms không chờ mạng để tránh hiển thị dữ liệu phiên cũ khi đổi tháng
  renderBangChiTietCX5();
  renderBangTongHopCX5();

  // Preload ứng viên ngày cũ song song ngay lập tức (không chờ taiDanhSachQCX5 xong)
  if (!isXuatCX5(loaiCX5)) {
    preloadUngVienNgayCuCX5(ngayCX5, false);
  }

  await taiDanhSachQCX5(ngayCX5, false);
  if (idPhienHienTaiC5 !== phienLucKhoiPhuc) return;
  if (isXuatCX5(loaiCX5)) {
    taiTonChuaXuatCX5(false).catch(() => {});
  }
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
  if (vungEl) vungEl.value = "X5";
  selectedKgCandidateCX5 = null;
  capNhatChiBaoVungCX5_("X5", false);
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
  if (vungEl) vungEl.value = "X5";
  const kgEl = document.getElementById("cx5-kg");
  if (kgEl) kgEl.value = "";
  const baoEl = document.getElementById("cx5-bao");
  if (baoEl) baoEl.value = "1";
  selectedKgCandidateCX5 = null;
  capNhatChiBaoVungCX5_("X5", false);
  closeDropdownKgCX5();
}

function highlightTimKiemCX5_(text, query) {
  const orig = String(text == null ? "" : text);
  const qRaw = String(query == null ? "" : query).trim();
  if (!orig || !qRaw) return escHtmlCX5(orig);

  let normStr = "";
  const normToOrig = [];
  let compactStr = "";
  const compactToOrig = [];
  for (let i = 0; i < orig.length; i++) {
    const chNorm = orig[i].normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
    for (let j = 0; j < chNorm.length; j++) {
      const c = chNorm[j];
      normStr += c;
      normToOrig.push(i);
      if (/[a-z0-9]/.test(c)) {
        compactStr += c;
        compactToOrig.push(i);
      }
    }
  }

  const qNorm = boDauCX5(qRaw).toLowerCase().trim();
  const qClean = qNorm.replace(/[^a-z0-9]+/g, " ").trim();
  const qWords = qClean ? qClean.split(" ") : [];
  const qCompact = qClean.replace(/\s+/g, "");
  const ranges = [];

  for (let w = 0; w < qWords.length; w++) {
    const word = qWords[w];
    if (!word) continue;
    let from = 0;
    while (from < normStr.length) {
      const pos = normStr.indexOf(word, from);
      if (pos === -1) break;
      const startOrig = normToOrig[pos];
      const endOrig = normToOrig[pos + word.length - 1] + 1;
      ranges.push([startOrig, endOrig]);
      from = pos + word.length;
    }
  }

  if (ranges.length === 0 && qCompact.length >= 3) {
    let from = 0;
    while (from < compactStr.length) {
      const pos = compactStr.indexOf(qCompact, from);
      if (pos === -1) break;
      const startOrig = compactToOrig[pos];
      const endOrig = compactToOrig[pos + qCompact.length - 1] + 1;
      ranges.push([startOrig, endOrig]);
      from = pos + qCompact.length;
    }
  }

  if (ranges.length === 0) return escHtmlCX5(orig);
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged = [ranges[0].slice()];
  for (let i = 1; i < ranges.length; i++) {
    const last = merged[merged.length - 1];
    if (ranges[i][0] <= last[1]) {
      if (ranges[i][1] > last[1]) last[1] = ranges[i][1];
    } else {
      merged.push(ranges[i].slice());
    }
  }

  let html = "";
  let cursor = 0;
  for (let i = 0; i < merged.length; i++) {
    const [s, e] = merged[i];
    if (s > cursor) html += escHtmlCX5(orig.slice(cursor, s));
    html += '<mark class="cx5-hl">' + escHtmlCX5(orig.slice(s, e)) + "</mark>";
    cursor = e;
  }
  if (cursor < orig.length) html += escHtmlCX5(orig.slice(cursor));
  return html;
}

function cuonMucActiveDropdownCX5_(el) {
  if (!el) return;
  const activeEl = el.querySelector(".cx5-dropdown-item.active");
  if (activeEl && typeof activeEl.scrollIntoView === "function") {
    try { activeEl.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }
}

function demSoLoTonChoQCCX5_(item) {
  if (!item || !isXuatCX5(loaiCX5)) return 0;
  const isX1 = isVungX1CX5_(item.vung);
  const keys = [];
  const mspClean = String(item.msp || "").trim();
  const tenClean = String(item.ten || "").trim();
  if (mspClean) keys.push(mspClean);
  if (tenClean && tenClean !== mspClean) keys.push(tenClean);
  if (keys.length === 0) return 0;

  const usedLotRowsLSC5 = new Set();
  const usedLotRowsLSCX = new Set();
  const usedBagKeysLSC5 = new Set();
  if (Array.isArray(phienCX5)) {
    phienCX5.forEach(r => {
      if (r && r.lsc5Mark) {
        const m = r.lsc5Mark;
        if (isLscxSourceCX5_(m.source)) {
          if (m.type === "LOT" && m.row) usedLotRowsLSCX.add(Number(m.row));
        } else {
          if (m.type === "LOT" && m.row) usedLotRowsLSC5.add(Number(m.row));
          if (m.type === "BAG" && m.bagRow && m.bagCol) {
            usedBagKeysLSC5.add(Number(m.bagRow) + "_" + Number(m.bagCol));
          }
        }
      }
    });
  }

  let count = 0;
  if (!isX1 && tonChuaXuatLSC5Map) {
    const seen5 = new Set();
    keys.forEach(k => {
      const arr = tonChuaXuatLSC5Map[k];
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i++) {
        const lot = arr[i];
        if (!lot) continue;
        const rNum = Number(lot.row) || 0;
        if (rNum > 0) {
          if (seen5.has(rNum)) continue;
          seen5.add(rNum);
          if (usedLotRowsLSC5.has(rNum)) continue;
        }
        if (Array.isArray(lot.bags) && lot.bags.length > 0) {
          if (!lot.bags.some(b => !usedBagKeysLSC5.has(Number(b.row) + "_" + Number(b.col)))) continue;
        } else if ((Number(lot.bao) || 0) <= 0 || (Number(lot.kg) || 0) <= 0) {
          continue;
        }
        count++;
      }
    });
  }

  if (tonChuaXuatCX1Map) {
    const seenX = new Set();
    keys.forEach(k => {
      const arr = tonChuaXuatCX1Map[k];
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i++) {
        const lot = arr[i];
        if (!lot) continue;
        if (isX1 !== isVungX1CX5_(lot.vung || "X1")) continue;
        const rNum = Number(lot.row) || 0;
        if (rNum > 0) {
          if (seenX.has(rNum)) continue;
          seenX.add(rNum);
          if (usedLotRowsLSCX.has(rNum)) continue;
        }
        if ((Number(lot.bao) || 0) <= 0 || (Number(lot.kg) || 0) <= 0) continue;
        count++;
      }
    });
  }
  return count;
}

function onInputCX5() {
  document.getElementById("cx5-msp").value = "";
  capNhatChiBaoVungCX5_("X5", false);
  const query = document.getElementById("cx5-ten").value.trim();
  if (!query) { hienGoiYQCCX5(); return; }
  dangHienGoiYCX5 = false;
  const allowDualVung = isXuatCX5(loaiCX5) || isNhapTraCX5_(loaiCX5);
  if (typeof tkLocDanhSach === "function") {
    filteredCX5 = tkLocDanhSach(mspDataCX5, query, 50, allowDualVung);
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
  const tenEl = document.getElementById("cx5-ten");
  if (tenEl && tenEl.value.trim()) {
    onInputCX5();
    return;
  }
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
  if (!el) return;
  const query = document.getElementById("cx5-ten") ? document.getElementById("cx5-ten").value.trim() : "";
  if (filteredCX5.length === 0) {
    if (!query) {
      el.classList.remove("open");
      el.innerHTML = "";
      return;
    }
    let msg = 'Không tìm thấy quy cách "<b>' + escHtmlCX5(query) + '</b>"';
    if (loaiCX5 === "NHAP_SX" && typeof tkLocDanhSach === "function" && Array.isArray(mspDataFullCX5) && mspDataFullCX5.length > 0) {
      const matchFull = tkLocDanhSach(mspDataFullCX5, query, 3, true);
      if (matchFull.some(it => it && isVungX1CX5_(it.vung))) {
        msg = 'Không tìm thấy ở Chỉ X5 — mã này thuộc <b>Chỉ X1</b> (chọn Nhập X1 / Xuất)';
      }
    }
    el.innerHTML = '<div class="cx5-dropdown-empty">' + msg + "</div>";
    el.classList.add("open");
    return;
  }
  const tieuDe = dangHienGoiYCX5
    ? '<div class="cx5-dropdown-title">Gợi ý quy cách thường dùng</div>'
    : "";
  const isXuatMode = isXuatCX5(loaiCX5);
  el.innerHTML = tieuDe + filteredCX5.map((item, idx) => {
    const tenHtml = dangHienGoiYCX5 ? escHtmlCX5(item.ten) : highlightTimKiemCX5_(item.ten, query);
    const x1Tag = isVungX1CX5_(item.vung) ? '<span class="cx5-x1-tag">X1</span>' : "";
    const soLo = isXuatMode ? demSoLoTonChoQCCX5_(item) : 0;
    const stockTag = soLo > 0 ? '<span class="cx5-stock-tag">' + soLo + " lô</span>" : "";
    return '<div class="cx5-dropdown-item' + (idx === activeIndexCX5 ? " active" : "") + '" data-idx="' + idx + '">' +
      '<span class="cx5-dd-main">' + tenHtml + x1Tag + "</span>" + stockTag + "</div>";
  }).join("");
  el.classList.add("open");
  cuonMucActiveDropdownCX5_(el);
  Array.from(el.querySelectorAll(".cx5-dropdown-item")).forEach(child => {
    child.addEventListener("mousedown", e => {
      e.preventDefault();
      const idx = parseInt(child.getAttribute("data-idx"), 10);
      if (!isNaN(idx) && filteredCX5[idx]) chonQCX5(filteredCX5[idx]);
    });
  });
}

function closeDropdownCX5() {
  filteredCX5 = [];
  activeIndexCX5 = -1;
  dangHienGoiYCX5 = false;
  const el = document.getElementById("cx5-dropdown");
  if (el) {
    el.classList.remove("open");
    el.innerHTML = "";
  }
}

function chonQCX5(item) {
  if (!item) return;
  document.getElementById("cx5-ten").value = item.ten;
  document.getElementById("cx5-msp").value = item.msp;
  const vungEl = document.getElementById("cx5-vung");
  const itemVung = chuanHoaVungCX5_(item.vung);
  if (vungEl) vungEl.value = itemVung;
  selectedKgCandidateCX5 = null;
  if (typeof tkGhiNhanTanSuat === "function") {
    tkGhiNhanTanSuat(item.ten);
  }
  item.count = (Number(item.count) || 0) + 1;
  closeDropdownCX5();
  khoaQCCX5(item.msp, item.ten, itemVung);

  // Đặt lại luotHienTaiCX5 = null để khi thực sự bấm "Thêm vào đợt" mới tăng luotDemCX5 đúng 1 lần
  // (tránh nhảy cóc lượt rỗng ở Xuất & khi bấm Đổi QC mà chưa thêm dòng nào)
  luotHienTaiCX5 = null;
  flushQuickMarksCX5_();

  const kgEl = document.getElementById("cx5-kg");
  if (kgEl) {
    kgEl.focus();
    if (isXuatCX5(loaiCX5)) {
      hienGoiYKgCX5();
    }
  }
}

function locBoMarkDangChoKhoiTonMapCX5_() {
  const applyList = (marks, source) => {
    (marks || []).forEach(m => {
      if (!m) return;
      xoaBoUngVienKhoiCacheLocalCX5({
        kind: m.type === "BAG" ? "BAG" : "LOT",
        source: source,
        msp: m.msp || "",
        cacheKey: m.cacheKey || m.ten || "",
        row: m.row || m.lotRow,
        lotRow: m.lotRow || m.row,
        bagRow: m.bagRow,
        bagCol: m.bagCol
      });
    });
  };
  applyList(quickMarkBufferCX5.lsc5, "LSC5");
  applyList(quickMarkBufferCX5.cx1, "LSCX");
  try {
    docPendingMarksCX5().forEach(mk => {
      if (!mk) return;
      applyList(mk.lsc5Marks, "LSC5");
      applyList(mk.cx1Marks, "LSCX");
      applyList(mk.lscxMarks, "LSCX");
    });
  } catch (e) {}
}

async function taiTonChuaXuatCX5(forceRefresh) {
  const now = Date.now();
  const needLsc5 = forceRefresh || (tonLSC5LastFetchTs === 0 || (now - tonLSC5LastFetchTs) >= 120000) && (now - tonLSC5LastErrTs) >= 15000;
  const needLscx = forceRefresh || (tonCX1LastFetchTs === 0 || (now - tonCX1LastFetchTs) >= 120000) && (now - tonCX1LastErrTs) >= 15000;
  if (!needLsc5 && !needLscx) return;
  dangTaiTonChuaXuatCX5 = true;
  try {
    const tasks = [];
    if (needLsc5) {
      tasks.push(callApiCX5({ action: "layTonChuaXuatLSC5", payload: {} }).then(res => {
        if (res && res.itemsByMsp) {
          tonChuaXuatLSC5Map = res.itemsByMsp;
          tonLSC5LastFetchTs = Date.now();
          tonLSC5LastErrTs = 0;
        } else {
          tonLSC5LastErrTs = Date.now();
        }
      }).catch(() => { tonLSC5LastErrTs = Date.now(); }));
    }
    if (needLscx) {
      tasks.push(callApiCX5({ action: "layTonChuaXuatLSCX", payload: {} }, 20000).then(j => {
        if (j && j.itemsByMsp) {
          tonChuaXuatCX1Map = j.itemsByMsp;
          tonCX1LastFetchTs = Date.now();
          tonCX1LastErrTs = 0;
        } else {
          tonCX1LastErrTs = Date.now();
        }
      }).catch(() => { tonCX1LastErrTs = Date.now(); }));
    }
    await Promise.all(tasks);
    locBoMarkDangChoKhoiTonMapCX5_();
  } finally {
    dangTaiTonChuaXuatCX5 = false;
    capNhatDropdownKgNeuDangMoCX5_();
    if (isXuatCX5(loaiCX5)) {
      const dQc = document.getElementById("cx5-dropdown");
      if (dQc && dQc.classList.contains("open")) renderDropdownCX5();
    }
  }
}
window.taiTonChuaXuatCX5 = taiTonChuaXuatCX5;

function capNhatDropdownKgNeuDangMoCX5_() {
  if (!isXuatCX5(loaiCX5)) return;
  const kgEl = document.getElementById("cx5-kg");
  const ddEl = document.getElementById("cx5-kg-dropdown");
  const vkEl = (typeof banPhimActiveElCX5 !== "undefined") ? banPhimActiveElCX5 : null;
  const isFocused = !!(kgEl && (document.activeElement === kgEl || vkEl === kgEl));
  const isOpen = !!(ddEl && ddEl.classList.contains("open"));
  if (isFocused || isOpen) {
    onInputKgCX5();
  }
}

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
      const tenEl = document.getElementById("cx5-ten");
      if (tenEl && found.ten && tenEl.value.trim() !== found.ten) tenEl.value = found.ten;
      if (found.vung) {
        const vungEl = document.getElementById("cx5-vung");
        if (vungEl) vungEl.value = chuanHoaVungCX5_(found.vung);
      }
    }
  }
  return mspClean;
}

function parseNgayTonToNumCX5_(dStr) {
  const s = String(dStr == null ? "" : dStr).trim().split(/[\sT]/)[0];
  if (!s) return 0;
  let p = s.split("-");
  if (p.length === 3) {
    if (p[0].length === 4) return parseInt(p[0] + p[1].padStart(2, "0") + p[2].padStart(2, "0"), 10) || 0;
    return parseInt(p[2] + p[1].padStart(2, "0") + p[0].padStart(2, "0"), 10) || 0;
  }
  p = s.split("/");
  if (p.length === 3) {
    if (p[0].length === 4) return parseInt(p[0] + p[1].padStart(2, "0") + p[2].padStart(2, "0"), 10) || 0;
    return parseInt(p[2] + p[1].padStart(2, "0") + p[0].padStart(2, "0"), 10) || 0;
  }
  return 0;
}

function layUngVienKgChoQCCX5(msp, vung, queryStr) {
  const tenEl = document.getElementById("cx5-ten");
  const tenClean = tenEl ? tenEl.value.trim() : "";
  const mspClean = resolveMspFromTenCX5(msp, tenClean);
  if (!mspClean && !tenClean) return [];
  const isX1 = isVungX1CX5_(vung);
  const keysToRead = [];
  if (mspClean) keysToRead.push(mspClean);
  if (tenClean && tenClean !== mspClean) keysToRead.push(tenClean);
  const q = String(queryStr || "").trim().replace(/,/g, ".").toLowerCase();
  const khopKg = (kgNum, lbl) => {
    if (!q) return true;
    if (String(kgNum).includes(q)) return true;
    if (Number.isFinite(kgNum) && (kgNum.toFixed(1).includes(q) || kgNum.toFixed(2).includes(q))) return true;
    return String(lbl || "").toLowerCase().includes(q);
  };

  // Tập các lô và bao lẻ đã được chọn vào phienCX5 trong phiên hiện tại (tách riêng LSC5 & LSCX)
  const usedLotRowsLSC5 = new Set();
  const usedLotRowsLSCX = new Set();
  const usedBagKeysLSC5 = new Set();
  phienCX5.forEach(r => {
    if (r.lsc5Mark) {
      const m = r.lsc5Mark;
      const isSrcLscx = isLscxSourceCX5_(m.source);
      if (isSrcLscx) {
        if (m.type === "LOT" && m.row) usedLotRowsLSCX.add(Number(m.row));
      } else {
        if (m.type === "LOT" && m.row) usedLotRowsLSC5.add(Number(m.row));
        if (m.type === "BAG" && m.bagRow && m.bagCol) {
          usedBagKeysLSC5.add(Number(m.bagRow) + "_" + Number(m.bagCol));
        }
      }
    }
  });

  const lotCandidates = [];
  const bagCandidates = [];

  // 1) Nguồn LSC5 (chỉ tồn tại ở vùng X5 — Nhập SX)
  if (!isX1) {
    const seenLsc5Rows = new Set();
    const rawLsc5 = [];
    keysToRead.forEach(k => {
      const arr = tonChuaXuatLSC5Map[k];
      if (!Array.isArray(arr)) return;
      arr.forEach(lot => {
        if (!lot) return;
        const rNum = Number(lot.row);
        if (rNum > 0) {
          if (seenLsc5Rows.has(rNum)) return;
          seenLsc5Rows.add(rNum);
        }
        rawLsc5.push({ lot: lot, cacheKey: k });
      });
    });

    for (let i = 0; i < rawLsc5.length; i++) {
      const entry = rawLsc5[i];
      const lot = entry && entry.lot;
      const cacheKey = (entry && entry.cacheKey) || mspClean || tenClean;
      if (!lot) continue;
      const lotRow = Number(lot.row);
      if (usedLotRowsLSC5.has(lotRow)) continue;

      const bags = Array.isArray(lot.bags) ? lot.bags : [];
      const availBags = bags.filter(b => !usedBagKeysLSC5.has(Number(b.row) + "_" + Number(b.col)));

      let effBao = Number(lot.bao) || 0;
      let effKg = Number(lot.kg) || 0;
      if (bags.length > 0) {
        if (availBags.length === 0) continue;
        if (availBags.length < bags.length) {
          effBao = availBags.length;
          effKg = Math.round(availBags.reduce((s, b) => s + (Number(b.kg) || 0), 0) * 100) / 100;
        }
      }
      if (effBao <= 0 || effKg <= 0) continue;

      const ngayNgan = lot.ngayNgan || "";
      const ngayNum = parseNgayTonToNumCX5_(lot.ngay);
      const lotLabel = effKg + "(" + effBao + ")" + (ngayNgan ? " " + ngayNgan : "");

      if (khopKg(effKg, lotLabel)) {
        lotCandidates.push({
          kind: "LOT",
          source: "LSC5",
          loaiNhap: "Nhập SX",
          vung: "X5",
          row: lotRow,
          lotRow: lotRow,
          palletId: lot.palletId || "",
          msp: mspClean || cacheKey,
          ten: lot.ten || tenClean || "",
          cacheKey: cacheKey,
          bao: effBao,
          kg: effKg,
          ngayNum: ngayNum,
          ngayNgan: ngayNgan,
          label: lotLabel
        });
      }

      // Nếu người dùng đang gõ tìm số kg (VD số kg lẻ 50.2), hiển thị cả từng bao lẻ E-P khớp số kg kèm ngày
      if (q && availBags.length > 0) {
        availBags.forEach(b => {
          const bKg = Number(b.kg) || 0;
          const bNgay = b.ngayNgan || ngayNgan;
          const bLabel = bKg + "(1)" + (bNgay ? " " + bNgay : "");
          if (effBao === 1 && Math.abs(effKg - bKg) < 0.01) return;
          if (khopKg(bKg, bLabel)) {
            bagCandidates.push({
              kind: "BAG",
              source: "LSC5",
              loaiNhap: "Nhập SX",
              vung: "X5",
              row: lotRow,
              lotRow: lotRow,
              palletId: lot.palletId || "",
              bagRow: Number(b.row),
              bagCol: Number(b.col),
              msp: mspClean || cacheKey,
              ten: lot.ten || tenClean || "",
              cacheKey: cacheKey,
              bao: 1,
              kg: bKg,
              ngayNum: ngayNum,
              ngayNgan: bNgay,
              label: bLabel
            });
          }
        });
      }
    }
  }

  // 2) Nguồn LSCX (Nhập X1, Nhập Trả, X1 Trả, Mua ngoài) — lọc chuẩn theo vùng X1 / X5
  const seenLscxRows = new Set();
  const rawLscx = [];
  keysToRead.forEach(k => {
    const arr = tonChuaXuatCX1Map[k];
    if (!Array.isArray(arr)) return;
    arr.forEach(lot => {
      if (!lot) return;
      const lotVungIsX1 = isVungX1CX5_(lot.vung || "X1");
      if (isX1 !== lotVungIsX1) return;
      const rNum = Number(lot.row);
      if (rNum > 0) {
        if (seenLscxRows.has(rNum)) return;
        seenLscxRows.add(rNum);
      }
      rawLscx.push({ lot: lot, cacheKey: k, isX1: lotVungIsX1 });
    });
  });

  for (let i = 0; i < rawLscx.length; i++) {
    const entry = rawLscx[i];
    const lot = entry && entry.lot;
    const cacheKey = (entry && entry.cacheKey) || mspClean || tenClean;
    if (!lot) continue;
    const lotRow = Number(lot.row);
    if (usedLotRowsLSCX.has(lotRow)) continue;

    const effBao = Number(lot.bao) || 0;
    const effKg = Number(lot.kg) || 0;
    if (effBao <= 0 || effKg <= 0) continue;

    const ngayNgan = lot.ngayNgan || "";
    const ngayNum = parseNgayTonToNumCX5_(lot.ngay);
    const loaiNhap = String(lot.loaiNhap || (entry.isX1 ? "Nhập X1" : "Nhập Trả")).trim();
    const lotLabel = effKg + "(" + effBao + ")" + (ngayNgan ? " " + ngayNgan : "");

    if (khopKg(effKg, lotLabel) || loaiNhap.toLowerCase().includes(q)) {
      lotCandidates.push({
        kind: "LOT",
        source: "LSCX",
        loaiNhap: loaiNhap,
        vung: entry.isX1 ? "X1" : "X5",
        row: lotRow,
        lotRow: lotRow,
        msp: mspClean || cacheKey,
        ten: lot.ten || tenClean || "",
        cacheKey: cacheKey,
        bao: effBao,
        kg: effKg,
        ngayNum: ngayNum,
        ngayNgan: ngayNgan,
        label: lotLabel
      });
    }
  }

  // Sắp xếp mới nhất lên trên (ngày giảm dần -> số dòng giảm dần) và hiện đầy đủ toàn bộ tồn chưa xuất
  lotCandidates.sort((a, b) => {
    if (b.ngayNum !== a.ngayNum) return b.ngayNum - a.ngayNum;
    return (Number(b.row) || 0) - (Number(a.row) || 0);
  });
  bagCandidates.sort((a, b) => {
    if ((Number(b.bagRow) || 0) !== (Number(a.bagRow) || 0)) {
      return (Number(b.bagRow) || 0) - (Number(a.bagRow) || 0);
    }
    return (Number(b.bagCol) || 0) - (Number(a.bagCol) || 0);
  });

  return lotCandidates.concat(bagCandidates);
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
  const expiredLsc5 = tonLSC5LastFetchTs === 0 || (Date.now() - tonLSC5LastFetchTs) >= 120000;
  const expiredCx1 = tonCX1LastFetchTs === 0 || (Date.now() - tonCX1LastFetchTs) >= 120000;
  if ((expiredLsc5 || expiredCx1) && !dangTaiTonChuaXuatCX5) {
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
  const vung = chuanHoaVungCX5_(document.getElementById("cx5-vung") ? document.getElementById("cx5-vung").value : "X5");
  const kgEl = document.getElementById("cx5-kg");
  const query = kgEl ? kgEl.value.trim() : "";

  if (selectedKgCandidateCX5) {
    const qNorm = query.replace(/,/g, ".");
    const qNum = Number(qNorm);
    const sameKg = qNorm !== "" && Number.isFinite(qNum) && Math.abs(qNum - Number(selectedKgCandidateCX5.kg)) < 0.001;
    if (!sameKg) selectedKgCandidateCX5 = null;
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
    el.innerHTML = '<div class="cx5-dropdown-title" style="display:flex;align-items:center;gap:6px;"><i class="ti ti-refresh spin"></i> Đang tải danh sách tồn LSC5/LSCX...</div>';
    el.classList.add("open");
    return;
  }
  if (filteredKgCandidatesCX5.length === 0) {
    el.classList.remove("open");
    el.innerHTML = "";
    return;
  }
  const titleHtml =
    '<div class="cx5-dropdown-title cx5-kg-dropdown-head">' +
      '<span>Tồn chưa xuất (' + filteredKgCandidatesCX5.length + ')</span>' +
      (filteredKgCandidatesCX5.length >= 2
        ? '<button type="button" class="cx5-kg-clear-all-btn" title="Đánh dấu đã xuất toàn bộ danh sách đang hiển thị">Xóa hết (' + filteredKgCandidatesCX5.length + ')</button>'
        : '') +
    '</div>';
  const kgQuery = document.getElementById("cx5-kg") ? document.getElementById("cx5-kg").value.trim().replace(/,/g, ".") : "";
  el.innerHTML = titleHtml + filteredKgCandidatesCX5.map((cand, idx) => {
    const tagBag = cand.kind === "BAG" ? ' <span style="font-size:11px;color:var(--brass);font-weight:600;">(bao lẻ)</span>' : '';
    const tagSrc = isLscxSourceCX5_(cand.source)
      ? ' <span style="font-size:10.5px;padding:1px 5px;border-radius:4px;background:var(--primary-soft);color:var(--primary-text);font-weight:700;">' + escHtmlCX5(cand.loaiNhap || "LSCX") + '</span>'
      : '';
    const labelHtml = kgQuery ? highlightTimKiemCX5_(cand.label, kgQuery) : escHtmlCX5(cand.label);
    return '<div class="cx5-dropdown-item" data-idx="' + idx + '" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
      '<span class="cx5-kg-cand-text" style="flex:1;font-family:var(--font-mono);font-weight:700;">' + labelHtml + tagBag + tagSrc + '</span>' +
      '<button type="button" class="cx5-kg-del-btn" data-del-idx="' + idx + '" title="Đánh dấu đã xuất / xóa khỏi gợi ý" style="background:rgba(239,68,68,0.12);color:#ef4444;border:none;border-radius:6px;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button>' +
      '</div>';
  }).join("");
  el.classList.add("open");

  const clearAllBtn = el.querySelector(".cx5-kg-clear-all-btn");
  if (clearAllBtn) {
    clearAllBtn.addEventListener("mousedown", e => {
      e.preventDefault();
      e.stopPropagation();
      xoaTatCaTonKgQCCX5();
    });
  }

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
  flushQuickMarksCX5_();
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
  if (!cand) return;
  const keys = [];
  if (cand.cacheKey) keys.push(cand.cacheKey);
  if (cand.msp && cand.msp !== cand.cacheKey) keys.push(cand.msp);
  if (keys.length === 0) return;
  if (isLscxSourceCX5_(cand.source)) {
    keys.forEach(k => {
      const list = tonChuaXuatCX1Map[k];
      if (!Array.isArray(list)) return;
      tonChuaXuatCX1Map[k] = list.filter(it => Number(it.row) !== Number(cand.row));
    });
  } else {
    keys.forEach(k => {
      const list = tonChuaXuatLSC5Map[k];
      if (!Array.isArray(list)) return;
      if (cand.kind === "BAG") {
        list.forEach(lot => {
          if (Number(lot.row) === Number(cand.lotRow) && Array.isArray(lot.bags)) {
            lot.bags = lot.bags.filter(b => !(Number(b.row) === Number(cand.bagRow) && Number(b.col) === Number(cand.bagCol)));
            lot.bao = lot.bags.length;
            lot.kg = Math.round(lot.bags.reduce((s, b) => s + (Number(b.kg) || 0), 0) * 100) / 100;
          }
        });
        tonChuaXuatLSC5Map[k] = list.filter(lot => (Number(lot.bao) || 0) > 0 && (Number(lot.kg) || 0) > 0);
      } else {
        tonChuaXuatLSC5Map[k] = list.filter(lot => Number(lot.row) !== Number(cand.row));
      }
    });
  }
}

// Bộ đệm gom batch đánh dấu xóa tồn nhanh (0ms UI + gom 1 lần gọi API chống tranh LockService)
const quickMarkBufferCX5 = { lsc5: [], cx1: [], dateStr: "", loaiText: "" };
let quickMarkTimerCX5 = null;
let quickMarkFlushingCX5 = false;

function traTenQCTuMspCX5(msp) {
  const m = String(msp || "").trim();
  if (!m) return "";
  const pools = [mspDataFullCX5, mspDataCX5];
  for (let pi = 0; pi < pools.length; pi++) {
    const arr = pools[pi];
    if (Array.isArray(arr) && arr.length > 0) {
      const f = arr.find(it => it && String(it.msp || "").trim() === m);
      if (f && f.ten) return String(f.ten).trim();
    }
  }
  try {
    const curM = (new Date()).getMonth() + 1;
    const sessM = ngayCX5 ? tachThangTuNgayCX5_(ngayCX5) : curM;
    const monthsToTry = Array.from(new Set([sessM, curM, curM > 1 ? curM - 1 : 12]));
    for (let i = 0; i < monthsToTry.length; i++) {
      const cached = docMspCacheLocalCX5(monthsToTry[i], true);
      if (Array.isArray(cached) && cached.length > 0) {
        const f = cached.find(it => it && String(it.msp || "").trim() === m);
        if (f && f.ten) return String(f.ten).trim();
      }
    }
  } catch (e) {}
  return "";
}
window.traTenQCTuMspCX5 = traTenQCTuMspCX5;

function taoMarkItemTuCandCX5_(cand) {
  const tenEl = typeof document !== "undefined" ? document.getElementById("cx5-ten") : null;
  const tenVal = (cand && cand.ten) || traTenQCTuMspCX5(cand && cand.msp) || (tenEl ? tenEl.value.trim() : "") || "";
  return cand.kind === "BAG"
    ? { type: "BAG", source: cand.source, msp: cand.msp || "", ten: tenVal, cacheKey: cand.cacheKey || "", row: cand.lotRow, lotRow: cand.lotRow, palletId: cand.palletId || "", bagRow: cand.bagRow, bagCol: cand.bagCol, bao: 1, kg: cand.kg, label: cand.label }
    : { type: "LOT", source: cand.source, msp: cand.msp || "", ten: tenVal, cacheKey: cand.cacheKey || "", row: cand.row, lotRow: cand.row, palletId: cand.palletId || "", bao: cand.bao, kg: cand.kg, label: cand.label };
}

function xepHangQuickMarkCX5_(candList, guiNgay) {
  const arr = Array.isArray(candList) ? candList : [];
  if (arr.length === 0) return;

  quickMarkBufferCX5.dateStr = ngayCX5 || quickMarkBufferCX5.dateStr;
  quickMarkBufferCX5.loaiText = layNhanLoaiCX5(loaiCX5);

  arr.forEach(cand => {
    if (!cand) return;
    // Nếu ứng viên vừa xóa trùng với ứng viên đang chọn -> gỡ selectedKgCandidateCX5 tránh gắn mark lô đã xóa
    if (selectedKgCandidateCX5) {
      const sel = selectedKgCandidateCX5;
      const sameSrc = (sel.source || "LSC5") === (cand.source || "LSC5");
      const sameLot = Number(sel.lotRow || sel.row) === Number(cand.lotRow || cand.row);
      const sameBag = cand.kind === "BAG" && sel.kind === "BAG" && Number(sel.bagRow) === Number(cand.bagRow) && Number(sel.bagCol) === Number(cand.bagCol);
      if (sameSrc && ((cand.kind === "LOT" && sameLot) || sameBag)) {
        selectedKgCandidateCX5 = null;
      }
    }
    const markItem = taoMarkItemTuCandCX5_(cand);
    // 1. Xóa NGAY LẬP TỨC 0ms trên cache & giao diện dropdown
    xoaBoUngVienKhoiCacheLocalCX5(cand);
    if (isLscxSourceCX5_(cand.source)) quickMarkBufferCX5.cx1.push(markItem);
    else quickMarkBufferCX5.lsc5.push(markItem);
  });

  onInputKgCX5();

  if (quickMarkTimerCX5) {
    clearTimeout(quickMarkTimerCX5);
    quickMarkTimerCX5 = null;
  }

  if (guiNgay) {
    flushQuickMarksCX5_();
  } else {
    // Đợi 650ms để gom toàn bộ các lần bấm ✕ liên tiếp thành 1 API batch duy nhất
    quickMarkTimerCX5 = setTimeout(() => {
      quickMarkTimerCX5 = null;
      flushQuickMarksCX5_();
    }, 650);
  }
}

async function flushQuickMarksCX5_() {
  if (quickMarkTimerCX5) {
    clearTimeout(quickMarkTimerCX5);
    quickMarkTimerCX5 = null;
  }
  if (quickMarkFlushingCX5) return;
  if (quickMarkBufferCX5.lsc5.length === 0 && quickMarkBufferCX5.cx1.length === 0) return;

  quickMarkFlushingCX5 = true;
  const lsc5Batch = quickMarkBufferCX5.lsc5.splice(0);
  const cx1Batch = quickMarkBufferCX5.cx1.splice(0);
  const dateStr = quickMarkBufferCX5.dateStr || ngayCX5;
  const loaiText = quickMarkBufferCX5.loaiText || layNhanLoaiCX5(loaiCX5);
  const totalCount = lsc5Batch.length + cx1Batch.length;
  const singleLabel = totalCount === 1 ? ((lsc5Batch[0] || cx1Batch[0]).label || "") : "";

  const reqId = (window.ScannerCore && typeof window.ScannerCore.taoRequestId === "function")
    ? window.ScannerCore.taoRequestId("cx5_qbatch")
    : ("cx5_qbatch_" + Date.now());

  const failedLsc5 = [];
  const failedCx1 = [];
  let lastErrMsg = "";
  let isNetworkErr = false;

  try {
    if (lsc5Batch.length > 0) {
      try {
        const res = await callApiCX5({
          action: "danhDauXuatLSC5",
          requestId: reqId + "_lsc5",
          payload: { marks: lsc5Batch, dateStr: dateStr, loaiText: loaiText }
        }, 25000);
        if (!res || res.success === false || res.error) {
          failedLsc5.push(...lsc5Batch);
          lastErrMsg = (res && (res.message || res.error)) || "Server trả về thất bại";
        }
      } catch (e1) {
        failedLsc5.push(...lsc5Batch);
        const m1 = (e1 && e1.message) ? String(e1.message) : "";
        if (!m1 || /NETWORK_ERR|TIMEOUT_ERR|Failed to fetch/i.test(m1)) isNetworkErr = true;
        if (!lastErrMsg) lastErrMsg = m1 || "Mất kết nối mạng";
      }
    }

    if (cx1Batch.length > 0) {
      try {
        const resCx1 = await callApiCX5({
          action: "danhDauXuatLSCX",
          requestId: reqId + "_lscx",
          payload: { marks: cx1Batch, dateStr: dateStr, loaiText: loaiText }
        }, 25000);
        if (!resCx1 || resCx1.success === false || resCx1.error) {
          failedCx1.push(...cx1Batch);
          if (!lastErrMsg) lastErrMsg = (resCx1 && (resCx1.message || resCx1.error)) || "Server LSCX trả về thất bại";
        }
      } catch (e2) {
        failedCx1.push(...cx1Batch);
        const m2 = (e2 && e2.message) ? String(e2.message) : "";
        if (!m2 || /NETWORK_ERR|TIMEOUT_ERR|Failed to fetch/i.test(m2)) isNetworkErr = true;
        if (!lastErrMsg) lastErrMsg = m2 || "Mất kết nối mạng";
      }
    }

    const failedCount = failedLsc5.length + failedCx1.length;
    if (failedCount === 0) {
      showCanhBaoCX5(
        totalCount === 1
          ? ("✅ Đã xóa tồn: " + singleLabel)
          : ("✅ Đã xóa " + totalCount + " mục tồn trên Sheet"),
        "success"
      );
    } else {
      // Lỗi mạng / lỗi server -> gom toàn bộ cụm lỗi vào ĐÚNG 1 bản ghi chờ kèm lý do lỗi thật
      try {
        const pendingMarks = docPendingMarksCX5();
        pendingMarks.push({
          id: reqId,
          requestId: reqId,
          sourceAction: "XOA_TON",
          dateStr: dateStr,
          loaiText: loaiText,
          lastError: lastErrMsg || "",
          createdAt: Date.now(),
          lsc5Marks: failedLsc5,
          cx1Marks: failedCx1
        });
        luuPendingMarksCX5(pendingMarks);
        if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();
      } catch (eP) {}
      if (!isNetworkErr && lastErrMsg) {
        showCanhBaoCX5("⚠️ Lỗi xóa tồn (" + lastErrMsg + ") — đã lưu hàng chờ " + failedCount + " mục", "error");
      } else {
        showCanhBaoCX5("⚠️ Mất mạng — đã lưu hàng chờ xóa " + failedCount + " mục tồn", "warning");
      }
    }
  } finally {
    quickMarkFlushingCX5 = false;
    // Nếu trong lúc đang gửi người dùng tiếp tục bấm xóa thêm -> xả tiếp ngay
    if (quickMarkBufferCX5.lsc5.length > 0 || quickMarkBufferCX5.cx1.length > 0) {
      flushQuickMarksCX5_();
    }
  }
}

function xoaNhanhTonKgCX5(cand) {
  if (!cand) return;
  xepHangQuickMarkCX5_([cand], false);
}

function xoaTatCaTonKgQCCX5() {
  const rawDs = filteredKgCandidatesCX5.slice();
  if (rawDs.length === 0) return;
  // Loại bỏ các bao lẻ (BAG) có lô cha (LOT) đã nằm trong danh sách xóa để không gửi trùng 2 lần
  const lotRowsSet = new Set(rawDs.filter(c => c && c.kind === "LOT").map(c => (c.source || "LSC5") + ":" + Number(c.row)));
  const ds = rawDs.filter(c => !(c && c.kind === "BAG" && lotRowsSet.has((c.source || "LSC5") + ":" + Number(c.lotRow || c.row))));
  if (ds.length === 0) return;
  const ten = document.getElementById("cx5-ten") ? document.getElementById("cx5-ten").value.trim() : "";
  moXacNhanCX5(
    "Đánh dấu ĐÃ XUẤT toàn bộ " + ds.length + " mục tồn đang hiển thị" + (ten ? (" của " + ten) : "") + "?",
    () => {
      xepHangQuickMarkCX5_(ds, true);
    },
    "Xóa hết"
  );
}
window.xoaTatCaTonKgQCCX5 = xoaTatCaTonKgQCCX5;

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flushQuickMarksCX5_();
  });
}

function timMarkTuDongKhiThemCX5(msp, vung, bao, kg) {
  if (!isXuatCX5(loaiCX5) || !selectedKgCandidateCX5) return null;
  const c = selectedKgCandidateCX5;
  const isX1 = isVungX1CX5_(vung);
  const candSource = isLscxSourceCX5_(c.source) ? "LSCX" : "LSC5";
  // Vùng X1 chỉ khớp LSCX (vùng X1); Vùng X5 khớp cả LSC5 (Nhập SX) lẫn LSCX (vùng X5)
  if (isX1) {
    if (candSource !== "LSCX" || !isVungX1CX5_(c.vung || "X1")) return null;
  } else {
    if (candSource === "LSCX" && isVungX1CX5_(c.vung || "X1")) return null;
  }

  const tenEl = typeof document !== "undefined" ? document.getElementById("cx5-ten") : null;
  const tenClean = tenEl ? tenEl.value.trim() : "";
  const mspMatch = (c.msp && c.msp === msp) || (tenClean && (c.cacheKey === tenClean || c.msp === tenClean));
  if (!mspMatch) return null;

  // Chỉ gắn mark LSC5/LSCX khi người dùng CHỌN TRỰC TIẾP từ dropdown gợi ý Kg (nhập tay tuyệt đối không tự khớp)
  if (Math.abs(Number(c.kg) - kg) < 0.05 && Number(c.bao) === bao) {
    return c.kind === "BAG"
      ? { type: "BAG", source: candSource, cacheKey: c.cacheKey || "", row: c.lotRow, lotRow: c.lotRow, palletId: c.palletId || "", bagRow: c.bagRow, bagCol: c.bagCol, bao: 1, kg: c.kg, label: c.label }
      : { type: "LOT", source: candSource, cacheKey: c.cacheKey || "", row: c.row, lotRow: c.row, palletId: c.palletId || "", bao: c.bao, kg: c.kg, label: c.label };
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
  const tenEl = document.getElementById("cx5-ten");
  const tenRaw = tenEl ? tenEl.value.trim() : "";
  const msp = resolveMspFromTenCX5(document.getElementById("cx5-msp").value, tenRaw);
  const ten = tenEl ? tenEl.value.trim() : tenRaw;
  const vungEl = document.getElementById("cx5-vung");
  const vung = chuanHoaVungCX5_(vungEl ? vungEl.value : "X5");
  const rawKgStr = document.getElementById("cx5-kg").value;
  const kg = parseKgInputCX5_(rawKgStr);
  const baoEl = document.getElementById("cx5-bao");
  const baoRaw = baoEl ? String(baoEl.value || "").trim() : "1";
  let bao = baoRaw === "" ? 1 : parseInt(baoRaw, 10);
  if (baoRaw !== "" && (isNaN(bao) || bao < 1)) { showCanhBaoCX5("Số bao phải từ 1 đến 500"); return; }
  if (isNaN(bao) || bao < 1) bao = 1;
  if (bao > 500) { showCanhBaoCX5("Số bao không được vượt quá 500 bao/lần"); return; }

  const kgClean = Math.round(kg * 100) / 100;
  if (!msp || !ten) { showCanhBaoCX5("Chưa chọn quy cách hợp lệ"); return; }
  if (!isFinite(kgClean) || kgClean <= 0) { showCanhBaoCX5("Nhập số kg hợp lệ"); return; }
  if (kgClean > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const isXuat = isXuatCX5(loaiCX5);
  if (!isXuat) {
    const totalCents = Math.round(kgClean * 100);
    if (totalCents < bao) {
      showCanhBaoCX5("Số kg quá nhỏ so với " + bao + " bao — kiểm tra lại");
      return;
    }
  }

  const thucHienThemDong_ = () => {
    // Bắt buộc tạo lượt mới nếu lượt hiện tại đã đồng bộ Sheet/LSC5 (tránh tái sử dụng lotId cũ gây mất bao trên LSC5)
    if (
      isXuat ||
      !luotHienTaiCX5 ||
      laLuotDaDongBoCX5_(luotHienTaiCX5.id) ||
      luotHienTaiCX5.msp !== msp ||
      luotHienTaiCX5.ten !== ten ||
      chuanHoaVungCX5_(luotHienTaiCX5.vung) !== vung
    ) {
      luotDemCX5 += 1;
      luotHienTaiCX5 = { msp, ten, vung, id: luotDemCX5 };
    }

    const autoMark = timMarkTuDongKhiThemCX5(msp, vung, bao, kgClean);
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
        kg: kgClean,
        luot: luotHienTaiCX5.id,
        lsc5Mark: autoMark || null,
        thoiGian: new Date(),
        daDongBo: false,
        daDongBoLSC5: false
      });
    } else {
      // Chia theo đơn vị nguyên 0.01 kg (cent) -> tuyệt đối không bao giờ sinh bao âm hoặc 0 kg
      const totalCents = Math.round(kgClean * 100);
      const baseCents = Math.floor(totalCents / bao);
      const remCents = totalCents - baseCents * bao;
      for (let i = 0; i < bao; i++) {
        const bagKg = (baseCents + (i < remCents ? 1 : 0)) / 100;
        seqCX5 += 1;
        phienCX5.push({
          seq: seqCX5, msp, ten, vung, bao: 1, kg: bagKg, luot: luotHienTaiCX5.id,
          lsc5Mark: (i === 0 && autoMark) ? autoMark : null,
          thoiGian: new Date(), daDongBo: false, daDongBoLSC5: false
        });
      }
    }

    donCardTongKgMoCoiCX5_();
    luuPhienDoDangCX5();
    renderBangChiTietCX5();
    renderBangTongHopCX5();

    document.getElementById("cx5-kg").value = "";
    if (baoEl) baoEl.value = "1";
    document.getElementById("cx5-kg").focus();
    if (isXuatCX5(loaiCX5)) {
      hienGoiYKgCX5();
    }
  };

  xacNhanThapPhanThu2CX5_(rawKgStr, document.getElementById("cx5-kg"), thucHienThemDong_);
}

function donCardTongKgMoCoiCX5_() {
  xoaCacheUngVienCX5_(true);
  if (phienCX5.length === 0) {
    tongKgDataCX5 = {};
    tongKetPhienCX5 = [];
  } else if (tongKgDataCX5 && typeof tongKgDataCX5 === "object") {
    const rowsByLotId = new Map();
    const activeQcKeys = new Set();
    phienCX5.forEach(r => {
      const lid = idPhienHienTaiC5 + "_" + r.luot;
      if (!rowsByLotId.has(lid)) rowsByLotId.set(lid, []);
      rowsByLotId.get(lid).push(r);
      activeQcKeys.add(keyQCX5(r.msp, r.ten));
    });
    Object.keys(tongKgDataCX5).forEach(k => {
      const card = tongKgDataCX5[k];
      if (!card) { delete tongKgDataCX5[k]; return; }
      const qcKey = keyQCX5(card.msp, card.ten);
      const lotId = card.homNay && card.homNay.lotId;
      if (!activeQcKeys.has(qcKey) || (lotId && !rowsByLotId.has(lotId))) {
        delete tongKgDataCX5[k];
        return;
      }
      // Đồng bộ lại số bao/kg hiện tại cho lượt bị thêm/xóa bớt bao để Chi tiết Lịch sử không báo nhầm Đã ghép
      if (lotId && rowsByLotId.has(lotId) && card.homNay) {
        const lRows = rowsByLotId.get(lotId);
        const baoGoc = lRows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
        const kgGoc = round1CX5_(lRows.reduce((s, r) => s + (Number(r.kg) || 0), 0));
        const gBao = card.daGhepBao || 0;
        const gKg = card.daGhepKg || 0;
        card.homNay.baoGoc = baoGoc;
        card.homNay.kgGoc = kgGoc;
        card.homNay.bao = baoGoc + gBao;
        card.homNay.kg = round1CX5_(kgGoc + gKg);
        card.homNay.rows = lRows;
        if (card.homNay.bao >= 10 && Array.isArray(card.cu)) {
          card.cu.forEach(c => { c.checked = false; });
        }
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
  if (luotHienTaiCX5 && !phienCX5.some(r => r.luot === luotHienTaiCX5.id)) {
    luotHienTaiCX5 = null;
  }
  donCardTongKgMoCoiCX5_();
  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  capNhatDropdownKgNeuDangMoCX5_();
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
      capNhatDropdownKgNeuDangMoCX5_();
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
  const thChev = document.getElementById("cx5-th-chev");
  if (thChev) thChev.style.display = isXuat ? "none" : "";

  const tongBao = phienCX5.reduce((s, r) => s + soBaoDongCX5_(r), 0);
  const tongKg = round1CX5_(phienCX5.reduce((s, r) => s + (Number(r.kg) || 0), 0));

  if (elDem) {
    elDem.textContent = isXuat
      ? ("Đã chọn: " + phienCX5.length + " dòng")
      : ("Đã nhập: " + tongBao + " bao");
  }
  capNhatNutDongBoTrucTiepCX5();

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
  thuTuLuot.sort((a, b) => (Number(a) || 0) - (Number(b) || 0));

  if (tbody) {
    tbody.innerHTML = thuTuLuot.slice().reverse().map((lid, idx) => {
      const sttHienThi = thuTuLuot.length - idx;
      const flashClass = idx === 0 ? " scan-flash-new" : "";
      const rows = luotMap.get(lid);
      const first = rows[0];
      const bao = rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
      const kg = round1CX5_(rows.reduce((s, r) => s + (Number(r.kg) || 0), 0));
      const coTheXoa = rows.some(r => !r.daDongBo && !r.daDongBoLSC5);
      const x1Tag = isVungX1CX5_(first.vung) ? '<span class="cx5-x1-tag">X1</span>' : "";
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
          const delSub = (r.daDongBo || r.daDongBoLSC5)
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
            '<span class="kq-col-dot" style="flex:0.65;">' + sttHienThi + '</span>' +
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
const collapsedSuaLuotIdsCX5 = new Set();

function capNhatDoiChieuNeuDangMoCX5_() {
  const dcEl = document.getElementById("cx5-doichieu");
  if (dcEl && dcEl.style.display !== "none" && typeof renderDoiChieuCX5 === "function") {
    renderDoiChieuCX5();
  }
}

function moSuaLuotCX5(luotId) {
  suaNhieuLuotKeyCX5 = null;
  luotDangSuaCX5 = luotId;
  collapsedSuaLuotIdsCX5.clear();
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
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  if (typeof closeDropdownSLLuotCX5 === "function") closeDropdownSLLuotCX5();
  document.getElementById("cx5-overlay-luot").classList.remove("show");
  luotDangSuaCX5 = null;
  suaNhieuLuotKeyCX5 = null;
  collapsedSuaLuotIdsCX5.clear();
}

function chonLuotThemKgCX5(luotId) {
  luotDangSuaCX5 = luotId;
  collapsedSuaLuotIdsCX5.delete(luotId);
  renderSuaLuotCX5();
}
window.chonLuotThemKgCX5 = chonLuotThemKgCX5;

function toggleThuGonSuaLuotCX5(luotId, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (collapsedSuaLuotIdsCX5.has(luotId)) collapsedSuaLuotIdsCX5.delete(luotId);
  else collapsedSuaLuotIdsCX5.add(luotId);
  renderSuaLuotCX5();
}
window.toggleThuGonSuaLuotCX5 = toggleThuGonSuaLuotCX5;

function renderLuoiBaoSuaLuotCX5_(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const blocksHtml = [];
  const totalBlocks = Math.ceil(rows.length / 10);
  const renderCell_ = (r, sttNum) => {
    const actionHtml = (r.daDongBo || r.daDongBoLSC5)
      ? '<span class="cx5-pallet-lock" title="Đã đồng bộ"><i class="ti ti-lock"></i></span>'
      : '<button type="button" class="cx5-pallet-del cx5-pallet-del--right" onclick="xoaDongTrongLuotCX5(' + r.seq + ')" title="Xóa bao này" aria-label="Xóa"><i class="ti ti-trash"></i></button>';
    return '<div class="cx5-pallet-cell">' +
      '<span class="cx5-pallet-stt">' + sttNum + '</span>' +
      '<span class="cx5-pallet-val">' + Number(r.kg || 0).toFixed(1) + '</span>' +
      actionHtml +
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
  return '<div class="cx5-sl-lot-body">' + blocksHtml.join("") + '</div>';
}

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
  const themKgRow = themKgEl ? themKgEl.parentElement : null;
  const box = document.getElementById("cx5-sl-chitiet");

  if (nhapWrap) nhapWrap.style.display = isXuat ? "none" : "";
  if (xuatWrap) xuatWrap.style.display = isXuat ? "block" : "none";
  if (themKgRow) themKgRow.style.display = "flex";

  // ── Chế độ ĐA LƯỢT (mở từ "Sửa bên Kho" trong Đối chiếu SX) ──
  if (isMulti) {
    const key = suaNhieuLuotKeyCX5;
    const allRows = phienCX5.filter(r => keyQCX5(r.msp, r.ten) === key);
    if (allRows.length === 0) {
      luotDangSuaCX5 = null;
      if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
      if (btnSuaQcHeader) btnSuaQcHeader.style.display = "none";
      if (summaryEl) summaryEl.style.display = "none";
      if (pickerEl) pickerEl.style.display = "none";
      if (themKgEl) { themKgEl.value = ""; themKgEl.disabled = true; }
      if (themKgRow) themKgRow.style.display = "none";
      if (box) box.innerHTML = '<div style="text-align:center;color:var(--row-muted);padding:16px;font-size:13px;">Đã xóa hoặc chuyển hết bao bên Kho cho quy cách này</div>';
      if (footerEl) {
        footerEl.innerHTML = '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--next" onclick="quayLaiDcTuSuaKhoCX5()"><i class="ti ti-arrow-left"></i> Đối chiếu</button>' +
          '<button type="button" class="kq-btn kq-btn--new" onclick="dongSuaLuotCX5()">Đóng</button>' +
        '</div>';
      }
      return;
    }

    const dc = doiChieuCX5[key] || { ten: allRows[0].ten, sxEntries: [] };
    const sxStat = tomTatDoiChieuQCCX5_(key, { bao: allRows.reduce((s, r) => s + soBaoDongCX5_(r), 0), kg: allRows.reduce((s, r) => s + (Number(r.kg) || 0), 0) }, dc);
    const sxEntries = sxStat.entries;
    const sxTong = sxStat.sxTong;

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
    const tongKhoCents = allRows.reduce((s, r) => s + toKgCentsCX5_(r.kg), 0);
    const tongKho = tongKhoCents / 100;
    const diffCents = sxStat.sxCents - tongKhoCents;
    const isMatch = sxStat.khop;

    document.getElementById("cx5-sl-ten").textContent = allRows[0].ten;
    if (btnSuaQcHeader) btnSuaQcHeader.style.display = "none";

    // Thanh tóm tắt Kho nhập vs Sản xuất + độ lệch (sai số = 0)
    if (summaryEl) {
      let deltaCls = "is-warn", deltaIcon = "ti-info-circle", deltaTxt = "SX chưa báo số liệu";
      if (sxStat.sxCents > 0) {
        if (isMatch) {
          deltaCls = "is-ok"; deltaIcon = "ti-check";
          deltaTxt = "Khớp hoàn toàn với Sản xuất!";
        } else if (sxStat.kgKhop && !sxStat.baoKhop) {
          deltaCls = "is-diff"; deltaIcon = "ti-alert-triangle";
          deltaTxt = "Khớp kg nhưng lệch số bao (SX " + sxStat.sxBao + " ≠ Kho " + tongBao + ")";
        } else {
          deltaCls = "is-diff"; deltaIcon = "ti-alert-triangle";
          deltaTxt = "Lệch " + (diffCents > 0 ? "+" : "-") + fmtKgExactCX5_(Math.abs(diffCents) / 100) + " kg · " + (diffCents > 0 ? "SX nhiều hơn Kho" : "Kho nhiều hơn SX");
        }
      }
      summaryEl.style.display = "block";
      summaryEl.innerHTML =
        '<div class="cx5-dc-cmp-grid" style="margin-bottom:8px;">' +
          '<div class="cx5-dc-stat" style="padding:8px 10px;">' +
            '<div class="cx5-dc-stat-lbl">Kho nhập (' + thuTuLuot.length + ' lượt)</div>' +
            '<div class="cx5-dc-stat-val" style="font-size:17px;">' + fmtKgExactCX5_(tongKho) + ' <small>kg</small></div>' +
            '<div class="cx5-dc-stat-sub">' + tongBao + ' bao</div>' +
          '</div>' +
          '<div class="cx5-dc-stat" style="padding:8px 10px;">' +
            '<div class="cx5-dc-stat-lbl">Sản xuất</div>' +
            '<div class="cx5-dc-stat-val is-sx" style="font-size:17px;">' + fmtKgExactCX5_(sxTong) + ' <small>kg</small></div>' +
            '<div class="cx5-dc-stat-sub">' + (sxEntries.length > 0 ? (sxEntries.length + ' lần báo') : 'Chưa báo') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="cx5-dc-banner ' + deltaCls + '" style="margin-bottom:8px;padding:7px 10px;font-size:12.5px;"><i class="ti ' + deltaIcon + '"></i><span>' + deltaTxt + '</span></div>';
    }

    // Hiển thị ĐẦY ĐỦ tất cả các lượt nhập của quy cách dạng lưới 2 cột Pallet (mở sẵn + nút thu gọn tùy chỉnh)
    if (box) {
      box.innerHTML = thuTuLuot.map(lid => {
        const lRows = luotMap.get(lid);
        const lKg = Math.round(lRows.reduce((s, r) => s + (Number(r.kg) || 0), 0) * 10) / 10;
        const allSynced = lRows.some(r => r.daDongBo || r.daDongBoLSC5);
        const isTarget = thuTuLuot.length >= 2 && lid === luotDangSuaCX5;
        const isCollapsed = collapsedSuaLuotIdsCX5.has(lid);

        const rightAction = allSynced
          ? '<span style="font-size:11.5px;font-weight:700;color:var(--success);display:inline-flex;align-items:center;gap:3px;"><i class="ti ti-lock"></i> Đã ĐB</span>'
          : '<button type="button" class="cx5-sl-lot-btn-qc" onclick="event.stopPropagation();moDoiQCLuotCX5(' + lid + ')"><i class="ti ti-pencil"></i> Sửa QC</button>';

        const toggleBtn =
          '<button type="button" class="cx5-sl-lot-toggle" onclick="toggleThuGonSuaLuotCX5(' + lid + ', event)" title="' + (isCollapsed ? 'Mở rộng lượt' : 'Thu gọn lượt') + '" aria-label="' + (isCollapsed ? 'Mở rộng' : 'Thu gọn') + '">' +
            '<i class="ti ti-chevron-down' + (isCollapsed ? '' : ' open') + '"></i>' +
          '</button>';

        return '<div class="cx5-sl-lot-card' + (isTarget ? ' is-target' : '') + '">' +
          '<div class="cx5-sl-lot-head is-clickable' + (isCollapsed ? ' is-collapsed' : '') + '" onclick="toggleThuGonSuaLuotCX5(' + lid + ', event)">' +
            '<div><span class="cx5-sl-lot-title">Lượt ' + lid + '</span><span class="cx5-sl-lot-meta">· ' + lRows.length + ' bao · ' + lKg.toFixed(1) + ' kg</span></div>' +
            '<div class="cx5-sl-lot-head-right">' + rightAction + toggleBtn + '</div>' +
          '</div>' +
          (isCollapsed ? '' : renderLuoiBaoSuaLuotCX5_(lRows)) +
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
      themKgEl.placeholder = "";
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
    themKgEl.placeholder = "";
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
    const isCollapsed = collapsedSuaLuotIdsCX5.has(luotDangSuaCX5);
    const toggleBtn =
      '<button type="button" class="cx5-sl-lot-toggle" onclick="toggleThuGonSuaLuotCX5(' + luotDangSuaCX5 + ', event)" title="' + (isCollapsed ? 'Mở rộng lượt' : 'Thu gọn lượt') + '" aria-label="' + (isCollapsed ? 'Mở rộng' : 'Thu gọn') + '">' +
        '<i class="ti ti-chevron-down' + (isCollapsed ? '' : ' open') + '"></i>' +
      '</button>';
    box.innerHTML = '<div class="cx5-sl-lot-card">' +
      '<div class="cx5-sl-lot-head is-clickable' + (isCollapsed ? ' is-collapsed' : '') + '" onclick="toggleThuGonSuaLuotCX5(' + luotDangSuaCX5 + ', event)">' +
        '<div><span class="cx5-sl-lot-title">Lượt ' + luotDangSuaCX5 + '</span><span class="cx5-sl-lot-meta">· ' + rows.length + ' bao · ' + lKg.toFixed(1) + ' kg</span></div>' +
        '<div class="cx5-sl-lot-head-right">' + toggleBtn + '</div>' +
      '</div>' +
      (isCollapsed ? '' : renderLuoiBaoSuaLuotCX5_(rows)) +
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
  const rawKgStr = kgEl ? kgEl.value : "0";
  const kg = parseKgInputCX5_(rawKgStr);
  const kgClean = Math.round(kg * 100) / 100;
  if (isNaN(bao) || bao < 1 || bao > 500) { showCanhBaoCX5("Số bao phải từ 1 đến 500"); return; }
  if (!isFinite(kgClean) || kgClean <= 0) { showCanhBaoCX5("Nhập số kg hợp lệ"); return; }
  if (kgClean > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const thucHienLuuXuat_ = () => {
    const first = rows[0];
    // Giữ đúng 1 dòng duy nhất cho lượt Xuất
    const giuSeq = first.seq;
    phienCX5 = phienCX5.filter(r => r.luot !== luotDangSuaCX5 || r.seq === giuSeq);
    first.bao = bao;
    first.kg = kgClean;
    // Nếu sửa bao/kg lệch khỏi gợi ý đã chọn -> gỡ mark LSC5/CX1 (chuyển thành nhập tay, không tự khớp lô khác)
    if (first.lsc5Mark && (Number(first.lsc5Mark.bao) !== bao || Math.abs(Number(first.lsc5Mark.kg) - kgClean) >= 0.05)) {
      first.lsc5Mark = null;
    }

    luuPhienDoDangCX5();
    renderBangChiTietCX5();
    renderBangTongHopCX5();
    capNhatDropdownKgNeuDangMoCX5_();
    dongSuaLuotCX5();
    showCanhBaoCX5("Đã cập nhật " + bao + " bao — " + fmtKgExactCX5_(kgClean) + " kg", "success");
  };

  xacNhanThapPhanThu2CX5_(rawKgStr, kgEl, thucHienLuuXuat_);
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
  const rawKgStr = input ? input.value : "";
  const kg = parseKgInputCX5_(rawKgStr);
  const kgClean = Math.round(kg * 100) / 100;
  if (!isFinite(kgClean) || kgClean <= 0) { showCanhBaoCX5("Nhập số kg hợp lệ"); return; }
  if (kgClean > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  const thucHienThemKgLuot_ = () => {
    const first = rows[0];
    seqCX5 += 1;
    phienCX5.push({ seq: seqCX5, msp: first.msp, ten: first.ten, vung: chuanHoaVungCX5_(first.vung), bao: 1, kg: kgClean, luot: luotDangSuaCX5, thoiGian: new Date(), daDongBo: false, daDongBoLSC5: false });
    collapsedSuaLuotIdsCX5.delete(luotDangSuaCX5);
    donCardTongKgMoCoiCX5_();
    luuPhienDoDangCX5();
    renderBangChiTietCX5();
    renderBangTongHopCX5();
    capNhatDoiChieuNeuDangMoCX5_();
    renderSuaLuotCX5();

    if (input) {
      input.value = "";
      input.focus();
    }
  };

  xacNhanThapPhanThu2CX5_(rawKgStr, input, thucHienThemKgLuot_);
}

function tomTatCX5() {
  const gom = {};
  phienCX5.forEach(r => {
    const mspNorm = String(r.msp || "").trim();
    const tenNorm = String(r.ten || "").trim();
    const vungNorm = chuanHoaVungCX5_(r.vung);
    const key = keyQCX5(mspNorm, tenNorm);
    const soBao = soBaoDongCX5_(r);
    if (!gom[key]) gom[key] = { msp: mspNorm, ten: tenNorm, vung: vungNorm, bao: 0, kg: 0, baoDaDongBo: 0, kgDaDongBo: 0, lastLuot: 0, lastSeq: 0 };
    gom[key].bao += soBao;
    gom[key].kg += Number(r.kg) || 0;
    gom[key].lastLuot = Math.max(gom[key].lastLuot, Number(r.luot) || 0);
    gom[key].lastSeq = Math.max(gom[key].lastSeq, Number(r.seq) || 0);
    if (r.daDongBo) { gom[key].baoDaDongBo += soBao; gom[key].kgDaDongBo += Number(r.kg) || 0; }
  });
  return gom;
}

function renderBangTongHopCX5() {
  const gom = tomTatCX5();
  const tbody = document.getElementById("cx5-tbody-tonghop");
  const tfoot = document.getElementById("cx5-tfoot-tonghop");
  // Sắp xếp đồng nhất theo thứ tự mới xuất/nhập gần nhất lên đầu (khớp chiều Bảng Chi Tiết)
  const keys = Object.keys(gom).sort((a, b) =>
    ((gom[b].lastLuot || 0) - (gom[a].lastLuot || 0)) ||
    ((gom[b].lastSeq || 0) - (gom[a].lastSeq || 0))
  );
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
      const itemKgNorm = round1CX5_(item.kg);
      tongBaoGom += item.bao;
      tongKgGom += itemKgNorm;
      let trangThai;
      if (item.baoDaDongBo === 0) trangThai = '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
      else if (item.baoDaDongBo === item.bao) trangThai = '<i class="ti ti-check cx5-trangthai-ok"></i>';
      else trangThai = '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
      const x1Tag = isVungX1CX5_(item.vung) ? ' <span class="cx5-x1-tag">X1</span>' : "";
      return "<tr>" +
        "<td>" + escHtmlCX5(item.ten) + x1Tag + "</td>" +
        '<td style="text-align:center;">' + item.bao + "</td>" +
        '<td style="text-align:right;">' + itemKgNorm.toFixed(1) + "</td>" +
        '<td style="text-align:center;">' + trangThai + "</td>" +
        "</tr>";
    }).join("");
  }
  if (tfoot) {
    tfoot.innerHTML = '<tr>' +
      '<td style="font-weight:700;">TỔNG</td>' +
      '<td style="text-align:center;font-weight:800;font-family:var(--font-mono);">' + tongBaoGom + '</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + round1CX5_(tongKgGom).toFixed(1) + '</td>' +
      '<td></td>' +
      '</tr>';
  }
}

// ── Phóng to toàn màn hình (mặc định dọc gọn gàng, có nút Xoay ngang 90° tùy chọn),
// topbar cố định tôn trọng safe-area và z-index nổi trên pill mạng nên không bao giờ bị che ──
let cx5XoayMocGoc = null;

function capNhatNutXoayNgangCX5_(isLandscape) {
  const modeBtn = document.getElementById("cx5-xoay-mode-btn");
  if (!modeBtn) return;
  const span = modeBtn.querySelector("span");
  if (span) span.textContent = isLandscape ? "Xem dọc" : "Xoay ngang";
}

function toggleXoayNgangCX5() {
  const overlay = document.getElementById("cx5-overlay-xoay");
  if (!overlay) return;
  const isLand = overlay.classList.toggle("is-landscape");
  capNhatNutXoayNgangCX5_(isLand);
}
window.toggleXoayNgangCX5 = toggleXoayNgangCX5;

function xoayBangCX5(id) {
  const wrap = document.getElementById(id + "-wrap");
  const overlay = document.getElementById("cx5-overlay-xoay");
  const content = document.getElementById("cx5-overlay-xoay-content");
  if (!wrap || !overlay || !content) return;

  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  if (cx5XoayMocGoc) dongXoayCX5();

  wrap.querySelectorAll(".kq-swipe-content.swiped").forEach(el => {
    el.style.transform = "translateX(0px)";
    el.classList.remove("swiped");
  });

  const tieude = document.getElementById("cx5-xoay-tieude");
  if (tieude) {
    if (id === "cx5-bang-chitiet") tieude.textContent = isXuatCX5(loaiCX5) ? "Chi tiết xuất kho" : "Chi tiết lượt nhập";
    else if (id === "cx5-bang-tongkg-phien") tieude.textContent = "Bảng Tổng kết";
    else tieude.textContent = "Tổng hợp theo QC";
  }

  overlay.classList.remove("is-landscape");
  capNhatNutXoayNgangCX5_(false);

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
  overlay.classList.remove("show", "is-landscape");
  capNhatNutXoayNgangCX5_(false);
}
window.dongXoayCX5 = dongXoayCX5;

function ketThucPhienCX5() {
  if (phienCX5.length === 0) { showCanhBaoCX5("Chưa có dữ liệu để kết thúc phiên"); return; }
  dangKetThucCX5 = true;
  luuPhienDoDangCX5();
  moDoiChieuCX5();
}

function dongDoiChieuCX5() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
}
window.dongDoiChieuCX5 = dongDoiChieuCX5;

function chuyenTrangCX5Nhap() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "none";
  document.getElementById("cx5-nhap").style.display = "block";
}
window.chuyenTrangCX5Nhap = chuyenTrangCX5Nhap;

function moDoiChieuCX5() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-nhap").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "block";
  const sxTenEl = document.getElementById("cx5-sx-ten");
  const sxMspEl = document.getElementById("cx5-sx-msp");
  const sxBaoEl = document.getElementById("cx5-sx-bao");
  const sxKgEl = document.getElementById("cx5-sx-kg");
  if (sxTenEl) sxTenEl.value = "";
  if (sxMspEl) sxMspEl.value = "";
  if (sxBaoEl) sxBaoEl.value = "";
  if (sxKgEl) sxKgEl.value = "";
  damBaoNgayDoiChieuCX5_();
  capNhatDongPendingCX5();
  renderThanhNgayDoiChieuCX5_();
  renderDoiChieuCX5();
  if (ngayCX5 && !isXuatCX5(loaiCX5)) {
    preloadUngVienNgayCuCX5(ngayCX5, false);
  }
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
  const query = document.getElementById("cx5-sx-ten") ? document.getElementById("cx5-sx-ten").value.trim() : "";
  if (filteredSXCX5.length === 0) {
    if (!query) {
      el.classList.remove("open"); el.innerHTML = "";
      return;
    }
    el.innerHTML = '<div class="cx5-dropdown-empty">Không tìm thấy quy cách "<b>' + escHtmlCX5(query) + '</b>"</div>';
    el.classList.add("open");
    return;
  }
  el.innerHTML = filteredSXCX5.map((item, idx) =>
    '<div class="cx5-dropdown-item' + (idx === activeIndexSXCX5 ? " active" : "") + '" data-idx="' + idx + '">' +
      '<span class="cx5-dd-main">' + highlightTimKiemCX5_(item.ten, query) + "</span></div>"
  ).join("");
  el.classList.add("open");
  cuonMucActiveDropdownCX5_(el);
  Array.from(el.querySelectorAll(".cx5-dropdown-item")).forEach(child => {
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

function renderThanhNgayDoiChieuCX5_() {
  const wrap = document.getElementById("cx5-dc-days-wrap");
  const dayList = damBaoNgayDoiChieuCX5_();
  const isMulti = dayList.length > 1;
  const activeDate = doiChieuNgayActiveCX5;

  if (wrap) {
    const chipsHtml = dayList.map((d, idx) => {
      const isAct = d === activeDate;
      const isExtra = idx > 0;
      const safeD = escHtmlCX5(d);
      return '<div class="cx5-dc-day-chip' + (isAct ? ' active' : '') + '" onclick="chonNgayDoiChieuCX5(\'' + safeD + '\')">' +
        '<span>' + escHtmlCX5(fmtNgayNganCX5_(d, true)) + '</span>' +
        (isExtra ? '<button type="button" class="cx5-dc-day-btn-icon" onclick="moSuaNgayPhuDoiChieuCX5(\'' + safeD + '\', event)" title="Đổi ngày" aria-label="Đổi ngày"><i class="ti ti-calendar"></i></button>' : '') +
        (isExtra ? '<button type="button" class="cx5-dc-day-btn-del" onclick="xoaNgayPhuDoiChieuCX5(\'' + safeD + '\', event)" title="Gỡ ngày" aria-label="Gỡ ngày"><i class="ti ti-x"></i></button>' : '') +
      '</div>';
    }).join("") +
    '<button type="button" class="cx5-dc-day-chip cx5-dc-day-chip--add" data-vk-keep onclick="themNgayDoiChieuCX5()"><i class="ti ti-plus"></i> Thêm ngày</button>';

    const editorHtml = doiChieuNgayDangSuaCX5
      ? '<div class="cx5-dc-day-editor">' +
          '<input type="date" id="cx5-dc-edit-day-input" value="' + escHtmlCX5(doiChieuNgayDangSuaCX5) + '">' +
          '<button type="button" class="kq-btn kq-btn--primary kq-btn--sm" onclick="xacNhanSuaNgayPhuDoiChieuCX5()">Đổi</button>' +
          '<button type="button" class="kq-btn kq-btn--new kq-btn--sm" onclick="huySuaNgayPhuDoiChieuCX5()">Hủy</button>' +
        '</div>'
      : '';

    wrap.innerHTML = '<div class="cx5-dc-days-bar">' + chipsHtml + '</div>' + editorHtml;
  }

  const baoCol = document.getElementById("cx5-sx-bao-col");
  const btnInline = document.getElementById("cx5-sx-btn-add-inline");
  const btnMulti = document.getElementById("cx5-sx-btn-add-multi");
  const activeLbl = document.getElementById("cx5-sx-active-day-lbl");
  if (baoCol) baoCol.style.display = isMulti ? "block" : "none";
  if (btnInline) btnInline.style.display = isMulti ? "none" : "";
  if (btnMulti) {
    btnMulti.style.display = isMulti ? "" : "none";
    if (isMulti) {
      btnMulti.innerHTML = '<i class="ti ti-plus"></i> Thêm vào ngày ' + escHtmlCX5(fmtNgayNganCX5_(activeDate, true));
    }
  }
  if (activeLbl) activeLbl.textContent = isMulti ? ("· " + fmtNgayNganCX5_(activeDate, true)) : "";
}

function chonNgayDoiChieuCX5(dateStr) {
  damBaoNgayDoiChieuCX5_();
  if (!doiChieuNgayListCX5.includes(dateStr)) return;
  doiChieuNgayActiveCX5 = dateStr;
  renderThanhNgayDoiChieuCX5_();
  luuPhienDoDangCX5();
  const tenEl = document.getElementById("cx5-sx-ten");
  if (tenEl) tenEl.focus();
}
window.chonNgayDoiChieuCX5 = chonNgayDoiChieuCX5;

function themNgayDoiChieuCX5() {
  damBaoNgayDoiChieuCX5_();
  let candidate = nextDateStrCX5_(doiChieuNgayListCX5[doiChieuNgayListCX5.length - 1]);
  let guard = 0;
  while (doiChieuNgayListCX5.includes(candidate) && guard < 366) {
    candidate = nextDateStrCX5_(candidate);
    guard++;
  }
  doiChieuNgayListCX5.push(candidate);
  doiChieuNgayActiveCX5 = candidate;
  doiChieuNgayDangSuaCX5 = null;
  renderThanhNgayDoiChieuCX5_();
  renderDoiChieuCX5();
  luuPhienDoDangCX5();
  showCanhBaoCX5("Đã thêm ngày " + fmtNgayNganCX5_(candidate, true), "success");
  const tenEl = document.getElementById("cx5-sx-ten");
  if (tenEl) tenEl.focus();
}
window.themNgayDoiChieuCX5 = themNgayDoiChieuCX5;

function moSuaNgayPhuDoiChieuCX5(dateStr, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  doiChieuNgayDangSuaCX5 = dateStr;
  renderThanhNgayDoiChieuCX5_();
  const inp = document.getElementById("cx5-dc-edit-day-input");
  if (inp) inp.focus();
}
window.moSuaNgayPhuDoiChieuCX5 = moSuaNgayPhuDoiChieuCX5;

function huySuaNgayPhuDoiChieuCX5() {
  doiChieuNgayDangSuaCX5 = null;
  renderThanhNgayDoiChieuCX5_();
}
window.huySuaNgayPhuDoiChieuCX5 = huySuaNgayPhuDoiChieuCX5;

function xacNhanSuaNgayPhuDoiChieuCX5() {
  const oldDay = doiChieuNgayDangSuaCX5;
  const inp = document.getElementById("cx5-dc-edit-day-input");
  const newDay = inp ? String(inp.value || "").trim() : "";
  if (!oldDay || !/^\d{4}-\d{2}-\d{2}$/.test(newDay)) return;
  if (newDay !== oldDay && doiChieuNgayListCX5.includes(newDay)) {
    showCanhBaoCX5("Ngày " + fmtNgayNganCX5_(newDay, false) + " đã có trong danh sách!");
    return;
  }
  const hasSynced = Object.keys(doiChieuCX5).some(k =>
    layDanhSachEntrySXCX5_(doiChieuCX5[k]).some(e => e.dateStr === oldDay && e.daDongBo)
  );
  if (hasSynced) {
    showCanhBaoCX5("Ngày " + fmtNgayNganCX5_(oldDay, false) + " đã có dòng đồng bộ lên Sheet, không thể đổi ngày!", "warning");
    return;
  }
  doiChieuNgayListCX5 = doiChieuNgayListCX5.map(d => (d === oldDay ? newDay : d));
  if (doiChieuNgayActiveCX5 === oldDay) doiChieuNgayActiveCX5 = newDay;
  Object.keys(doiChieuCX5).forEach(k => {
    const arr = damBaoEntryObjListSXCX5_(k);
    arr.forEach(e => { if (e.dateStr === oldDay) e.dateStr = newDay; });
  });
  doiChieuNgayDangSuaCX5 = null;
  luuPhienDoDangCX5();
  renderThanhNgayDoiChieuCX5_();
  renderDoiChieuCX5();
  showCanhBaoCX5("Đã đổi ngày " + fmtNgayNganCX5_(oldDay, false) + " → " + fmtNgayNganCX5_(newDay, true), "success");
}
window.xacNhanSuaNgayPhuDoiChieuCX5 = xacNhanSuaNgayPhuDoiChieuCX5;

function xoaNgayPhuDoiChieuCX5(dateStr, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  damBaoNgayDoiChieuCX5_();
  if (doiChieuNgayListCX5.length <= 1 || dateStr === doiChieuNgayListCX5[0]) return;
  const hasData = Object.keys(doiChieuCX5).some(k =>
    layDanhSachEntrySXCX5_(doiChieuCX5[k]).some(e => e.dateStr === dateStr)
  );
  if (hasData) {
    showCanhBaoCX5("Ngày " + fmtNgayNganCX5_(dateStr, false) + " đang có dữ liệu SX — xóa hết số của ngày đó trước khi gỡ!", "warning");
    return;
  }
  doiChieuNgayListCX5 = doiChieuNgayListCX5.filter(d => d !== dateStr);
  if (doiChieuNgayActiveCX5 === dateStr) doiChieuNgayActiveCX5 = doiChieuNgayListCX5[0];
  if (doiChieuNgayDangSuaCX5 === dateStr) doiChieuNgayDangSuaCX5 = null;
  luuPhienDoDangCX5();
  renderThanhNgayDoiChieuCX5_();
  renderDoiChieuCX5();
}
window.xoaNgayPhuDoiChieuCX5 = xoaNgayPhuDoiChieuCX5;

function toggleDcRowSplitCX5ByB64(keyB64, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const realKey = giaiMaKeyB64CX5_(keyB64);
  if (expandedDcKeysCX5.has(realKey)) expandedDcKeysCX5.delete(realKey);
  else expandedDcKeysCX5.add(realKey);
  renderDoiChieuCX5();
}
window.toggleDcRowSplitCX5ByB64 = toggleDcRowSplitCX5ByB64;

function toggleDcFooterSplitCX5() {
  if (!laCheDoDaNgayDoiChieuCX5_()) return;
  expandedDcFooterCX5 = !expandedDcFooterCX5;
  renderDoiChieuCX5();
}
window.toggleDcFooterSplitCX5 = toggleDcFooterSplitCX5;

function renderDcSplitBoxHtmlCX5_(dayRows) {
  const firstDay = damBaoNgayDoiChieuCX5_()[0];
  return '<div class="cx5-dc-split-box">' +
    dayRows.map(dr => {
      const cls = (dr.dateStr === firstDay) ? "cx5-dc-split-row" : "cx5-dc-split-row is-day2";
      const baoTxt = dr.missingBao ? '<span style="color:var(--danger)">—</span>' : String(dr.bao);
      const syncTick = dr.syncedAll ? ' <span style="color:var(--success)">✓</span>' : '';
      return '<div class="' + cls + '">' +
        '<span style="font-weight:700;">' + escHtmlCX5(fmtNgayNganCX5_(dr.dateStr, false)) + '</span>' +
        '<span style="text-align:right;font-weight:700;">' + baoTxt + '</span>' +
        '<span style="text-align:right;font-weight:800;">' + fmtKgExactCX5_(dr.kg) + syncTick + '</span>' +
      '</div>';
    }).join("") +
  '</div>';
}

function chonQCSXCX5(item) {
  document.getElementById("cx5-sx-ten").value = item.ten;
  document.getElementById("cx5-sx-msp").value = item.msp;
  if (typeof tkGhiNhanTanSuat === "function") tkGhiNhanTanSuat(item.ten);
  closeDropdownSXCX5();
  const nextEl = laCheDoDaNgayDoiChieuCX5_()
    ? (document.getElementById("cx5-sx-bao") || document.getElementById("cx5-sx-kg"))
    : document.getElementById("cx5-sx-kg");
  if (nextEl) {
    nextEl.focus();
    if (window.VirtualKeyboard && typeof window.VirtualKeyboard.open === "function") {
      try { window.VirtualKeyboard.open(nextEl, laCheDoDaNgayDoiChieuCX5_() && nextEl.id === "cx5-sx-bao" ? "integer" : "decimal"); } catch (e) {}
    }
  }
}

function themDongSXCX5() {
  let msp = String(document.getElementById("cx5-sx-msp").value || "").trim();
  let ten = document.getElementById("cx5-sx-ten").value.trim();
  const baoEl = document.getElementById("cx5-sx-bao");
  const kgEl = document.getElementById("cx5-sx-kg");
  const isMulti = laCheDoDaNgayDoiChieuCX5_();
  let baoVal = null;
  if (isMulti) {
    const bRaw = baoEl ? String(baoEl.value || "").trim() : "";
    const bNum = parseInt(bRaw, 10);
    if (!bRaw || isNaN(bNum) || bNum < 1 || bNum > 500) {
      showCanhBaoCX5("Nhập số bao hợp lệ (1–500) cho ngày " + fmtNgayNganCX5_(doiChieuNgayActiveCX5, false));
      if (baoEl) baoEl.focus();
      return;
    }
    baoVal = bNum;
  }
  const rawKgStr = kgEl ? kgEl.value : "";
  const kg = parseKgInputCX5_(rawKgStr);
  const kgClean = Math.round(kg * 100) / 100;
  if (!ten) { showCanhBaoCX5("Chưa chọn quy cách SX hợp lệ"); return; }
  if (!isFinite(kgClean) || kgClean <= 0) { showCanhBaoCX5("Nhập số kg SX hợp lệ"); if (kgEl) kgEl.focus(); return; }
  if (kgClean > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }

  // Tự động tra MSP & tên chuẩn nếu người dùng gõ tay không bấm dropdown (tránh tách đôi dòng NO_MSP|...)
  if (!msp) {
    const tenUpper = boDauCX5(ten).toUpperCase();
    const gomHienTai = tomTatCX5();
    const matchKho = Object.values(gomHienTai).find(g => g && g.ten && boDauCX5(g.ten).toUpperCase() === tenUpper);
    if (matchKho && matchKho.msp) {
      msp = String(matchKho.msp).trim();
      ten = matchKho.ten;
    } else if (Array.isArray(mspDataCX5) && mspDataCX5.length > 0) {
      const matchList = mspDataCX5.find(i => i && i.ten && boDauCX5(i.ten).toUpperCase() === tenUpper);
      if (matchList && matchList.msp) {
        msp = String(matchList.msp).trim();
        ten = matchList.ten;
      }
    }
  }

  const key = keyQCX5(msp || "NO_MSP", ten);
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ & khóa đối chiếu. Bấm vào dòng QC để chọn 'Mở khóa chỉnh sửa' nếu cần bổ sung.", "warning");
    return;
  }

  const thucHienThemSX_ = () => {
    damBaoNgayDoiChieuCX5_();
    if (!doiChieuCX5[key]) {
      doiChieuCX5[key] = { msp: msp || "NO_MSP", ten: ten, sxEntries: [] };
    }
    const list = damBaoEntryObjListSXCX5_(key);
    list.push({
      id: "sx_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      dateStr: doiChieuNgayActiveCX5 || ngayCX5 || layNgayLocalCX5_(),
      bao: isMulti ? baoVal : null,
      kg: kgClean,
      daDongBo: false
    });
    if (isMulti) expandedDcKeysCX5.add(key);
    luuPhienDoDangCX5();
    renderDoiChieuCX5();

    if (baoEl) baoEl.value = "";
    if (kgEl) kgEl.value = "";
    document.getElementById("cx5-sx-ten").value = "";
    document.getElementById("cx5-sx-msp").value = "";
    document.getElementById("cx5-sx-ten").focus();
    if (window.VirtualKeyboard && typeof window.VirtualKeyboard.open === "function") {
      try { window.VirtualKeyboard.open(document.getElementById("cx5-sx-ten"), "qc"); } catch (e) {}
    }
  };

  xacNhanThapPhanThu2CX5_(rawKgStr, kgEl, thucHienThemSX_);
}

function themSoSXCX5(key, inputEl) {
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa", "warning");
    return;
  }
  const rawKgStr = inputEl ? inputEl.value : "";
  const val = parseKgInputCX5_(rawKgStr);
  const valClean = Math.round(val * 100) / 100;
  if (!isFinite(valClean) || valClean <= 0) return;
  if (valClean > CX5_KG_MAX) { showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại"); return; }
  const thucHien_ = () => {
    damBaoNgayDoiChieuCX5_();
    if (!doiChieuCX5[key]) {
      const parts = String(key || "").split("|");
      doiChieuCX5[key] = { msp: parts[0] || "", ten: parts.slice(1).join("|") || key, sxEntries: [] };
    }
    const list = damBaoEntryObjListSXCX5_(key);
    list.push({
      id: "sx_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      dateStr: doiChieuNgayActiveCX5 || ngayCX5 || layNgayLocalCX5_(),
      bao: null,
      kg: valClean,
      daDongBo: false
    });
    if (inputEl) inputEl.value = "";
    luuPhienDoDangCX5();
    renderDoiChieuCX5();
  };
  xacNhanThapPhanThu2CX5_(rawKgStr, inputEl, thucHien_);
}

function xoaSoSXCX5(key, idx) {
  if (laQCBaoKhoaDoiChieuCX5_(key)) {
    showCanhBaoCX5("Quy cách này đã đồng bộ và khóa chỉnh sửa", "warning");
    return;
  }
  if (!doiChieuCX5[key] || !Array.isArray(doiChieuCX5[key].sxEntries)) return;
  const list = damBaoEntryObjListSXCX5_(key);
  if (list[idx] && list[idx].daDongBo) {
    showCanhBaoCX5("Mục này đã đồng bộ lên Sheet, không thể xóa!", "warning");
    return;
  }
  list.splice(idx, 1);
  // Nếu xóa sạch số SX và bên Kho cũng = 0 -> dọn luôn entry tránh dòng ma 0.0 | 0.0
  const gom = tomTatCX5();
  const khoBao = (gom[key] && gom[key].bao) || 0;
  if (list.length === 0 && khoBao === 0) {
    delete doiChieuCX5[key];
    delete doiChieuMoKhoaCX5[key];
    expandedDcKeysCX5.delete(key);
  }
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

function moSuaLuotKhoDoiChieuCX5(key) {
  const rows = phienCX5.filter(r => keyQCX5(String(r.msp || "").trim(), String(r.ten || "").trim()) === key);
  if (rows.length === 0) { showCanhBaoCX5("Chưa có lượt Kho nào cho quy cách này"); return; }
  suaNhieuLuotKeyCX5 = key;
  luotDangSuaCX5 = rows[rows.length - 1].luot;
  collapsedSuaLuotIdsCX5.clear();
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
  renderThanhNgayDoiChieuCX5_();
  const isMulti = laCheDoDaNgayDoiChieuCX5_();
  const gom = tomTatCX5();
  const allKeys = Array.from(new Set([...Object.keys(gom), ...Object.keys(doiChieuCX5)]));

  const container = document.getElementById("cx5-doichieu-list");
  let coTheDongBo = false;
  let coDaDongBoGi = false;

  let countKhop = 0, countLech = 0, countKhoOnly = 0, countSxOnly = 0;

  const items = allKeys.map(key => {
    const kho = gom[key] || { bao: 0, kg: 0, baoDaDongBo: 0 };
    const rawDc = doiChieuCX5[key];
    const tenFallback = (kho && kho.ten) || String(key || "").split("|").slice(1).join("|") || key;
    const dc = rawDc || { msp: (kho && kho.msp) || "", ten: tenFallback, sxEntries: [] };
    const stat = tomTatDoiChieuQCCX5_(key, kho, dc, isMulti);
    const sxTong = stat.sxTong;
    const khoKgNorm = stat.khoKg;
    const khop = stat.khop;
    const conDeDongBo = isMulti
      ? (kho.bao > 0 && stat.hasUnsynced && ((kho.bao - (kho.baoDaDongBo || 0)) > 0))
      : ((kho.bao - (kho.baoDaDongBo || 0)) > 0);

    if (khop && conDeDongBo) coTheDongBo = true;
    if ((kho.baoDaDongBo || 0) > 0) coDaDongBoGi = true;

    let loaiTrangThai = "OTHER";
    if (kho.bao === 0 && sxTong === 0) { loaiTrangThai = "EMPTY"; }
    else if (kho.bao === 0 && sxTong > 0) { loaiTrangThai = "SX_ONLY"; countSxOnly++; }
    else if (kho.bao > 0 && sxTong === 0) { loaiTrangThai = "KHO_ONLY"; countKhoOnly++; }
    else if (khop) { loaiTrangThai = "KHOP"; countKhop++; }
    else { loaiTrangThai = "LECH"; countLech++; }

    return { key, kho, dc, stat, sxTong, khoKgNorm, khop, conDeDongBo, loaiTrangThai };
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

  const getIconHtml_ = (it) => {
    if (it.loaiTrangThai === "KHOP") {
      return !it.conDeDongBo
        ? '<i class="ti ti-checks" style="color:var(--success);font-size:17px;" title="Đã đồng bộ"></i>'
        : '<i class="ti ti-check" style="color:var(--success);font-size:17px;" title="Khớp"></i>';
    }
    if (it.loaiTrangThai === "LECH") return '<i class="ti ti-alert-triangle" style="color:var(--danger);font-size:17px;" title="Lệch"></i>';
    if (it.loaiTrangThai === "KHO_ONLY") return '<i class="ti ti-box" style="color:#3b82f6;font-size:17px;" title="Kho chưa có SX"></i>';
    if (it.loaiTrangThai === "SX_ONLY") return '<i class="ti ti-building-factory-2" style="color:#a855f7;font-size:17px;" title="SX chưa có Kho"></i>';
    return '—';
  };

  let html = "";
  if (filteredItems.length === 0) {
    html += '<div style="text-align:center;color:var(--cream-soft);padding:16px 0">Không có quy cách nào trong mục này</div>';
  } else if (!isMulti) {
    html += '<div class="kq-card-wrap"><div class="cx5-scroll" style="max-height: 380px;"><table class="cx5-kq-table cx5-dc-table">' +
      '<thead><tr><th>QC</th><th style="text-align:right;">Kho</th><th style="text-align:right;">SX</th><th style="text-align:center;">Loại</th></tr></thead><tbody>';
    html += filteredItems.map(it => {
      const { key, kho, dc, sxTong, khoKgNorm } = it;
      const ten = escHtmlCX5(dc.ten || kho.ten);
      const keyB64 = btoa(encodeURIComponent(key));
      return '<tr class="cx5-dc-row" onclick="moDcChiTietCX5ByB64(\'' + keyB64 + '\')">' +
        '<td>' + ten + '</td>' +
        '<td style="text-align:right;">' + fmtKgExactCX5_(khoKgNorm) + '</td>' +
        '<td style="text-align:right;">' + fmtKgExactCX5_(sxTong) + '</td>' +
        '<td style="text-align:center">' + getIconHtml_(it) + '</td>' +
        '</tr>';
    }).join("");

    const sumKhoCents = filteredItems.reduce((s, it) => s + it.stat.khoCents, 0);
    const sumSxCents = filteredItems.reduce((s, it) => s + it.stat.sxCents, 0);
    html += '</tbody><tfoot>' +
      '<tr>' +
      '<td style="font-weight:700;">TỔNG</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + fmtKgExactCX5_(sumKhoCents / 100) + '</td>' +
      '<td style="text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--brass);">' + fmtKgExactCX5_(sumSxCents / 100) + '</td>' +
      '<td></td>' +
      '</tr>' +
      '</tfoot></table></div></div>';
  } else {
    const rowsHtml = filteredItems.map(it => {
      const { key, kho, dc, stat } = it;
      const ten = escHtmlCX5(dc.ten || kho.ten);
      const keyB64 = btoa(encodeURIComponent(key));
      const hasSplit = stat.dayRows.length > 0;
      const isOpen = hasSplit && expandedDcKeysCX5.has(key);
      const baoDiffWarn = stat.sxCents > 0 && !stat.baoKhop;
      const warnSub = baoDiffWarn
        ? '<div style="font-size:11.5px;font-weight:700;color:var(--danger);">Lệch bao (' + stat.sxBao + '/' + stat.khoBao + ')</div>'
        : '';
      const chevBtn = hasSplit
        ? '<button type="button" class="cx5-dc-acc-chev" onclick="toggleDcRowSplitCX5ByB64(\'' + keyB64 + '\', event)" aria-label="Xem tách ngày"><i class="ti ti-chevron-down' + (isOpen ? ' open' : '') + '"></i></button>'
        : '<span style="width:30px;flex-shrink:0;"></span>';

      return '<div class="cx5-dc-acc-group">' +
        '<div class="cx5-dc-acc-row" onclick="moDcChiTietCX5ByB64(\'' + keyB64 + '\')">' +
          '<div style="flex:1.5;min-width:0;text-align:left;font-family:var(--font-sans);">' +
            '<div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + ten + '</div>' +
            warnSub +
          '</div>' +
          '<div style="flex:0.85;text-align:right;font-weight:600;">' + fmtKgExactCX5_(stat.khoKg) + '</div>' +
          '<div style="flex:0.85;text-align:right;font-weight:600;">' + fmtKgExactCX5_(stat.sxTong) + '</div>' +
          '<div style="width:28px;text-align:center;">' + getIconHtml_(it) + '</div>' +
          chevBtn +
        '</div>' +
        (isOpen ? renderDcSplitBoxHtmlCX5_(stat.dayRows) : '') +
      '</div>';
    }).join("");

    const sumKhoCents = filteredItems.reduce((s, it) => s + it.stat.khoCents, 0);
    const sumSxCents = filteredItems.reduce((s, it) => s + it.stat.sxCents, 0);
    let footerSplitHtml = "";
    if (expandedDcFooterCX5) {
      const daySumMap = {};
      damBaoNgayDoiChieuCX5_().forEach(d => {
        daySumMap[d] = { dateStr: d, bao: 0, kgCents: 0, kg: 0, missingBao: false, syncedAll: false };
      });
      filteredItems.forEach(it => {
        it.stat.dayRows.forEach(dr => {
          if (!daySumMap[dr.dateStr]) {
            daySumMap[dr.dateStr] = { dateStr: dr.dateStr, bao: 0, kgCents: 0, kg: 0, missingBao: false, syncedAll: false };
          }
          daySumMap[dr.dateStr].bao += dr.bao;
          daySumMap[dr.dateStr].kgCents += dr.kgCents;
          daySumMap[dr.dateStr].kg = daySumMap[dr.dateStr].kgCents / 100;
        });
      });
      footerSplitHtml = renderDcSplitBoxHtmlCX5_(Object.values(daySumMap));
    }

    html += '<div class="kq-card-wrap">' +
      '<div class="kq-table-header">' +
        '<div style="flex:1.5;text-align:left;">QC</div>' +
        '<div style="flex:0.85;text-align:right;">Kho</div>' +
        '<div style="flex:0.85;text-align:right;">SX</div>' +
        '<div style="width:28px;text-align:center;">Loại</div>' +
        '<div style="width:30px;"></div>' +
      '</div>' +
      '<div class="cx5-scroll cx5-dc-acc-list" style="max-height: 380px;">' + rowsHtml + '</div>' +
      '<div class="cx5-dc-acc-footer is-clickable" onclick="toggleDcFooterSplitCX5()">' +
        '<div style="flex:1.5;text-align:left;">TỔNG</div>' +
        '<div style="flex:0.85;text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--success);">' + fmtKgExactCX5_(sumKhoCents / 100) + '</div>' +
        '<div style="flex:0.85;text-align:right;font-weight:800;font-family:var(--font-mono);color:var(--brass);">' + fmtKgExactCX5_(sumSxCents / 100) + '</div>' +
        '<div style="width:28px;"></div>' +
        '<span class="cx5-dc-acc-chev" aria-label="Xem tổng từng ngày"><i class="ti ti-chevron-down' + (expandedDcFooterCX5 ? ' open' : '') + '"></i></span>' +
      '</div>' +
      footerSplitHtml +
    '</div>';
  }

  if (container) container.innerHTML = html;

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
    } else if (phienCX5.length > 0 && !conChuaDongBo) {
      btnDongBo.innerHTML = '<i class="ti ti-check"></i> Kho đã đồng bộ đủ' + (countSxOnly > 0 ? (' (còn ' + countSxOnly + ' SX lẻ)') : '');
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
  const rawItem = dc.sxEntries[idx];
  const isObj = rawItem && typeof rawItem === "object";
  if (isObj && rawItem.daDongBo) {
    showCanhBaoCX5("Mục này đã đồng bộ lên Sheet, không thể xóa!", "warning");
    return;
  }
  const val = isObj ? (Number(rawItem.kg) || 0) : rawItem;
  const ten = dc.ten || kho.ten || realKey;
  moXacNhanCX5(
    "Xóa số SX " + (typeof fmtKgExactCX5_ === "function" ? fmtKgExactCX5_(val) : val) + " kg khỏi " + ten + "?",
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
  if (!dc) return;
  const sxList = Array.isArray(dc.sxEntries) ? dc.sxEntries : [];
  const soLan = sxList.length;
  if (soLan === 0 && kho.bao > 0) return;
  const hasSyncedSx = sxList.some(v => v && typeof v === "object" && v.daDongBo);
  if (hasSyncedSx) {
    showCanhBaoCX5("Đã có dòng SX đồng bộ lên Sheet, không thể xóa toàn bộ!", "warning");
    return;
  }
  const sumKg = sxList.reduce((s, v) => s + (v && typeof v === "object" ? (Number(v.kg) || 0) : (Number(v) || 0)), 0);
  const sumTxt = (typeof fmtKgExactCX5_ === "function" ? fmtKgExactCX5_(sumKg) : (Math.round(sumKg * 10) / 10).toFixed(1));
  const ten = dc.ten || kho.ten || realKey;
  const msg = soLan > 0
    ? ("Xóa toàn bộ " + soLan + " lần báo SX (" + sumTxt + " kg) của " + ten + "?")
    : ("Xóa dòng trống \"" + ten + "\" khỏi danh sách đối chiếu?");
  moXacNhanCX5(
    msg,
    () => {
      delete doiChieuCX5[realKey];
      delete doiChieuMoKhoaCX5[realKey];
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
  const isMulti = (typeof laCheDoDaNgayDoiChieuCX5_ === "function") && laCheDoDaNgayDoiChieuCX5_();
  let baoVal = null;
  if (isMulti) {
    const baoEl = document.getElementById("cx5-dcc-add-bao");
    const bRaw = baoEl ? String(baoEl.value || "").trim() : "";
    const bNum = parseInt(bRaw, 10);
    if (!bRaw || isNaN(bNum) || bNum < 1 || bNum > 500) {
      showCanhBaoCX5("Nhập số bao hợp lệ (1–500)");
      if (baoEl) baoEl.focus();
      return;
    }
    baoVal = bNum;
  }
  const inputEl = document.getElementById("cx5-dcc-add-sx");
  if (!inputEl) return;
  const rawKgStr = inputEl.value;
  const val = parseKgInputCX5_(rawKgStr);
  const valClean = Math.round(val * 100) / 100;
  if (!isFinite(valClean) || valClean <= 0) {
    showCanhBaoCX5("Nhập số kg SX hợp lệ");
    return;
  }
  if (valClean > CX5_KG_MAX) {
    showCanhBaoCX5("Số kg quá lớn (trên " + CX5_KG_MAX + "kg), kiểm tra lại");
    return;
  }
  const thucHien_ = () => {
    if (typeof damBaoNgayDoiChieuCX5_ === "function") damBaoNgayDoiChieuCX5_();
    if (!doiChieuCX5[realKey]) {
      doiChieuCX5[realKey] = { msp: kho.msp || "", ten: kho.ten || realKey.split("|").slice(1).join("|") || realKey, sxEntries: [] };
    }
    const list = (typeof damBaoEntryObjListSXCX5_ === "function")
      ? damBaoEntryObjListSXCX5_(realKey)
      : (Array.isArray(doiChieuCX5[realKey].sxEntries) ? doiChieuCX5[realKey].sxEntries : (doiChieuCX5[realKey].sxEntries = []));
    list.push({
      id: "sx_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      dateStr: doiChieuNgayActiveCX5 || ngayCX5 || (typeof layNgayLocalCX5_ === "function" ? layNgayLocalCX5_() : ""),
      bao: isMulti ? baoVal : null,
      kg: valClean,
      daDongBo: false
    });
    if (isMulti && typeof expandedDcKeysCX5 !== "undefined") expandedDcKeysCX5.add(realKey);
    luuPhienDoDangCX5();
    renderDoiChieuCX5();
    moDcChiTietCX5(realKey);
  };
  if (typeof xacNhanThapPhanThu2CX5_ === "function") {
    xacNhanThapPhanThu2CX5_(rawKgStr, inputEl, thucHien_);
  } else {
    thucHien_();
  }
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
  const isMulti = (typeof laCheDoDaNgayDoiChieuCX5_ === "function") && laCheDoDaNgayDoiChieuCX5_();
  const fmtKg_ = (typeof fmtKgExactCX5_ === "function") ? fmtKgExactCX5_ : (n => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1));
  const rawEntries = Array.isArray(dc.sxEntries) ? dc.sxEntries : [];
  const sxEntries = (typeof layDanhSachEntrySXCX5_ === "function")
    ? layDanhSachEntrySXCX5_(dc)
    : rawEntries.map((v, idx) => (v && typeof v === "object"
        ? { id: v.id || ("sx_" + idx), dateStr: v.dateStr || "", bao: Number(v.bao) > 0 ? Number(v.bao) : null, kg: Number(v.kg) || 0, daDongBo: !!v.daDongBo }
        : { id: "legacy_" + idx, dateStr: "", bao: null, kg: Number(v) || 0, daDongBo: false }));
  const khoCents = Math.round((Number(kho.kg) || 0) * 100);
  const sxCents = sxEntries.reduce((s, e) => s + Math.round((Number(e.kg) || 0) * 100), 0);
  const sxTong = sxCents / 100;
  const sxBao = sxEntries.reduce((s, e) => s + (e.bao && e.bao > 0 ? e.bao : 0), 0);
  const thieuBao = isMulti && sxEntries.some(e => !(e.bao && e.bao > 0));
  const khoKgNorm = khoCents / 100;
  const baoDaDongBo = kho.baoDaDongBo || 0;
  const daDongBoHet = kho.bao > 0 && baoDaDongBo >= kho.bao;
  const daMoKhoaThuCong = !!doiChieuMoKhoaCX5[key];
  const daKhoa = daDongBoHet && !daMoKhoaThuCong;
  const dongBoMotPhan = kho.bao > 0 && baoDaDongBo > 0 && baoDaDongBo < kho.bao;
  const diffCents = sxCents - khoCents;
  const kgKhop = khoCents > 0 && sxCents > 0 && khoCents === sxCents;
  const baoKhop = !isMulti || (!thieuBao && sxBao === kho.bao);
  const khop = kgKhop && baoKhop;
  const keyB64 = btoa(encodeURIComponent(key));

  document.getElementById("cx5-dcc-tieude").textContent = dc.ten || kho.ten || key;

  let bannerCls = "is-ok";
  let bannerIcon = "ti-check";
  let bannerText = "";
  if (daDongBoHet && !khop) {
    bannerCls = "is-diff";
    bannerIcon = "ti-alert-triangle";
    if (sxCents === 0) {
      bannerText = "Đã đồng bộ nhưng SX chưa báo · Kho " + fmtKg_(khoKgNorm) + " kg";
    } else if (kgKhop && !baoKhop) {
      bannerText = "Đã đồng bộ nhưng lệch bao (SX " + sxBao + " ≠ Kho " + kho.bao + ")";
    } else {
      const chieu = diffCents > 0 ? "SX nhiều hơn Kho" : "Kho nhiều hơn SX";
      const dau = diffCents > 0 ? "+" : "-";
      bannerText = "Đã đồng bộ nhưng ĐANG LỆCH " + dau + fmtKg_(Math.abs(diffCents) / 100) + " kg · " + chieu;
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
    bannerText = sxCents > 0
      ? ("Kho chưa nhập · SX đã báo " + fmtKg_(sxTong) + " kg")
      : "Chưa có số liệu Kho và Sản xuất";
  } else if (sxCents === 0) {
    bannerCls = "is-warn";
    bannerIcon = "ti-info-circle";
    bannerText = "SX chưa báo · Kho đã nhập " + fmtKg_(khoKgNorm) + " kg";
  } else if (khop) {
    bannerCls = dongBoMotPhan ? "is-warn" : "is-ok";
    bannerIcon = dongBoMotPhan ? "ti-progress-check" : "ti-check";
    bannerText = dongBoMotPhan
      ? ("Khớp 100% · Đã đồng bộ " + baoDaDongBo + "/" + kho.bao + " bao")
      : "Khớp hoàn toàn — Sẵn sàng đồng bộ";
  } else if (kgKhop && !baoKhop) {
    bannerCls = "is-diff";
    bannerIcon = "ti-alert-triangle";
    bannerText = thieuBao
      ? "Khớp kg nhưng có dòng SX thiếu số bao"
      : ("Khớp kg nhưng lệch bao (SX " + sxBao + " ≠ Kho " + kho.bao + ")");
  } else {
    bannerCls = "is-diff";
    bannerIcon = "ti-alert-triangle";
    const chieu = diffCents > 0 ? "SX nhiều hơn Kho" : "Kho nhiều hơn SX";
    const dau = diffCents > 0 ? "+" : "-";
    bannerText = "Lệch " + dau + fmtKg_(Math.abs(diffCents) / 100) + " kg · " + chieu;
  }

  const khoSub = dongBoMotPhan
    ? (kho.bao + " bao · ĐB " + baoDaDongBo + "/" + kho.bao)
    : (kho.bao + " bao" + (daDongBoHet ? " · Đã ĐB" : ""));
  const sxSub = sxEntries.length > 0
    ? ((isMulti ? (sxBao + " bao · ") : "") + sxEntries.length + " lần báo")
    : "Chưa báo";
  const khoHighlight = (bannerCls === "is-diff" && diffCents < 0) ? " is-highlight" : "";
  const sxHighlight = (bannerCls === "is-diff" && diffCents > 0) ? " is-highlight" : "";

  const chipsHtml = sxEntries.length > 0
    ? sxEntries.map((e, idx) => {
        const lbl = isMulti
          ? ((e.dateStr && typeof fmtNgayNganCX5_ === "function" ? (fmtNgayNganCX5_(e.dateStr, false) + " ") : "") + (e.bao ? (e.bao + " ") : "") + fmtKg_(e.kg))
          : (fmtKg_(e.kg) + " kg");
        const isLockedChip = daKhoa || e.daDongBo;
        const tailHtml = e.daDongBo
          ? '<span style="color:var(--success);font-weight:900;margin-left:2px;">✓</span>'
          : (daKhoa ? '' : '<button type="button" class="cx5-dc-chip-del" onclick="xoaSoSXCX5ByB64(\'' + keyB64 + '\',' + idx + ')" title="Xóa số này" aria-label="Xóa"><i class="ti ti-x"></i></button>');
        return '<span class="cx5-dc-chip' + (isLockedChip && !e.daDongBo ? ' is-readonly' : '') + '">' +
          '<span>' + lbl + '</span>' + tailHtml +
        '</span>';
      }).join("")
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
    const coXoaDongRong = !coSuaKho && !coXoaSx && !daDongBoHet && !!doiChieuCX5[key];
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
    } else if (coXoaDongRong) {
      footerBtns =
        '<div class="row">' +
          '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>' +
          '<button type="button" class="kq-btn kq-btn--danger" onclick="xoaHangDoiChieuCX5ByB64(\'' + keyB64 + '\')"><i class="ti ti-trash"></i> Xóa dòng</button>' +
        '</div>';
    } else {
      footerBtns = '<button type="button" class="kq-btn kq-btn--new" onclick="dongDcChiTietCX5()">Đóng</button>';
    }

    actionsHtml =
      '<div class="cx5-dc-add-row">' +
        (isMulti
          ? '<input type="text" id="cx5-dcc-add-bao" inputmode="none" data-vk="integer" data-vk-label="Số bao SX" data-vk-next="#cx5-dcc-add-sx" autocomplete="off" style="max-width:74px;flex:0 0 74px;" onkeydown="if(event.key===\'Enter\'){event.preventDefault();document.getElementById(\'cx5-dcc-add-sx\').focus()}">'
          : '') +
        '<input type="text" id="cx5-dcc-add-sx" inputmode="none" data-vk="decimal" data-vk-label="Số kg SX" data-vk-next="close" autocomplete="off" onkeydown="if(event.key===\'Enter\'){event.preventDefault();themSoSXTrongPopupCX5(\'' + keyB64 + '\')}">' +
        '<button type="button" class="kq-btn kq-btn--primary" data-vk-keep style="width:52px;flex-shrink:0" onclick="themSoSXTrongPopupCX5(\'' + keyB64 + '\')" title="Thêm số SX"><i class="ti ti-plus"></i></button>' +
      '</div>' +
      '<div class="kq-actions" style="margin-top:0">' + footerBtns + '</div>';
  }

  const nd = document.getElementById("cx5-dcc-noidung");
  nd.innerHTML =
    '<div class="cx5-dc-banner ' + bannerCls + '"><i class="ti ' + bannerIcon + '"></i><span>' + bannerText + '</span></div>' +
    '<div class="cx5-dc-cmp-grid">' +
      '<div class="cx5-dc-stat' + khoHighlight + '">' +
        '<div class="cx5-dc-stat-lbl"><i class="ti ti-box" style="color:var(--primary)"></i> Kho nhập</div>' +
        '<div class="cx5-dc-stat-val">' + fmtKg_(khoKgNorm) + ' <small>kg</small></div>' +
        '<div class="cx5-dc-stat-sub">' + khoSub + '</div>' +
      '</div>' +
      '<div class="cx5-dc-stat' + sxHighlight + '">' +
        '<div class="cx5-dc-stat-lbl"><i class="ti ti-building-factory-2" style="color:var(--primary-text)"></i> Sản xuất</div>' +
        '<div class="cx5-dc-stat-val is-sx">' + fmtKg_(sxTong) + ' <small>kg</small></div>' +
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
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-overlay-dc-chitiet").classList.remove("show");
  dcChiTietKeyHienTaiCX5 = null;
}
window.dongDcChiTietCX5 = dongDcChiTietCX5;

window.onInputSXCX5 = onInputSXCX5;
window.themDongSXCX5 = themDongSXCX5;

function xemTongKgGhepPalletCX5() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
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
  } catch (e) {
    if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
      if (typeof showCanhBaoCX5 === "function") {
        showCanhBaoCX5("Bộ nhớ trình duyệt bị đầy! Không thể lưu hàng chờ đánh dấu LSC5.", "error");
      }
    }
  }
  capNhatDongPendingCX5();
}

function capNhatDongPendingCX5() {
  const soLuong = docPendingCX5().length + docPendingMarksCX5().length;
  const noiDung = "Còn " + soLuong + " mục chưa đồng bộ — sẽ tự gửi lại khi có mạng";
  [document.getElementById("cx5-pending-line"), document.getElementById("cx5-pending-line-dc")].forEach(el => {
    if (!el) return;
    if (soLuong > 0) { el.textContent = noiDung; el.style.display = "block"; }
    else { el.style.display = "none"; }
  });
}

// Gộp/cập nhật bản ghi offline theo cùng phiên + giao seqList (hoặc cùng idPhien+key) để không mất dữ liệu mới và không gửi đúp 2x
function upsertPendingSaveCX5_(pendingArr, payload) {
  if (!Array.isArray(pendingArr) || !payload) return;
  const newSeqSet = new Set(Array.isArray(payload.seqList) ? payload.seqList : []);
  const matchIdx = pendingArr.findIndex(p => {
    if (!p) return false;
    if (p.id && payload.id && p.id === payload.id) return true;
    if (p.idPhien && payload.idPhien && p.idPhien === payload.idPhien) {
      if (p.key && payload.key && p.key === payload.key) {
        const pSeqs = Array.isArray(p.seqList) ? p.seqList : [];
        if (newSeqSet.size === 0 || pSeqs.length === 0) return true;
        if (pSeqs.some(s => newSeqSet.has(s))) return true;
      }
    }
    return false;
  });
  if (matchIdx >= 0) {
    pendingArr[matchIdx] = payload;
  } else {
    pendingArr.push(payload);
  }
}

function upsertPendingLsc5SessionCX5_(pendingMarks, newRec) {
  if (!Array.isArray(pendingMarks) || !newRec) return;
  const idx = pendingMarks.findIndex(m => m && m.id === newRec.id);
  if (idx < 0) {
    pendingMarks.push(newRec);
    return;
  }
  const existing = pendingMarks[idx];
  const mergedMap = new Map();
  const addEntry = se => {
    if (!se) return;
    const k = String(se.dateStr || "") + "|" + keyQCX5(se.msp, se.ten);
    if (!mergedMap.has(k)) {
      mergedMap.set(k, { dateStr: se.dateStr, msp: se.msp, ten: se.ten, lotMap: new Map() });
    }
    const target = mergedMap.get(k);
    (se.lots || []).forEach(lt => {
      if (!lt) return;
      const lid = String(lt.lotId || Math.random());
      target.lotMap.set(lid, lt);
    });
  };
  (existing.lsc5SessionEntries || []).forEach(addEntry);
  (newRec.lsc5SessionEntries || []).forEach(addEntry);
  existing.lsc5SessionEntries = Array.from(mergedMap.values()).map(v => ({
    dateStr: v.dateStr,
    msp: v.msp,
    ten: v.ten,
    lots: Array.from(v.lotMap.values())
  }));

  if ((existing.lscxEntries && existing.lscxEntries.length > 0) || (newRec.lscxEntries && newRec.lscxEntries.length > 0)) {
    const lscxMap = new Map();
    const addLscx = item => {
      if (!item) return;
      const lid = String(item.lotId || (item.dateStr + "|" + item.msp + "|" + item.bao + "|" + item.kg));
      lscxMap.set(lid, item);
    };
    (existing.lscxEntries || []).forEach(addLscx);
    (newRec.lscxEntries || []).forEach(addLscx);
    existing.lscxEntries = Array.from(lscxMap.values());
  }

  if (newRec.lastError) existing.lastError = newRec.lastError;
  existing.createdAt = Date.now();
}

let dangDongBoCX5Lock = false;

async function dongBoTatCaCX5() {
  if (dangDongBoCX5Lock) return;
  const gom = tomTatCX5();
  const isMulti = laCheDoDaNgayDoiChieuCX5_();

  const dsCanDongBo = Object.keys(doiChieuCX5).filter(key => {
    const kho = gom[key];
    if (!kho) return false;
    const dc = doiChieuCX5[key];
    const stat = tomTatDoiChieuQCCX5_(key, kho, dc, isMulti);
    const chuaDongBoRows = phienCX5.filter(r => keyQCX5(r.msp, r.ten) === key && !r.daDongBo);
    if (isMulti) {
      return stat.khop && stat.hasUnsynced && chuaDongBoRows.length > 0;
    }
    return stat.khop && chuaDongBoRows.length > 0;
  });

  if (dsCanDongBo.length === 0) {
    showCanhBaoCX5("Tất cả mã chọn đã được đồng bộ trước đó hoặc chưa khớp tuyệt đối Bao/Kg!");
    return;
  }

  dangDongBoCX5Lock = true;
  const btn = document.getElementById("cx5-btn-dongbo-tatca");
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-refresh spin"></i> Đang đồng bộ...'; }
  showLoading(true);

  let thanhCong = 0, thatBai = 0;
  let itemsToSubmit = [];
  let catchShown = false;
  const failMsgs = [];
  try {
    if (!isMulti) {
      itemsToSubmit = dsCanDongBo.map(key => {
        const kho = gom[key];
        const dc = doiChieuCX5[key];
        const chuaDongBo = phienCX5.filter(r => keyQCX5(r.msp, r.ten) === key && !r.daDongBo);
        const bao = chuaDongBo.reduce((s, r) => s + soBaoDongCX5_(r), 0);
        const kgCents = chuaDongBo.reduce((s, r) => s + toKgCentsCX5_(r.kg), 0);
        const tenQC = dc ? dc.ten : kho.ten;
        const mspQC = dc ? dc.msp : kho.msp;
        const seqList = chuaDongBo.map(r => r.seq).sort((a, b) => a - b);
        const idItem = "CX5_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + ngayCX5 + "|" + key + "|" + seqList.join(","));
        return {
          id: idItem,
          requestId: idItem,
          idPhien: idPhienHienTaiC5 || "",
          key: key,
          qcKey: key,
          seqList: seqList,
          dateStr: ngayCX5,
          loai: chuanHoaLoaiCX5_(loaiCX5),
          vung: chuanHoaVungCX5_(kho.vung),
          msp: mspQC,
          ten: tenQC,
          bao: Math.round(bao * 100) / 100,
          kg: kgCents / 100
        };
      });
    } else {
      dsCanDongBo.forEach(key => {
        const kho = gom[key];
        const dc = doiChieuCX5[key];
        const stat = tomTatDoiChieuQCCX5_(key, kho, dc, true);
        const tenQC = dc ? dc.ten : kho.ten;
        const mspQC = dc ? dc.msp : kho.msp;
        stat.dayRows.forEach(dr => {
          if (!dr.unsyncedEntries || dr.unsyncedEntries.length === 0 || dr.kgCents <= 0) return;
          const dayBao = dr.unsyncedEntries.reduce((s, e) => s + (e.bao || 0), 0);
          const dayKgCents = dr.unsyncedEntries.reduce((s, e) => s + toKgCentsCX5_(e.kg), 0);
          const entryIds = dr.unsyncedEntries.map(e => e.id).sort();
          const itemKey = key + "@" + dr.dateStr;
          const idItem = "CX5_DC_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + dr.dateStr + "|" + key + "|" + entryIds.join(","));
          itemsToSubmit.push({
            id: idItem,
            requestId: idItem,
            idPhien: idPhienHienTaiC5 || "",
            key: itemKey,
            qcKey: key,
            isMultiDaySplit: true,
            entryIds: entryIds,
            seqList: [],
            dateStr: dr.dateStr,
            loai: chuanHoaLoaiCX5_(loaiCX5),
            vung: chuanHoaVungCX5_(kho.vung),
            msp: mspQC,
            ten: tenQC,
            bao: dayBao,
            kg: dayKgCents / 100
          });
        });
      });
    }

    const markItemDone_ = (it) => {
      if (!it) return;
      const qcKey = it.qcKey || it.key;
      if (it.isMultiDaySplit) {
        const idSet = new Set(Array.isArray(it.entryIds) ? it.entryIds : []);
        const list = damBaoEntryObjListSXCX5_(qcKey);
        list.forEach(e => { if (idSet.has(e.id)) e.daDongBo = true; });
        const allEntriesDone = list.length > 0 && list.every(e => e.daDongBo);
        if (allEntriesDone) {
          phienCX5.forEach(row => {
            if (keyQCX5(row.msp, row.ten) === qcKey) row.daDongBo = true;
          });
          delete doiChieuMoKhoaCX5[qcKey];
        }
      } else {
        const seqSet = (Array.isArray(it.seqList) && it.seqList.length > 0) ? new Set(it.seqList) : null;
        phienCX5.forEach(row => {
          if (seqSet ? seqSet.has(row.seq) : (keyQCX5(row.msp, row.ten) === qcKey)) {
            row.daDongBo = true;
          }
        });
        if (doiChieuCX5[qcKey]) {
          damBaoEntryObjListSXCX5_(qcKey).forEach(e => { e.daDongBo = true; });
        }
        delete doiChieuMoKhoaCX5[qcKey];
      }
    };

    const itemByKey = new Map();
    itemsToSubmit.forEach(it => itemByKey.set(it.key, it));
    const batchSig = itemsToSubmit.map(it => it.id + ":" + (it.isMultiDaySplit ? it.entryIds.join(",") : it.seqList.join(","))).sort().join(";");
    const batchReqId = "cx5b_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + ngayCX5 + "|" + batchSig);
    const res = await callApiCX5({ action: "batchSubmitEntryX5", requestId: batchReqId, payload: { items: itemsToSubmit } });
    if (res && res.results && Array.isArray(res.results)) {
      res.results.forEach(r => {
        if (r.success) {
          thanhCong++;
          const it = itemByKey.get(r.key);
          if (it) markItemDone_(it);
          else {
            phienCX5.forEach(row => {
              if (keyQCX5(row.msp, row.ten) === r.key) row.daDongBo = true;
            });
            delete doiChieuMoKhoaCX5[r.key];
          }
        } else {
          thatBai++;
          if (r.message) failMsgs.push((r.ten || r.msp || r.key || "Mã") + ": " + r.message);
        }
      });
    } else if (res && res.success) {
      thanhCong = itemsToSubmit.length;
      itemsToSubmit.forEach(it => markItemDone_(it));
    } else {
      thatBai = itemsToSubmit.length;
      if (res && res.message) failMsgs.push(res.message);
    }
    if (thanhCong > 0) {
      luotHienTaiCX5 = null;
    }
  } catch (e) {
    thatBai = itemsToSubmit.length;
    catchShown = true;
    const errMsg = String((e && e.message) || "Mất kết nối mạng");
    try {
      const pending = docPendingCX5();
      itemsToSubmit.forEach(payload => {
        upsertPendingSaveCX5_(pending, Object.assign({}, payload, { lastError: errMsg, createdAt: Date.now() }));
      });
      luuPendingCX5(pending);
    } catch (ePend) {}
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
    showCanhBaoCX5("Đồng bộ thành công " + thanhCong + (isMulti ? " dòng theo ngày!" : " quy cách!"), "success");
  } else if (thatBai > 0 && !catchShown) {
    const detail = failMsgs.length > 0 ? (" — " + failMsgs[0]) : "";
    showCanhBaoCX5("Đồng bộ: " + thanhCong + " thành công, " + thatBai + " thất bại" + detail, "error");
  }
}

async function dongBoTrucTiepCX5() {
  if (dangDongBoCX5Lock) return;
  const loaiGui = chuanHoaLoaiCX5_(loaiCX5);
  const isXuat = isXuatCX5(loaiGui);
  const chuaDongBoRows = phienCX5.filter(r => !r.daDongBo);
  const chuaDongBoLscxRows = (!isXuat && loaiGui !== "NHAP_SX")
    ? phienCX5.filter(r => !r.daDongBoLSC5)
    : [];

  if (chuaDongBoRows.length === 0 && chuaDongBoLscxRows.length === 0) {
    showCanhBaoCX5("Tất cả dữ liệu đã được đồng bộ trước đó!");
    return;
  }

  // Gom nhóm theo msp + ten + vung
  const groupMap = new Map();
  chuaDongBoRows.forEach(r => {
    const msp = String(r.msp || "").trim();
    const ten = String(r.ten || "").trim();
    const vung = chuanHoaVungCX5_(r.vung);
    const key = msp + "|" + ten + "|" + vung;
    if (!groupMap.has(key)) groupMap.set(key, { key, msp, ten, vung, rows: [] });
    groupMap.get(key).rows.push(r);
  });

  const itemsToSubmit = [];
  Array.from(groupMap.values()).forEach(g => {
    const bao = g.rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    const kg = g.rows.reduce((s, r) => s + (Number(r.kg) || 0), 0);
    const seqList = g.rows.map(r => r.seq).sort((a, b) => a - b);
    const idItem = "CX5_" + loaiGui + "_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + ngayCX5 + "|" + g.key + "|" + seqList.join(","));
    itemsToSubmit.push({
      id: idItem,
      requestId: idItem,
      idPhien: idPhienHienTaiC5 || "",
      key: g.key,
      seqList: seqList,
      dateStr: ngayCX5,
      loai: loaiGui,
      vung: g.vung,
      msp: g.msp,
      ten: g.ten,
      bao: Math.round(bao * 100) / 100,
      kg: Math.round(kg * 100) / 100,
      ghiChu: ""
    });
  });

  // 1) Kiến trúc CHỈ 2027: LSC5 chỉ chứa Nhập SX; mọi loại Nhập ngoài SX ghi sang LSCX theo từng lượt
  const loaiText = layNhanLoaiCX5(loaiGui);
  const lscxEntries = [];
  if (!isXuat && loaiGui !== "NHAP_SX" && chuaDongBoLscxRows.length > 0) {
    const lotMap = new Map();
    chuaDongBoLscxRows.forEach(r => {
      const lid = r.luot || 1;
      const msp = String(r.msp || "").trim();
      const ten = String(r.ten || "").trim();
      const vung = chuanHoaVungCX5_(r.vung);
      const lKey = lid + "|" + msp + "|" + ten + "|" + vung;
      if (!lotMap.has(lKey)) {
        lotMap.set(lKey, { luot: lid, msp: msp, qc: ten, vung: vung, bao: 0, kg: 0 });
      }
      const agg = lotMap.get(lKey);
      agg.bao += soBaoDongCX5_(r);
      agg.kg += (Number(r.kg) || 0);
    });
    Array.from(lotMap.values()).forEach(e => {
      const kgClean = Math.round(e.kg * 100) / 100;
      lscxEntries.push({
        dateStr: ngayCX5,
        msp: e.msp,
        qc: e.qc,
        bao: e.bao,
        kg: kgClean,
        loaiNhap: loaiText,
        vung: e.vung,
        luot: e.luot,
        lotId: "LSCX_" + loaiGui + "_" + (idPhienHienTaiC5 || "P") + "_" + e.luot + "_" + e.msp
      });
    });
  }

  // 2) Ở phần XUẤT: nút này CHỈ gửi dữ liệu lên sổ cái XUẤT (đánh dấu LSC5/LSCX dùng nút riêng)
  dangDongBoCX5Lock = true;
  const btn = document.getElementById("cx5-btn-dongbo-tructiep");
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-refresh spin"></i> Đang gửi Sheet...'; }
  if (typeof showLoading === "function") showLoading(true);

  let thanhCong = 0, thatBai = 0;
  let lscxWarnMsg = "";
  let lscxOnlyOk = false;
  try {
    if (itemsToSubmit.length === 0 && lscxEntries.length > 0) {
      // Trường hợp đã ghi sổ cái NHẬP thành công trước đó nhưng lỗi ghi LSCX -> gửi bù riêng LSCX
      const lscxSig = lscxEntries.map(e => e.lotId).sort().join(";");
      const retryReqId = "cx5lscx_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + ngayCX5 + "|" + lscxSig);
      const rLscx = await callApiCX5({
        action: "ghiLSCX",
        requestId: retryReqId,
        payload: { dateStr: ngayCX5, entries: lscxEntries }
      });
      if (rLscx && rLscx.success !== false && !rLscx.error) {
        chuaDongBoLscxRows.forEach(row => { row.daDongBoLSC5 = true; });
        lscxOnlyOk = true;
        luotHienTaiCX5 = null;
      } else {
        thatBai = lscxEntries.length;
        lscxWarnMsg = (rLscx && (rLscx.message || rLscx.error)) || "Lỗi ghi bù LSCX";
        showCanhBaoCX5("⚠️ " + lscxWarnMsg, "error");
      }
    } else {
      const batchSig = [
        itemsToSubmit.map(it => it.id + ":" + it.seqList.join(",")).sort().join(";"),
        lscxEntries.map(e => e.lotId).sort().join(";")
      ].join("#");
      const batchReqId = "cx5tt_" + loaiGui + "_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + ngayCX5 + "|" + batchSig);
      const res = await callApiCX5({
        action: "batchSubmitEntryX5",
        requestId: batchReqId,
        payload: {
          dateStr: ngayCX5,
          loaiText: loaiText,
          items: itemsToSubmit,
          lsc5SessionEntries: [],
          lscxEntries: lscxEntries,
          lsc5Marks: []
        }
      });

      const lscxWriteOk = !res || res.lscxWriteOk !== false;
      if (!lscxWriteOk) {
        lscxWarnMsg = (res && res.message) || "Đã ghi sổ cái NHẬP nhưng lỗi ghi LSCX";
        // Bảo toàn các lô ngoài SX chưa ghi được LSCX vào hàng chờ để gửi bù
        if (!isXuat && loaiGui !== "NHAP_SX" && lscxEntries.length > 0) {
          try {
            const pendingMarks = docPendingMarksCX5();
            const lscxId = "LSCX_" + loaiGui + "_" + (idPhienHienTaiC5 || "P") + "_" + ngayCX5;
            upsertPendingLsc5SessionCX5_(pendingMarks, {
              id: lscxId,
              requestId: lscxId,
              idPhien: idPhienHienTaiC5 || "",
              dateStr: ngayCX5,
              loaiText: loaiText,
              lastError: lscxWarnMsg,
              createdAt: Date.now(),
              lsc5SessionEntries: [],
              lscxEntries: lscxEntries,
              lsc5Marks: [],
              cx1Marks: []
            });
            luuPendingMarksCX5(pendingMarks);
          } catch (ePendLscx) {}
        }
      }

      if (res && res.results && Array.isArray(res.results)) {
        res.results.forEach(r => {
          if (r.success) {
            thanhCong++;
            const grp = groupMap.get(r.key);
            if (grp && grp.rows) {
              grp.rows.forEach(row => {
                row.daDongBo = true;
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
        });
      } else {
        thatBai = itemsToSubmit.length;
        if (res && res.message) showCanhBaoCX5(res.message, "error");
      }

      if (!isXuat && loaiGui !== "NHAP_SX" && lscxWriteOk && lscxEntries.length > 0 && (thanhCong > 0 || (res && res.success))) {
        chuaDongBoLscxRows.forEach(row => { row.daDongBoLSC5 = true; });
      }
      if (thanhCong > 0) {
        luotHienTaiCX5 = null;
      }
      if (lscxWarnMsg) {
        showCanhBaoCX5("⚠️ " + lscxWarnMsg, "error");
      }
    }
  } catch (e) {
    thatBai = itemsToSubmit.length || lscxEntries.length;
    const errMsg = String((e && e.message) || "Mất kết nối mạng");
    try {
      if (itemsToSubmit.length > 0) {
        const pending = docPendingCX5();
        itemsToSubmit.forEach(payload => {
          upsertPendingSaveCX5_(pending, Object.assign({}, payload, { lastError: errMsg, createdAt: Date.now() }));
        });
        luuPendingCX5(pending);
      }
      // Bảo toàn & hợp nhất lscxEntries khi các loại nhập ngoài SX rơi vào chế độ offline
      if (lscxEntries.length > 0) {
        const pendingMarks = docPendingMarksCX5();
        const lscxId = "LSCX_" + loaiGui + "_" + (idPhienHienTaiC5 || "P") + "_" + ngayCX5;
        upsertPendingLsc5SessionCX5_(pendingMarks, {
          id: lscxId,
          requestId: lscxId,
          idPhien: idPhienHienTaiC5 || "",
          dateStr: ngayCX5,
          loaiText: loaiText,
          lastError: errMsg,
          createdAt: Date.now(),
          lsc5SessionEntries: [],
          lscxEntries: lscxEntries,
          lsc5Marks: [],
          cx1Marks: []
        });
        luuPendingMarksCX5(pendingMarks);
      }
    } catch (ePend) {}
    showCanhBaoCX5("Lỗi mạng khi gửi Sheet — đã lưu vào hàng chờ trên máy", "warning");
  } finally {
    dangDongBoCX5Lock = false;
    if (typeof showLoading === "function") showLoading(false);
    capNhatNutDongBoTrucTiepCX5();
  }

  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();

  if (lscxOnlyOk) {
    showCanhBaoCX5("Đã gửi bù lô " + loaiText + " sang Sheet LSCX thành công!", "success");
  } else if (thatBai === 0 && thanhCong > 0 && !lscxWarnMsg) {
    showCanhBaoCX5((isXuat ? "Đã gửi lên Sheet XUẤT" : ("Đồng bộ " + loaiText + " (NHẬP + LSCX)")) + " thành công (" + thanhCong + " QC)!", "success");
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
      daMark ? "Tất cả các lô đã được gửi sang Sheet LSC5/LSCX!" : "Chưa có lô/bao nào khớp tồn LSC5/LSCX để gửi!",
      "warning"
    );
    return;
  }

  const lsc5Rows = targetRows.filter(r => !isLscxSourceCX5_(r.lsc5Mark.source || "LSC5"));
  const lscxRows = targetRows.filter(r => isLscxSourceCX5_(r.lsc5Mark.source));
  const lsc5Marks = lsc5Rows.map(r => Object.assign({}, r.lsc5Mark, { msp: r.msp || r.lsc5Mark.msp || "", ten: r.ten || r.lsc5Mark.ten || "" }));
  const lscxMarks = lscxRows.map(r => Object.assign({}, r.lsc5Mark, { msp: r.msp || r.lsc5Mark.msp || "", ten: r.ten || r.lsc5Mark.ten || "" }));
  const loaiText = layNhanLoaiCX5(loaiCX5);

  dangDongBoLSC5Lock = true;
  const btnLsc5 = document.getElementById("cx5-btn-dongbo-lsc5");
  if (btnLsc5) { btnLsc5.disabled = true; btnLsc5.innerHTML = '<i class="ti ti-refresh spin"></i> Đang gửi LSC5/LSCX...'; }
  if (typeof showLoading === "function") showLoading(true);

  let okCount = 0;
  let errCount = 0;
  const failedLsc5Marks = [];
  const failedLscxMarks = [];
  const failedLsc5Seqs = [];
  const failedLscxSeqs = [];
  let lastMarkErr = "";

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
              kind: m.type, source: "LSC5", msp: r.msp, cacheKey: m.cacheKey || r.ten,
              row: m.row, lotRow: m.lotRow || m.row, bagRow: m.bagRow, bagCol: m.bagCol
            });
          });
        } else {
          errCount += lsc5Rows.length;
          failedLsc5Marks.push(...lsc5Marks);
          failedLsc5Seqs.push(...lsc5Rows.map(r => r.seq));
          lastMarkErr = (res && (res.message || res.error)) || "Lỗi đánh dấu LSC5";
          if (res && (res.message || res.error)) showCanhBaoCX5(res.message || res.error, "error");
        }
      } catch (eLsc5) {
        errCount += lsc5Rows.length;
        failedLsc5Marks.push(...lsc5Marks);
        failedLsc5Seqs.push(...lsc5Rows.map(r => r.seq));
        if (!lastMarkErr) lastMarkErr = (eLsc5 && eLsc5.message) || "Mất kết nối mạng";
      }
    }

    if (lscxMarks.length > 0) {
      try {
        const jLscx = await callApiCX5({
          action: "danhDauXuatLSCX",
          payload: { marks: lscxMarks, dateStr: ngayCX5, loaiText: loaiText }
        }, 25000);
        if (jLscx && jLscx.success !== false && !jLscx.error) {
          lscxRows.forEach(r => {
            r.daDongBoLSC5 = true;
            okCount++;
            const m = r.lsc5Mark;
            xoaBoUngVienKhoiCacheLocalCX5({
              kind: m.type, source: "LSCX", msp: r.msp, cacheKey: m.cacheKey || r.ten,
              row: m.row, lotRow: m.lotRow || m.row
            });
          });
        } else {
          errCount += lscxRows.length;
          failedLscxMarks.push(...lscxMarks);
          failedLscxSeqs.push(...lscxRows.map(r => r.seq));
          if (!lastMarkErr) lastMarkErr = (jLscx && (jLscx.message || jLscx.error)) || "Lỗi đánh dấu LSCX";
          if (jLscx && (jLscx.message || jLscx.error)) showCanhBaoCX5(jLscx.message || jLscx.error, "error");
        }
      } catch (eLscx) {
        errCount += lscxRows.length;
        failedLscxMarks.push(...lscxMarks);
        failedLscxSeqs.push(...lscxRows.map(r => r.seq));
        if (!lastMarkErr) lastMarkErr = (eLscx && eLscx.message) || "Mất kết nối mạng";
      }
    }

    if (failedLsc5Marks.length > 0 || failedLscxMarks.length > 0) {
      try {
        const pendingMarks = docPendingMarksCX5();
        const allFailedSeqs = failedLsc5Seqs.concat(failedLscxSeqs).sort((a, b) => a - b);
        const mkId = "MARKS_" + hashStrCX5_((idPhienHienTaiC5 || "P") + "|" + ngayCX5 + "|" + loaiText + "|" + allFailedSeqs.join(","));
        const newRec = {
          id: mkId,
          sourceAction: "XUAT_LSC5",
          idPhien: idPhienHienTaiC5 || "",
          lsc5SeqList: failedLsc5Seqs,
          cx1SeqList: failedLscxSeqs,
          dateStr: ngayCX5,
          loaiText: loaiText,
          lastError: lastMarkErr || "",
          createdAt: Date.now(),
          lsc5Marks: failedLsc5Marks,
          cx1Marks: failedLscxMarks
        };
        const seqSet = new Set(allFailedSeqs);
        const dupIdx = pendingMarks.findIndex(m => {
          if (!m) return false;
          if (m.id === mkId) return true;
          if (m.sourceAction === "XUAT_LSC5" && m.idPhien && m.idPhien === newRec.idPhien) {
            const oldSeqs = (m.lsc5SeqList || []).concat(m.cx1SeqList || []);
            return oldSeqs.some(s => seqSet.has(s));
          }
          return false;
        });
        if (dupIdx >= 0) pendingMarks[dupIdx] = newRec;
        else pendingMarks.push(newRec);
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
  capNhatDropdownKgNeuDangMoCX5_();
  if (typeof capNhatTrangThaiMang === "function") capNhatTrangThaiMang();

  if (errCount === 0 && okCount > 0) {
    showCanhBaoCX5("Đã gửi sang Sheet LSC5/LSCX thành công (" + okCount + " lô)!", "success");
  } else if (errCount > 0) {
    showCanhBaoCX5("Gửi LSC5/LSCX bị gián đoạn (" + errCount + " lô đã lưu hàng chờ)", "warning");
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
        const baoLocal = rows.reduce(function (s, r) { return s + soBaoDongCX5_(r); }, 0);
        localCandidates.push({
          lotId: idPhienHienTaiC5 + "_" + thuTuLocal[i],
          luot: thuTuLocal[i],
          thoiGian: (rows[0] && rows[0].thoiGian) || null,
          bao: baoLocal,
          kg: Math.round(rows.reduce(function (s, r) { return s + r.kg; }, 0) * 10) / 10,
          daGhepBao: rowDaGhepBao,
          daGhepKg: rowDaGhepKg,
          rows: rows
        });
      }
    }

    if (localCandidates.length === 0) {
      localCandidates.push({ lotId: null, luot: null, thoiGian: null, bao: 0, kg: 0, daGhepBao: 0, daGhepKg: 0, rows: null });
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
            luot: lc.luot,
            thoiGian: lc.thoiGian,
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

function apDungKetQuaUngVienCX5_(dsQC, res) {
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
      return c.v !== "X" && c.v !== "AN";
    });

    const cu = (duLieuQC.cu || []).filter(function (c) {
      const effBao = c.effBao !== undefined ? c.effBao : c.bao;
      return effBao > 0 && effBao < 10 && c.v !== "X" && c.v !== "AN";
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
        const baoLocal = rows.reduce(function (s, r) { return s + soBaoDongCX5_(r); }, 0);
        localCandidates.push({
          lotId: idPhienHienTaiC5 + "_" + thuTuLocal[i],
          luot: thuTuLocal[i],
          thoiGian: (rows[0] && rows[0].thoiGian) || null,
          bao: baoLocal,
          kg: Math.round(rows.reduce(function (s, r) { return s + r.kg; }, 0) * 10) / 10,
          daGhepBao: rowDaGhepBao,
          daGhepKg: rowDaGhepKg,
          daDongBoLSC5: rows.some(function (r) { return r && r.daDongBoLSC5 === true; }),
          matched: false,
          rows: rows
        });
      }
    }

    // Pass 0 + Pass 1: Ưu tiên khớp chính xác 1-1 theo lotId (cột ẩn AB), sau đó mới khớp bao/kg cho dữ liệu cũ chưa có lotId
    homNayList.forEach(c => {
      const cBao = c.effBao !== undefined ? c.effBao : c.bao;
      const cKg = c.effKg !== undefined ? c.effKg : c.kg;
      const cLotId = c.lotId ? String(c.lotId).trim() : "";

      let matchedRows = null;
      let matchedLotId = null;
      let matchedLuot = null;
      let matchedThoiGian = null;
      let matchedDaGhepBao = 0;
      let matchedDaGhepKg = 0;

      let lIdx = -1;
      // Pass 0: Khớp chính xác lotId từ cột AB (an toàn tuyệt đối kể cả khi timeout chưa kịp bật daDongBoLSC5)
      if (cLotId) {
        lIdx = localCandidates.findIndex(lc => !lc.matched && lc.lotId === cLotId);
      }
      // Pass 1: Chỉ khớp theo bao/kg khi dòng Sheet là dữ liệu cũ chưa có lotId và ứng viên local đã đồng bộ LSC5
      if (lIdx < 0 && !cLotId) {
        lIdx = localCandidates.findIndex(lc => {
          if (lc.matched || !lc.daDongBoLSC5) return false;
          const khopHieuLuc = (lc.bao + lc.daGhepBao === cBao && Math.abs((lc.kg + lc.daGhepKg) - cKg) <= 0.2);
          const khopGoc = (lc.bao === c.bao && Math.abs(lc.kg - c.kg) <= 0.2);
          const khopScanned = (lc.bao === cBao && Math.abs(lc.kg - cKg) <= 0.2);
          return khopHieuLuc || khopGoc || khopScanned;
        });
      }

      if (lIdx >= 0) {
        localCandidates[lIdx].matched = true;
        matchedLotId = localCandidates[lIdx].lotId;
        matchedLuot = localCandidates[lIdx].luot;
        matchedThoiGian = localCandidates[lIdx].thoiGian;
        matchedRows = localCandidates[lIdx].rows;
        matchedDaGhepBao = localCandidates[lIdx].daGhepBao;
        matchedDaGhepKg = localCandidates[lIdx].daGhepKg;
      }

      const sheetGhepBao = (c.effBao !== undefined && c.bao !== undefined && c.effBao > c.bao) ? (c.effBao - c.bao) : 0;
      const sheetGhepKg = (c.effKg !== undefined && c.kg !== undefined && c.effKg > c.kg) ? Math.round((c.effKg - c.kg) * 10) / 10 : 0;

      anchorCandidates.push({
        row: c.row,
        lotId: matchedLotId || cLotId || null,
        sheetLotId: cLotId,
        luot: matchedLuot,
        thoiGian: matchedThoiGian,
        bao: cBao,
        kg: cKg,
        baoGoc: c.bao,
        kgGoc: c.kg,
        daGhepBao: Math.max(matchedDaGhepBao, sheetGhepBao),
        daGhepKg: Math.max(matchedDaGhepKg, sheetGhepKg),
        rows: matchedRows
      });
    });

    // Pass 2: Khớp bù (fallback match) CHỈ dành cho dòng Sheet cũ không có lotId & ứng viên local ĐÃ đồng bộ LSC5
    // Tuyệt đối không khớp mù pallet chưa đồng bộ của phiên mới vào dòng Sheet của phiên trước!
    anchorCandidates.forEach(anchor => {
      if (!anchor.rows && !anchor.sheetLotId) {
        const lIdx = localCandidates.findIndex(lc => !lc.matched && lc.daDongBoLSC5 === true);
        if (lIdx >= 0) {
          localCandidates[lIdx].matched = true;
          anchor.lotId = localCandidates[lIdx].lotId;
          anchor.luot = localCandidates[lIdx].luot;
          anchor.thoiGian = localCandidates[lIdx].thoiGian;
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
          luot: lc.luot,
          thoiGian: lc.thoiGian,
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
      anchorCandidates.push({ row: null, lotId: null, luot: null, thoiGian: null, bao: 0, kg: 0, daGhepBao: 0, daGhepKg: 0, rows: null });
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

        const anchorDu10 = (anchor.bao || 0) >= 10;
        tongKgDataCX5[cardKey] = {
          ten: tenNorm,
          msp: mspNorm,
          homNay: anchor,
          cu: cu.map(function (c) {
            let isChecked = false;
            if (!anchorDu10 && existingCard && existingCard.cu) {
              const oldCu = existingCard.cu.find(oc => oc.row === c.row);
              if (oldCu) isChecked = oldCu.checked;
            }
            const rowNguon = (Array.isArray(c.nguon) && c.nguon.length > 0)
              ? c.nguon
              : (nguonGocCacheCX5[c.row] || null);
            if (Array.isArray(c.nguon) && c.nguon.length > 0) {
              nguonGocCacheCX5[c.row] = c.nguon;
            }
            const preview = c.preview || (rowNguon && rowNguon[0] && Array.isArray(rowNguon[0].kgList)
              ? formatBagPreviewFromNumsCX5_(rowNguon[0].kgList)
              : "");
            return {
              row: c.row, ngay: c.ngay,
              bao: c.effBao !== undefined ? c.effBao : c.bao,
              kg: c.effKg !== undefined ? c.effKg : c.kg,
              preview: preview,
              nguon: rowNguon,
              checked: isChecked
            };
          }),
          daGhepBao: daGhepBao,
          daGhepKg: daGhepKg
        };
      }
    });
  });
}

function moTongKgCX5(dsQC, opts) {
  const forceRefresh = !!(opts && opts.forceRefresh);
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
  lastTongKgDsQcCX5 = Array.isArray(dsQC) ? dsQC.slice() : [];

  // BƯỚC 1: Xây dựng thẻ pallet cục bộ NGAY LẬP TỨC từ phienCX5 trên RAM (0ms, không phụ thuộc mạng)
  buildLocalTongKgDataCX5(dsQC);

  if (!dsQC || dsQC.length === 0) {
    dangTaiUngVienCX5 = false;
    loiTaiUngVienCX5 = false;
    renderTongKgCX5();
    return;
  }

  const cacheKey = taoKeyCacheUngVienCX5_(dsQC);
  const now = Date.now();

  // BƯỚC 2a: SWR 0ms — ưu tiên dữ liệu preload toàn kho (TTL 30 phút), nếu cũ > 3 phút thì làm mới âm thầm nền
  if (!forceRefresh) {
    if (!ungVienPreloadCX5.data || ungVienPreloadCX5.dateStr !== ngayCX5) {
      const localPre = docPreloadLocalCX5_(ngayCX5);
      if (localPre) {
        ungVienPreloadCX5 = {
          dateStr: ngayCX5,
          data: localPre.data,
          fetchedAt: localPre.fetchedAt,
          promise: ungVienPreloadCX5.promise,
          supported: true
        };
        napNguonGocTuMapCX5_(localPre.data);
      }
    }
    if (ungVienPreloadCX5.data && ungVienPreloadCX5.dateStr === ngayCX5 && (now - ungVienPreloadCX5.fetchedAt) < UNG_VIEN_PRELOAD_TTL_MS) {
      dangTaiUngVienCX5 = false;
      loiTaiUngVienCX5 = false;
      apDungKetQuaUngVienCX5_(dsQC, ungVienPreloadCX5.data);
      renderTongKgCX5();
      if ((now - ungVienPreloadCX5.fetchedAt) >= UNG_VIEN_PRELOAD_STALE_MS) {
        const bgPhienId = idPhienHienTaiC5;
        const bgToken = ++tokenUngVienCX5;
        preloadUngVienNgayCuCX5(ngayCX5, true).then(freshRes => {
          if (bgToken !== tokenUngVienCX5 || bgPhienId !== idPhienHienTaiC5) return;
          if (!freshRes || freshRes.error || !freshRes._allMode) return;
          const tkEl = document.getElementById("cx5-tongkg");
          if (tkEl && tkEl.style.display !== "none") {
            apDungKetQuaUngVienCX5_(dsQC, freshRes);
            renderTongKgCX5();
          }
        }).catch(() => {});
      }
      return;
    }
    // BƯỚC 2b: Cache targeted 30s (fallback khi GAS chưa hỗ trợ chế độ all)
    if (ungVienCacheCX5.data && ungVienCacheCX5.key === cacheKey && (now - ungVienCacheCX5.fetchedAt) < UNG_VIEN_CACHE_TTL_MS) {
      dangTaiUngVienCX5 = false;
      loiTaiUngVienCX5 = false;
      apDungKetQuaUngVienCX5_(dsQC, ungVienCacheCX5.data);
      renderTongKgCX5();
      return;
    }
  }

  // BƯỚC 3: Gọi mạng ngầm (tái sử dụng promise preload đang chạy nếu có để không gọi trùng 2 lần)
  dangTaiUngVienCX5 = true;
  loiTaiUngVienCX5 = false;
  renderTongKgCX5();

  const phienHienTaiKhiGoi = idPhienHienTaiC5;
  const myUngVienToken = ++tokenUngVienCX5;

  const fetchTargeted = () => callApiCX5({ action: "layUngVienGhepCX5", payload: { dsQC: dsQC, dateStr: ngayCX5 } });

  const reqPromise = (!forceRefresh && ungVienPreloadCX5.promise && ungVienPreloadCX5.dateStr === ngayCX5)
    ? ungVienPreloadCX5.promise.then(preRes => (preRes && preRes._allMode ? preRes : fetchTargeted()))
    : (ungVienPreloadCX5.supported
      ? preloadUngVienNgayCuCX5(ngayCX5, forceRefresh).then(preRes => (preRes && preRes._allMode ? preRes : fetchTargeted()))
      : fetchTargeted());

  reqPromise.then(res => {
    if (myUngVienToken !== tokenUngVienCX5 || phienHienTaiKhiGoi !== idPhienHienTaiC5) return;
    dangTaiUngVienCX5 = false;
    if (!res || res.error) {
      loiTaiUngVienCX5 = true;
      renderTongKgCX5();
      return;
    }
    napNguonGocTuMapCX5_(res);
    ungVienCacheCX5 = { key: cacheKey, data: res, fetchedAt: Date.now() };
    apDungKetQuaUngVienCX5_(dsQC, res);
    renderTongKgCX5();
    luuPhienDoDangCX5();
  }).catch(() => {
    if (myUngVienToken !== tokenUngVienCX5 || phienHienTaiKhiGoi !== idPhienHienTaiC5) return;
    dangTaiUngVienCX5 = false;
    loiTaiUngVienCX5 = true;
    renderTongKgCX5();
  });
}

function taiLaiUngVienGhepCX5(forceRefresh) {
  if (forceRefresh) xoaCacheUngVienCX5_(false);
  moTongKgCX5(lastTongKgDsQcCX5 && lastTongKgDsQcCX5.length ? lastTongKgDsQcCX5 : null, { forceRefresh: !!forceRefresh });
}
window.taiLaiUngVienGhepCX5 = taiLaiUngVienGhepCX5;

function toggleChiTietPalletTongKgCX5(b64Key, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  try {
    const key = decodeURIComponent(atob(b64Key));
    if (expandedPalletKeysCX5.has(key)) expandedPalletKeysCX5.delete(key);
    else expandedPalletKeysCX5.add(key);
    renderTongKgCX5();
  } catch (e) {}
}
window.toggleChiTietPalletTongKgCX5 = toggleChiTietPalletTongKgCX5;

// Gom nhóm theo cùng Quy cách (msp|ten); trong mỗi nhóm xếp cái nhập trước nằm trên -> nhập sau nằm dưới
function sapXepKeysTongKgTheoQCCX5_(dataMap) {
  const rawKeys = Object.keys(dataMap || {});
  if (rawKeys.length <= 1) return rawKeys;

  const rawIdxMap = new Map();
  rawKeys.forEach(function (k, i) { rawIdxMap.set(k, i); });

  const layThuTuNhap = function (k) {
    const d = dataMap[k];
    const hn = d && d.homNay;
    if (hn && typeof hn.luot === "number" && isFinite(hn.luot)) return hn.luot;
    if (hn && typeof hn.row === "number" && isFinite(hn.row)) return 1000000 + hn.row;
    return 2000000 + (rawIdxMap.get(k) || 0);
  };

  const groupsMap = new Map();
  rawKeys.forEach(function (k) {
    const d = dataMap[k] || {};
    const qcKey = String(d.msp || "").trim() + "|" + String(d.ten || "").trim();
    if (!groupsMap.has(qcKey)) groupsMap.set(qcKey, []);
    groupsMap.get(qcKey).push(k);
  });

  const groups = [];
  groupsMap.forEach(function (keysInGroup) {
    keysInGroup.sort(function (ka, kb) {
      const oa = layThuTuNhap(ka);
      const ob = layThuTuNhap(kb);
      if (oa !== ob) return oa - ob;
      return (rawIdxMap.get(ka) || 0) - (rawIdxMap.get(kb) || 0);
    });
    groups.push({
      firstOrder: layThuTuNhap(keysInGroup[0]),
      firstIdx: rawIdxMap.get(keysInGroup[0]) || 0,
      keys: keysInGroup
    });
  });

  groups.sort(function (ga, gb) {
    if (ga.firstOrder !== gb.firstOrder) return ga.firstOrder - gb.firstOrder;
    return ga.firstIdx - gb.firstIdx;
  });

  const result = [];
  groups.forEach(function (g) {
    g.keys.forEach(function (k) { result.push(k); });
  });
  return result;
}

// Bấm vào nút số kg trên dòng ngày cũ -> xổ inline chi tiết từng bao 0ms (fallback tải 1 lần nếu GAS cũ)
function toggleChiTietNgayCuCX5(b64Key, idx, rowNum, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  let key = "";
  try { key = decodeURIComponent(atob(b64Key)); } catch (e) { return; }
  const detailKey = key + "::" + rowNum;

  if (expandedCandDetailCX5.has(detailKey)) {
    expandedCandDetailCX5.delete(detailKey);
    renderTongKgCX5();
    return;
  }

  expandedCandDetailCX5.add(detailKey);
  const card = tongKgDataCX5[key];
  const cand = card && Array.isArray(card.cu) ? card.cu[idx] : null;
  if (!cand) {
    renderTongKgCX5();
    return;
  }

  // Đã có sẵn chi tiết từng bao (từ preload GAS mới hoặc cache RAM) -> hiển thị tức thì 0ms!
  if (Array.isArray(cand.nguon) && cand.nguon.length > 0) {
    renderTongKgCX5();
    return;
  }
  if (Array.isArray(nguonGocCacheCX5[rowNum]) && nguonGocCacheCX5[rowNum].length > 0) {
    cand.nguon = nguonGocCacheCX5[rowNum];
    if (!cand.preview && cand.nguon[0] && Array.isArray(cand.nguon[0].kgList)) {
      cand.preview = formatBagPreviewFromNumsCX5_(cand.nguon[0].kgList);
    }
    renderTongKgCX5();
    return;
  }

  // Fallback tự động nếu GAS chưa cập nhật: tải 1 lần và cache ngay trên dòng, không bật popup
  cand._loadingNguon = true;
  cand._errNguon = "";
  renderTongKgCX5();

  const phienLucGoi = idPhienHienTaiC5;
  callApiCX5({ action: "layChiTietNguonGocCX5", payload: { row: rowNum } }).then(res => {
    if (phienLucGoi !== idPhienHienTaiC5) return;
    cand._loadingNguon = false;
    if (res && !res.error && Array.isArray(res.nguon)) {
      nguonGocCacheCX5[rowNum] = res.nguon;
      cand.nguon = res.nguon;
      if (!cand.preview && res.nguon[0] && Array.isArray(res.nguon[0].kgList)) {
        cand.preview = formatBagPreviewFromNumsCX5_(res.nguon[0].kgList);
      }
      // Lan truyền nguồn gốc vừa tải sang các thẻ khác dùng chung dòng ngày cũ này
      Object.keys(tongKgDataCX5).forEach(function (kOther) {
        const cOther = tongKgDataCX5[kOther];
        if (!cOther || !Array.isArray(cOther.cu)) return;
        cOther.cu.forEach(function (item) {
          if (item.row === rowNum) {
            item.nguon = res.nguon;
            if (!item.preview && cand.preview) item.preview = cand.preview;
          }
        });
      });
    } else {
      cand._errNguon = (res && res.error) ? res.error : "Không tải được chi tiết bao";
    }
    renderTongKgCX5();
  }).catch(() => {
    if (phienLucGoi !== idPhienHienTaiC5) return;
    cand._loadingNguon = false;
    cand._errNguon = "Mất mạng khi tải chi tiết bao";
    renderTongKgCX5();
  });
}
window.toggleChiTietNgayCuCX5 = toggleChiTietNgayCuCX5;

function renderChiTietNgayCuInlineCX5_(cand) {
  if (!cand) return "";
  if (cand._loadingNguon) {
    return '<div class="cx5-pl-cand-detail cx5-pl-cand-detail--loading"><i class="ti ti-loader spin"></i> Đang tải số từng bao...</div>';
  }
  if (cand._errNguon) {
    return '<div class="cx5-pl-cand-detail cx5-pl-cand-detail--err">' + escHtmlCX5(cand._errNguon) + '</div>';
  }
  const nguon = Array.isArray(cand.nguon) ? cand.nguon : [];
  if (nguon.length === 0) {
    return '<div class="cx5-pl-cand-detail">Không có chi tiết từng bao</div>';
  }
  const linesHtml = nguon.map(function (n) {
    const kgs = Array.isArray(n.kgList) ? n.kgList : [];
    const tongDong = kgs.reduce(function (s, v) { return s + (Number(v) || 0); }, 0);
    const p = String(n.ngay || "").split("-");
    const ngayShort = p.length === 3 ? (p[2] + "-" + p[1]) : (n.ngay || "");
    const chipsHtml = kgs.map(function (v) {
      return '<span class="cx5-pl-kg-chip">' + (Number(v) || 0).toFixed(1) + '</span>';
    }).join("");
    return '<div class="cx5-pl-detail-line">' +
      '<div class="cx5-pl-detail-date">Ngày ' + escHtmlCX5(ngayShort) + ' (' + kgs.length + ' bao · ' + tongDong.toFixed(1) + ' kg)</div>' +
      '<div class="cx5-pl-detail-chips">' + (chipsHtml || "—") + '</div>' +
    '</div>';
  }).join("");
  return '<div class="cx5-pl-cand-detail">' + linesHtml + '</div>';
}

function renderLuoiBaoPalletChiDocCX5_(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const blocksHtml = [];
  const totalBlocks = Math.ceil(rows.length / 10);
  const renderCell_ = (r, sttNum) => {
    const gio = r.thoiGian ? new Date(r.thoiGian).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
    return '<div class="cx5-pallet-cell">' +
      '<span class="cx5-pallet-stt">' + sttNum + '</span>' +
      '<span class="cx5-pallet-val">' + Number(r.kg || 0).toFixed(1) + '</span>' +
      (gio ? '<span class="cx5-pallet-time">' + gio + '</span>' : '') +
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
  return '<div class="cx5-pl-bags">' + blocksHtml.join("") + '</div>';
}

function renderTongKgCX5() {
  const container = document.getElementById("cx5-tongkg-list");
  const refreshBtn = document.getElementById("cx5-pl-refresh-btn");
  if (refreshBtn) {
    const icon = refreshBtn.querySelector("i");
    if (icon) icon.classList.toggle("spin", !!dangTaiUngVienCX5);
    refreshBtn.disabled = !!dangTaiUngVienCX5;
  }

  const orderedKeys = sapXepKeysTongKgTheoQCCX5_(tongKgDataCX5);
  if (orderedKeys.length === 0) {
    if (container) container.innerHTML = '<div class="cx5-pl-empty">Phiên này chưa có quy cách nào được quét</div>';
    renderTongKetPhienTongKgCX5();
    return;
  }

  let bannerHtml = "";
  if (loiTaiUngVienCX5) {
    bannerHtml =
      '<div class="cx5-pl-banner cx5-pl-banner--error">' +
        '<i class="ti ti-cloud-off"></i>' +
        '<span>Không tải được ứng viên ngày cũ (mất mạng hoặc kết nối chậm).</span>' +
        '<button type="button" class="cx5-pl-retry-btn" onclick="taiLaiUngVienGhepCX5(true)"><i class="ti ti-refresh"></i> Thử lại</button>' +
      '</div>';
  }

  const html = orderedKeys.map(function (key) {
    const d = tongKgDataCX5[key];
    const homNay = d.homNay || { bao: 0, kg: 0 };
    const daDuGoc = homNay.bao >= 10;
    const checkedCu = daDuGoc ? [] : (d.cu || []).filter(function (c) { return c.checked; });
    let extraBao = 0, extraKg = 0;
    checkedCu.forEach(function (c) {
      extraBao += c.effBao !== undefined ? c.effBao : c.bao;
      extraKg += c.effKg !== undefined ? c.effKg : c.kg;
    });
    const tongBao = homNay.bao + extraBao;
    const tongKg = Math.round((homNay.kg + extraKg) * 10) / 10;
    const isFull = tongBao >= 10;
    // Chỉ hiển thị danh sách ngày cũ khi pallet hôm nay chưa đủ 10 bao (chống tick ghép nhầm vào pallet đã đầy)
    const hasOld = !daDuGoc && Array.isArray(d.cu) && d.cu.length > 0;
    const b64Key = btoa(encodeURIComponent(key));
    const hasRows = Array.isArray(homNay.rows) && homNay.rows.length > 0;
    const isExpanded = hasRows && expandedPalletKeysCX5.has(key);
    const bagInfoText = formatBagPreviewCX5_(homNay.rows);

    const tagHtml = isFull
      ? '<span class="cx5-pl-badge cx5-pl-badge--ok"><i class="ti ti-check"></i> Đủ 10 bao</span>'
      : '<span class="cx5-pl-badge cx5-pl-badge--need"><i class="ti ti-layers-intersect"></i> Cần ghép</span>';

    let bottomHtml = "";
    if (hasOld) {
      const dsCu = d.cu.map(function (c, idx) {
        const daChonOKhoiKhac = dangDuocChonODauKhacCX5(c.row, key);
        const disabled = daChonOKhoiKhac ? " disabled" : "";
        const hienBao = c.effBao !== undefined ? c.effBao : c.bao;
        const hienKg = c.effKg !== undefined ? c.effKg : c.kg;
        const parts = String(c.ngay || "").split("-");
        const ngayHienThi = parts.length === 3 ? parts[2] + "-" + parts[1] : c.ngay;
        const detailKey = key + "::" + c.row;
        const isDetailOpen = expandedCandDetailCX5.has(detailKey);
        const itemCls = "cx5-pl-cand-item" + (daChonOKhoiKhac ? " is-disabled" : "");

        return '<div class="' + itemCls + '">' +
          '<div class="cx5-pl-cand-row">' +
            '<label class="cx5-pl-cand-label">' +
              '<input type="checkbox" class="cx5-pl-cand-chk" ' + (c.checked ? "checked" : "") + disabled +
                ' onchange="toggleGhepCX5ByB64(\'' + b64Key + '\',' + idx + ')">' +
              '<span class="cx5-pl-cand-date">' + escHtmlCX5(ngayHienThi) + '</span>' +
              (daChonOKhoiKhac ? '<span class="cx5-pl-used-tag">(đã chọn)</span>' : '') +
            '</label>' +
            '<button type="button" class="cx5-pl-src-btn' + (isDetailOpen ? ' open' : '') + '" onclick="toggleChiTietNgayCuCX5(\'' + b64Key + '\',' + idx + ',' + c.row + ', event)" title="Bấm xem số kg từng bao">' +
              '<span>' + hienKg.toFixed(1) + ' (' + hienBao + ')</span><i class="ti ti-chevron-down"></i>' +
            '</button>' +
            '<button type="button" class="cx5-pl-hide-btn"' + disabled + ' title="Ẩn ứng viên khỏi danh sách" aria-label="Ẩn" onclick="xoaUngVienGhepCX5ByB64(\'' + b64Key + '\',' + idx + ', event)"><i class="ti ti-x"></i></button>' +
          '</div>' +
          (isDetailOpen ? renderChiTietNgayCuInlineCX5_(c) : '') +
        '</div>';
      }).join("");

      bottomHtml =
        '<div class="cx5-pl-cand-wrap">' +
          '<div class="cx5-pl-cand-head"><i class="ti ti-history"></i> Ghép với:</div>' +
          '<div class="cx5-pl-cand-list">' + dsCu + '</div>' +
          '<div class="cx5-pl-merge-foot">Tổng: <b>' + tongKg.toFixed(1) + ' (' + tongBao + ')</b></div>' +
        '</div>';
    } else if (dangTaiUngVienCX5 && !daDuGoc) {
      bottomHtml =
        '<div class="cx5-pl-loading-line"><i class="ti ti-loader spin"></i> Đang tìm ngày cũ từ Sheet...</div>';
    }

    const bagsDrawerHtml = isExpanded ? renderLuoiBaoPalletChiDocCX5_(homNay.rows) : "";
    const topClickAttr = hasRows ? ' onclick="toggleChiTietPalletTongKgCX5(\'' + b64Key + '\', event)" role="button" tabindex="0"' : '';

    return '<div class="cx5-pl-card">' +
      '<div class="cx5-pl-top' + (hasRows ? ' is-clickable' : '') + '"' + topClickAttr + '>' +
        '<div class="cx5-pl-left">' +
          '<div class="cx5-pl-name-row">' +
            '<i class="ti ti-box cx5-pl-box-icon"></i>' +
            '<span class="cx5-pl-name">' + escHtmlCX5(d.ten) + '</span>' +
            tagHtml +
          '</div>' +
          (bagInfoText ? '<div class="cx5-pl-kg-preview">KG: ' + bagInfoText + '</div>' : '') +
        '</div>' +
        '<div class="cx5-pl-right">' +
          '<div class="cx5-pl-kg">' + homNay.kg.toFixed(1) + ' kg</div>' +
          '<div class="cx5-pl-bao' + (isFull ? ' is-ok' : '') + '">' + homNay.bao + ' bao</div>' +
        '</div>' +
      '</div>' +
      bagsDrawerHtml +
      bottomHtml +
    '</div>';
  }).join("");

  if (container) {
    container.innerHTML = bannerHtml + html;
  }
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

    let baseExtraBao = (first && first.daGhepBao) || 0;
    let baseExtraKg = (first && first.daGhepKg) || 0;
    let chosenBao = 0;
    let chosenKg = 0;

    if (cardKey && tongKgDataCX5[cardKey]) {
      appliedCards.add(cardKey); // Luôn đánh dấu thẻ này đã gán cho lượt này
      const card = tongKgDataCX5[cardKey];
      if (card.daGhepBao) {
        baseExtraBao = Math.max(baseExtraBao, card.daGhepBao);
        baseExtraKg = Math.max(baseExtraKg, card.daGhepKg || 0);
      }
      if (card.homNay && card.homNay.bao > bao) {
        baseExtraBao = Math.max(baseExtraBao, card.homNay.bao - bao);
        baseExtraKg = Math.max(baseExtraKg, Math.round((card.homNay.kg - kg) * 10) / 10);
      }
      const cardDu10 = !!(card.homNay && card.homNay.bao >= 10);
      const chosen = cardDu10 ? [] : (card.cu || []).filter(function (c) { return c.checked; });
      if (chosen.length > 0) {
        chosenBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
        chosenKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
      }
    }

    const extraBao = baseExtraBao + chosenBao;
    const extraKg = Math.round((baseExtraKg + chosenKg) * 10) / 10;

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--accent-2);font-size:18px" title="Đã ghép"></i>';
    } else if (bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    } else if (first.daDongBo || first.daDongBoLSC5) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="Đã đồng bộ"></i>';
    }

    const bagInfo = formatBagPreviewCX5_(rows);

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
    const cardDu10 = (homNay.bao || 0) >= 10;
    const chosen = cardDu10 ? [] : (card.cu || []).filter(function (c) { return c.checked; });
    const chosenBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
    const chosenKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
    const extraBao = daGhep + chosenBao;
    const extraKg = Math.round((daGhepK + chosenKg) * 10) / 10;

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--accent-2);font-size:18px" title="Đã ghép"></i>';
    } else if (bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    }

    const bagInfo = formatBagPreviewCX5_(homNay.rows);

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

  capNhatNutDongBoGhepCX5();
}

function capNhatNutDongBoGhepCX5() {
  const btnGhep = document.getElementById("cx5-btn-ghep");
  if (!btnGhep || dangDongBoGhepCX5Lock) return;

  let soKhoiGhep = 0;
  Object.keys(tongKgDataCX5).forEach(function (k) {
    const d = tongKgDataCX5[k];
    if (d && d.homNay && d.homNay.bao > 0 && d.homNay.bao < 10 && Array.isArray(d.cu) && d.cu.some(function (c) { return c.checked; })) {
      soKhoiGhep++;
    }
  });
  const luotChuaLsc5 = new Set();
  phienCX5.forEach(function (r) {
    if (!r.daDongBoLSC5) luotChuaLsc5.add(r.luot);
  });
  const soLuotMoi = luotChuaLsc5.size;
  const coDuLieu = phienCX5.length > 0 || Object.keys(tongKgDataCX5).length > 0;

  btnGhep.disabled = false;
  if (soKhoiGhep > 0 || soLuotMoi > 0) {
    btnGhep.classList.add("is-pending");
    btnGhep.classList.remove("is-done");
    if (soKhoiGhep > 0 && soLuotMoi > 0) {
      btnGhep.innerHTML = '<i class="ti ti-cloud-upload"></i> Đồng bộ LSC5 (' + soKhoiGhep + ' ghép · ' + soLuotMoi + ' lượt mới)';
    } else if (soKhoiGhep > 0) {
      btnGhep.innerHTML = '<i class="ti ti-cloud-upload"></i> Đồng bộ ghép LSC5 (' + soKhoiGhep + ' khối)';
    } else {
      btnGhep.innerHTML = '<i class="ti ti-cloud-upload"></i> Đồng bộ LSC5 (' + soLuotMoi + ' lượt mới)';
    }
  } else if (coDuLieu) {
    btnGhep.classList.remove("is-pending");
    btnGhep.classList.add("is-done");
    btnGhep.innerHTML = '<i class="ti ti-circle-check"></i> Đã đồng bộ LSC5';
  } else {
    btnGhep.classList.remove("is-pending", "is-done");
    btnGhep.innerHTML = '<i class="ti ti-cloud-upload"></i> Đồng bộ Bảng Tổng kết';
  }
}
window.capNhatNutDongBoGhepCX5 = capNhatNutDongBoGhepCX5;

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
    // Lưu snapshot để rollback nếu API lỗi / mất mạng
    const removedSnapshot = [];
    Object.keys(tongKgDataCX5).forEach(function (keyKhoi) {
      const cuArr = tongKgDataCX5[keyKhoi] && tongKgDataCX5[keyKhoi].cu;
      if (!Array.isArray(cuArr)) return;
      cuArr.forEach(function (c, cIdx) {
        if (c && c.row === candidate.row) {
          removedSnapshot.push({ keyKhoi: keyKhoi, idx: cIdx, item: Object.assign({}, c) });
        }
      });
    });

    // Xóa cache 30s để ứng viên vừa ẩn không xuất hiện lại từ bộ nhớ đệm
    xoaCacheUngVienCX5_();
    // Optimistic UI update: Ẩn ngay lập tức trên UI
    Object.keys(tongKgDataCX5).forEach(function (keyKhoi) {
      if (tongKgDataCX5[keyKhoi] && Array.isArray(tongKgDataCX5[keyKhoi].cu)) {
        tongKgDataCX5[keyKhoi].cu = tongKgDataCX5[keyKhoi].cu.filter(function (c) { return c.row !== candidate.row; });
      }
    });
    renderTongKgCX5();
    luuPhienDoDangCX5();

    const rollbackHide = () => {
      removedSnapshot.forEach(snap => {
        const card = tongKgDataCX5[snap.keyKhoi];
        if (!card || !Array.isArray(card.cu)) return;
        if (!card.cu.some(c => c && c.row === snap.item.row)) {
          const insertAt = Math.min(snap.idx, card.cu.length);
          card.cu.splice(insertAt, 0, snap.item);
        }
      });
      renderTongKgCX5();
      luuPhienDoDangCX5();
    };

    // Chạy ngầm API xóa để không block UI 5s
    callApiCX5({ action: "xoaUngVienGhepCX5", payload: { row: candidate.row } }).then(r => {
      if (!r || !r.success) {
        rollbackHide();
        showCanhBaoCX5("Lỗi khi ẩn (đã khôi phục): " + ((r && r.message) || "không rõ nguyên nhân"), "error");
      }
    }).catch(e => {
      rollbackHide();
      showCanhBaoCX5("Mất mạng khi ẩn (đã khôi phục) – thử lại: " + ((e && e.message) || e), "warning");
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

function xoaUngVienGhepCX5ByB64(b64Key, idx, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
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
    // Chặn ghép vào pallet đã đủ >= 10 bao hoặc không có bao hôm nay
    if (!d || !d.homNay || d.homNay.bao >= 10 || d.homNay.bao <= 0) return;
    const chosen = (d.cu || []).filter(function (c) { return c.checked; });
    if (chosen.length === 0) return;

    let tongBao = d.homNay.bao;
    let tongKg = d.homNay.kg;
    chosen.forEach(function (c) { tongBao += c.bao; tongKg += c.kg; });

    groups.push({
      key: key,
      rowNeo: d.homNay.row || null,
      lotIdNeo: d.homNay.lotId || null,
      baoNeo: d.homNay.bao,
      kgNeo: d.homNay.kg,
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
    const ghepSig = [
      idPhienHienTaiC5 || "P",
      ngayCX5,
      sessionEntries.map(se => se.msp + ":" + (se.lots || []).map(l => l.lotId + "=" + (l.kgList || []).length).join(",")).sort().join(";"),
      payloadGroups.map(g => (g.lotIdNeo || g.rowNeo || g.key) + "+" + g.cuList.map(c => c.row).sort((a, b) => a - b).join(",")).sort().join(";")
    ].join("|");
    const ghepReqId = "cx5g_" + hashStrCX5_(ghepSig);
    const r = await callApiCX5({
      action: "ghiGhepCX5",
      requestId: ghepReqId,
      payload: { dateStr: ngayCX5, groups: payloadGroups, sessionEntries: sessionEntries }
    });
    showLoading(false);
    if (!r || !r.success) {
      dangDongBoGhepCX5Lock = false;
      capNhatNutDongBoGhepCX5();
      showCanhBaoCX5("Lỗi đồng bộ LSC5: " + ((r && r.message) || "không rõ nguyên nhân"));
      return;
    }

    // Xóa cache 30s sau khi đồng bộ thành công để lần tải lại phản ánh đúng Sheet LSC5 mới nhất
    xoaCacheUngVienCX5_();

    // Đánh dấu các dòng phienCX5 đã đồng bộ LSC5 thành công & reset luotHienTaiCX5 tránh reuse lotId cũ
    chuaDongBoLSC5Rows.forEach(row => { row.daDongBoLSC5 = true; });
    if (chuaDongBoLSC5Rows.length > 0) {
      luotHienTaiCX5 = null;
    }

    // Cập nhật rowNeo thực tế trả về từ GAS để lần ghép thứ 2 (nếu cần) có sẵn homNay.row
    if (r.lotIdToRowMap && typeof r.lotIdToRowMap === "object") {
      Object.keys(tongKgDataCX5).forEach(function (k) {
        const card = tongKgDataCX5[k];
        if (card && card.homNay && card.homNay.lotId && r.lotIdToRowMap[card.homNay.lotId]) {
          card.homNay.row = r.lotIdToRowMap[card.homNay.lotId];
        }
      });
    }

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
    dangDongBoGhepCX5Lock = false;
    renderTongKgCX5();
    luuPhienDoDangCX5();
  } catch (e) {
    showLoading(false);
    dangDongBoGhepCX5Lock = false;
    capNhatNutDongBoGhepCX5();
    const msgLow = String(e && e.message || "").toLowerCase();
    if (msgLow.includes("timeout") || msgLow.includes("mạng") || msgLow.includes("chậm")) {
      showCanhBaoCX5("Mạng chậm hoặc gián đoạn khi đồng bộ LSC5. Vui lòng kiểm tra kết nối rồi bấm Đồng bộ lại.", "warning");
    } else {
      showCanhBaoCX5("Lỗi mạng khi ghép LSC5: " + (e && e.message || e), "error");
    }
  } finally {
    dangDongBoGhepCX5Lock = false;
    capNhatNutDongBoGhepCX5();
  }
}
window.dongBoGhepCX5 = dongBoGhepCX5;

function quayLaiDoiChieuCX5() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-doichieu").style.display = "block";
}
window.quayLaiDoiChieuCX5 = quayLaiDoiChieuCX5;

function boQuaTongKgCX5() {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-tongkg").style.display = "none";
  document.getElementById("cx5-form").style.display = "block";
  if (typeof diToiTab === "function") diToiTab("trangChu");
}
window.boQuaTongKgCX5 = boQuaTongKgCX5;

// Bấm vào số kg của 1 dòng "ngày cũ" -> xổ chi tiết theo từng dòng nguồn gốc
// (chính dòng đó + mọi dòng trong cột W, đã làm phẳng sẵn ở phía server).
async function xemNguonGocCX5(row, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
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

function danhDauDaDongBoCX5TuPending_(succeededPayloads, markLsc5Entries, markXuatSeqList) {
  const payloadList = Array.isArray(succeededPayloads) ? succeededPayloads : [];
  const lsc5Items = Array.isArray(markLsc5Entries) ? markLsc5Entries : [];
  const xuatItems = Array.isArray(markXuatSeqList) ? markXuatSeqList : [];
  if (payloadList.length === 0 && lsc5Items.length === 0 && xuatItems.length === 0) return;

  const lsc5SessionAll = new Set();
  const lsc5LotsBySession = new Map();
  lsc5Items.forEach(item => {
    if (!item) return;
    if (typeof item === "string") {
      lsc5SessionAll.add(item);
    } else if (item.idPhien) {
      if (Array.isArray(item.lotIds) && item.lotIds.length > 0) {
        if (!lsc5LotsBySession.has(item.idPhien)) lsc5LotsBySession.set(item.idPhien, new Set());
        const set = lsc5LotsBySession.get(item.idPhien);
        item.lotIds.forEach(lid => set.add(String(lid)));
      } else {
        lsc5SessionAll.add(item.idPhien);
      }
    }
  });

  const xuatSeqsBySession = new Map();
  xuatItems.forEach(item => {
    if (!item || !item.idPhien || !Array.isArray(item.seqList) || item.seqList.length === 0) return;
    if (!xuatSeqsBySession.has(item.idPhien)) xuatSeqsBySession.set(item.idPhien, new Set());
    const set = xuatSeqsBySession.get(item.idPhien);
    item.seqList.forEach(s => set.add(s));
  });

  const matchRowWithPayload = (row, p, sessionNgay, sessionId) => {
    if (p.idPhien && sessionId && p.idPhien !== sessionId) return false;
    if (p.isMultiDaySplit) return false;
    if (p.dateStr && sessionNgay && p.dateStr !== sessionNgay) return false;
    if (Array.isArray(p.seqList) && p.seqList.length > 0) {
      return p.seqList.indexOf(row.seq) !== -1;
    }
    const rowKey = keyQCX5(row.msp, row.ten);
    if (p.key && (rowKey === p.key || (rowKey + "|" + chuanHoaVungCX5_(row.vung)) === p.key)) return true;
    return String(row.msp || "").trim() === String(p.msp || "").trim() && String(row.ten || "").trim() === String(p.ten || "").trim();
  };

  const applyMultiDaySplits_ = (dcMap, rowsArr, sessionId) => {
    let touched = false;
    payloadList.forEach(p => {
      if (!p || !p.isMultiDaySplit || !p.qcKey || !Array.isArray(p.entryIds)) return;
      if (p.idPhien && sessionId && p.idPhien !== sessionId) return;
      const dc = dcMap && dcMap[p.qcKey];
      if (dc && Array.isArray(dc.sxEntries)) {
        const idSet = new Set(p.entryIds);
        dc.sxEntries.forEach(e => {
          if (e && typeof e === "object" && idSet.has(e.id) && !e.daDongBo) {
            e.daDongBo = true;
            touched = true;
          }
        });
        const allDone = dc.sxEntries.length > 0 && dc.sxEntries.every(e => e && typeof e === "object" && e.daDongBo);
        if (allDone && Array.isArray(rowsArr)) {
          rowsArr.forEach(r => {
            if (keyQCX5(r.msp, r.ten) === p.qcKey && !r.daDongBo) {
              r.daDongBo = true;
              touched = true;
            }
          });
        }
      }
    });
    return touched;
  };

  const matchRowLsc5Done = (row, sessionId) => {
    if (!sessionId) return false;
    if (lsc5SessionAll.has(sessionId)) return true;
    const lotSet = lsc5LotsBySession.get(sessionId);
    if (lotSet && lotSet.has(sessionId + "_" + row.luot)) return true;
    const seqSet = xuatSeqsBySession.get(sessionId);
    if (seqSet && seqSet.has(row.seq)) return true;
    return false;
  };

  let changedActive = applyMultiDaySplits_(doiChieuCX5, phienCX5, idPhienHienTaiC5);
  phienCX5.forEach(row => {
    if (!row.daDongBo && payloadList.some(p => matchRowWithPayload(row, p, ngayCX5, idPhienHienTaiC5))) {
      row.daDongBo = true;
      changedActive = true;
    }
    if (!row.daDongBoLSC5 && matchRowLsc5Done(row, idPhienHienTaiC5)) {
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
      if (applyMultiDaySplits_(s.doiChieuCX5, s.phienCX5, s.idPhien)) changedLs = true;
      s.phienCX5.forEach(row => {
        if (!row.daDongBo && payloadList.some(p => matchRowWithPayload(row, p, s.ngay, s.idPhien))) {
          row.daDongBo = true;
          changedLs = true;
        }
        if (!row.daDongBoLSC5 && matchRowLsc5Done(row, s.idPhien)) {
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
    const errBySaveId = {};
    const succeededPayloads = [];
    for (const payload of (pending || [])) {
      const itemId = payload.id || (payload.dateStr + "_" + payload.msp + "_" + (payload.ten || ""));
      try {
        const payloadGui = Object.assign({}, payload, { loai: chuanHoaLoaiCX5_(payload.loai), ghiChu: "" });
        const fixedReqId = payload.requestId || payload.id || ("cx5_off_" + payload.dateStr + "_" + payload.msp + "_" + payload.bao);
        const r = await callApiCX5({ action: "submitEntryX5", requestId: fixedReqId, payload: payloadGui });
        if (r && r.success) {
          thanhCong++;
          thanhCongIds.add(itemId);
          succeededPayloads.push(payload);
        } else {
          thatBai++;
          errBySaveId[itemId] = (r && (r.message || r.error)) || "Server từ chối ghi dữ liệu";
        }
      } catch (e) {
        thatBai++;
        errBySaveId[itemId] = (e && e.message) || "Mất kết nối mạng";
      }
    }

    if (thanhCongIds.size > 0 || Object.keys(errBySaveId).length > 0) {
      const pendingMoiNhat = docPendingCX5();
      const conLai = pendingMoiNhat
        .filter(p => {
          const pId = p.id || (p.dateStr + "_" + p.msp + "_" + (p.ten || ""));
          return !thanhCongIds.has(pId);
        })
        .map(p => {
          const pId = p.id || (p.dateStr + "_" + p.msp + "_" + (p.ten || ""));
          return errBySaveId[pId] ? Object.assign({}, p, { lastError: errBySaveId[pId] }) : p;
        });
      luuPendingCX5(conLai);
    }

    // Đồng bộ bù các đánh dấu LSC5 / LSCX và các lô LSCX bị lưu hàng chờ khi mất mạng
    // Gom batch các bản ghi thuần đánh dấu (cùng ngày & loại) vào 1 lần gọi API, tách độc lập kết quả LSC5 và LSCX
    const doneLsc5Sessions = [];
    const doneXuatSeqList = [];
    if (pendingMarks && pendingMarks.length > 0) {
      const doneMarkIds = new Set();
      const updatedMarkById = {};
      const pureMarkGroups = new Map();
      const sessionMarkList = [];

      pendingMarks.forEach(mk => {
        if (!mk) return;
        if ((mk.lsc5SessionEntries && mk.lsc5SessionEntries.length > 0) || (mk.lscxEntries && mk.lscxEntries.length > 0)) {
          sessionMarkList.push(mk);
        } else {
          const gKey = String(mk.dateStr || "") + "|" + String(mk.loaiText || "");
          if (!pureMarkGroups.has(gKey)) {
            pureMarkGroups.set(gKey, { dateStr: mk.dateStr, loaiText: mk.loaiText, lsc5Marks: [], cx1Marks: [], ids: [], records: [] });
          }
          const g = pureMarkGroups.get(gKey);
          if (Array.isArray(mk.lsc5Marks)) g.lsc5Marks.push(...mk.lsc5Marks);
          if (Array.isArray(mk.cx1Marks)) g.cx1Marks.push(...mk.cx1Marks);
          if (Array.isArray(mk.lscxMarks)) g.cx1Marks.push(...mk.lscxMarks);
          if (mk.id) g.ids.push(mk.id);
          g.records.push(mk);
        }
      });

      const errByMarkId = {};
      for (const [, g] of pureMarkGroups.entries()) {
        let lsc5Ok = g.lsc5Marks.length === 0;
        let cx1Ok = g.cx1Marks.length === 0;
        let lsc5Err = "";
        let cx1Err = "";
        const batchReqId = "cx5_mkb_" + hashStrCX5_(g.ids.join(",") + "|" + g.dateStr + "|" + g.loaiText);

        if (g.lsc5Marks.length > 0) {
          try {
            const rLsc = await callApiCX5({
              action: "danhDauXuatLSC5",
              requestId: batchReqId + "_lsc5",
              payload: { marks: g.lsc5Marks, dateStr: g.dateStr, loaiText: g.loaiText }
            });
            if (rLsc && rLsc.success !== false && !rLsc.error) {
              lsc5Ok = true;
              g.lsc5Marks.forEach(m => {
                xoaBoUngVienKhoiCacheLocalCX5({
                  kind: m.type, source: "LSC5", msp: m.msp, cacheKey: m.cacheKey || m.ten,
                  row: m.row, lotRow: m.lotRow || m.row, bagRow: m.bagRow, bagCol: m.bagCol
                });
              });
            } else {
              lsc5Err = (rLsc && (rLsc.message || rLsc.error)) || "Lỗi đánh dấu LSC5";
            }
          } catch (eLsc) {
            lsc5Err = (eLsc && eLsc.message) || "Mất kết nối mạng LSC5";
          }
        }

        if (g.cx1Marks.length > 0) {
          try {
            const rLscx = await callApiCX5({
              action: "danhDauXuatLSCX",
              requestId: batchReqId + "_lscx",
              payload: { marks: g.cx1Marks, dateStr: g.dateStr, loaiText: g.loaiText }
            }, 25000);
            if (rLscx && rLscx.success !== false && !rLscx.error) {
              cx1Ok = true;
              g.cx1Marks.forEach(m => {
                xoaBoUngVienKhoiCacheLocalCX5({
                  kind: m.type, source: "LSCX", msp: m.msp, cacheKey: m.cacheKey || m.ten,
                  row: m.row, lotRow: m.lotRow || m.row
                });
              });
            } else {
              cx1Err = (rLscx && (rLscx.message || rLscx.error)) || "Lỗi đánh dấu LSCX";
            }
          } catch (eCx1) {
            cx1Err = (eCx1 && eCx1.message) || "Mất kết nối mạng LSCX";
          }
        }

        g.records.forEach(mk => {
          const hadLsc5 = Array.isArray(mk.lsc5Marks) && mk.lsc5Marks.length > 0;
          const mkLscxArr = (Array.isArray(mk.cx1Marks) ? mk.cx1Marks : []).concat(Array.isArray(mk.lscxMarks) ? mk.lscxMarks : []);
          const hadCx1 = mkLscxArr.length > 0;
          if (hadLsc5 && lsc5Ok && mk.idPhien && Array.isArray(mk.lsc5SeqList) && mk.lsc5SeqList.length > 0) {
            doneXuatSeqList.push({ idPhien: mk.idPhien, seqList: mk.lsc5SeqList });
          }
          if (hadCx1 && cx1Ok && mk.idPhien && Array.isArray(mk.cx1SeqList) && mk.cx1SeqList.length > 0) {
            doneXuatSeqList.push({ idPhien: mk.idPhien, seqList: mk.cx1SeqList });
          }
          const remLsc5 = (hadLsc5 && !lsc5Ok) ? mk.lsc5Marks : [];
          const remCx1 = (hadCx1 && !cx1Ok) ? mkLscxArr : [];
          if (remLsc5.length === 0 && remCx1.length === 0) {
            if (mk.id) doneMarkIds.add(mk.id);
            thanhCong++;
          } else {
            const errTxt = [remLsc5.length > 0 ? lsc5Err : "", remCx1.length > 0 ? cx1Err : ""].filter(Boolean).join(" | ");
            if (mk.id) {
              errByMarkId[mk.id] = errTxt || "Đồng bộ đánh dấu thất bại";
              updatedMarkById[mk.id] = Object.assign({}, mk, {
                lsc5Marks: remLsc5,
                cx1Marks: remCx1,
                lscxMarks: [],
                lsc5SeqList: remLsc5.length > 0 ? (mk.lsc5SeqList || []) : [],
                cx1SeqList: remCx1.length > 0 ? (mk.cx1SeqList || []) : [],
                lastError: errByMarkId[mk.id]
              });
            }
            thatBai++;
          }
        });
      }

      for (const mk of sessionMarkList) {
        try {
          let ok = true;
          const fixedMarkReqId = mk.requestId || mk.id || ("cx5_mk_" + Date.now());
          const lotIds = [];
          let hasAllSession = false;
          if (mk.lsc5SessionEntries && mk.lsc5SessionEntries.length > 0) {
            const rGhep = await callApiCX5({
              action: "ghiGhepCX5",
              requestId: fixedMarkReqId + "_ghep",
              payload: { dateStr: mk.dateStr, sessionEntries: mk.lsc5SessionEntries, groups: [] }
            });
            if (!rGhep || rGhep.success === false || rGhep.error) {
              ok = false;
              if (mk.id) errByMarkId[mk.id] = (rGhep && (rGhep.message || rGhep.error)) || "Lỗi ghi LSC5";
            } else if (mk.idPhien) {
              (mk.lsc5SessionEntries || []).forEach(se => {
                (se && se.lots || []).forEach(lt => { if (lt && lt.lotId) lotIds.push(lt.lotId); });
              });
            }
          }
          if (ok && mk.lscxEntries && mk.lscxEntries.length > 0) {
            const rLscxW = await callApiCX5({
              action: "ghiLSCX",
              requestId: fixedMarkReqId + "_lscx_w",
              payload: { dateStr: mk.dateStr, entries: mk.lscxEntries }
            });
            if (!rLscxW || rLscxW.success === false || rLscxW.error) {
              ok = false;
              if (mk.id) errByMarkId[mk.id] = (rLscxW && (rLscxW.message || rLscxW.error)) || "Lỗi ghi LSCX";
            } else if (mk.idPhien) {
              (mk.lscxEntries || []).forEach(e => {
                if (e && e.luot != null) lotIds.push(mk.idPhien + "_" + e.luot);
                else hasAllSession = true;
              });
            }
          }
          if (ok && mk.idPhien) {
            if (hasAllSession || lotIds.length === 0) doneLsc5Sessions.push(mk.idPhien);
            else doneLsc5Sessions.push({ idPhien: mk.idPhien, lotIds: lotIds });
          }
          if (ok && mk.id) {
            doneMarkIds.add(mk.id);
            thanhCong++;
          } else {
            thatBai++;
          }
        } catch (eMk) {
          if (mk.id) errByMarkId[mk.id] = (eMk && eMk.message) || "Mất kết nối mạng";
          thatBai++;
        }
      }
      if (doneMarkIds.size > 0 || Object.keys(errByMarkId).length > 0 || Object.keys(updatedMarkById).length > 0) {
        const curMarks = docPendingMarksCX5();
        const nextMarks = curMarks
          .filter(m => !doneMarkIds.has(m.id))
          .map(m => {
            if (!m || !m.id) return m;
            if (updatedMarkById[m.id]) return updatedMarkById[m.id];
            if (errByMarkId[m.id]) return Object.assign({}, m, { lastError: errByMarkId[m.id] });
            return m;
          });
        luuPendingMarksCX5(nextMarks);
      }
    }

    if (succeededPayloads.length > 0 || doneLsc5Sessions.length > 0 || doneXuatSeqList.length > 0) {
      danhDauDaDongBoCX5TuPending_(succeededPayloads, doneLsc5Sessions, doneXuatSeqList);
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
    // BẢO VỆ PHIÊN CHƯA GỬI XONG: Không bao giờ xóa phiên còn dòng chưa đồng bộ Sheet tháng hoặc đánh dấu LSC5/CX1
    const chuaGuiXong = s.phienCX5.some(r => !r.daDongBo || (r.lsc5Mark && !r.daDongBoLSC5));
    if (chuaGuiXong) return true;
    const ngayPhien = new Date(s.ngay + "T00:00:00");
    if (isNaN(ngayPhien.getTime())) return true;
    const soNgayCach = Math.floor((homNay - ngayPhien) / 86400000);
    // Cho phép ngày tương lai (ca đêm / lệch giờ máy, soNgayCach < 0) không bị xóa nhầm
    return soNgayCach < CX5_LICHSU_SO_NGAY_GIU;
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
let _cx5XacNhanIsChoice = false;

function moXacNhanCX5(noiDung, callback, nhanNutOk, callbackHuy, nhanNutHuy, opts) {
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  document.getElementById("cx5-xacnhan-noidung").textContent = noiDung;
  document.getElementById("cx5-xacnhan-nut-ok").textContent = nhanNutOk || "Xóa";
  document.getElementById("cx5-xacnhan-nut-huy").textContent = nhanNutHuy || "Hủy";
  _cx5XacNhanCallback = callback;
  _cx5XacNhanCallbackHuy = callbackHuy || null;
  _cx5XacNhanIsChoice = !!(opts && opts.isChoice);
  document.getElementById("cx5-overlay-xacnhan").classList.add("show");
}

function dongXacNhanCX5(dongY, opts) {
  document.getElementById("cx5-overlay-xacnhan").classList.remove("show");
  const cb = _cx5XacNhanCallback;
  const cbHuy = _cx5XacNhanCallbackHuy;
  const isChoice = _cx5XacNhanIsChoice;
  _cx5XacNhanCallback = null;
  _cx5XacNhanCallbackHuy = null;
  _cx5XacNhanIsChoice = false;
  // Khi đóng bằng nút Back Android (isDismiss) trên hộp thoại chọn 2 nhánh (Tiếp tục / Bắt đầu mới), chỉ đóng popup không tự mở phiên cũ
  if (opts && opts.isDismiss && isChoice) return;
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
    if (window.ScannerCore && typeof window.ScannerCore.xoaLichSu === "function") {
      window.ScannerCore.xoaLichSu(CX5_LICHSU_KEY);
    } else {
      luuLichSuCX5([]);
    }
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
  if (!idPhienHienTaiC5) return;
  if (phienCX5.length === 0) {
    // Xóa phiên ma khi người dùng xóa hết dòng cuối cùng của phiên
    const listNow = docLichSuCX5();
    const filtered = listNow.filter(s => s && s.idPhien !== idPhienHienTaiC5);
    if (filtered.length !== listNow.length) {
      luuLichSuCX5(filtered);
      if (typeof renderLichSuCX5 === "function") renderLichSuCX5();
    }
    xoaPhienDoDangCX5();
    return;
  }
  const list = docLichSuCX5();
  const idx = list.findIndex(s => s.idPhien === idPhienHienTaiC5);
  
  // Tối ưu hóa dung lượng: Loại bỏ mảng rows trùng lặp trong tongKgDataCX5 khi lưu lịch sử (giữ msp và homNay.row)
  const compactTongKgData = {};
  if (tongKgDataCX5 && typeof tongKgDataCX5 === "object") {
    Object.keys(tongKgDataCX5).forEach(k => {
      const card = tongKgDataCX5[k];
      if (card) {
        compactTongKgData[k] = {
          msp: card.msp || "",
          ten: card.ten,
          daGhepBao: card.daGhepBao,
          daGhepKg: card.daGhepKg,
          homNay: card.homNay ? { row: card.homNay.row || null, bao: card.homNay.bao, kg: card.homNay.kg, baoGoc: card.homNay.baoGoc, kgGoc: card.homNay.kgGoc, lotId: card.homNay.lotId } : undefined,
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
    doiChieuNgayListCX5: doiChieuNgayListCX5,
    doiChieuNgayActiveCX5: doiChieuNgayActiveCX5,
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
    const parts = String(s.ngay || "").split("-");
    const ngayNgan = parts.length === 3 ? parts[2] + "/" + parts[1] : String(s.ngay || "");
    const tongKg = s.phienCX5.reduce((t, r) => t + (Number(r.kg) || 0), 0);
    const soBao = s.phienCX5.reduce((t, r) => t + soBaoDongCX5_(r), 0);
    const soLuot = new Set(s.phienCX5.map(r => r.luot)).size;
    const daXongHet = s.phienCX5.length > 0 && s.phienCX5.every(r => r.daDongBo && (!r.lsc5Mark || r.daDongBoLSC5));
    const trangThai = daXongHet
      ? '<i class="ti ti-check cx5-trangthai-ok"></i>'
      : '<i class="ti ti-x cx5-trangthai-mot-phan"></i>';
    const gio = new Date(s.capNhatLuc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    const loaiNhan = layNhanLoaiCX5(s.loaiCX5 || "NHAP_SX");
    const safeIdJs = escHtmlCX5(String(s.idPhien || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
    return '<div class="irow lichsu-row lichsu-card-row" onclick="xemChiTietLichSuCX5(\'' + safeIdJs + '\')">'
      + '<div class="ls-col-main">'
      + '<div class="ls-row-top"><span class="ls-date">' + escHtmlCX5(ngayNgan) + '</span><span class="ls-time">' + escHtmlCX5(gio) + '</span><span class="ls-loai-badge ' + (isXuatCX5(s.loaiCX5) ? 'ls-loai-xuat' : 'ls-loai-nhap') + '">' + escHtmlCX5(loaiNhan) + ' · ' + soLuot + ' lượt</span></div>'
      + '<div class="ls-row-metrics"><span class="ls-metric-pill"><b>' + soBao + '</b> bao</span><span class="ls-metric-pill ls-metric-kg"><b>' + round1CX5_(tongKg).toFixed(1) + '</b> kg</span></div>'
      + '</div>'
      + '<div class="ls-col-actions">'
      + trangThai
      + '<button class="lichsu-del-btn" aria-label="Xóa phiên này" title="Xóa phiên này" onclick="xoaMotPhienLichSuCX5(\'' + safeIdJs + '\', event)"><i class="ti ti-trash"></i></button>'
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
  const isNhapSxEntry = chuanHoaLoaiCX5_(entry.loaiCX5 || "NHAP_SX") === "NHAP_SX";
  const appliedCards = new Set();
  const danhSach = [];

  thuTuLuot.slice().reverse().forEach(function (lid) {
    const rows = luotMap.get(lid);
    const first = rows[0];
    let bao = rows.reduce((s, r) => s + soBaoDongCX5_(r), 0);
    let kg = rows.reduce((s, r) => s + r.kg, 0);
    let trangThaiHtml = '<i class="ti ti-minus" style="color:var(--row-muted);font-size:18px" title="Chưa đồng bộ"></i>';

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

    let baseExtraBao = (first && first.daGhepBao) || 0;
    let baseExtraKg = (first && first.daGhepKg) || 0;
    let chosenBao = 0;
    let chosenKg = 0;

    if (cardKey && tkData[cardKey]) {
      appliedCards.add(cardKey);
      const card = tkData[cardKey];
      if (card.daGhepBao) {
        baseExtraBao = Math.max(baseExtraBao, card.daGhepBao);
        baseExtraKg = Math.max(baseExtraKg, card.daGhepKg || 0);
      }
      if (card.homNay && card.homNay.bao > bao) {
        baseExtraBao = Math.max(baseExtraBao, card.homNay.bao - bao);
        baseExtraKg = Math.max(baseExtraKg, Math.round((card.homNay.kg - kg) * 10) / 10);
      }
      const cardDu10 = !!(card.homNay && card.homNay.bao >= 10);
      const chosen = cardDu10 ? [] : (card.cu || []).filter(function (c) { return c.checked; });
      if (chosen.length > 0) {
        chosenBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
        chosenKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
      }
    }

    const extraBao = baseExtraBao + chosenBao;
    const extraKg = Math.round((baseExtraKg + chosenKg) * 10) / 10;

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--brass);font-size:18px" title="Đã ghép"></i>';
    } else if (isNhapSxEntry && bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    } else if (rows.every(r => r.daDongBo && (!r.lsc5Mark || r.daDongBoLSC5))) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="Đã đồng bộ"></i>';
    } else if (isNhapSxEntry && (first.daDongBo || first.daDongBoLSC5)) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="Đã đồng bộ"></i>';
    }

    const bagInfo = formatBagPreviewCX5_(rows);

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
    const cardDu10 = (homNay.bao || 0) >= 10;
    const chosen = cardDu10 ? [] : (card.cu || []).filter(function (c) { return c.checked; });
    const chosenBao = chosen.reduce(function (s, c) { return s + (c.effBao !== undefined ? c.effBao : c.bao); }, 0);
    const chosenKg = chosen.reduce(function (s, c) { return s + (c.effKg !== undefined ? c.effKg : c.kg); }, 0);
    const extraBao = daGhep + chosenBao;
    const extraKg = Math.round((daGhepK + chosenKg) * 10) / 10;

    if (extraBao > 0 || extraKg > 0) {
      bao += extraBao;
      kg += extraKg;
      trangThaiHtml = '<i class="ti ti-layers-intersect" style="color:var(--brass);font-size:18px"></i>';
    } else if (isNhapSxEntry && bao >= 10) {
      trangThaiHtml = '<i class="ti ti-check" style="color:var(--success);font-size:18px" title="OK (≥10 bao)"></i>';
    }

    const bagInfo = formatBagPreviewCX5_(homNay.rows);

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
async function tiepTucLichSuCX5(idPhien) {
  const list = docLichSuCX5();
  const entry = list.find(s => s.idPhien === idPhien);
  if (!entry) return;

  // Deep-clone tránh sửa trực tiếp tham chiếu trong _memCache của ScannerCore
  let cloned;
  try { cloned = JSON.parse(JSON.stringify(entry)); } catch (e) { cloned = Object.assign({}, entry); }

  if (typeof diToiTab === "function") diToiTab("chiX5");
  await khoiPhucCX5({
    phienCX5: cloned.phienCX5,
    ngayCX5: cloned.ngay,
    loaiCX5: cloned.loaiCX5 || "NHAP_SX",
    ghiChuCX5: cloned.ghiChuCX5 || "",
    idPhienHienTaiC5: cloned.idPhien,
    seqCX5: cloned.seqCX5,
    doiChieuCX5: cloned.doiChieuCX5,
    doiChieuMoKhoaCX5: cloned.doiChieuMoKhoaCX5 || {},
    doiChieuNgayListCX5: Array.isArray(cloned.doiChieuNgayListCX5) ? cloned.doiChieuNgayListCX5 : [cloned.ngay],
    doiChieuNgayActiveCX5: cloned.doiChieuNgayActiveCX5 || cloned.ngay,
    dangKetThucCX5: cloned.dangKetThucCX5,
    luotDemCX5: cloned.luotDemCX5,
    luotHienTaiCX5: cloned.luotHienTaiCX5,
    tongKgDataCX5: cloned.tongKgDataCX5,
    tongKetPhienCX5: cloned.tongKetPhienCX5
  });
  // Coi phiên vừa mở từ lịch sử là phiên "đang dở dang" hiện tại, để nếu
  // thoát app giữa chừng thì lần sau vẫn thấy banner tiếp tục đúng phiên này.
  luuPhienDoDangCX5();
  if (chuanHoaLoaiCX5_(cloned.loaiCX5 || "NHAP_SX") === "NHAP_SX") {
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
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  phienCX5 = [];
  seqCX5 = 0;
  doiChieuCX5 = {};
  doiChieuMoKhoaCX5 = {};
  doiChieuNgayListCX5 = [];
  doiChieuNgayActiveCX5 = "";
  doiChieuNgayDangSuaCX5 = null;
  dangKetThucCX5 = false;
  luotDemCX5 = 0;
  luotHienTaiCX5 = null;
  tongKgDataCX5 = {};
  tongKetPhienCX5 = [];
  idPhienHienTaiC5 = null;
  ghiChuCX5 = "";
  resetTrangThaiUIPhienCX5_();
  xoaPhienDoDangCX5();
  const nhapEl = document.getElementById("cx5-nhap");
  const dcEl = document.getElementById("cx5-doichieu");
  const tkEl = document.getElementById("cx5-tongkg");
  const formEl = document.getElementById("cx5-form");
  if (nhapEl) nhapEl.style.display = "none";
  if (dcEl) dcEl.style.display = "none";
  if (tkEl) tkEl.style.display = "none";
  if (formEl) formEl.style.display = "block";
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
  const today = layNgayLocalCX5_();
  const ngayInput = document.getElementById("cx5-ngay");
  if (ngayInput) {
    ngayInput.value = today;
    window.ngayTuDongCX5 = today;
    ngayInput.addEventListener("change", () => {
      if (ngayInput.value && typeof preloadUngVienNgayCuCX5 === "function") {
        preloadUngVienNgayCuCX5(ngayInput.value, false);
      }
    });
  }
  donDepLichSuCX5();
  capNhatDongPendingCX5();

  const monthKey = tachThangTuNgayCX5_(today);
  const local = docMspCacheLocalCX5(monthKey, true);
  if (local && local.length > 0) {
    apDungMspListTheoLoaiCX5(local, monthKey);
  }

  const tenInput = document.getElementById("cx5-ten");
  if (tenInput) {
    tenInput.addEventListener("keydown", onKeydownCX5);
    tenInput.addEventListener("focus", hienGoiYQCCX5);
  }
  document.addEventListener("click", e => {
    const trongOTimKiem = e.target.closest(".cx5-ten-wrap, #cx5-kg-wrap, #cx1-qc-tim-wrap, #qr-qc-tim-wrap, #cx5-sx-qc-wrap, #cx1-dropdown, #qr-dropdown, #cx5-dropdown, #cx5-kg-dropdown, #cx5-sx-dropdown, #cx5-sl-dropdown");
    const trongBanPhim = e.target.closest(".cx5-bp-panel");
    const trongLoaiCX5 = e.target.closest("#cx5-loai-btn, #cx5-loai-list");
    if (!trongLoaiCX5) {
      const loaiList = document.getElementById("cx5-loai-list");
      if (loaiList) loaiList.style.display = "none";
    }
    // Chỉ đóng các dropdown còn đang mở (tránh gọi kép sau khi VirtualKeyboard vừa đóng toàn bộ dropdown)
    if (!trongOTimKiem && !trongBanPhim) {
      const dCx5 = document.getElementById("cx5-dropdown");
      if (dCx5 && dCx5.classList.contains("open")) closeDropdownCX5();
      const dKg = document.getElementById("cx5-kg-dropdown");
      if (dKg && dKg.classList.contains("open")) closeDropdownKgCX5();
      const dSx = document.getElementById("cx5-sx-dropdown");
      if (dSx && dSx.classList.contains("open")) closeDropdownSXCX5();
      const dSl = document.getElementById("cx5-sl-dropdown");
      if (dSl && dSl.classList.contains("open")) closeDropdownSLLuotCX5();
      const dCx1 = document.getElementById("cx1-dropdown");
      if (dCx1 && (dCx1.classList.contains("open") || dCx1.style.display === "block") && typeof closeDropdownCX1 === "function") closeDropdownCX1();
      const dQr = document.getElementById("qr-dropdown");
      if (dQr && (dQr.classList.contains("open") || dQr.style.display === "block") && typeof closeDropdownQR === "function") closeDropdownQR();
    }
  });
});

// Bàn phím ảo đã tách độc lập sang virtual-keyboard.js (tương thích ngược moBanPhimCX5/dongBanPhimCX5)
function chonQCActiveTrongCX5_(inputId) {
  if (inputId === "cx5-ten") {
    if (filteredCX5.length) chonQCX5(filteredCX5[activeIndexCX5 >= 0 ? activeIndexCX5 : 0]);
  } else if (inputId === "cx5-sx-ten") {
    if (filteredSXCX5.length) chonQCSXCX5(filteredSXCX5[activeIndexSXCX5 >= 0 ? activeIndexSXCX5 : 0]);
  } else if (inputId === "cx5-sl-ten-tim") {
    if (filteredSLLuotCX5.length) chonQCSLLuotCX5(filteredSLLuotCX5[activeIndexSLLuotCX5 >= 0 ? activeIndexSLLuotCX5 : 0]);
  }
}
window.chonQCActiveTrongCX5_ = chonQCActiveTrongCX5_;

function onKeydownSXCX5(e) {
  if (!e) return;
  if (e.key === "ArrowDown") {
    if (!filteredSXCX5.length) return;
    e.preventDefault();
    activeIndexSXCX5 = Math.min(activeIndexSXCX5 + 1, filteredSXCX5.length - 1);
    renderDropdownSXCX5();
  } else if (e.key === "ArrowUp") {
    if (!filteredSXCX5.length) return;
    e.preventDefault();
    activeIndexSXCX5 = Math.max(activeIndexSXCX5 - 1, 0);
    renderDropdownSXCX5();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (filteredSXCX5.length) chonQCSXCX5(filteredSXCX5[activeIndexSXCX5 >= 0 ? activeIndexSXCX5 : 0]);
    else if (typeof themDongSXCX5 === "function") themDongSXCX5();
  } else if (e.key === "Escape") {
    closeDropdownSXCX5();
  }
}
window.onKeydownSXCX5 = onKeydownSXCX5;

function onKeydownSLLuotCX5(e) {
  if (!e) return;
  if (e.key === "ArrowDown") {
    if (!filteredSLLuotCX5.length) return;
    e.preventDefault();
    activeIndexSLLuotCX5 = Math.min(activeIndexSLLuotCX5 + 1, filteredSLLuotCX5.length - 1);
    renderDropdownSLLuotCX5();
  } else if (e.key === "ArrowUp") {
    if (!filteredSLLuotCX5.length) return;
    e.preventDefault();
    activeIndexSLLuotCX5 = Math.max(activeIndexSLLuotCX5 - 1, 0);
    renderDropdownSLLuotCX5();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (filteredSLLuotCX5.length) chonQCSLLuotCX5(filteredSLLuotCX5[activeIndexSLLuotCX5 >= 0 ? activeIndexSLLuotCX5 : 0]);
  } else if (e.key === "Escape") {
    closeDropdownSLLuotCX5();
  }
}
window.onKeydownSLLuotCX5 = onKeydownSLLuotCX5;

function moDoiQCLuotCX5(luotId) {
  const wrap = document.getElementById("cx5-sl-doi-qc-wrap");
  const hint = document.getElementById("cx5-sl-doi-qc-hint");
  if (!wrap) return;
  const targetLuot = luotId != null ? luotId : luotDangSuaCX5;
  if (laLuotDaDongBoCX5_(targetLuot)) {
    showCanhBaoCX5("Lượt " + targetLuot + " đã đồng bộ lên Sheet, không thể đổi quy cách!", "warning");
    wrap.style.display = "none";
    if (hint) hint.style.display = "none";
    closeDropdownSLLuotCX5();
    if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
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
  } else {
    closeDropdownSLLuotCX5();
    if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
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
    filteredSLLuotCX5 = tkLocDanhSach(mspDataCX5, query, 30, isXuatCX5(loaiCX5) || isNhapTraCX5_(loaiCX5));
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
  const query = document.getElementById("cx5-sl-ten-tim") ? document.getElementById("cx5-sl-ten-tim").value.trim() : "";
  if (filteredSLLuotCX5.length === 0) {
    if (!query) {
      el.classList.remove("open"); el.innerHTML = "";
      return;
    }
    el.innerHTML = '<div class="cx5-dropdown-empty">Không tìm thấy quy cách "<b>' + escHtmlCX5(query) + '</b>"</div>';
    el.classList.add("open");
    return;
  }
  const isXuatMode = isXuatCX5(loaiCX5);
  el.innerHTML = filteredSLLuotCX5.map((item, idx) => {
    const x1Tag = isVungX1CX5_(item.vung) ? '<span class="cx5-x1-tag">X1</span>' : "";
    const soLo = isXuatMode ? demSoLoTonChoQCCX5_(item) : 0;
    const stockTag = soLo > 0 ? '<span class="cx5-stock-tag">' + soLo + " lô</span>" : "";
    return '<div class="cx5-dropdown-item' + (idx === activeIndexSLLuotCX5 ? " active" : "") + '" data-idx="' + idx + '">' +
      '<span class="cx5-dd-main">' + highlightTimKiemCX5_(item.ten, query) + x1Tag + "</span>" + stockTag + "</div>";
  }).join("");
  el.classList.add("open");
  cuonMucActiveDropdownCX5_(el);
  Array.from(el.querySelectorAll(".cx5-dropdown-item")).forEach(child => {
    child.addEventListener("mousedown", e => {
      e.preventDefault();
      const idx = parseInt(child.getAttribute("data-idx"), 10);
      if (!isNaN(idx) && filteredSLLuotCX5[idx]) chonQCSLLuotCX5(filteredSLLuotCX5[idx]);
    });
  });
}

function closeDropdownSLLuotCX5() {
  filteredSLLuotCX5 = [];
  activeIndexSLLuotCX5 = -1;
  const el = document.getElementById("cx5-sl-dropdown");
  if (el) { el.classList.remove("open"); el.innerHTML = ""; }
}
window.closeDropdownSLLuotCX5 = closeDropdownSLLuotCX5;

function chonQCSLLuotCX5(item) {
  if (!item || luotDangSuaCX5 == null) return;
  if (laLuotDaDongBoCX5_(luotDangSuaCX5)) {
    showCanhBaoCX5("Lượt " + luotDangSuaCX5 + " đã đồng bộ lên Sheet, không thể đổi quy cách!", "warning");
    closeDropdownSLLuotCX5();
    return;
  }
  const nextVung = chuanHoaVungCX5_(item.vung);
  if (typeof tkGhiNhanTanSuat === "function") tkGhiNhanTanSuat(item.ten);
  phienCX5.forEach(r => {
    if (r.luot === luotDangSuaCX5 && !r.daDongBo && !r.daDongBoLSC5) {
      const changed = (r.msp !== item.msp || r.ten !== item.ten || chuanHoaVungCX5_(r.vung) !== nextVung);
      r.msp = item.msp;
      r.ten = item.ten;
      r.vung = nextVung;
      // Đổi sang QC khác trên dòng Xuất -> gỡ mark LSC5/LSCX cũ, không tự khớp sang QC mới
      if (isXuatCX5(loaiCX5) && !r.daDongBoLSC5 && changed) {
        r.lsc5Mark = null;
      }
    }
  });
  if (luotHienTaiCX5 && luotHienTaiCX5.id === luotDangSuaCX5) {
    luotHienTaiCX5.msp = item.msp;
    luotHienTaiCX5.ten = item.ten;
    luotHienTaiCX5.vung = nextVung;
    const mspEl = document.getElementById("cx5-msp");
    const tenEl = document.getElementById("cx5-ten");
    const vungEl = document.getElementById("cx5-vung");
    const khoaTenEl = document.getElementById("cx5-qc-khoa-ten");
    if (mspEl) mspEl.value = item.msp || "";
    if (tenEl) tenEl.value = item.ten || "";
    if (vungEl) vungEl.value = nextVung;
    if (khoaTenEl) khoaTenEl.textContent = item.ten || "";
    capNhatChiBaoVungCX5_(nextVung, true);
  }
  donCardTongKgMoCoiCX5_();
  luuPhienDoDangCX5();
  renderBangChiTietCX5();
  renderBangTongHopCX5();
  renderDoiChieuCX5();
  renderSuaLuotCX5();
  capNhatNutDongBoTrucTiepCX5();
  closeDropdownSLLuotCX5();
  const wrap = document.getElementById("cx5-sl-doi-qc-wrap");
  if (wrap) wrap.style.display = "none";
  const hint = document.getElementById("cx5-sl-doi-qc-hint");
  if (hint) hint.style.display = "none";
  if (typeof dongBanPhimCX5 === "function") dongBanPhimCX5();
  showCanhBaoCX5("Đã đổi QC Lượt " + luotDangSuaCX5 + ": " + item.ten, "success");
}