
const LSC5_COL_PALLET_ID = 1;    // Cột A: Mã Pallet cố định (P1, P2, ...) không lệch khi thêm/xóa dòng
const LSC5_COL_V = 22;           // Cột V: Trạng thái ghép (X = đã ghép, AN = ẩn khỏi danh sách Ghép)
const LSC5_COL_W = 23;           // Cột W: Danh sách Mã Pallet ghép (VD: P1794 hoặc P1775,P1773)
const LSC5_COL_TRANG_THAI = 24;  // Cột X: Trạng thái xuất (ĐÃ XUẤT / CÒN)
const LSC5_COL_NGAY_XUAT = 25;   // Cột Y: Ngày xuất
const LSC5_COL_LOAI_XUAT = 26;   // Cột Z: Loại xuất
const LSC5_COL_BAO_LE_XUAT = 27; // Cột AA: Danh sách kg bao lẻ đã xuất (VD: 61.4, 62.1)
const LSC5_COL_TON_CON_LAI = 28; // Cột AB: Tồn còn lại khi X="CÒN" (VD: 300.5(5))
const LSC5_COL_LOT_ID = 29;      // Cột AC (ẩn): Mã định danh lotId chống ghi trùng (dời từ AB -> AC)

function layMuiGioBangLSC5_(ssOpt) {
  try {
    if (ssOpt && typeof ssOpt.getSpreadsheetTimeZone === "function") {
      const tz = ssOpt.getSpreadsheetTimeZone();
      if (tz) return tz;
    }
    if (typeof Session !== "undefined" && typeof Session.getScriptTimeZone === "function") {
      const tz = Session.getScriptTimeZone();
      if (tz) return tz;
    }
  } catch (e) {}
  return "";
}

function chuanHoaNgayLSC5_(v, tzOpt) {
  if (v instanceof Date) {
    if (tzOpt && typeof Utilities !== "undefined" && typeof Utilities.formatDate === "function") {
      try { return Utilities.formatDate(v, tzOpt, "yyyy-MM-dd"); } catch (e) {}
    }
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, "0");
    const d = String(v.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }
  return String(v == null ? "" : v).trim();
}

function parseNgayLSC5ToNum_(dStr) {
  if (!dStr) return 0;
  const s = String(dStr).trim().split(/[\sT]/)[0];
  let parts = s.split("-");
  if (parts.length === 3) {
    if (parts[0].length === 4) return parseInt(parts[0] + parts[1].padStart(2, "0") + parts[2].padStart(2, "0"), 10) || 0;
    return parseInt(parts[2] + parts[1].padStart(2, "0") + parts[0].padStart(2, "0"), 10) || 0;
  }
  parts = s.split("/");
  if (parts.length === 3) {
    if (parts[0].length === 4) return parseInt(parts[0] + parts[1].padStart(2, "0") + parts[2].padStart(2, "0"), 10) || 0;
    return parseInt(parts[2] + parts[1].padStart(2, "0") + parts[0].padStart(2, "0"), 10) || 0;
  }
  return 0;
}

function xoaMauNenDongMoiLSC5_(sh, startRow, numRows) {
  if (!sh || !numRows || numRows <= 0 || !startRow || startRow < 1) return;
  try {
    const maxCols = (typeof sh.getMaxColumns === "function") ? sh.getMaxColumns() : LSC5_COL_TON_CON_LAI;
    const numCols = Math.min(Math.max(maxCols || LSC5_COL_TON_CON_LAI, 1), LSC5_COL_TON_CON_LAI);
    const rng = sh.getRange(startRow, 1, numRows, numCols);
    if (rng && typeof rng.setBackground === "function") {
      rng.setBackground(null);
    }
  } catch (e) {}
}

function isDaAnGhepLSC5_(v) {
  const u = String(v == null ? "" : v).trim().toUpperCase();
  return u === "X" || u === "AN";
}

function isCellToMauXuatLSC5_(bg) {
  if (!bg) return false;
  const c = String(bg).trim().toLowerCase();
  if (!c || c === "#ffffff" || c === "#fff" || c === "white" || c === "transparent") return false;
  // Chỉ dùng dự phòng khi chuyển đổi hoặc đọc dòng CÒN cũ chưa nâng cấp cột AA
  const exportColors = [
    "#fde68a", "#fef08a", "#ffff00", "#fff2cc", "#ffe599", "#ffd966",
    "#fce5cd", "#f9cb9c", "#ffeb3b", "#ffee58", "#fff176", "#fef9c3",
    "#fef3c7", "#f59e0b", "#fbbf24", "#d97706", "#ffc000", "#e69138"
  ];
  return exportColors.indexOf(c) !== -1;
}

function chuanHoaMaPalletLSC5_(v) {
  const s = String(v == null ? "" : v).trim().toUpperCase();
  return /^P\d+$/.test(s) ? s : "";
}

function timSoMaPalletMaxLSC5_(blocks, fallbackMin) {
  let maxNum = Number(fallbackMin) || 0;
  if (Array.isArray(blocks)) {
    for (let i = 0; i < blocks.length; i++) {
      const pid = chuanHoaMaPalletLSC5_(blocks[i] && blocks[i].palletId);
      if (pid) {
        const n = parseInt(pid.slice(1), 10) || 0;
        if (n > maxNum) maxNum = n;
      }
    }
  }
  return maxNum;
}

function parseBaoLeXuatLSC5_(raw) {
  if (raw === "" || raw === null || raw === undefined) return [];
  if (typeof raw === "number") {
    const n = Math.round(raw * 100) / 100;
    return (isFinite(n) && n > 0) ? [n] : [];
  }
  const s = String(raw).trim();
  if (!s) return [];
  let tokens;
  if (/[;\|\n]/.test(s)) {
    tokens = s.split(/[;\|\n]+/).map(function (t) { return t.trim().replace(",", "."); });
  } else {
    tokens = s.split(/[,\s]+/).map(function (t) { return t.trim(); });
  }
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i]) continue;
    const n = Math.round((Number(tokens[i]) || 0) * 100) / 100;
    if (isFinite(n) && n > 0) out.push(n);
  }
  return out;
}

function apDungBaoLeXuatLenKhoiLSC5_(allBagCells, exportedKgList) {
  if (!Array.isArray(allBagCells) || !Array.isArray(exportedKgList) || exportedKgList.length === 0) return;
  for (let i = 0; i < exportedKgList.length; i++) {
    const targetKg = Number(exportedKgList[i]) || 0;
    if (targetKg <= 0) continue;
    let matchIdx = -1;
    for (let j = 0; j < allBagCells.length; j++) {
      if (!allBagCells[j].daXuat && Math.abs(allBagCells[j].kg - targetKg) < 0.005) {
        matchIdx = j;
        break;
      }
    }
    if (matchIdx === -1) {
      for (let j = 0; j < allBagCells.length; j++) {
        if (!allBagCells[j].daXuat && Math.abs(allBagCells[j].kg - targetKg) <= 0.05) {
          matchIdx = j;
          break;
        }
      }
    }
    if (matchIdx !== -1) {
      allBagCells[matchIdx].daXuat = true;
    }
  }
}

function laLayoutCu28CotLSC5_(headerRow, readCols) {
  if (readCols < LSC5_COL_LOT_ID) return true;
  const hAB = String((headerRow && headerRow[27]) || "").trim().toUpperCase();
  const hAC = String((headerRow && headerRow[28]) || "").trim().toUpperCase();
  return (hAB === "LOTID" && hAC !== "LOTID");
}

function docCacKhoiLSC5_(opts) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName("LSC5");
  const blocks = [];
  if (!sh) return blocks;

  const lastRow = sh.getLastRow();
  if (lastRow < 3) return blocks;

  const tz = layMuiGioBangLSC5_(ss);
  const maxCols = (typeof sh.getMaxColumns === "function") ? sh.getMaxColumns() : LSC5_COL_LOT_ID;
  const readCols = Math.min(Math.max(maxCols || LSC5_COL_LOT_ID, 27), LSC5_COL_LOT_ID);
  // Đọc 1 lần duy nhất từ hàng 2 (tiêu đề) đến hết dữ liệu, cột A..AC (1..readCols)
  const allRows = sh.getRange(2, 1, lastRow - 1, readCols).getValues();
  const headerRow = allRows[0] || [];
  const isLegacy28 = laLayoutCu28CotLSC5_(headerRow, readCols);
  const data = allRows.slice(1);
  const numRows = data.length;

  // Chỉ đọc màu nền E:P khi sheet vẫn ở bản cũ 28 cột hoặc có dòng CÒN chưa chuyển AA (tránh RPC dư & không phụ thuộc màu nền)
  let exportBgs = null;
  if (opts && opts.checkExportBg) {
    let needBgCheck = isLegacy28;
    if (!needBgCheck) {
      for (let i = 0; i < data.length; i++) {
        const xVal = String((data[i] && data[i][23]) || "").trim().toUpperCase();
        const aaVal = String((data[i] && data[i][26]) || "").trim();
        if ((xVal === "CÒN" || xVal === "CON") && !aaVal) {
          needBgCheck = true;
          break;
        }
      }
    }
    if (needBgCheck) {
      try {
        const bgRange = sh.getRange(3, 5, numRows, 12);
        if (bgRange && typeof bgRange.getBackgrounds === "function") {
          exportBgs = bgRange.getBackgrounds();
        }
      } catch (eBg) { exportBgs = null; }
    }
  }

  let cur = null;
  let curNgay = "";

  function dongLai() {
    if (cur) {
      cur.baoHieuLuc = cur.baoGhep != null ? cur.baoGhep : cur.bao;
      cur.kgHieuLuc = cur.kgGhep != null ? cur.kgGhep : cur.kg;
      blocks.push(cur);
    }
    cur = null;
  }

  for (let i = 0; i < data.length; i++) {
    const r = data[i] || [];
    const rowNum = 3 + i;
    const rowPalletId = chuanHoaMaPalletLSC5_(r[0]);
    let ngayRaw = r[1];
    const msp = r[2];
    const qc = r[3];

    if (ngayRaw !== "" && ngayRaw !== null && ngayRaw !== undefined) {
      curNgay = ngayRaw;
    } else if ((msp !== "" && msp !== null && msp !== undefined) || (qc !== "" && qc !== null && qc !== undefined)) {
      ngayRaw = curNgay;
    }

    const rowBg = (exportBgs && exportBgs[i]) ? exportBgs[i] : null;
    const kgRowVals = [];
    let rowHasYellowBag = false;
    for (let cIdx = 0; cIdx < 12; cIdx++) {
      const v = r[4 + cIdx];
      if (v !== "" && v !== null && v !== undefined) {
        const nKg = Number(v) || 0;
        if (nKg > 0) {
          kgRowVals.push(nKg);
          if (rowBg && isCellToMauXuatLSC5_(rowBg[cIdx])) rowHasYellowBag = true;
        }
      }
    }
    const soBaoDong = kgRowVals.length;
    const tongCell = r[17];
    const baoGhepCell = r[19];
    const kgGhepCell = r[20];
    const anCell = r[21];
    const wCell = r[22];
    const xCell = r[23];
    const aaCell = isLegacy28 ? "" : r[26];
    const rowLotId = isLegacy28
      ? (r[27] != null ? String(r[27]).trim() : "")
      : (r[28] != null ? String(r[28]).trim() : "");

    if ((msp !== "" && msp !== null && msp !== undefined) || (qc !== "" && qc !== null && qc !== undefined)) {
      dongLai();
      cur = {
        palletId: rowPalletId,
        msp: String(msp == null ? "" : msp).trim(),
        ten: String(qc == null ? "" : qc).trim(),
        ngay: chuanHoaNgayLSC5_(ngayRaw, tz),
        bao: soBaoDong,
        kg: 0,
        kgList: kgRowVals.slice(),
        baoGhep: null,
        kgGhep: null,
        daAn: false,
        vRaw: "",
        daXuatHet: false,
        daXuatMotPhan: rowHasYellowBag,
        baoLeXuatAA: "",
        lotId: rowLotId,
        w: "",
        rowDauTien: rowNum,
        rowCuoiCung: rowNum,
        daGhep: false
      };
    } else if (cur) {
      cur.bao += soBaoDong;
      if (!cur.palletId && rowPalletId) cur.palletId = rowPalletId;
      if (rowHasYellowBag) cur.daXuatMotPhan = true;
      if (!cur.lotId && rowLotId) cur.lotId = rowLotId;
      if (kgRowVals.length > 0) {
        for (let kIdx = 0; kIdx < kgRowVals.length; kIdx++) {
          cur.kgList.push(kgRowVals[kIdx]);
        }
      }
    }

    if (cur) {
      if (tongCell !== "" && tongCell !== null && tongCell !== undefined) {
        cur.kg = Number(tongCell) || 0;
        cur.rowCuoiCung = rowNum;
      }
      if ((baoGhepCell !== "" && baoGhepCell !== null && baoGhepCell !== undefined) ||
          (kgGhepCell !== "" && kgGhepCell !== null && kgGhepCell !== undefined)) {
        cur.daGhep = true;
      }
      if (baoGhepCell !== "" && baoGhepCell !== null && baoGhepCell !== undefined) cur.baoGhep = Number(baoGhepCell) || 0;
      if (kgGhepCell !== "" && kgGhepCell !== null && kgGhepCell !== undefined) cur.kgGhep = Number(kgGhepCell) || 0;
      const vUpper = String(anCell == null ? "" : anCell).trim().toUpperCase();
      if (vUpper) cur.vRaw = vUpper;
      if (isDaAnGhepLSC5_(vUpper)) cur.daAn = true;
      const xUpper = String(xCell == null ? "" : xCell).trim().toUpperCase();
      if (xUpper === "ĐÃ XUẤT" || xUpper === "DA XUAT") cur.daXuatHet = true;
      if (xUpper === "CÒN" || xUpper === "CON") cur.daXuatMotPhan = true;
      if (aaCell !== "" && aaCell !== null && aaCell !== undefined) {
        const aaStr = String(aaCell).trim();
        if (aaStr) {
          cur.baoLeXuatAA = aaStr;
          if (parseBaoLeXuatLSC5_(aaStr).length > 0) cur.daXuatMotPhan = true;
        }
      }
      if (wCell !== "" && wCell !== null && wCell !== undefined) cur.w = String(wCell).trim();
    }
  }
  dongLai();

  return blocks;
}

function taoPreviewKgLSC5_(kgList) {
  if (!kgList || kgList.length === 0) return "";
  const len = kgList.length;
  const firstVal = (Number(kgList[0]) || 0).toFixed(1);
  if (len === 1) return firstVal;
  const rightIdx = Math.min(5, Math.ceil(len / 2));
  if (kgList[rightIdx] !== undefined) {
    return firstVal + "-" + (Number(kgList[rightIdx]) || 0).toFixed(1);
  }
  return firstVal;
}

function layUngVienGhepCX5(payload) {
  try {
    const p = payload || {};
    const dsQC = Array.isArray(p.dsQC) ? p.dsQC : [];
    const dateStr = p.dateStr;
    const loadAll = !!p.all || dsQC.length === 0;

    const result = {};
    if (!loadAll) {
      dsQC.forEach(function (q) {
        const k = String((q && q.msp) || "").trim() + "|" + String((q && q.ten) || "").trim();
        result[k] = { homNay: [], cu: [] };
      });
    }

    const blocks = docCacKhoiLSC5_({ checkExportBg: true });
    const blockByRowCuoi = {};
    const blockByPalletId = {};
    blocks.forEach(function (b) {
      blockByRowCuoi[b.rowCuoiCung] = b;
      if (b.palletId) blockByPalletId[b.palletId] = b;
    });

    const dateNum = parseNgayLSC5ToNum_(dateStr);

    blocks.forEach(function (b) {
      const key = b.msp + "|" + b.ten;
      if (!loadAll && !(key in result)) return;
      const bDateNum = parseNgayLSC5ToNum_(b.ngay);
      const isToday = (bDateNum > 0 && bDateNum === dateNum) || b.ngay === dateStr;
      // Chặn cả pallet đã xuất lẻ (X="CÒN" hoặc đã ghi bao lẻ ở cột AA) không lọt vào ứng viên ghép ngày cũ
      let coBaoDaXuatTrongChuoi = !!b.daXuatMotPhan;
      if (!isToday && !coBaoDaXuatTrongChuoi && b.w) {
        const dsW = layTatCaDongGhepLSC5_(b, blockByRowCuoi, blockByPalletId);
        for (let wi = 0; wi < dsW.length; wi++) {
          const wb = blockByRowCuoi[dsW[wi]];
          if (wb && (wb.daXuatHet || wb.daXuatMotPhan)) { coBaoDaXuatTrongChuoi = true; break; }
        }
      }
      const isOldCand = !isToday && !b.daAn && !b.daXuatHet && !coBaoDaXuatTrongChuoi && b.baoHieuLuc > 0 && b.baoHieuLuc < 10 &&
        bDateNum > 0 && dateNum > 0 && bDateNum < dateNum;

      if (!isToday && !isOldCand) return;
      if (!result[key]) result[key] = { homNay: [], cu: [] };

      const item = {
        row: b.rowCuoiCung,
        palletId: b.palletId || "",
        lotId: b.lotId || "",
        ngay: b.ngay,
        bao: b.bao,
        kg: Math.round(b.kg * 100) / 100,
        effBao: b.baoHieuLuc,
        effKg: Math.round(b.kgHieuLuc * 100) / 100,
        v: b.vRaw || (b.daAn ? "X" : "")
      };

      if (isToday) {
        result[key].homNay.push(item);
      } else if (isOldCand) {
        // Đính sẵn chi tiết từng bao (nguon + preview) để frontend bấm xem 0ms không cần gọi API phụ
        const dsDongRaw = [b.rowCuoiCung].concat(layTatCaDongGhepLSC5_(b, blockByRowCuoi, blockByPalletId));
        const seenRows = {};
        const nguon = [];
        for (let i = 0; i < dsDongRaw.length; i++) {
          const rNum = dsDongRaw[i];
          if (seenRows[rNum]) continue;
          seenRows[rNum] = true;
          const blk = blockByRowCuoi[rNum];
          if (blk) {
            nguon.push({
              row: rNum,
              palletId: blk.palletId || "",
              ngay: blk.ngay,
              kgList: Array.isArray(blk.kgList) ? blk.kgList : []
            });
          }
        }
        const previewSrc = (b.kgList && b.kgList.length > 0)
          ? b.kgList
          : (nguon.length > 0 ? nguon[0].kgList : []);
        item.preview = taoPreviewKgLSC5_(previewSrc);
        item.nguon = nguon;
        result[key].cu.push(item);
      }
    });

    if (loadAll) {
      result._allMode = true;
    }

    return result;
  } catch (err) {
    return { error: err.message };
  }
}

function chuoiThanhDsSo_(v, maxRow, blockByRowCuoi, parentBlock) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return [];
  if (s.indexOf(",") !== -1 || s.indexOf(";") !== -1) {
    return s.split(/[,;\s]+/)
      .map(function (x) { return Number(String(x).trim()); })
      .filter(function (n) { return Number.isInteger(n) && n > 0 && (!maxRow || n <= maxRow); });
  }
  const num = Number(s);
  if (Number.isInteger(num) && num > 0 && (!maxRow || num <= maxRow)) {
    return [num];
  }
  // Phục hồi chuỗi số dòng bị Google Sheets nuốt dấu phẩy khi cột W định dạng số (#,##0)
  const digits = s.replace(/\D/g, "");
  if (!digits || !maxRow || !blockByRowCuoi) return [];
  const allowZeroTail = digits.length >= 15;
  const memo = {};
  function solve(pos, strictMatch) {
    const key = pos + ":" + (strictMatch ? 1 : 0);
    if (key in memo) return memo[key];
    if (pos === digits.length) return [];
    if (allowZeroTail && /^0+$/.test(digits.slice(pos))) return [];
    if (digits.charAt(pos) === "0") {
      memo[key] = null;
      return null;
    }
    for (let len = 5; len >= 1; len--) {
      if (pos + len > digits.length) continue;
      const cand = Number(digits.slice(pos, pos + len));
      if (cand < 3 || cand >= maxRow) continue;
      const blk = blockByRowCuoi[cand];
      if (!blk) continue;
      if (strictMatch && parentBlock && blk.msp && parentBlock.msp && blk.msp !== parentBlock.msp) continue;
      const rest = solve(pos + len, strictMatch);
      if (rest !== null) {
        const res = [cand].concat(rest);
        memo[key] = res;
        return res;
      }
    }
    memo[key] = null;
    return null;
  }
  return solve(0, true) || solve(0, false) || [];
}

function giaiMaCotWLSC5_(wRaw, maxRow, blockByRowCuoi, blockByPalletId, parentBlock) {
  const s = String(wRaw == null ? "" : wRaw).trim();
  if (!s) return [];
  const out = [];
  const seen = {};
  const parentRow = parentBlock ? parentBlock.rowCuoiCung : 0;

  function pushIfValid(rCu, isLegacyRowRef) {
    if (!Number.isInteger(rCu) || rCu < 3 || rCu === parentRow || seen[rCu]) return;
    const blkCu = blockByRowCuoi ? blockByRowCuoi[rCu] : null;
    if (blkCu && parentBlock) {
      // Chống liên kết nhầm khác MSP khi dòng bị lệch
      if (parentBlock.msp && blkCu.msp && blkCu.msp !== parentBlock.msp) return;
      // Với số dòng cũ (không có tiền tố P): chỉ chấp nhận dòng con thật sự đã đánh dấu V="X"
      // (Chặn triệt để lỗi chèn dòng làm số dòng cũ nuốt nhầm pallet 10 bao chưa ghép như dòng 1793)
      if (isLegacyRowRef && typeof blkCu.vRaw === "string" && blkCu.vRaw !== "X") return;
    }
    seen[rCu] = true;
    out.push(rCu);
  }

  // Hỗ trợ danh sách Mã Pallet (P1794,P1775) hoặc trộn lẫn với số dòng cũ
  if (/[pP]\d+/.test(s)) {
    const tokens = s.split(/[,;\s]+/);
    for (let i = 0; i < tokens.length; i++) {
      const tok = String(tokens[i] || "").trim();
      if (!tok) continue;
      const pid = chuanHoaMaPalletLSC5_(tok);
      if (pid) {
        const blkByPid = blockByPalletId ? blockByPalletId[pid] : null;
        if (blkByPid) pushIfValid(blkByPid.rowCuoiCung, false);
      } else {
        const nums = chuoiThanhDsSo_(tok, maxRow, blockByRowCuoi, parentBlock);
        for (let j = 0; j < nums.length; j++) pushIfValid(nums[j], true);
      }
    }
    return out;
  }

  // Hoàn toàn là số dòng cũ (tương thích ngược tuyệt đối với dữ liệu 2026 trước nâng cấp)
  const legacyNums = chuoiThanhDsSo_(s, maxRow, blockByRowCuoi, parentBlock);
  for (let i = 0; i < legacyNums.length; i++) {
    pushIfValid(legacyNums[i], true);
  }
  return out;
}

function layTatCaDongGhepLSC5_(block, blockByRowCuoi, blockByPalletId) {
  const res = [];
  if (!block || !block.w) return res;
  let pidMap = blockByPalletId;
  if (!pidMap && blockByRowCuoi) {
    pidMap = {};
    const keys = Object.keys(blockByRowCuoi);
    for (let i = 0; i < keys.length; i++) {
      const b = blockByRowCuoi[keys[i]];
      if (b && b.palletId) pidMap[b.palletId] = b;
    }
  }
  const seen = {};
  seen[block.rowCuoiCung] = true;
  const queue = giaiMaCotWLSC5_(block.w, block.rowCuoiCung, blockByRowCuoi, pidMap, block);
  let head = 0;
  while (head < queue.length) {
    const r = queue[head++];
    if (seen[r]) continue;
    seen[r] = true;
    res.push(r);
    const blk = blockByRowCuoi ? blockByRowCuoi[r] : null;
    if (blk && blk.w) {
      const sub = giaiMaCotWLSC5_(blk.w, blk.rowCuoiCung, blockByRowCuoi, pidMap, blk);
      for (let i = 0; i < sub.length; i++) {
        if (!seen[sub[i]]) queue.push(sub[i]);
      }
    }
  }
  return res;
}

function damBaoCauTrucLSC5_(sh) {
  if (!sh) return { migratedCols: false };
  try {
    let maxCols = typeof sh.getMaxColumns === "function" ? sh.getMaxColumns() : LSC5_COL_LOT_ID;
    const readHeaderCols = Math.min(Math.max(maxCols || LSC5_COL_LOT_ID, 28), LSC5_COL_LOT_ID);
    let hA = "";
    let hX = "";
    let hY = "";
    let hZ = "";
    let hAA = "";
    let hAB = "";
    let hAC = "";
    try {
      const hRow = sh.getRange(2, 1, 1, readHeaderCols).getValues()[0] || [];
      hA = String(hRow[0] || "").trim();
      hX = String(hRow[23] || "").trim();
      hY = String(hRow[24] || "").trim();
      hZ = String(hRow[25] || "").trim();
      hAA = String(hRow[26] || "").trim();
      hAB = String(hRow[27] || "").trim();
      hAC = String(hRow[28] || "").trim();
    } catch (eHdr) {
      try { hA = String(sh.getRange(2, LSC5_COL_PALLET_ID).getValue() || "").trim(); } catch (e1) {}
      try { hAB = String(sh.getRange(2, LSC5_COL_TON_CON_LAI).getValue() || "").trim(); } catch (e2) {}
      if (maxCols >= LSC5_COL_LOT_ID) {
        try { hAC = String(sh.getRange(2, LSC5_COL_LOT_ID).getValue() || "").trim(); } catch (e3) {}
      }
    }

    let needsColMigration = (hAB.toUpperCase() === "LOTID" && hAC.toUpperCase() !== "LOTID");

    if (maxCols < LSC5_COL_LOT_ID && typeof sh.insertColumnsAfter === "function") {
      sh.insertColumnsAfter(maxCols, LSC5_COL_LOT_ID - maxCols);
      maxCols = LSC5_COL_LOT_ID;
    }

    // Dự phòng nếu tiêu đề AB2 bị trống/mất nhưng dữ liệu thực ở AB3:AB vẫn là LotID và AC3:AC đang rỗng
    if (!needsColMigration && hAC.toUpperCase() !== "LOTID" && maxCols >= LSC5_COL_LOT_ID) {
      const checkLastRow = sh.getLastRow();
      if (checkLastRow >= 3) {
        try {
          const sampleAB_AC = sh.getRange(3, LSC5_COL_TON_CON_LAI, checkLastRow - 3 + 1, 2).getValues();
          let hasAnyAC = false;
          let hasLotLikeAB = false;
          for (let i = 0; i < sampleAB_AC.length; i++) {
            const vAB = sampleAB_AC[i][0] != null ? String(sampleAB_AC[i][0]).trim() : "";
            const vAC = sampleAB_AC[i][1] != null ? String(sampleAB_AC[i][1]).trim() : "";
            if (vAC) {
              hasAnyAC = true;
              break;
            }
            if (vAB && !/^\d+(\.\d+)?\(\d+\)$/.test(vAB)) {
              hasLotLikeAB = true;
            }
          }
          if (!hasAnyAC && hasLotLikeAB) {
            needsColMigration = true;
          }
        } catch (eProbe) {}
      }
    }

    if (needsColMigration) {
      const lastRow = sh.getLastRow();
      if (lastRow >= 3) {
        const numRows = lastRow - 3 + 1;
        const oldAA_AB = sh.getRange(3, LSC5_COL_BAO_LE_XUAT, numRows, 2).getValues();
        const newAA = [];
        const newAB = [];
        const newAC = [];
        for (let i = 0; i < oldAA_AB.length; i++) {
          const oldTon = oldAA_AB[i][0] != null ? String(oldAA_AB[i][0]).trim() : "";
          const oldLot = oldAA_AB[i][1] != null ? String(oldAA_AB[i][1]).trim() : "";
          newAA.push([""]);
          newAB.push([oldTon]);
          newAC.push([oldLot]);
        }
        const aaRng = sh.getRange(3, LSC5_COL_BAO_LE_XUAT, numRows, 1);
        const abRng = sh.getRange(3, LSC5_COL_TON_CON_LAI, numRows, 1);
        const acRng = sh.getRange(3, LSC5_COL_LOT_ID, numRows, 1);
        if (typeof aaRng.setNumberFormat === "function") aaRng.setNumberFormat("@");
        if (typeof abRng.setNumberFormat === "function") abRng.setNumberFormat("@");
        if (typeof acRng.setNumberFormat === "function") acRng.setNumberFormat("@");
        acRng.setValues(newAC);
        abRng.setValues(newAB);
        aaRng.setValues(newAA);
      }
    }

    if (!hA || hA.toUpperCase() === "STT") {
      try { sh.getRange(2, LSC5_COL_PALLET_ID).setValue("Mã Pallet"); } catch (eSetA) {}
    }

    if (needsColMigration || hAC.toUpperCase() !== "LOTID" || !hAA || !hAB) {
      try {
        const hdrRight = [
          hX && hX.toUpperCase() !== "LOẠI" ? hX : "Trạng thái",
          hY && hY.toUpperCase() !== "NGÀY" ? hY : "Ngày xuất",
          hZ && hZ.toUpperCase() !== "LOẠI" ? hZ : "Loại xuất",
          "Bao lẻ xuất",
          "Tồn còn lại",
          "LotID"
        ];
        const hdrRng = sh.getRange(2, LSC5_COL_TRANG_THAI, 1, 6);
        if (hdrRng && typeof hdrRng.setValues === "function") {
          hdrRng.setValues([hdrRight]);
        } else {
          sh.getRange(2, LSC5_COL_LOT_ID).setValue("LotID");
        }
      } catch (eSetH) {
        try { sh.getRange(2, LSC5_COL_LOT_ID).setValue("LotID"); } catch (eSetL) {}
      }
    }

    // Đảm bảo cột AB (Tồn còn lại) được hiện và cột AC (LotID) được ẩn
    if (typeof sh.showColumns === "function") {
      const isABHidden = typeof sh.isColumnHiddenByUser === "function" ? sh.isColumnHiddenByUser(LSC5_COL_TON_CON_LAI) : false;
      if (isABHidden) {
        sh.showColumns(LSC5_COL_TON_CON_LAI);
      }
    }
    if (typeof sh.hideColumns === "function") {
      const isACHidden = typeof sh.isColumnHiddenByUser === "function" ? sh.isColumnHiddenByUser(LSC5_COL_LOT_ID) : false;
      if (!isACHidden) {
        sh.hideColumns(LSC5_COL_LOT_ID);
      }
    }
    return { migratedCols: needsColMigration };
  } catch (e) {
    return { migratedCols: false };
  }
}

function damBaoCotLotIdLSC5_(sh) {
  return damBaoCauTrucLSC5_(sh);
}

function caiDatConditionalFormatLSC5_(sh) {
  if (!sh) return 0;
  try {
    if (typeof sh.getConditionalFormatRules !== "function" ||
        typeof sh.setConditionalFormatRules !== "function" ||
        typeof SpreadsheetApp === "undefined" ||
        typeof SpreadsheetApp.newConditionalFormatRule !== "function") {
      return 0;
    }
    const existing = sh.getConditionalFormatRules() || [];
    let hasFullEP = false;
    let hasFullRight = false;
    let hasConRight = false;
    for (let i = 0; i < existing.length; i++) {
      const bc = existing[i].getBooleanCondition && existing[i].getBooleanCondition();
      if (!bc) continue;
      const vals = bc.getCriteriaValues ? bc.getCriteriaValues() : [];
      const formula = String(vals[0] || "").replace(/\s+/g, "").toUpperCase();
      const ranges = existing[i].getRanges ? existing[i].getRanges() : [];
      const firstCol = ranges[0] && ranges[0].getColumn ? ranges[0].getColumn() : 0;
      if (formula === '=$X3="ĐÃXUẤT"' && firstCol === 5) hasFullEP = true;
      if (formula === '=$X3="ĐÃXUẤT"' && firstCol === 24) hasFullRight = true;
      if (formula === '=$X3="CÒN"' && firstCol === 24) hasConRight = true;
    }

    const maxRows = Math.max((typeof sh.getMaxRows === "function" ? sh.getMaxRows() : 2000), 100);
    const numRows = maxRows - 2;
    const added = [];

    if (!hasFullEP) {
      added.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenFormulaSatisfied('=$X3="ĐÃ XUẤT"')
          .setBackground("#fef3c7")
          .setRanges([sh.getRange(3, 5, numRows, 12)])
          .build()
      );
    }
    if (!hasFullRight) {
      added.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenFormulaSatisfied('=$X3="ĐÃ XUẤT"')
          .setBackground("#dcfce7")
          .setFontColor("#166534")
          .setBold(true)
          .setRanges([sh.getRange(3, 24, numRows, 5)])
          .build()
      );
    }
    if (!hasConRight) {
      added.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenFormulaSatisfied('=$X3="CÒN"')
          .setBackground("#fef3c7")
          .setFontColor("#92400e")
          .setBold(true)
          .setRanges([sh.getRange(3, 24, numRows, 5)])
          .build()
      );
    }

    if (added.length > 0) {
      sh.setConditionalFormatRules(existing.concat(added));
    }
    return added.length;
  } catch (e) {
    return 0;
  }
}

function donGhiChuLotIdSangCotABNoLock_(sh) {
  if (!sh) return { success: false, message: "Không tìm thấy sheet LSC5", migrated: 0, cleared: 0 };
  damBaoCauTrucLSC5_(sh);
  const lastRow = sh.getLastRow();
  if (lastRow < 3) return { success: true, migrated: 0, cleared: 0 };

  const numRows = lastRow - 3 + 1;
  const colBRange = sh.getRange(3, 2, numRows, 1);
  const colLotRange = sh.getRange(3, LSC5_COL_LOT_ID, numRows, 1);
  const bNotes = typeof colBRange.getNotes === "function" ? colBRange.getNotes() : [];
  const lotVals = typeof colLotRange.getValues === "function" ? colLotRange.getValues() : [];
  while (lotVals.length < bNotes.length) lotVals.push([""]);

  let migrated = 0;
  let cleared = 0;
  let changedLot = false;
  let changedB = false;

  for (let i = 0; i < bNotes.length; i++) {
    const note = String((bNotes[i] && bNotes[i][0]) || "").trim();
    if (note.indexOf("lotId:") === 0) {
      const lid = note.slice(6).trim();
      if (!lotVals[i]) lotVals[i] = [""];
      const curLot = String(lotVals[i][0] || "").trim();
      if (lid && !curLot) {
        lotVals[i][0] = lid;
        changedLot = true;
        migrated++;
      }
      bNotes[i][0] = "";
      changedB = true;
      cleared++;
    }
  }

  if (changedLot && typeof colLotRange.setValues === "function") {
    if (typeof colLotRange.setNumberFormat === "function") colLotRange.setNumberFormat("@");
    colLotRange.setValues(lotVals);
  }
  if (changedB && typeof colBRange.setNotes === "function") {
    colBRange.setNotes(bNotes);
  }

  return { success: true, migrated: migrated, cleared: cleared };
}

function donGhiChuLotIdSangCotAB() {
  return withDocLockCX5_(function () {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName("LSC5");
    return donGhiChuLotIdSangCotABNoLock_(sh);
  }, false);
}

function nangCapCauTrucLSC5() {
  return withDocLockCX5_(function () {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName("LSC5");
    if (!sh) return { success: false, message: "Không tìm thấy sheet LSC5" };

    const colRes = damBaoCauTrucLSC5_(sh);
    const noteRes = donGhiChuLotIdSangCotABNoLock_(sh);
    const cfAdded = caiDatConditionalFormatLSC5_(sh);

    const lastRow = sh.getLastRow();
    if (lastRow < 3) {
      return {
        success: true,
        migratedCols: !!colRes.migratedCols,
        notesMigrated: noteRes.migrated || 0,
        palletIdsAssigned: 0,
        wConverted: 0,
        conMigrated: 0,
        bgCleared: 0,
        cfAdded: cfAdded
      };
    }

    const parsed = docChiTietKhoiLSC5ChoXuat_(sh);
    const blocks = parsed.blocks;
    const blockByRowCuoi = parsed.blockByRowCuoi;
    const numRows = lastRow - 3 + 1;

    // 1) Gán Mã Pallet (P<n>) vào cột A cho mọi khối chưa có mã
    const colAVals = sh.getRange(3, LSC5_COL_PALLET_ID, numRows, 1).getValues();
    const usedPids = {};
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].palletId) usedPids[blocks[i].palletId] = true;
    }
    let nextPidNum = timSoMaPalletMaxLSC5_(blocks, lastRow);
    let palletIdsAssigned = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.palletId) {
        let cand = "P" + b.rowCuoiCung;
        if (usedPids[cand]) {
          nextPidNum++;
          cand = "P" + nextPidNum;
        }
        usedPids[cand] = true;
        b.palletId = cand;
        const rIdx = b.rowDauTien - 3;
        if (rIdx >= 0 && rIdx < colAVals.length) {
          colAVals[rIdx][0] = cand;
          palletIdsAssigned++;
        }
      }
    }
    if (palletIdsAssigned > 0) {
      const aRng = sh.getRange(3, LSC5_COL_PALLET_ID, numRows, 1);
      if (typeof aRng.setNumberFormat === "function") aRng.setNumberFormat("@");
      aRng.setValues(colAVals);
    }

    // 2) Chuyển đổi các tham chiếu cột W hợp lệ (cùng MSP & V="X") từ số dòng sang Mã Pallet (P<n>)
    const colWVals = sh.getRange(3, LSC5_COL_W, numRows, 1).getValues();
    let wConverted = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.w || /^P\d+(,P\d+)*$/i.test(b.w)) continue;
      const validChildRows = giaiMaCotWLSC5_(b.w, b.rowCuoiCung, blockByRowCuoi, parsed.blockByPalletId, b);
      if (validChildRows.length > 0) {
        const pidList = [];
        for (let j = 0; j < validChildRows.length; j++) {
          const cb = blockByRowCuoi[validChildRows[j]];
          if (cb && cb.palletId && pidList.indexOf(cb.palletId) === -1) {
            pidList.push(cb.palletId);
          }
        }
        if (pidList.length > 0) {
          const rIdx = b.rowCuoiCung - 3;
          if (rIdx >= 0 && rIdx < colWVals.length) {
            colWVals[rIdx][0] = pidList.join(",");
            b.w = pidList.join(",");
            wConverted++;
          }
        }
      }
    }
    if (wConverted > 0) {
      const wRng = sh.getRange(3, LSC5_COL_W, numRows, 1);
      if (typeof wRng.setNumberFormat === "function") wRng.setNumberFormat("@");
      wRng.setValues(colWVals);
    }

    // 3) Với các dòng X="CÒN" còn lưu kiểu tô vàng cũ (chưa có cột AA): chép kg bao vàng sang cột AA + cập nhật AB
    let conMigrated = 0;
    const rowsToClearBg = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.trangThaiX === "CÒN" || b.trangThaiX === "CON") {
        if (!b.baoLeXuatAA && Array.isArray(b.exportedKgList) && b.exportedKgList.length > 0) {
          const rem = (b.allBagCells || []).filter(function (c) { return !c.daXuat; });
          const conBao = rem.length;
          const conKg = Math.round(rem.reduce(function (s, c) { return s + c.kg; }, 0) * 100) / 100;
          const aaText = b.exportedKgList.map(function (v) { return String(Math.round(v * 100) / 100); }).join(", ");
          const abText = conBao > 0 ? (conKg + "(" + conBao + ")") : "";
          const targetRng = sh.getRange(b.rowCuoiCung, LSC5_COL_BAO_LE_XUAT, 1, 2);
          if (typeof targetRng.setNumberFormat === "function") targetRng.setNumberFormat("@");
          targetRng.setValues([[aaText, abText]]);
          conMigrated++;
          for (let r = b.rowDauTien; r <= b.rowCuoiCung; r++) rowsToClearBg.push(r);
          if (Array.isArray(b.allBagCells)) {
            b.allBagCells.forEach(function (c) {
              if (c && c.row >= 3) rowsToClearBg.push(c.row);
            });
          }
        }
      } else if (b.trangThaiX === "ĐÃ XUẤT" || b.trangThaiX === "DA XUAT") {
        for (let r = b.rowDauTien; r <= b.rowCuoiCung; r++) rowsToClearBg.push(r);
        if (Array.isArray(b.allBagCells)) {
          b.allBagCells.forEach(function (c) {
            if (c && c.row >= 3) rowsToClearBg.push(c.row);
          });
        }
      }
    }

    // Xóa màu nền cứng #fde68a trên E:P của các dòng đã được Conditional Formatting thay thế
    let bgCleared = 0;
    if (rowsToClearBg.length > 0) {
      try {
        const uniqueRows = Array.from(new Set(rowsToClearBg));
        const rangesToClear = uniqueRows.map(function (r) { return "E" + r + ":P" + r; });
        if (typeof sh.getRangeList === "function") {
          sh.getRangeList(rangesToClear).setBackground(null);
          bgCleared = uniqueRows.length;
        }
      } catch (eClr) {}
    }

    return {
      success: true,
      migratedCols: !!colRes.migratedCols,
      notesMigrated: noteRes.migrated || 0,
      palletIdsAssigned: palletIdsAssigned,
      wConverted: wConverted,
      conMigrated: conMigrated,
      bgCleared: bgCleared,
      cfAdded: cfAdded
    };
  }, false);
}

function ghiGhepCX5(payload, hasOuterLock) {
  return withDocLockCX5_(function () {
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let sh = ss.getSheetByName("LSC5");
      if (!sh) sh = ss.insertSheet("LSC5");

      const sessionEntries = (payload && payload.sessionEntries) ? payload.sessionEntries : [];
      const groups = (payload && payload.groups) ? payload.groups : [];

      if (sessionEntries.length === 0 && groups.length === 0) {
        return { success: true, message: "Không có dữ liệu cần đồng bộ" };
      }

      // Đảm bảo cấu trúc 29 cột (A: Mã Pallet, AA: Bao lẻ xuất, AB: Tồn còn lại, AC: LotID ẩn)
      damBaoCauTrucLSC5_(sh);

      // BƯỚC 1: Đọc blocks hiện có từ LSC5 ĐÚNG 1 LẦN DUY NHẤT + tự dọn Note cũ ở cột B nếu còn
      const blocks = docCacKhoiLSC5_({ checkExportBg: groups.length > 0 });
      const existingCounts = {};
      const lotIdToRowMap = {};
      const lotIdToPalletIdMap = {};
      const existingLotIds = {};
      const usedPalletIds = {};
      blocks.forEach(function (b) {
        const key = b.ngay + "|" + b.msp + "|" + b.bao + "|" + Math.round(b.kg * 100) / 100;
        existingCounts[key] = (existingCounts[key] || 0) + 1;
        if (b.lotId) {
          lotIdToRowMap[b.lotId] = b.rowCuoiCung;
          existingLotIds[b.lotId] = true;
          if (b.palletId) lotIdToPalletIdMap[b.lotId] = b.palletId;
        }
        if (b.palletId) usedPalletIds[b.palletId] = true;
      });

      const lastRowBefore = sh.getLastRow();
      if (lastRowBefore >= 3) {
        const numRowsBefore = lastRowBefore - 3 + 1;
        // Đọc thêm cột AC để chắc chắn bắt được cả các lotId nằm trên dòng không có MSP/QC
        try {
          const acVals = sh.getRange(3, LSC5_COL_LOT_ID, numRowsBefore, 1).getValues();
          for (let n = 0; n < acVals.length; n++) {
            const lid = String((acVals[n] && acVals[n][0]) || "").trim();
            if (lid) existingLotIds[lid] = true;
          }
        } catch (eCol) {}
        // Tương thích ngược & tự động dọn ghi chú lotId cũ ở cột B sang cột ẩn AC
        try {
          const colBRange = sh.getRange(3, 2, numRowsBefore, 1);
          const bNotes = typeof colBRange.getNotes === "function" ? colBRange.getNotes() : [];
          let hasLegacyLotNote = false;
          for (let n = 0; n < bNotes.length; n++) {
            const note = String((bNotes[n] && bNotes[n][0]) || "").trim();
            if (note.indexOf("lotId:") === 0) {
              const lid = note.slice(6).trim();
              if (lid) existingLotIds[lid] = true;
              hasLegacyLotNote = true;
            }
          }
          if (hasLegacyLotNote) {
            donGhiChuLotIdSangCotABNoLock_(sh);
          }
        } catch (eNote) {}
      }

      // Bộ sinh Mã Pallet tuần tự không bao giờ trùng (chỉ lấy mốc lastRowBefore nếu còn khối cũ chưa có Mã Pallet)
      const hasUnassignedBlock = blocks.some(function (b) { return !b.palletId; });
      let nextPalletNum = timSoMaPalletMaxLSC5_(blocks, hasUnassignedBlock ? lastRowBefore : 0);
      function capMaPalletMoi_() {
        let pid;
        do {
          nextPalletNum++;
          pid = "P" + nextPalletNum;
        } while (usedPalletIds[pid]);
        usedPalletIds[pid] = true;
        return pid;
      }

      // BƯỚC 2: Gom TẤT CẢ các lot mới của mọi sessionEntries vào 1 matrix duy nhất (CHƯA ghi xuống Sheet để kiểm tra tính hợp lệ trước)
      const bigMatrix = [];
      const palletIdColValues = [];
      const lotIdColValues = [];
      let hasAnyLotId = false;
      let currentRow = Math.max(lastRowBefore + 1, 3);
      const startRowGhi = currentRow;

      sessionEntries.forEach(function (se) {
        if (!se.lots) return;
        se.lots.forEach(function (lot) {
          const kgList = lot.kgList || [];
          if (kgList.length === 0) return;
          const lotBao = kgList.length;
          let lotKg = 0;
          kgList.forEach(function (v) { lotKg += (Number(v) || 0); });
          lotKg = Math.round(lotKg * 100) / 100;

          // Chống trùng chính xác theo lotId lưu trên cột ẩn AC
          const cleanLotId = lot.lotId ? String(lot.lotId).trim() : "";
          if (cleanLotId) {
            if (existingLotIds[cleanLotId]) return;
            existingLotIds[cleanLotId] = true;
          } else {
            const checkKey = se.dateStr + "|" + se.msp + "|" + lotBao + "|" + lotKg;
            if (existingCounts[checkKey] > 0) {
              existingCounts[checkKey]--;
              return;
            }
          }

          const newPalletId = capMaPalletMoi_();
          const dongDauLot = currentRow;
          let dongCuoiLot = currentRow;
          const numChunks = Math.ceil(kgList.length / 12);
          let idx = 0;
          let chunkIdx = 0;
          let isFirst = true;

          while (idx < kgList.length) {
            chunkIdx++;
            const isLastChunk = (chunkIdx === numChunks);
            const chunk = kgList.slice(idx, idx + 12);

            // Hàng 20 cột (Cột 2 đến 21 trong Sheet LSC5)
            const rowData = new Array(20).fill("");
            const isFirstRowOfLot = isFirst;
            if (isFirst) {
              rowData[0] = se.dateStr;
              rowData[1] = se.msp;
              rowData[2] = se.ten;
              isFirst = false;
            }
            for (let i = 0; i < 12; i++) {
              rowData[3 + i] = (chunk[i] !== undefined && chunk[i] !== null && chunk[i] !== "") ? chunk[i] : "";
            }
            if (isLastChunk) {
              rowData[16] = lotKg;         // Cột 18: Tổng KG
              rowData[18] = lotBao;        // Cột 20: Số bao
              rowData[19] = lotKg;         // Cột 21: Tổng KG hiệu lực
            }
            bigMatrix.push(rowData);
            palletIdColValues.push([isFirstRowOfLot ? newPalletId : ""]);
            lotIdColValues.push([isFirstRowOfLot ? cleanLotId : ""]);
            if (isFirstRowOfLot && cleanLotId) hasAnyLotId = true;
            dongCuoiLot = currentRow;
            idx += 12;
            currentRow++;
          }

          if (cleanLotId) {
            lotIdToRowMap[cleanLotId] = dongCuoiLot;
            lotIdToPalletIdMap[cleanLotId] = newPalletId;
          }

          // Tạo block trực tiếp trong RAM - KHÔNG CẦN ĐỌC LẠI SHEET LẦN 2
          blocks.push({
            palletId: newPalletId,
            msp: String(se.msp || "").trim(),
            ten: String(se.ten || "").trim(),
            ngay: String(se.dateStr || "").trim(),
            bao: lotBao,
            kg: lotKg,
            baoGhep: null,
            kgGhep: null,
            baoHieuLuc: lotBao,
            kgHieuLuc: lotKg,
            daAn: false,
            vRaw: "",
            daXuatHet: false,
            daXuatMotPhan: false,
            baoLeXuatAA: "",
            lotId: cleanLotId,
            w: "",
            rowDauTien: dongDauLot,
            rowCuoiCung: dongCuoiLot,
            daGhep: false
          });
        });
      });

      // KIỂM TRA HỢP LỆ BƯỚC GHÉP TRƯỚC KHI GHI XUỐNG SHEET
      const blockByRowCuoi = {};
      const blockByPalletId = {};
      blocks.forEach(function (b) {
        blockByRowCuoi[b.rowCuoiCung] = b;
        if (b.palletId) blockByPalletId[b.palletId] = b;
      });

      if (groups.length > 0) {
        for (let gi = 0; gi < groups.length; gi++) {
          const g = groups[gi];
          if (g.lotIdNeo && lotIdToRowMap[g.lotIdNeo]) {
            g.rowNeo = lotIdToRowMap[g.lotIdNeo];
          }
          if (!g.rowNeo && g.palletIdNeo && blockByPalletId[chuanHoaMaPalletLSC5_(g.palletIdNeo)]) {
            g.rowNeo = blockByPalletId[chuanHoaMaPalletLSC5_(g.palletIdNeo)].rowCuoiCung;
          }
          if (!g.rowNeo && g.key) {
            const parts = g.key.split("|");
            const msp = parts[0], ten = parts[1];
            const match = blocks.slice().reverse().find(function (b) {
              return b.msp === msp && b.ten === ten && (payload.dateStr ? b.ngay === payload.dateStr : true) && b.baoHieuLuc > 0 && (!g.baoNeo || b.baoHieuLuc === g.baoNeo) && (!g.kgNeo || Math.abs(b.kgHieuLuc - g.kgNeo) < 0.2);
            });
            if (match) g.rowNeo = match.rowCuoiCung;
          }
          if (Array.isArray(g.cuList) && g.cuList.length > 0 && (!g.rowNeo || !blockByRowCuoi[g.rowNeo])) {
            return { success: false, message: "Không tìm thấy dòng pallet hôm nay để ghép (" + (g.key || "") + ")" };
          }
        }

        const rowsCu = [];
        groups.forEach(function (g) {
          (g.cuList || []).forEach(function (item) {
            const itemPid = chuanHoaMaPalletLSC5_(item && item.palletId);
            if (itemPid && blockByPalletId[itemPid]) {
              item.row = blockByPalletId[itemPid].rowCuoiCung;
            }
            rowsCu.push(Number(item.row));
          });
        });
        if (new Set(rowsCu).size !== rowsCu.length) {
          return { success: false, message: "Một số dư đang được chọn ở nhiều khối" };
        }

        for (let i = 0; i < rowsCu.length; i++) {
          const blk = blockByRowCuoi[rowsCu[i]];
          if (!blk || blk.daAn) {
            return { success: false, message: "Một số dư đã được ghép hoặc đã hủy" };
          }
          if (blk.daXuatHet || blk.daXuatMotPhan) {
            return { success: false, message: "Một số dư ngày cũ (dòng " + rowsCu[i] + ") đã được xuất kho — vui lòng tải lại danh sách" };
          }
        }
      }

      // TỐI ƯU TUYỆT ĐỐI: Ghi toàn bộ dữ liệu phiên hôm nay (A: Mã Pallet, B:U dữ liệu, AC: LotID ẩn) theo batch
      if (bigMatrix.length > 0) {
        const pidRange = sh.getRange(startRowGhi, LSC5_COL_PALLET_ID, palletIdColValues.length, 1);
        if (typeof pidRange.setNumberFormat === "function") pidRange.setNumberFormat("@");
        pidRange.setValues(palletIdColValues);

        sh.getRange(startRowGhi, 2, bigMatrix.length, 20).setValues(bigMatrix);
        xoaMauNenDongMoiLSC5_(sh, startRowGhi, bigMatrix.length);

        if (hasAnyLotId) {
          const lotRange = sh.getRange(startRowGhi, LSC5_COL_LOT_ID, lotIdColValues.length, 1);
          if (typeof lotRange.setNumberFormat === "function") lotRange.setNumberFormat("@");
          lotRange.setValues(lotIdColValues);
        }
      }

      if (groups.length === 0) {
        return {
          success: true,
          message: "Đã ghi dữ liệu phiên vào Sheet LSC5 thành công",
          lotIdToRowMap: lotIdToRowMap,
          lotIdToPalletIdMap: lotIdToPalletIdMap
        };
      }

      // Đảm bảo khối cũ/neo tham gia ghép luôn có Mã Pallet ở cột A để cột W lưu theo Mã Pallet cố định (bất biến khi thêm/xóa dòng)
      function damBaoMaPalletChoKhoi_(blk) {
        if (!blk) return "";
        if (blk.palletId) return blk.palletId;
        let cand = "P" + blk.rowCuoiCung;
        if (usedPalletIds[cand]) {
          cand = capMaPalletMoi_();
        } else {
          usedPalletIds[cand] = true;
        }
        blk.palletId = cand;
        blockByPalletId[cand] = blk;
        const cellA = sh.getRange(blk.rowDauTien, LSC5_COL_PALLET_ID);
        if (typeof cellA.setNumberFormat === "function") cellA.setNumberFormat("@");
        cellA.setValue(cand);
        return cand;
      }

      // BƯỚC 3: Ghép pallet — ghi danh sách Mã Pallet cố định vào cột W
      const xRowsList = [];
      groups.forEach(function (g) {
        if (!g.rowNeo) return;
        const blkNeo = blockByRowCuoi[g.rowNeo];
        damBaoMaPalletChoKhoi_(blkNeo);

        const existingChildRows = layTatCaDongGhepLSC5_(blkNeo, blockByRowCuoi, blockByPalletId);
        const wPids = new Set();
        existingChildRows.forEach(function (r) {
          const bEx = blockByRowCuoi[r];
          if (bEx) wPids.add(damBaoMaPalletChoKhoi_(bEx));
        });

        (g.cuList || []).forEach(function (item) {
          const blkCu = blockByRowCuoi[item.row];
          if (blkCu) {
            wPids.add(damBaoMaPalletChoKhoi_(blkCu));
            if (blkCu.w) {
              layTatCaDongGhepLSC5_(blkCu, blockByRowCuoi, blockByPalletId).forEach(function (r) {
                const subBlk = blockByRowCuoi[r];
                if (subBlk) wPids.add(damBaoMaPalletChoKhoi_(subBlk));
              });
            }
          }
        });

        const vCell = (blkNeo && blkNeo.vRaw) ? blkNeo.vRaw : ((blkNeo && blkNeo.daAn) ? "X" : "");
        const wCell = (wPids.size > 0) ? Array.from(wPids).join(",") : (blkNeo ? blkNeo.w : "");

        if (blkNeo) {
          blkNeo.baoHieuLuc = g.tongBao;
          blkNeo.kgHieuLuc = g.tongKg;
          blkNeo.w = wCell;
        }

        // Ép cột W (23) về Plain Text "@" trước khi ghi
        sh.getRange(g.rowNeo, 23).setNumberFormat("@");
        // Ghi cột 20..23 (T, U, V, W) cho dòng neo trong 1 lần gọi
        sh.getRange(g.rowNeo, 20, 1, 4).setValues([[
          g.tongBao,
          Math.round(g.tongKg * 100) / 100,
          vCell,
          wCell
        ]]);

        (g.cuList || []).forEach(function (item) {
          xRowsList.push("V" + item.row);
          const blkCu = blockByRowCuoi[item.row];
          if (blkCu) {
            blkCu.daAn = true;
            blkCu.vRaw = "X";
          }
        });
      });

      // Đánh dấu X hàng loạt trong 1 lần gọi API duy nhất
      const uniqueXRows = Array.from(new Set(xRowsList));
      if (uniqueXRows.length > 0) {
        sh.getRangeList(uniqueXRows).setValue("X");
      }

      return {
        success: true,
        message: "Đã đồng bộ LSC5 thành công",
        lotIdToRowMap: lotIdToRowMap,
        lotIdToPalletIdMap: lotIdToPalletIdMap
      };
    } catch (err) {
      return { success: false, message: "Lỗi: " + err.message };
    }
  }, hasOuterLock);
}

function layChiTietNguonGocCX5(payload) {
  try {
    const row = Number(payload && payload.row);
    const reqPid = chuanHoaMaPalletLSC5_(payload && payload.palletId);
    if ((!Number.isInteger(row) || row < 3) && !reqPid) return { error: "Dòng không hợp lệ" };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetLSC5 = ss.getSheetByName("LSC5");
    if (!sheetLSC5) return { error: "Không tìm thấy sheet LSC5" };
    const tz = layMuiGioBangLSC5_(ss);

    const allBlocks = docCacKhoiLSC5_();
    const byRow = {};
    const byPid = {};
    allBlocks.forEach(function (b) {
      byRow[b.rowCuoiCung] = b;
      if (b.palletId) byPid[b.palletId] = b;
    });

    let parentBlk = (reqPid && byPid[reqPid]) ? byPid[reqPid] : byRow[row];
    let targetRow = parentBlk ? parentBlk.rowCuoiCung : row;
    if (!Number.isInteger(targetRow) || targetRow < 3) return { error: "Dòng không hợp lệ" };

    let dsPhu = [];
    if (parentBlk && parentBlk.w) {
      dsPhu = layTatCaDongGhepLSC5_(parentBlk, byRow, byPid);
    } else if (!parentBlk) {
      const rawW = sheetLSC5.getRange(targetRow, 23).getValue();
      if (rawW !== "" && rawW !== null) {
        dsPhu = layTatCaDongGhepLSC5_({ rowCuoiCung: targetRow, w: String(rawW).trim() }, byRow, byPid);
      }
    }
    const dsDong = [targetRow].concat(dsPhu);

    // TỐI ƯU HÓA: Đọc toàn bộ vùng dữ liệu các dòng nguồn gốc trong 1 lần duy nhất
    let minRow = Math.min.apply(null, dsDong) - 20;
    if (minRow < 3) minRow = 3;
    const maxRow = Math.max.apply(null, dsDong);
    const numRows = maxRow - minRow + 1;
    const rangeData = sheetLSC5.getRange(minRow, 2, numRows, 15).getValues();

    const nguon = dsDong.map(function (r) {
      const idx = r - minRow;
      if (idx < 0 || idx >= rangeData.length) return { row: r, ngay: "", kgList: [] };

      let startIdx = idx;
      while (startIdx > 0 && (rangeData[startIdx][0] === "" || rangeData[startIdx][0] === null)) {
        startIdx--;
      }

      const ngay = chuanHoaNgayLSC5_(rangeData[startIdx][0], tz);
      const kgList = [];
      for (let k = startIdx; k <= idx; k++) {
        const cells = rangeData[k].slice(3, 15);
        cells.forEach(function (v) {
          if (v !== "" && v !== null) kgList.push(Number(v) || 0);
        });
      }

      return { row: r, ngay: ngay, kgList: kgList };
    });

    return { nguon: nguon };
  } catch (err) {
    return { error: err.message };
  }
}

function xoaUngVienGhepCX5(payload, hasOuterLock) {
  return withDocLockCX5_(function () {
    try {
      const row = Number(payload && payload.row);
      if (!Number.isInteger(row) || row < 3) return { success: false, message: "Dòng dữ liệu không hợp lệ" };
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("LSC5");
      if (!sh) return { success: false, message: "Không tìm thấy sheet LSC5" };
      // Ghi "AN" (ẩn khỏi danh sách Ghép ngày cũ) thay vì "X" để không nhầm với dòng đã bị ghép và không ẩn mất khi Xuất
      sh.getRange(row, 22).setValue("AN");
      return { success: true };
    } catch (err) {
      return { success: false, message: "Lỗi: " + err.message };
    }
  }, hasOuterLock);
}

function formatNgayNganLSC5_(dStr) {
  const s = String(dStr == null ? "" : dStr).trim().split(/[\sT]/)[0];
  if (!s) return "";
  let p = s.split("-");
  if (p.length === 3) {
    if (p[0].length === 4) return p[2].padStart(2, "0") + "/" + p[1].padStart(2, "0");
    return p[0].padStart(2, "0") + "/" + p[1].padStart(2, "0");
  }
  p = s.split("/");
  if (p.length >= 2) {
    if (p.length >= 3 && p[0].length === 4) return p[2].padStart(2, "0") + "/" + p[1].padStart(2, "0");
    return p[0].padStart(2, "0") + "/" + p[1].padStart(2, "0");
  }
  return s;
}

function formatNgayDayDuLSC5_(dVal) {
  if (!dVal) {
    return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
  }
  if (dVal instanceof Date) {
    return Utilities.formatDate(dVal, Session.getScriptTimeZone(), "dd/MM/yyyy");
  }
  const s = String(dVal).trim();
  const p = s.split("-");
  if (p.length === 3 && p[0].length === 4) {
    return p[2].padStart(2, "0") + "/" + p[1].padStart(2, "0") + "/" + p[0];
  }
  return s;
}

function docChiTietKhoiLSC5ChoXuat_(sh) {
  const blocks = [];
  if (!sh) return { blocks: blocks, blockByRowCuoi: {}, blockByPalletId: {}, mergedChildRows: {} };

  const lastRow = sh.getLastRow();
  if (lastRow < 3) return { blocks: blocks, blockByRowCuoi: {}, blockByPalletId: {}, mergedChildRows: {} };

  const tz = layMuiGioBangLSC5_(sh.getParent ? sh.getParent() : null);
  const maxCols = (typeof sh.getMaxColumns === "function") ? sh.getMaxColumns() : LSC5_COL_LOT_ID;
  const readCols = Math.min(Math.max(maxCols || LSC5_COL_LOT_ID, 27), LSC5_COL_LOT_ID);
  // Đọc 1 lần duy nhất từ hàng 2 (tiêu đề) đến dòng cuối, cột A..AC
  const allRows = sh.getRange(2, 1, lastRow - 1, readCols).getValues();
  const headerRow = allRows[0] || [];
  const isLegacy28 = laLayoutCu28CotLSC5_(headerRow, readCols);
  const data = allRows.slice(1);
  const numRows = data.length;

  // Chỉ đọc nền E:P khi tồn tại dòng X="CÒN" cũ chưa có danh sách cột AA (0 RPC màu nền trên sheet mới!)
  let bgs = null;
  let needBgFallback = isLegacy28;
  if (!needBgFallback) {
    for (let i = 0; i < data.length; i++) {
      const xVal = String((data[i] && data[i][23]) || "").trim().toUpperCase();
      const aaVal = String((data[i] && data[i][26]) || "").trim();
      if ((xVal === "CÒN" || xVal === "CON") && !aaVal) {
        needBgFallback = true;
        break;
      }
    }
  }
  if (needBgFallback) {
    try {
      const bgRng = sh.getRange(3, 5, numRows, 12);
      if (bgRng && typeof bgRng.getBackgrounds === "function") {
        bgs = bgRng.getBackgrounds();
      }
    } catch (eBg) { bgs = null; }
  }

  let cur = null;
  let curNgay = "";

  function dongLai() {
    if (cur) {
      cur.baoHieuLuc = cur.baoGhep != null ? cur.baoGhep : cur.bao;
      cur.kgHieuLuc = cur.kgGhep != null ? cur.kgGhep : cur.kg;
      blocks.push(cur);
    }
    cur = null;
  }

  for (let i = 0; i < data.length; i++) {
    const r = data[i] || [];
    const rowBg = (bgs && bgs[i]) ? bgs[i] : null;
    const rowNum = 3 + i;
    const rowPalletId = chuanHoaMaPalletLSC5_(r[0]);
    let ngayRaw = r[1];
    const msp = r[2];
    const qc = r[3];

    if (ngayRaw !== "" && ngayRaw !== null && ngayRaw !== undefined) {
      curNgay = ngayRaw;
    } else if ((msp !== "" && msp !== null && msp !== undefined) || (qc !== "" && qc !== null && qc !== undefined)) {
      ngayRaw = curNgay;
    }

    const ngayChuan = chuanHoaNgayLSC5_(ngayRaw || curNgay, tz);
    const ngayNgan = formatNgayNganLSC5_(ngayChuan);

    const rowBagCells = [];
    for (let cIdx = 0; cIdx < 12; cIdx++) {
      const v = r[4 + cIdx];
      if (v !== "" && v !== null && v !== undefined) {
        const kgVal = Math.round((Number(v) || 0) * 100) / 100;
        if (kgVal > 0) {
          rowBagCells.push({
            row: rowNum,
            col: 5 + cIdx,
            kg: kgVal,
            daXuat: false,
            legacyYellow: !!(rowBg && isCellToMauXuatLSC5_(rowBg[cIdx])),
            ngay: ngayChuan,
            ngayNgan: ngayNgan
          });
        }
      }
    }

    const soBaoDong = rowBagCells.length;
    const tongCell = r[17];
    const baoGhepCell = r[19];
    const kgGhepCell = r[20];
    const anCell = r[21];
    const wCell = r[22];
    const xCell = r[23];
    const yCell = r[24];
    const zCell = r[25];
    const aaCell = isLegacy28 ? "" : r[26];
    const tonCell = isLegacy28 ? r[26] : r[27];

    if ((msp !== "" && msp !== null && msp !== undefined) || (qc !== "" && qc !== null && qc !== undefined)) {
      dongLai();
      cur = {
        palletId: rowPalletId,
        msp: String(msp == null ? "" : msp).trim(),
        ten: String(qc == null ? "" : qc).trim(),
        ngay: ngayChuan,
        ngayNgan: ngayNgan,
        bao: soBaoDong,
        kg: 0,
        baoGhep: null,
        kgGhep: null,
        daAn: false,
        vRaw: "",
        w: "",
        trangThaiX: "",
        ngayXuatY: "",
        loaiXuatZ: "",
        baoLeXuatAA: "",
        tonAB: "",
        exportedKgList: [],
        rowDauTien: rowNum,
        rowCuoiCung: rowNum,
        ownBagCells: rowBagCells.slice()
      };
    } else if (cur) {
      cur.bao += soBaoDong;
      if (!cur.palletId && rowPalletId) cur.palletId = rowPalletId;
      for (let bIdx = 0; bIdx < rowBagCells.length; bIdx++) {
        cur.ownBagCells.push(rowBagCells[bIdx]);
      }
    }

    if (cur) {
      if (tongCell !== "" && tongCell !== null && tongCell !== undefined) {
        cur.kg = Number(tongCell) || 0;
        cur.rowCuoiCung = rowNum;
      }
      if (baoGhepCell !== "" && baoGhepCell !== null && baoGhepCell !== undefined) cur.baoGhep = Number(baoGhepCell) || 0;
      if (kgGhepCell !== "" && kgGhepCell !== null && kgGhepCell !== undefined) cur.kgGhep = Number(kgGhepCell) || 0;
      const vUpper = String(anCell == null ? "" : anCell).trim().toUpperCase();
      if (vUpper) cur.vRaw = vUpper;
      if (isDaAnGhepLSC5_(vUpper)) cur.daAn = true;
      if (wCell !== "" && wCell !== null && wCell !== undefined) cur.w = String(wCell).trim();
      if (xCell !== "" && xCell !== null && xCell !== undefined) cur.trangThaiX = String(xCell).trim().toUpperCase();
      if (yCell !== "" && yCell !== null && yCell !== undefined) cur.ngayXuatY = chuanHoaNgayLSC5_(yCell, tz);
      if (zCell !== "" && zCell !== null && zCell !== undefined) cur.loaiXuatZ = String(zCell).trim();
      if (aaCell !== "" && aaCell !== null && aaCell !== undefined) cur.baoLeXuatAA = String(aaCell).trim();
      if (tonCell !== "" && tonCell !== null && tonCell !== undefined) cur.tonAB = String(tonCell).trim();
    }
  }
  dongLai();

  const blockByRowCuoi = {};
  const blockByPalletId = {};
  blocks.forEach(function (b) {
    blockByRowCuoi[b.rowCuoiCung] = b;
    if (b.palletId) blockByPalletId[b.palletId] = b;
  });

  const mergedChildRows = {};
  // Liên kết toàn bộ bao lẻ (kể cả dòng con đã ghép trong cột W) + áp dụng cột AA (Bao lẻ xuất)
  blocks.forEach(function (b) {
    const allCells = b.ownBagCells.map(function (c) { return Object.assign({}, c); });
    if (b.w) {
      const dsCu = layTatCaDongGhepLSC5_(b, blockByRowCuoi, blockByPalletId);
      dsCu.forEach(function (rCu) {
        mergedChildRows[rCu] = true;
        const blkCu = blockByRowCuoi[rCu];
        if (blkCu && blkCu.ownBagCells) {
          blkCu.ownBagCells.forEach(function (cell) {
            allCells.push(Object.assign({}, cell));
          });
        }
      });
    }

    const exportedFromAA = parseBaoLeXuatLSC5_(b.baoLeXuatAA);
    if (exportedFromAA.length > 0) {
      apDungBaoLeXuatLenKhoiLSC5_(allCells, exportedFromAA);
      b.exportedKgList = exportedFromAA.slice();
    } else if (b.trangThaiX === "CÒN" || b.trangThaiX === "CON") {
      // Dự phòng tương thích ngược: dòng CÒN cũ tô vàng tay trước khi nâng cấp cột AA
      const legacyExported = [];
      for (let ci = 0; ci < allCells.length; ci++) {
        if (allCells[ci].legacyYellow) {
          allCells[ci].daXuat = true;
          legacyExported.push(allCells[ci].kg);
        }
      }
      b.exportedKgList = legacyExported;
    } else {
      b.exportedKgList = [];
    }

    b.allBagCells = allCells;
  });

  return {
    blocks: blocks,
    blockByRowCuoi: blockByRowCuoi,
    blockByPalletId: blockByPalletId,
    mergedChildRows: mergedChildRows
  };
}

function layTonChuaXuatLSC5(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName("LSC5");
    if (!sh) return { success: true, itemsByMsp: {} };

    const targetMsp = (payload && payload.msp) ? String(payload.msp).trim() : "";
    const parsed = docChiTietKhoiLSC5ChoXuat_(sh);
    const blocks = parsed.blocks;
    const mergedChildRows = parsed.mergedChildRows || {};
    const itemsByMsp = {};

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const itemKey = b.msp || b.ten;
      if (!itemKey) continue;
      if (targetMsp && b.msp !== targetMsp && b.ten !== targetMsp) continue;
      // Chỉ bỏ qua dòng đã THỰC SỰ bị ghép vào pallet khác (có trong cột W hợp lệ của dòng khác) hoặc đã xuất hết (X = ĐÃ XUẤT)
      if (mergedChildRows[b.rowCuoiCung]) continue;
      if (b.trangThaiX === "ĐÃ XUẤT" || b.trangThaiX === "DA XUAT") continue;

      const allCells = b.allBagCells || [];
      const unexportedBags = allCells.filter(function (c) { return !c.daXuat; });

      let conBao = 0;
      let conKg = 0;

      if (allCells.length > 0) {
        if (unexportedBags.length === 0) continue; // Toàn bộ bao đã ghi trong cột AA
        if (unexportedBags.length === allCells.length && !b.baoLeXuatAA && b.trangThaiX !== "CÒN" && b.baoHieuLuc > 0 && b.kgHieuLuc > 0) {
          conBao = b.baoHieuLuc;
          conKg = Math.round(b.kgHieuLuc * 100) / 100;
        } else {
          conBao = unexportedBags.length;
          conKg = Math.round(unexportedBags.reduce(function (s, c) { return s + c.kg; }, 0) * 100) / 100;
        }
      } else {
        if (b.baoHieuLuc <= 0 || b.kgHieuLuc <= 0) continue;
        conBao = b.baoHieuLuc;
        conKg = Math.round(b.kgHieuLuc * 100) / 100;
      }

      if (conBao <= 0 || conKg <= 0) continue;

      if (!itemsByMsp[itemKey]) itemsByMsp[itemKey] = [];
      itemsByMsp[itemKey].push({
        row: b.rowCuoiCung,
        palletId: b.palletId || "",
        msp: b.msp || b.ten,
        ten: b.ten,
        ngay: b.ngay,
        ngayNgan: b.ngayNgan,
        bao: conBao,
        kg: conKg,
        trangThai: b.trangThaiX || "",
        bags: unexportedBags.map(function (c) {
          return {
            row: c.row,
            col: c.col,
            kg: c.kg,
            ngayNgan: c.ngayNgan || b.ngayNgan
          };
        })
      });
    }

    // Sắp xếp mới nhất lên trên cho từng quy cách (ngày giảm dần -> số dòng giảm dần)
    Object.keys(itemsByMsp).forEach(function (k) {
      itemsByMsp[k].sort(function (a, b) {
        const da = parseNgayLSC5ToNum_(a.ngay);
        const db = parseNgayLSC5ToNum_(b.ngay);
        if (db !== da) return db - da;
        return (Number(b.row) || 0) - (Number(a.row) || 0);
      });
    });

    return { success: true, itemsByMsp: itemsByMsp };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

function danhDauXuatLSC5NoLock_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName("LSC5");
  if (!sh) return { success: false, message: "Không tìm thấy sheet LSC5" };

  const marks = (payload && payload.marks) ? payload.marks : [];
  if (!Array.isArray(marks) || marks.length === 0) {
    return { success: true, count: 0 };
  }

  // Đảm bảo sheet có đủ 29 cột (A..AC) trước khi ghi vùng đối chiếu X..AB
  damBaoCauTrucLSC5_(sh);

  const defaultNgay = formatNgayDayDuLSC5_(payload && payload.dateStr);
  const defaultLoai = String((payload && payload.loaiText) || "Đã xuất").trim();

  const parsed = docChiTietKhoiLSC5ChoXuat_(sh);
  const blockByRowCuoi = parsed.blockByRowCuoi;
  const blockByPalletId = parsed.blockByPalletId || {};

  const affectedLotRows = {};
  let updatedCount = 0;
  let alreadyExportedCount = 0;
  let skippedCount = 0;
  const errors = [];

  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    if (!m) continue;
    const mNgay = m.ngayXuat ? formatNgayDayDuLSC5_(m.ngayXuat) : defaultNgay;
    const mLoai = String(m.loaiText || defaultLoai).trim();
    const reqMsp = String(m.msp || "").trim();
    const reqPid = chuanHoaMaPalletLSC5_(m.palletId);

    // Ưu tiên định vị bằng Mã Pallet cố định (không sai kể cả khi vừa chèn/xóa dòng!), fallback về số dòng
    let blk = null;
    if (reqPid && blockByPalletId[reqPid]) {
      blk = blockByPalletId[reqPid];
    }
    if (!blk) {
      const rawRow = Number(m.type === "BAG" ? (m.lotRow || m.row) : (m.row || m.lotRow));
      if (!Number.isInteger(rawRow) || rawRow < 3) {
        skippedCount++;
        errors.push("Dòng LSC5 không hợp lệ: " + rawRow);
        continue;
      }
      blk = blockByRowCuoi[rawRow];
      if (!blk) {
        skippedCount++;
        errors.push("Không tìm thấy pallet dòng " + rawRow + " trên LSC5");
        continue;
      }
    }

    const targetLotRow = blk.rowCuoiCung;
    if (reqMsp && blk.msp && blk.msp !== reqMsp) {
      skippedCount++;
      errors.push("Dòng " + targetLotRow + " lệch MSP (Sheet: " + blk.msp + ", yêu cầu: " + reqMsp + ")");
      continue;
    }
    if (blk.trangThaiX === "ĐÃ XUẤT" || blk.trangThaiX === "DA XUAT") {
      alreadyExportedCount++;
      continue;
    }

    if (m.type === "BAG") {
      const bagRow = Number(m.bagRow || m.row);
      const bagCol = Number(m.bagCol || m.col);
      const reqKg = Number(m.kg) || 0;

      let targetCell = null;
      if (blk.allBagCells) {
        targetCell = blk.allBagCells.find(function (c) {
          return c.row === bagRow && c.col === bagCol;
        });
        // Nếu dòng bị dịch chuyển sau khi tải tồn -> tự khớp theo đúng số kg chưa xuất của pallet đó
        if (!targetCell && reqKg > 0) {
          targetCell = blk.allBagCells.find(function (c) {
            return !c.daXuat && Math.abs(c.kg - reqKg) <= 0.05;
          });
        }
      }
      if (!targetCell) {
        skippedCount++;
        errors.push("Không tìm thấy ô bao dòng " + bagRow + " cột " + bagCol);
        continue;
      }
      if (targetCell.daXuat) {
        alreadyExportedCount++;
        continue;
      }
      targetCell.daXuat = true;
      if (!Array.isArray(blk.exportedKgList)) blk.exportedKgList = [];
      blk.exportedKgList.push(targetCell.kg);
      affectedLotRows[targetLotRow] = { mode: "RECALC", ngay: mNgay, loai: mLoai };
      updatedCount++;
    } else {
      // Nguyên lô (LOT)
      affectedLotRows[targetLotRow] = { mode: "FULL", ngay: mNgay, loai: mLoai };
      blk.trangThaiX = "ĐÃ XUẤT";
      if (blk.allBagCells) {
        blk.allBagCells.forEach(function (c) { c.daXuat = true; });
      }
      updatedCount++;
    }
  }

  // CHỈ GHI VÙNG ĐỐI CHIẾU XUẤT X..AB (Cột 24..28) — TUYỆT ĐỐI KHÔNG TÔ MÀU HAY CHẠM VÀO CỘT NHẬP A..W
  const lotRowKeys = Object.keys(affectedLotRows);
  for (let k = 0; k < lotRowKeys.length; k++) {
    const lRow = Number(lotRowKeys[k]);
    const info = affectedLotRows[lRow];
    const blk = blockByRowCuoi[lRow];

    if (info.mode === "FULL") {
      sh.getRange(lRow, LSC5_COL_TRANG_THAI, 1, 5).setValues([["ĐÃ XUẤT", info.ngay, info.loai, "", ""]]);
    } else if (blk) {
      const remaining = (blk.allBagCells || []).filter(function (c) { return !c.daXuat; });
      const conBao = remaining.length;
      const conKg = Math.round(remaining.reduce(function (s, c) { return s + c.kg; }, 0) * 100) / 100;
      if (conBao <= 0 || conKg <= 0) {
        sh.getRange(lRow, LSC5_COL_TRANG_THAI, 1, 5).setValues([["ĐÃ XUẤT", info.ngay, info.loai, "", ""]]);
      } else {
        const aaText = (blk.exportedKgList || []).map(function (v) { return String(Math.round(v * 100) / 100); }).join(", ");
        const abText = conKg + "(" + conBao + ")";
        const fmtRng = sh.getRange(lRow, LSC5_COL_BAO_LE_XUAT, 1, 2);
        if (fmtRng && typeof fmtRng.setNumberFormat === "function") fmtRng.setNumberFormat("@");
        sh.getRange(lRow, LSC5_COL_TRANG_THAI, 1, 5).setValues([["CÒN", info.ngay, info.loai, aaText, abText]]);
      }
    }
  }

  const ok = updatedCount > 0 || alreadyExportedCount > 0 || errors.length === 0;
  return {
    success: ok,
    count: updatedCount,
    alreadyExportedCount: alreadyExportedCount,
    skippedCount: skippedCount,
    errors: errors,
    message: (!ok && errors.length > 0) ? errors[0] : ""
  };
}

function danhDauXuatLSC5(payload, hasOuterLock) {
  return withDocLockCX5_(function () {
    try {
      return danhDauXuatLSC5NoLock_(payload);
    } catch (err) {
      return { success: false, message: "Lỗi đánh dấu LSC5: " + err.message };
    }
  }, hasOuterLock);
}
