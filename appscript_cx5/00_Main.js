
const CONFIG = {
  LIST_SHEET_NAME: 'LIST',
  LIST_COL_TEN: 1,
  LIST_COL_MSP: 2,
  LIST_COL_SOLAN_THUONG: 3,
  LIST_COL_SOLAN_FOR: 4,
  LIST_START_ROW: 2,
  MSP_COL_IN_MONTH_SHEET: 7,
  AF_COL_INDEX: 32
};

const MONTH_SHEET_START_ROW = 6;
const MONTH_SHEET_END_ROW = 680;
const MONTH_SHEET_NUM_ROWS = MONTH_SHEET_END_ROW - MONTH_SHEET_START_ROW + 1; // 675 dòng (bao phủ tới 679/680)

// Khớp đầy đủ toàn bộ nhóm hàng trong taothangmoi.txt (Tơ X5: 637-664, Tơ X1: 668-673, Mua ngoài: 677-679)
const VUNG_THUONG_RANGES = [[6, 543], [637, 664], [668, 673], [677, 679]];
const VUNG_FOR_RANGES = [[544, 630]];

function isRowInRanges_(rowNum, ranges) {
  for (let i = 0; i < ranges.length; i++) {
    if (rowNum >= ranges[i][0] && rowNum <= ranges[i][1]) return true;
  }
  return false;
}

function parseLocalDateStr_(dateStr) {
  if (!dateStr) return new Date(NaN);
  const s = String(dateStr).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  }
  return new Date(s);
}

function withDocLockCX5_(fn, hasOuterLock) {
  if (hasOuterLock) return fn();
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const res = fn();
    SpreadsheetApp.flush();
    return res;
  } finally {
    try { lock.releaseLock(); } catch (eLock) {}
  }
}

const LOAI_RULES = {
  NHAP_SX:      { offset: 0, suffix: 0, ranges: VUNG_THUONG_RANGES },
  NHAP_TRA:     { offset: 0, suffix: 1, ranges: VUNG_THUONG_RANGES, dynamicVung: true },
  NHAP_FOR:     { offset: 0, suffix: 0, ranges: VUNG_FOR_RANGES },
  XUAT_SX:      { offset: 2, suffix: 0, dynamicVung: true },
  XUAT_TRA:     { offset: 2, suffix: 1, dynamicVung: true },
  XUAT_GIACONG: { offset: 2, suffix: 2, dynamicVung: true },
  XUAT_VA:     { offset: 2, suffix: 3, dynamicVung: true },
  XUAT_BAN:     { offset: 2, suffix: 4, dynamicVung: true },
  XUAT_BT:      { offset: 4, suffix: 0, dynamicVung: true },
  XUAT_FOR:     { offset: 6, suffix: 0, dynamicVung: true }
};

const MUTATING_ACTIONS_CX5_ = {
  submitEntryX5: true,
  batchSubmitEntryX5: true,
  ghiGhepCX5: true,
  xoaUngVienGhepCX5: true,
  danhDauXuatLSC5: true
};

function kiemTraTokenTuyChonCX5_(body) {
  try {
    const requiredToken = PropertiesService.getScriptProperties().getProperty('APP_API_TOKEN');
    if (!requiredToken) return true; // Tương thích ngược: chưa cấu hình token thì cho qua
    return body && body.appToken === requiredToken;
  } catch (e) {
    return true;
  }
}

function doPost(e) {
  let result;
  try {
    const body = JSON.parse(e.postData.contents);
    if (!kiemTraTokenTuyChonCX5_(body)) {
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        message: "Thiếu hoặc sai mã xác thực truy cập (appToken)"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    const isMutating = !!MUTATING_ACTIONS_CX5_[body.action];
    if (isMutating) {
      // Giữ LockService BAO NGOÀI cả kiểm tra CacheService Idempotency để chặn race ghi đúp
      const reqId = body.requestId ? ("idem_cx5_" + String(body.requestId).slice(0, 80)) : "";
      const lockedOut = withDocLockCX5_(function () {
        let cache = null;
        if (reqId) {
          try {
            cache = CacheService.getScriptCache();
            const cached = cache.get(reqId);
            if (cached) return { _rawJson: cached };
          } catch (eCache) { cache = null; }
        }

        let r;
        switch (body.action) {
          case "submitEntryX5":
            r = submitEntryX5(body.payload, true);
            break;
          case "batchSubmitEntryX5":
            r = batchSubmitEntryX5(body.payload, true);
            break;
          case "ghiGhepCX5":
            r = ghiGhepCX5(body.payload, true);
            break;
          case "xoaUngVienGhepCX5":
            r = xoaUngVienGhepCX5(body.payload, true);
            break;
          case "danhDauXuatLSC5":
            r = danhDauXuatLSC5(body.payload, true);
            break;
          default:
            r = { success: false, message: "Action không hợp lệ: " + body.action };
        }

        SpreadsheetApp.flush();
        if (reqId && cache && r && r.success !== false && !r.error && !r.partialError) {
          try { cache.put(reqId, JSON.stringify(r), 600); } catch (ePut) {}
        }
        return r;
      }, false);

      if (lockedOut && lockedOut._rawJson) {
        return ContentService.createTextOutput(lockedOut._rawJson).setMimeType(ContentService.MimeType.JSON);
      }
      return ContentService.createTextOutput(JSON.stringify(lockedOut)).setMimeType(ContentService.MimeType.JSON);
    }

    switch (body.action) {
      case "khoiTaoForm":
        result = khoiTaoForm(body.dateStr, body.forceRefresh);
        break;
      case "layUngVienGhepCX5":
        result = layUngVienGhepCX5(body.payload);
        break;
      case "layChiTietNguonGocCX5":
        result = layChiTietNguonGocCX5(body.payload);
        break;
      case "layDanhSachSanPhamTonKhoCX5":
        result = layDanhSachSanPhamTonKhoCX5();
        break;
      case "layTonKhoCX5":
        result = layTonKhoCX5(body.payload);
        break;
      case "layTonChuaXuatLSC5":
        result = layTonChuaXuatLSC5(body.payload);
        break;
      default:
        result = { success: false, message: "Action không hợp lệ: " + body.action };
    }
  } catch (err) {
    result = { success: false, message: "Lỗi server: " + err.message };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
