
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
    const maxCols = (typeof sh.getMaxColumns === "function") ? sh.getMaxColumns() : 27;
    const numCols = Math.min(Math.max(maxCols || 27, 1), 27);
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

function docCacKhoiLSC5_(opts) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName("LSC5");
  const blocks = [];
  if (!sh) return blocks;

  const lastRow = sh.getLastRow();
  if (lastRow < 3) return blocks;

  const tz = layMuiGioBangLSC5_(ss);
  const numRows = lastRow - 3 + 1;
  // Đọc 26 cột: Từ Cột 2 (B: Ngày) đến Cột 27 (AA: Tồn còn lại)
  const data = sh.getRange(3, 2, numRows, 26).getValues();

  // Đọc thêm cột ẩn AB (lotId) nếu tồn tại để khớp 1-1 chính xác giữa PWA và Sheet
  let lotIdCol = null;
  try {
    const hasLotCol = (typeof sh.getMaxColumns !== "function") || (sh.getMaxColumns() >= LSC5_COL_LOT_ID);
    if (hasLotCol) {
      lotIdCol = sh.getRange(3, LSC5_COL_LOT_ID, numRows, 1).getValues();
    }
  } catch (eLot) { lotIdCol = null; }

  // Tùy chọn đọc màu nền E:P khi lấy ứng viên ghép để chặn pallet đã tô vàng xuất lẻ (kể cả tô tay)
  let exportBgs = null;
  if (opts && opts.checkExportBg) {
    try {
      const bgRange = sh.getRange(3, 5, numRows, 12);
      if (bgRange && typeof bgRange.getBackgrounds === "function") {
        exportBgs = bgRange.getBackgrounds();
      }
    } catch (eBg) { exportBgs = null; }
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
    const r = data[i];
    const rowNum = 3 + i;
    let ngayRaw = r[0];
    const msp = r[1];
    const qc = r[2];

    if (ngayRaw !== "" && ngayRaw !== null) {
      curNgay = ngayRaw;
    } else if ((msp !== "" && msp !== null) || (qc !== "" && qc !== null)) {
      ngayRaw = curNgay;
    }

    const kgCells = r.slice(3, 15);
    const rowBg = (exportBgs && exportBgs[i]) ? exportBgs[i] : null;
    const kgRowVals = [];
    let rowHasYellowBag = false;
    for (let cIdx = 0; cIdx < kgCells.length; cIdx++) {
      const v = kgCells[cIdx];
      if (v !== "" && v !== null) {
        const nKg = Number(v) || 0;
        if (nKg > 0) {
          kgRowVals.push(nKg);
          if (rowBg && isCellToMauXuatLSC5_(rowBg[cIdx])) rowHasYellowBag = true;
        }
      }
    }
    const soBaoDong = kgRowVals.length;
    const tongCell = r[16];
    const baoGhepCell = r[18];
    const kgGhepCell = r[19];
    const anCell = r[20];
    const wCell = r[21];
    const xCell = r[22];
    const rowLotId = (lotIdCol && lotIdCol[i] && lotIdCol[i][0] != null) ? String(lotIdCol[i][0]).trim() : "";

    if ((msp !== "" && msp !== null) || (qc !== "" && qc !== null)) {
      dongLai();
      cur = {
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
        lotId: rowLotId,
        w: "",
        rowDauTien: rowNum,
        rowCuoiCung: rowNum,
        daGhep: false
      };
    } else if (cur) {
      cur.bao += soBaoDong;
      if (rowHasYellowBag) cur.daXuatMotPhan = true;
      if (!cur.lotId && rowLotId) cur.lotId = rowLotId;
      if (kgRowVals.length > 0) {
        for (let kIdx = 0; kIdx < kgRowVals.length; kIdx++) {
          cur.kgList.push(kgRowVals[kIdx]);
        }
      }
    }

    if (cur) {
      if (tongCell !== "" && tongCell !== null) {
        cur.kg = Number(tongCell) || 0;
        cur.rowCuoiCung = rowNum;
      }
      if ((baoGhepCell !== "" && baoGhepCell !== null) || (kgGhepCell !== "" && kgGhepCell !== null)) {
        cur.daGhep = true;
      }
      if (baoGhepCell !== "" && baoGhepCell !== null) cur.baoGhep = Number(baoGhepCell) || 0;
      if (kgGhepCell !== "" && kgGhepCell !== null) cur.kgGhep = Number(kgGhepCell) || 0;
      const vUpper = String(anCell == null ? "" : anCell).trim().toUpperCase();
      if (vUpper) cur.vRaw = vUpper;
      if (isDaAnGhepLSC5_(vUpper)) cur.daAn = true;
      const xUpper = String(xCell == null ? "" : xCell).trim().toUpperCase();
      if (xUpper === "ĐÃ XUẤT" || xUpper === "DA XUAT") cur.daXuatHet = true;
      if (xUpper === "CÒN" || xUpper === "CON") cur.daXuatMotPhan = true;
      if (wCell !== "" && wCell !== null) cur.w = String(wCell).trim();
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
    blocks.forEach(function (b) {
      blockByRowCuoi[b.rowCuoiCung] = b;
    });

    const dateNum = parseNgayLSC5ToNum_(dateStr);

    blocks.forEach(function (b) {
      const key = b.msp + "|" + b.ten;
      if (!loadAll && !(key in result)) return;
      const bDateNum = parseNgayLSC5ToNum_(b.ngay);
      const isToday = (bDateNum > 0 && bDateNum === dateNum) || b.ngay === dateStr;
      // Chặn cả pallet đã xuất lẻ (X="CÒN" hoặc đã tô vàng bao trong E:P) không lọt vào ứng viên ghép ngày cũ
      let coBaoDaXuatTrongChuoi = !!b.daXuatMotPhan;
      if (!isToday && !coBaoDaXuatTrongChuoi && b.w) {
        const dsW = layTatCaDongGhepLSC5_(b, blockByRowCuoi);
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
        const dsDongRaw = [b.rowCuoiCung].concat(layTatCaDongGhepLSC5_(b, blockByRowCuoi));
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
  // VD: "1636,1625" -> 16361625, "1549,1532,1599" -> 154915321599, hoặc bị làm tròn đuôi 000 khi vượt 15 chữ số IEEE-754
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

function layTatCaDongGhepLSC5_(block, blockByRowCuoi) {
  const res = [];
  if (!block || !block.w) return res;
  const seen = {};
  seen[block.rowCuoiCung] = true;
  const queue = chuoiThanhDsSo_(block.w, block.rowCuoiCung, blockByRowCuoi, block);
  let head = 0;
  while (head < queue.length) {
    const r = queue[head++];
    if (seen[r]) continue;
    seen[r] = true;
    res.push(r);
    const blk = blockByRowCuoi ? blockByRowCuoi[r] : null;
    if (blk && blk.w) {
      const sub = chuoiThanhDsSo_(blk.w, blk.rowCuoiCung, blockByRowCuoi, blk);
      for (let i = 0; i < sub.length; i++) {
        if (!seen[sub[i]]) queue.push(sub[i]);
      }
    }
  }
  return res;
}

const LSC5_COL_LOT_ID = 28; // Cột AB (ẩn) lưu mã định danh lotId chống ghi trùng (thay cho Note ở cột B)

function damBaoCotLotIdLSC5_(sh) {
  if (!sh) return;
  try {
    const maxCols = typeof sh.getMaxColumns === "function" ? sh.getMaxColumns() : LSC5_COL_LOT_ID;
    if (maxCols < LSC5_COL_LOT_ID && typeof sh.insertColumnsAfter === "function") {
      sh.insertColumnsAfter(maxCols, LSC5_COL_LOT_ID - maxCols);
    }
    const headerRange = sh.getRange(2, LSC5_COL_LOT_ID);
    const curHeader = typeof headerRange.getValue === "function" ? String(headerRange.getValue() || "").trim() : "";
    if (!curHeader && typeof headerRange.setValue === "function") {
      headerRange.setValue("LotID");
    }
    if (typeof sh.hideColumns === "function") {
      const isHidden = typeof sh.isColumnHiddenByUser === "function" ? sh.isColumnHiddenByUser(LSC5_COL_LOT_ID) : false;
      if (!isHidden) {
        sh.hideColumns(LSC5_COL_LOT_ID);
      }
    }
  } catch (e) {}
}

function donGhiChuLotIdSangCotABNoLock_(sh) {
  if (!sh) return { success: false, message: "Không tìm thấy sheet LSC5", migrated: 0, cleared: 0 };
  damBaoCotLotIdLSC5_(sh);
  const lastRow = sh.getLastRow();
  if (lastRow < 3) return { success: true, migrated: 0, cleared: 0 };

  const numRows = lastRow - 3 + 1;
  const colBRange = sh.getRange(3, 2, numRows, 1);
  const colABRange = sh.getRange(3, LSC5_COL_LOT_ID, numRows, 1);
  const bNotes = typeof colBRange.getNotes === "function" ? colBRange.getNotes() : [];
  const abVals = typeof colABRange.getValues === "function" ? colABRange.getValues() : [];
  while (abVals.length < bNotes.length) abVals.push([""]);

  let migrated = 0;
  let cleared = 0;
  let changedAB = false;
  let changedB = false;

  for (let i = 0; i < bNotes.length; i++) {
    const note = String((bNotes[i] && bNotes[i][0]) || "").trim();
    if (note.indexOf("lotId:") === 0) {
      const lid = note.slice(6).trim();
      if (!abVals[i]) abVals[i] = [""];
      const curAB = String(abVals[i][0] || "").trim();
      if (lid && !curAB) {
        abVals[i][0] = lid;
        changedAB = true;
        migrated++;
      }
      bNotes[i][0] = "";
      changedB = true;
      cleared++;
    }
  }

  if (changedAB && typeof colABRange.setValues === "function") {
    if (typeof colABRange.setNumberFormat === "function") colABRange.setNumberFormat("@");
    colABRange.setValues(abVals);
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

      // BƯỚC 1: Đọc blocks hiện có từ LSC5 ĐÚNG 1 LẦN DUY NHẤT + đọc lotId ở cột ẩn AB (tự dọn Note cũ ở cột B nếu còn)
      const blocks = docCacKhoiLSC5_({ checkExportBg: groups.length > 0 });
      const existingCounts = {};
      const lotIdToRowMap = {};
      blocks.forEach(function (b) {
        const key = b.ngay + "|" + b.msp + "|" + b.bao + "|" + Math.round(b.kg * 100) / 100;
        existingCounts[key] = (existingCounts[key] || 0) + 1;
        if (b.lotId) lotIdToRowMap[b.lotId] = b.rowCuoiCung;
      });

      const existingLotIds = {};
      const lastRowBefore = sh.getLastRow();
      if (lastRowBefore >= 3) {
        const numRowsBefore = lastRowBefore - 3 + 1;
        const hasLotCol = (typeof sh.getMaxColumns !== "function") || (sh.getMaxColumns() >= LSC5_COL_LOT_ID);
        let abVals = null;
        if (hasLotCol) {
          try {
            abVals = sh.getRange(3, LSC5_COL_LOT_ID, numRowsBefore, 1).getValues();
            for (let n = 0; n < abVals.length; n++) {
              const lid = String((abVals[n] && abVals[n][0]) || "").trim();
              if (lid) existingLotIds[lid] = true;
            }
          } catch (eCol) { abVals = null; }
        }
        // Tương thích ngược & tự động dọn ghi chú lotId cũ ở cột B sang cột ẩn AB (chỉ chạy đúng 1 lần khi còn Note cũ)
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

      // BƯỚC 2: Gom TẤT CẢ các lot mới của mọi sessionEntries vào 1 matrix duy nhất (CHƯA ghi xuống Sheet để kiểm tra tính hợp lệ trước)
      const bigMatrix = [];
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

          // Chống trùng chính xác theo lotId lưu trên cột ẩn AB (2 pallet giống nhau cùng ngày có lotId khác nhau VẪN được ghi đủ; xóa tay dòng trên Sheet sẽ gửi lại được ngay)
          const cleanLotId = lot.lotId ? String(lot.lotId).trim() : "";
          if (cleanLotId) {
            if (existingLotIds[cleanLotId]) return;
            existingLotIds[cleanLotId] = true;
          } else {
            // Tương thích ngược với client cũ không gửi lotId
            const checkKey = se.dateStr + "|" + se.msp + "|" + lotBao + "|" + lotKg;
            if (existingCounts[checkKey] > 0) {
              existingCounts[checkKey]--;
              return;
            }
          }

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
            lotIdColValues.push([isFirstRowOfLot ? cleanLotId : ""]);
            if (isFirstRowOfLot && cleanLotId) hasAnyLotId = true;
            dongCuoiLot = currentRow;
            idx += 12;
            currentRow++;
          }

          if (cleanLotId) {
            lotIdToRowMap[cleanLotId] = dongCuoiLot;
          }

          // Tạo block trực tiếp trong RAM - KHÔNG CẦN ĐỌC LẠI SHEET LẦN 2
          blocks.push({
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
            lotId: cleanLotId,
            w: "",
            rowDauTien: dongDauLot,
            rowCuoiCung: dongCuoiLot,
            daGhep: false
          });
        });
      });

      // KIỂM TRA HỢP LỆ BƯỚC GHÉP TRƯỚC KHI GHI XUỐNG SHEET (đảm bảo toàn vẹn, tránh ghi nửa vời & tránh đánh X mồ côi khi thiếu rowNeo)
      const blockByRowCuoi = {};
      blocks.forEach(function (b) {
        blockByRowCuoi[b.rowCuoiCung] = b;
      });

      if (groups.length > 0) {
        for (let gi = 0; gi < groups.length; gi++) {
          const g = groups[gi];
          if (g.lotIdNeo && lotIdToRowMap[g.lotIdNeo]) {
            g.rowNeo = lotIdToRowMap[g.lotIdNeo];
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
          (g.cuList || []).forEach(function (item) { rowsCu.push(Number(item.row)); });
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

      // TỐI ƯU TUYỆT ĐỐI: Ghi toàn bộ dữ liệu phiên hôm nay + cột ẩn AB (lotId) theo batch, không tạo Note ở cột B
      if (bigMatrix.length > 0) {
        sh.getRange(startRowGhi, 2, bigMatrix.length, 20).setValues(bigMatrix);
        // Lớp 1: Xóa màu nền kế thừa từ dòng cuối (tránh kế thừa nền vàng #fde68a khi dòng trên vừa đánh dấu xuất -> hiểu nhầm hàng mới nhập đã xuất)
        xoaMauNenDongMoiLSC5_(sh, startRowGhi, bigMatrix.length);
        if (hasAnyLotId) {
          damBaoCotLotIdLSC5_(sh);
          const lotRange = sh.getRange(startRowGhi, LSC5_COL_LOT_ID, lotIdColValues.length, 1);
          if (typeof lotRange.setNumberFormat === "function") lotRange.setNumberFormat("@");
          lotRange.setValues(lotIdColValues);
        }
      }

      // Nếu không có khối ghép nào thì kết thúc ngay
      if (groups.length === 0) {
        return { success: true, message: "Đã ghi dữ liệu phiên vào Sheet LSC5 thành công", lotIdToRowMap: lotIdToRowMap };
      }

      // BƯỚC 3: Ghép pallet (toàn bộ đã được kiểm tra hợp lệ ở trên)
      const xRowsList = [];
      groups.forEach(function (g) {
        if (!g.rowNeo) return;
        const blkNeo = blockByRowCuoi[g.rowNeo];
        const wHienCo = chuoiThanhDsSo_(blkNeo ? blkNeo.w : "", g.rowNeo, blockByRowCuoi, blkNeo);
        const wMoi = new Set(wHienCo);

        (g.cuList || []).forEach(function (item) {
          wMoi.add(Number(item.row));
          const blkCu = blockByRowCuoi[item.row];
          if (blkCu && blkCu.w) {
            layTatCaDongGhepLSC5_(blkCu, blockByRowCuoi).forEach(function (r) { wMoi.add(r); });
          }
        });

        const vCell = (blkNeo && blkNeo.vRaw) ? blkNeo.vRaw : ((blkNeo && blkNeo.daAn) ? "X" : "");
        const wCell = (wMoi.size > 0) ? Array.from(wMoi).join(",") : (blkNeo ? blkNeo.w : "");

        if (blkNeo) {
          blkNeo.baoHieuLuc = g.tongBao;
          blkNeo.kgHieuLuc = g.tongKg;
          blkNeo.w = wCell;
        }

        // Ép cột W (23) về Plain Text "@" trước khi ghi để Google Sheets không nuốt dấu phẩy của danh sách dòng ghép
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

      return { success: true, message: "Đã đồng bộ LSC5 thành công", lotIdToRowMap: lotIdToRowMap };
    } catch (err) {
      return { success: false, message: "Lỗi: " + err.message };
    }
  }, hasOuterLock);
}

function layChiTietNguonGocCX5(payload) {
  try {
    const row = Number(payload && payload.row);
    if (!Number.isInteger(row) || row < 3) return { error: "Dòng không hợp lệ" };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetLSC5 = ss.getSheetByName("LSC5");
    if (!sheetLSC5) return { error: "Không tìm thấy sheet LSC5" };
    const tz = layMuiGioBangLSC5_(ss);

    const rawW = sheetLSC5.getRange(row, 23).getValue();
    let dsPhu = [];
    if (rawW !== "" && rawW !== null) {
      const allBlocks = docCacKhoiLSC5_();
      const byRow = {};
      allBlocks.forEach(function (b) { byRow[b.rowCuoiCung] = b; });
      const parentBlk = byRow[row] || { rowCuoiCung: row, w: String(rawW).trim() };
      dsPhu = layTatCaDongGhepLSC5_(parentBlk, byRow);
    }
    const dsDong = [row].concat(dsPhu);

    // TỐI ƯU HÓA: Đọc toàn bộ vùng dữ liệu các dòng nguồn gốc trong 1 lần duy nhất
    let minRow = Math.min.apply(null, dsDong) - 20;
    if (minRow < 3) minRow = 3;
    const maxRow = Math.max.apply(null, dsDong);
    const numRows = maxRow - minRow + 1;
    const rangeData = sheetLSC5.getRange(minRow, 2, numRows, 15).getValues();

    const nguon = dsDong.map(function (r) {
      const idx = r - minRow;
      if (idx < 0 || idx >= rangeData.length) return { row: r, ngay: "", kgList: [] };

      // Sửa lỗi off-by-one cho pallet nhiều dòng (>12 bao): lùi lên tới đúng dòng đầu tiên có cột B (Ngày) khác rỗng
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

function isCellToMauXuatLSC5_(bg) {
  if (!bg) return false;
  const c = String(bg).trim().toLowerCase();
  if (!c || c === "#ffffff" || c === "#fff" || c === "white" || c === "transparent") return false;
  // Chỉ nhận diện dương tính các màu vàng/cam xuất kho (bỏ qua màu xen kẽ xám/xanh Zebra stripes)
  const exportColors = [
    "#fde68a", "#fef08a", "#ffff00", "#fff2cc", "#ffe599", "#ffd966",
    "#fce5cd", "#f9cb9c", "#ffeb3b", "#ffee58", "#fff176", "#fef9c3",
    "#fef3c7", "#f59e0b", "#fbbf24", "#d97706", "#ffc000", "#e69138"
  ];
  return exportColors.indexOf(c) !== -1;
}

function docChiTietKhoiLSC5ChoXuat_(sh) {
  const blocks = [];
  if (!sh) return { blocks: blocks, blockByRowCuoi: {} };

  const lastRow = sh.getLastRow();
  if (lastRow < 3) return { blocks: blocks, blockByRowCuoi: {}, mergedChildRows: {} };

  const tz = layMuiGioBangLSC5_(sh.getParent ? sh.getParent() : null);
  const numRows = lastRow - 3 + 1;
  // Cột 2 (B) -> Cột 27 (AA): 26 cột
  const data = sh.getRange(3, 2, numRows, 26).getValues();
  // Đọc màu nền vùng bao lẻ Cột 5 (E) -> Cột 16 (P): 12 cột
  const bgs = sh.getRange(3, 5, numRows, 12).getBackgrounds();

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
    const r = data[i];
    const rowBg = bgs[i] || [];
    const rowNum = 3 + i;
    let ngayRaw = r[0];
    const msp = r[1];
    const qc = r[2];

    if (ngayRaw !== "" && ngayRaw !== null) {
      curNgay = ngayRaw;
    } else if ((msp !== "" && msp !== null) || (qc !== "" && qc !== null)) {
      ngayRaw = curNgay;
    }

    const ngayChuan = chuanHoaNgayLSC5_(ngayRaw || curNgay, tz);
    const ngayNgan = formatNgayNganLSC5_(ngayChuan);

    const rowBagCells = [];
    for (let cIdx = 0; cIdx < 12; cIdx++) {
      const v = r[3 + cIdx];
      if (v !== "" && v !== null) {
        const kgVal = Math.round((Number(v) || 0) * 100) / 100;
        if (kgVal > 0) {
          rowBagCells.push({
            row: rowNum,
            col: 5 + cIdx,
            kg: kgVal,
            daXuat: isCellToMauXuatLSC5_(rowBg[cIdx]),
            ngay: ngayChuan,
            ngayNgan: ngayNgan
          });
        }
      }
    }

    const soBaoDong = rowBagCells.length;
    const tongCell = r[16];
    const baoGhepCell = r[18];
    const kgGhepCell = r[19];
    const anCell = r[20];
    const wCell = r[21];
    const xCell = r[22];
    const yCell = r[23];
    const zCell = r[24];
    const aaCell = r[25];

    if ((msp !== "" && msp !== null) || (qc !== "" && qc !== null)) {
      dongLai();
      cur = {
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
        tonAA: "",
        rowDauTien: rowNum,
        rowCuoiCung: rowNum,
        ownBagCells: rowBagCells.slice()
      };
    } else if (cur) {
      cur.bao += soBaoDong;
      for (let bIdx = 0; bIdx < rowBagCells.length; bIdx++) {
        cur.ownBagCells.push(rowBagCells[bIdx]);
      }
    }

    if (cur) {
      if (tongCell !== "" && tongCell !== null) {
        cur.kg = Number(tongCell) || 0;
        cur.rowCuoiCung = rowNum;
      }
      if (baoGhepCell !== "" && baoGhepCell !== null) cur.baoGhep = Number(baoGhepCell) || 0;
      if (kgGhepCell !== "" && kgGhepCell !== null) cur.kgGhep = Number(kgGhepCell) || 0;
      const vUpper = String(anCell == null ? "" : anCell).trim().toUpperCase();
      if (vUpper) cur.vRaw = vUpper;
      if (isDaAnGhepLSC5_(vUpper)) cur.daAn = true;
      if (wCell !== "" && wCell !== null) cur.w = String(wCell).trim();
      if (xCell !== "" && xCell !== null) cur.trangThaiX = String(xCell).trim().toUpperCase();
      if (yCell !== "" && yCell !== null) cur.ngayXuatY = chuanHoaNgayLSC5_(yCell, tz);
      if (zCell !== "" && zCell !== null) cur.loaiXuatZ = String(zCell).trim();
      if (aaCell !== "" && aaCell !== null) cur.tonAA = String(aaCell).trim();
    }
  }
  dongLai();

  const blockByRowCuoi = {};
  blocks.forEach(function (b) {
    blockByRowCuoi[b.rowCuoiCung] = b;
  });

  const mergedChildRows = {};
  // Liên kết toàn bộ bao lẻ (bao gồm cả các dòng cũ đã ghép trong cột W) và tập các dòng con đã bị ghép
  blocks.forEach(function (b) {
    const allCells = b.ownBagCells.slice();
    if (b.w) {
      const dsCu = layTatCaDongGhepLSC5_(b, blockByRowCuoi);
      dsCu.forEach(function (rCu) {
        mergedChildRows[rCu] = true;
        const blkCu = blockByRowCuoi[rCu];
        if (blkCu && blkCu.ownBagCells) {
          blkCu.ownBagCells.forEach(function (cell) {
            allCells.push(cell);
          });
        }
      });
    }
    b.allBagCells = allCells;
  });

  return { blocks: blocks, blockByRowCuoi: blockByRowCuoi, mergedChildRows: mergedChildRows };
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
      // Chỉ bỏ qua dòng đã THỰC SỰ bị ghép vào pallet khác (có trong cột W của dòng khác) hoặc đã xuất hết (cột X = ĐÃ XUẤT)
      // Các dòng chỉ bấm × ẩn khỏi Ghép ngày cũ (V = "AN", hoặc V = "X" cũ không nằm trong W) vẫn hiện đầy đủ để Xuất kho
      if (mergedChildRows[b.rowCuoiCung]) continue;
      if (b.trangThaiX === "ĐÃ XUẤT" || b.trangThaiX === "DA XUAT") continue;

      const allCells = b.allBagCells || [];
      const unexportedBags = allCells.filter(function (c) { return !c.daXuat; });

      let conBao = 0;
      let conKg = 0;

      if (allCells.length > 0) {
        if (unexportedBags.length === 0) continue; // Tất cả các ô E-P đều đã tô màu xuất
        if (unexportedBags.length === allCells.length && b.trangThaiX !== "CÒN" && b.baoHieuLuc > 0 && b.kgHieuLuc > 0) {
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

  const defaultNgay = formatNgayDayDuLSC5_(payload && payload.dateStr);
  const defaultLoai = String((payload && payload.loaiText) || "Đã xuất").trim();

  const parsed = docChiTietKhoiLSC5ChoXuat_(sh);
  const blockByRowCuoi = parsed.blockByRowCuoi;

  const affectedLotRows = {};
  const cellsToColor = [];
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

    if (m.type === "BAG") {
      const lotRow = Number(m.lotRow || m.row);
      const bagRow = Number(m.bagRow || m.row);
      const bagCol = Number(m.bagCol || m.col);
      if (!Number.isInteger(lotRow) || lotRow < 3) {
        skippedCount++;
        errors.push("Dòng LSC5 không hợp lệ: " + lotRow);
        continue;
      }
      const blk = blockByRowCuoi[lotRow];
      if (!blk) {
        skippedCount++;
        errors.push("Không tìm thấy pallet dòng " + lotRow + " trên LSC5");
        continue;
      }
      if (reqMsp && blk.msp && blk.msp !== reqMsp) {
        skippedCount++;
        errors.push("Dòng " + lotRow + " lệch MSP (Sheet: " + blk.msp + ", yêu cầu: " + reqMsp + ")");
        continue;
      }
      if (blk.trangThaiX === "ĐÃ XUẤT" || blk.trangThaiX === "DA XUAT") {
        alreadyExportedCount++;
        continue;
      }
      let targetCell = null;
      if (blk.allBagCells) {
        targetCell = blk.allBagCells.find(function (c) {
          return c.row === bagRow && c.col === bagCol;
        });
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
      if (Number.isInteger(bagRow) && bagRow >= 3 && Number.isInteger(bagCol) && bagCol >= 5 && bagCol <= 16) {
        const colLetter = String.fromCharCode(64 + bagCol); // 5 -> E, 16 -> P
        cellsToColor.push(colLetter + bagRow);
      }
      targetCell.daXuat = true;
      affectedLotRows[lotRow] = { mode: "RECALC", ngay: mNgay, loai: mLoai };
      updatedCount++;
    } else {
      // Nguyên lô (LOT)
      const lotRow = Number(m.row || m.lotRow);
      if (!Number.isInteger(lotRow) || lotRow < 3) {
        skippedCount++;
        errors.push("Dòng LSC5 không hợp lệ: " + lotRow);
        continue;
      }
      const blk = blockByRowCuoi[lotRow];
      if (!blk) {
        skippedCount++;
        errors.push("Không tìm thấy pallet dòng " + lotRow + " trên LSC5");
        continue;
      }
      if (reqMsp && blk.msp && blk.msp !== reqMsp) {
        skippedCount++;
        errors.push("Dòng " + lotRow + " lệch MSP (Sheet: " + blk.msp + ", yêu cầu: " + reqMsp + ")");
        continue;
      }
      if (blk.trangThaiX === "ĐÃ XUẤT" || blk.trangThaiX === "DA XUAT") {
        alreadyExportedCount++;
        continue;
      }
      affectedLotRows[lotRow] = { mode: "FULL", ngay: mNgay, loai: mLoai };
      if (blk.allBagCells) {
        blk.allBagCells.forEach(function (c) {
          if (!c.daXuat && c.col >= 5 && c.col <= 16) {
            const colLetter = String.fromCharCode(64 + c.col);
            cellsToColor.push(colLetter + c.row);
            c.daXuat = true;
          }
        });
      }
      updatedCount++;
    }
  }

  // Tô màu các ô bao lẻ đã xuất trong 1 lần gọi RangeList
  if (cellsToColor.length > 0) {
    const uniqueCells = Array.from(new Set(cellsToColor));
    // Lớp 2: Nếu ô sắp tô vàng nằm ở dòng cuối cùng của sheet -> chèn sẵn dòng trống trắng phía dưới TRƯỚC khi tô vàng
    // để tránh Google Sheets nhân bản màu vàng #fde68a sang các dòng mới khi thêm hàng sau này
    if (typeof sh.getMaxRows === "function" && typeof sh.insertRowsAfter === "function") {
      let maxColoredRow = 0;
      for (let ci = 0; ci < uniqueCells.length; ci++) {
        const mRow = parseInt(String(uniqueCells[ci]).replace(/^[A-Z]+/i, ""), 10) || 0;
        if (mRow > maxColoredRow) maxColoredRow = mRow;
      }
      const curMaxRows = sh.getMaxRows();
      if (maxColoredRow > 0 && curMaxRows > 0 && maxColoredRow >= curMaxRows) {
        const padRows = 100;
        sh.insertRowsAfter(curMaxRows, padRows);
        xoaMauNenDongMoiLSC5_(sh, curMaxRows + 1, padRows);
      }
    }
    sh.getRangeList(uniqueCells).setBackground("#fde68a");
  }

  // Cập nhật các cột X (24), Y (25), Z (26), AA (27) cho từng lô bị ảnh hưởng
  const lotRowKeys = Object.keys(affectedLotRows);
  for (let k = 0; k < lotRowKeys.length; k++) {
    const lRow = Number(lotRowKeys[k]);
    const info = affectedLotRows[lRow];
    const blk = blockByRowCuoi[lRow];

    if (info.mode === "FULL") {
      sh.getRange(lRow, 24, 1, 4).setValues([["ĐÃ XUẤT", info.ngay, info.loai, ""]]);
    } else if (blk) {
      const remaining = (blk.allBagCells || []).filter(function (c) { return !c.daXuat; });
      const conBao = remaining.length;
      const conKg = Math.round(remaining.reduce(function (s, c) { return s + c.kg; }, 0) * 100) / 100;
      if (conBao <= 0 || conKg <= 0) {
        sh.getRange(lRow, 24, 1, 4).setValues([["ĐÃ XUẤT", info.ngay, info.loai, ""]]);
      } else {
        sh.getRange(lRow, 24, 1, 4).setValues([["CÒN", info.ngay, info.loai, conKg + "(" + conBao + ")"]]);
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
