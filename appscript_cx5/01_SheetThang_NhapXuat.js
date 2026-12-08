
function khoiTaoForm(dateStr, forceRefresh) {
  try {
    const date = parseLocalDateStr_(dateStr);
    if (isNaN(date.getTime())) {
      return { exists: false, sheetName: '', error: 'Ngày không hợp lệ', mspList: [] };
    }

    const sheetName = String(date.getMonth() + 1);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(sheetName);
    const exists = !!sheet;

    if (forceRefresh) {
      try {
        const c = CacheService.getScriptCache();
        c.remove('mspListFull_v2_' + sheetName);
        c.remove('vungSets_v2_' + sheetName);
        c.remove('tonKhoDanhSach_v1');
      } catch (e) {}
    }

    const mspList = exists ? getMspList(dateStr) : [];

    return { exists: exists, sheetName: sheetName, mspList: mspList };
  } catch (err) {
    return { exists: false, sheetName: '', error: err.message, mspList: [] };
  }
}

function getMspList(dateStr) {
  const date0 = parseLocalDateStr_(dateStr);
  const sheetName0 = String(date0.getMonth() + 1);
  const fullCacheKey = 'mspListFull_v2_' + sheetName0;
  const fullCache = CacheService.getScriptCache();
  const cachedFull = fullCache.get(fullCacheKey);
  if (cachedFull) {
    try { return JSON.parse(cachedFull); } catch (e) {}
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const listSheet = ss.getSheetByName(CONFIG.LIST_SHEET_NAME);
  if (!listSheet) throw new Error('Không tìm thấy sheet "' + CONFIG.LIST_SHEET_NAME + '"');

  const lastRow = listSheet.getLastRow();
  if (lastRow < CONFIG.LIST_START_ROW) return [];

  const numRows = lastRow - CONFIG.LIST_START_ROW + 1;
  const data = listSheet.getRange(CONFIG.LIST_START_ROW, 1, numRows, 4).getValues();

  const baseList = data
    .filter(r => r[CONFIG.LIST_COL_TEN - 1] && r[CONFIG.LIST_COL_MSP - 1])
    .map(r => ({
      ten: String(r[CONFIG.LIST_COL_TEN - 1]).trim(),
      msp: String(r[CONFIG.LIST_COL_MSP - 1]).trim(),
      countThuong: Number(r[CONFIG.LIST_COL_SOLAN_THUONG - 1]) || 0,
      countFor: Number(r[CONFIG.LIST_COL_SOLAN_FOR - 1]) || 0
    }));

  const vungSets = getVungSets_(dateStr);
  const mspInThuong = vungSets.thuong;
  const mspInFor = vungSets.for;

  const result = [];
  baseList.forEach(item => {
    const coThuong = mspInThuong.has(item.msp);
    const coFor = mspInFor.has(item.msp);

    if (coThuong && coFor) {
      result.push({ ten: item.ten, msp: item.msp, vung: 'NORMAL', count: item.countThuong });
      result.push({ ten: item.ten + ' X1', msp: item.msp, vung: 'FOR', count: item.countFor });
    } else if (coFor) {
      result.push({ ten: item.ten, msp: item.msp, vung: 'FOR', count: item.countFor });
    } else {
      result.push({ ten: item.ten, msp: item.msp, vung: 'NORMAL', count: item.countThuong });
    }
  });

  try { fullCache.put(fullCacheKey, JSON.stringify(result), 14400); } catch (e) {}

  return result;
}

function getVungSets_(dateStr) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const date = parseLocalDateStr_(dateStr);
  const sheetName = String(date.getMonth() + 1);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'vungSets_v2_' + sheetName;

  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      return { thuong: new Set(parsed.thuong), for: new Set(parsed.for) };
    } catch (e) {}
  }

  const thuongSet = new Set();
  const forSet = new Set();
  const sheet = ss.getSheetByName(sheetName);

  if (sheet) {
    const startRow = MONTH_SHEET_START_ROW;
    const endRow = Math.min(MONTH_SHEET_END_ROW, sheet.getMaxRows());
    const numRows = endRow - startRow + 1;
    if (numRows > 0) {
      const values = sheet.getRange(startRow, CONFIG.MSP_COL_IN_MONTH_SHEET, numRows, 1).getValues();

      for (let i = 0; i < values.length; i++) {
        const v = String(values[i][0]).trim();
        if (!v) continue;
        const rowNum = startRow + i;

        if (isRowInRanges_(rowNum, VUNG_FOR_RANGES)) {
          forSet.add(v);
        } else if (isRowInRanges_(rowNum, VUNG_THUONG_RANGES)) {
          thuongSet.add(v);
        }
      }
    }

    try {
      cache.put(cacheKey, JSON.stringify({
        thuong: Array.from(thuongSet),
        for: Array.from(forSet)
      }), 600);
    } catch (e) {}
  }

  return { thuong: thuongSet, for: forSet };
}

function submitEntry(payload, hasOuterLock) {
  return withDocLockCX5_(function () {
    try {
      const rule = LOAI_RULES[payload.loai];
      if (!rule) return { success: false, message: 'Loại không hợp lệ' };

      if (!payload.msp) return { success: false, message: 'Thiếu MSP' };

      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const date = parseLocalDateStr_(payload.dateStr);
      if (isNaN(date.getTime())) {
        return { success: false, message: 'Ngày không hợp lệ: "' + payload.dateStr + '"' };
      }
      const month = date.getMonth() + 1;
      const day = date.getDate();
      const sheetName = String(month);
      const sheet = ss.getSheetByName(sheetName);

      if (!sheet) {
        return { success: false, message: 'Chưa có sheet tháng "' + sheetName + '". Vui lòng tạo sheet trước.' };
      }

      const baoCol = CONFIG.AF_COL_INDEX + (day - 1) * 8 + rule.offset;

      const ranges = rule.dynamicVung
        ? (payload.vung === 'FOR' ? VUNG_FOR_RANGES : VUNG_THUONG_RANGES)
        : rule.ranges;

      const foundRow = findRowByMsp_(sheet, payload.msp, ranges);
      if (foundRow === -1) {
        return { success: false, message: 'Không tìm thấy MSP "' + payload.msp + '" trong kho đã chọn' };
      }

      const baoInput = payload.bao ? Number(payload.bao) : 0;
      const kgInput = payload.kg ? Number(payload.kg) : 0;

      if (!isFinite(baoInput) || !isFinite(kgInput)) {
        return { success: false, message: 'Bao/Kg không phải là số hợp lệ' };
      }
      if (baoInput < 0 || kgInput < 0) {
        return { success: false, message: 'Bao/Kg không thể là số âm' };
      }
      if (baoInput === 0 && kgInput === 0) {
        return { success: false, message: 'Bao và Kg không thể đồng thời bằng 0' };
      }

      const range = sheet.getRange(foundRow, baoCol, 1, 2);
      const existing = range.getValues()[0];

      const baoResult = combineValue_(existing[0], baoInput, rule.suffix);
      if (!baoResult.ok) {
        return {
          success: false,
          message: 'Ô BAO đang có loại khác (hậu tố .x' + baoResult.existingSuffix + '), không thể cộng dồn với loại đang chọn'
        };
      }

      const kgResult = combineValue_(existing[1], kgInput, rule.suffix);
      if (!kgResult.ok) {
        return {
          success: false,
          message: 'Ô KG đang có loại khác (hậu tố .x' + kgResult.existingSuffix + '), không thể cộng dồn với loại đang chọn'
        };
      }

      range.setValues([[
        Math.round(baoResult.val * 100) / 100,
        Math.round(kgResult.val * 100) / 100
      ]]);

      if (payload.ghiChu) {
        const noteCell = sheet.getRange(foundRow, baoCol + 1);
        const curNote = (typeof noteCell.getNote === 'function') ? String(noteCell.getNote() || '').trim() : '';
        const newNote = String(payload.ghiChu || '').trim();
        const finalNote = (curNote && curNote.indexOf(newNote) === -1) ? (curNote + '\n' + newNote) : newNote;
        noteCell.setNote(finalNote);
      }

      const vungThucTe = (ranges === VUNG_FOR_RANGES) ? 'FOR' : 'NORMAL';

      return {
        success: true,
        message: 'Đã ghi vào sheet ' + sheetName + ', dòng ' + foundRow,
        newBao: baoResult.val,
        newKg: kgResult.val,
        vung: vungThucTe
      };
    } catch (err) {
      return { success: false, message: 'Lỗi: ' + err.message };
    }
  }, hasOuterLock);
}

function findRowByMsp_(sheet, msp, ranges) {
  const target = String(msp).trim();
  const maxRow = sheet.getMaxRows();
  for (const [start, end] of ranges) {
    if (start > maxRow) continue;
    const effEnd = Math.min(end, maxRow);
    const numRows = effEnd - start + 1;
    if (numRows <= 0) continue;
    const values = sheet.getRange(start, CONFIG.MSP_COL_IN_MONTH_SHEET, numRows, 1).getValues();
    for (let i = 0; i < values.length; i++) {
      if (String(values[i][0]).trim() === target) {
        return start + i;
      }
    }
  }
  return -1;
}

function combineValue_(existingRaw, inputVal, suffixCode) {
  const existingNum = parseCellNumber_(existingRaw);

  if (existingNum === 0) {
    const roundedInput = Math.round(inputVal * 10) / 10;
    if (roundedInput === 0) return { ok: true, val: 0 };
    return { ok: true, val: roundedInput + (suffixCode > 0 ? suffixCode / 100 : 0) };
  }

  const existingCents = Math.round(existingNum * 100);
  const existingTypeDigit = ((existingCents % 10) + 10) % 10;
  const existingRealAmount = (existingCents - existingTypeDigit) / 100;

  if (existingTypeDigit !== suffixCode) {
    return { ok: false, existingSuffix: existingTypeDigit };
  }

  const newRealAmount = Math.round((existingRealAmount + inputVal) * 10) / 10;
  if (newRealAmount === 0) return { ok: true, val: 0 };
  return { ok: true, val: newRealAmount + (suffixCode > 0 ? suffixCode / 100 : 0) };
}

function parseCellNumber_(val) {
  if (val === '' || val === '-' || val === null || val === undefined) return 0;
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

function submitEntryX5(payload, hasOuterLock) {
  try {
    if (!payload || !payload.msp) return { success: false, message: "Thiếu MSP" };

    // Tách biệt hoàn toàn: Bảng đối chiếu CHỈ ghi dữ liệu vào Sheet Tháng (có LockService)
    const entryResult = submitEntry({
      dateStr: payload.dateStr,
      loai: payload.loai || "NHAP_SX",
      vung: payload.vung || "NORMAL",
      msp: payload.msp,
      bao: payload.bao,
      kg: payload.kg,
      ghiChu: payload.ghiChu || ""
    }, hasOuterLock);
    return entryResult;
  } catch (err) {
    return { success: false, message: "Lỗi: " + err.message };
  }
}

function batchSubmitEntryX5(payload, hasOuterLock) {
  return withDocLockCX5_(function () {
    try {
      const items = (payload && payload.items) ? payload.items : [];
      const lsc5SessionEntries = (payload && payload.lsc5SessionEntries) ? payload.lsc5SessionEntries : [];
      const lsc5Marks = (payload && payload.lsc5Marks) ? payload.lsc5Marks : [];

      if (!Array.isArray(items) || items.length === 0) {
        let lsc5WriteResult = null;
        let lsc5MarkResult = null;
        if (lsc5SessionEntries.length > 0) {
          lsc5WriteResult = ghiGhepCX5({ dateStr: payload.dateStr, sessionEntries: lsc5SessionEntries, groups: [] }, true);
        }
        if (lsc5Marks.length > 0) {
          lsc5MarkResult = danhDauXuatLSC5NoLock_({ marks: lsc5Marks, dateStr: payload.dateStr, loaiText: payload.loaiText });
        }
        const lsc5Ok = (!lsc5WriteResult || lsc5WriteResult.success !== false) && (!lsc5MarkResult || lsc5MarkResult.success !== false);
        return {
          success: lsc5Ok,
          count: 0,
          results: [],
          lsc5WriteResult: lsc5WriteResult,
          lsc5MarkResult: lsc5MarkResult,
          message: lsc5Ok ? "" : ((lsc5WriteResult && lsc5WriteResult.message) || (lsc5MarkResult && lsc5MarkResult.message) || "Lỗi ghi LSC5")
        };
      }

      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let idemCache = null;
      try { idemCache = CacheService.getScriptCache(); } catch (eC) { idemCache = null; }
      const itemIdemKeysToCache = [];
      const results = [];
      const byDate = {};

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it || !it.dateStr) {
          results.push({ key: it && it.key, msp: (it && it.msp) || "", success: false, message: "Thiếu ngày" });
          continue;
        }
        const itemReqId = it.requestId ? ("idem_cx5_" + String(it.requestId).slice(0, 80)) : "";
        if (itemReqId && idemCache) {
          try {
            if (idemCache.get(itemReqId)) {
              results.push({ key: it.key, msp: it.msp, ten: it.ten, vung: it.vung || "NORMAL", success: true, deduplicated: true, message: "Đã ghi trước đó (Idempotent)" });
              continue;
            }
          } catch (eGet) {}
        }
        if (!byDate[it.dateStr]) byDate[it.dateStr] = [];
        byDate[it.dateStr].push(it);
      }

      for (const dateStr in byDate) {
        const dateItems = byDate[dateStr];
        const date = parseLocalDateStr_(dateStr);
        if (isNaN(date.getTime())) {
          dateItems.forEach(it => results.push({ key: it.key, msp: it.msp, success: false, message: 'Ngày không hợp lệ' }));
          continue;
        }
        
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const sheetName = String(month);
        const sheet = ss.getSheetByName(sheetName);

        if (!sheet) {
          dateItems.forEach(it => results.push({ key: it.key, msp: it.msp, success: false, message: 'Chưa có sheet tháng' }));
          continue;
        }

        const baseCol = CONFIG.AF_COL_INDEX + (day - 1) * 8;
        const maxRowsToRead = Math.min(MONTH_SHEET_NUM_ROWS, Math.max(0, sheet.getMaxRows() - MONTH_SHEET_START_ROW + 1));
        if (maxRowsToRead <= 0) {
          dateItems.forEach(it => results.push({ key: it.key, msp: it.msp, success: false, message: 'Sheet tháng rỗng' }));
          continue;
        }

        const mspData = sheet.getRange(MONTH_SHEET_START_ROW, CONFIG.MSP_COL_IN_MONTH_SHEET, maxRowsToRead, 1).getValues();
        const dayValues = sheet.getRange(MONTH_SHEET_START_ROW, baseCol, maxRowsToRead, 8).getValues();

        const mspMapNormal = {};
        const mspMapFor = {};
        for (let i = 0; i < mspData.length; i++) {
          const rowNum = MONTH_SHEET_START_ROW + i;
          const m = String(mspData[i][0]).trim();
          if (!m) continue;
          if (isRowInRanges_(rowNum, VUNG_THUONG_RANGES)) {
            if (mspMapNormal[m] === undefined) mspMapNormal[m] = i;
          } else if (isRowInRanges_(rowNum, VUNG_FOR_RANGES)) {
            if (mspMapFor[m] === undefined) mspMapFor[m] = i;
          }
        }

        // Theo dõi các ô (dòng + cột) thực sự bị thay đổi
        const changedCellsMap = {};

        for (let i = 0; i < dateItems.length; i++) {
          const item = dateItems[i];
          if (!item.msp) {
            results.push({ key: item.key, msp: "", success: false, message: "Thiếu MSP" });
            continue;
          }

          const loaiKey = item.loai || "NHAP_SX";
          const rule = LOAI_RULES[loaiKey];
          if (!rule) {
            results.push({ key: item.key, msp: item.msp, success: false, message: "Loại không hợp lệ: " + loaiKey });
            continue;
          }

          const isFor = rule.dynamicVung ? (item.vung === "FOR") : (rule.ranges === VUNG_FOR_RANGES);
          const mspClean = String(item.msp).trim();
          const idx = isFor ? mspMapFor[mspClean] : mspMapNormal[mspClean];
          if (idx === undefined) {
            results.push({ key: item.key, msp: item.msp, success: false, message: 'Không tìm thấy MSP trong kho đã chọn' });
            continue;
          }

          const baoInput = item.bao ? Number(item.bao) : 0;
          const kgInput = item.kg ? Number(item.kg) : 0;
          if (!isFinite(baoInput) || !isFinite(kgInput)) {
            results.push({ key: item.key, msp: item.msp, success: false, message: 'Bao/Kg không phải số hợp lệ' });
            continue;
          }
          if (baoInput < 0 || kgInput < 0) {
            results.push({ key: item.key, msp: item.msp, success: false, message: 'Bao/Kg không thể là số âm' });
            continue;
          }
          if (baoInput === 0 && kgInput === 0) {
            results.push({ key: item.key, msp: item.msp, success: false, message: 'Bao và Kg không thể đồng thời bằng 0' });
            continue;
          }

          const offset = rule.offset || 0;
          const suffix = rule.suffix || 0;

          const existingBao = dayValues[idx][offset];
          const existingKg = dayValues[idx][offset + 1];
          const baoResult = combineValue_(existingBao, baoInput, suffix);
          const kgResult = combineValue_(existingKg, kgInput, suffix);

          if (!baoResult.ok) {
            results.push({ key: item.key, msp: item.msp, success: false, message: 'Ô BAO đang có loại khác (hậu tố .x' + baoResult.existingSuffix + ')' });
            continue;
          }
          if (!kgResult.ok) {
            results.push({ key: item.key, msp: item.msp, success: false, message: 'Ô KG đang có loại khác (hậu tố .x' + kgResult.existingSuffix + ')' });
            continue;
          }

          const newBao = Math.round(baoResult.val * 100) / 100;
          const newKg = Math.round(kgResult.val * 100) / 100;
          dayValues[idx][offset] = newBao;
          dayValues[idx][offset + 1] = newKg;

          const actualRowNum = MONTH_SHEET_START_ROW + idx;
          const targetCol = baseCol + offset;
          const cellKey = actualRowNum + "_" + targetCol;
          const prevNote = changedCellsMap[cellKey] ? changedCellsMap[cellKey].ghiChu : "";
          const itemNote = String(item.ghiChu || "").trim();
          const mergedNote = (prevNote && itemNote && prevNote !== itemNote) ? (prevNote + "\n" + itemNote) : (itemNote || prevNote);

          changedCellsMap[cellKey] = {
            row: actualRowNum,
            col: targetCol,
            bao: newBao,
            kg: newKg,
            ghiChu: mergedNote
          };

          if (item.requestId) {
            itemIdemKeysToCache.push({
              key: "idem_cx5_" + String(item.requestId).slice(0, 80),
              res: { success: true, message: 'Đã ghi vào sheet ' + sheetName + ', dòng ' + actualRowNum, newBao: newBao, newKg: newKg, vung: isFor ? "FOR" : "NORMAL" }
            });
          }

          results.push({ key: item.key, msp: item.msp, ten: item.ten, vung: isFor ? "FOR" : "NORMAL", success: true, message: 'Đã ghi vào sheet ' + sheetName + ', dòng ' + actualRowNum });
        }

        // Ghi CHÍNH XÁC từng dòng thay đổi - TUYỆT ĐỐI KHÔNG ghi đè toàn bộ cột làm mất công thức các dòng tổng (như dòng 537, 541...)
        const changedKeys = Object.keys(changedCellsMap);
        for (let k = 0; k < changedKeys.length; k++) {
          const rData = changedCellsMap[changedKeys[k]];
          sheet.getRange(rData.row, rData.col, 1, 2).setValues([[rData.bao, rData.kg]]);
          if (rData.ghiChu) {
            const noteCell = sheet.getRange(rData.row, rData.col + 1);
            const curNote = (typeof noteCell.getNote === 'function') ? String(noteCell.getNote() || '').trim() : '';
            const finalNote = (curNote && curNote.indexOf(rData.ghiChu) === -1) ? (curNote + '\n' + rData.ghiChu) : rData.ghiChu;
            noteCell.setNote(finalNote);
          }
        }
      }

      // Lưu cache idempotency cho từng item.requestId (chống cộng đúp 2x khi client timeout batch rồi retry qua submitEntryX5)
      if (idemCache && itemIdemKeysToCache.length > 0) {
        for (let ci = 0; ci < itemIdemKeysToCache.length; ci++) {
          try {
            idemCache.put(itemIdemKeysToCache[ci].key, JSON.stringify(itemIdemKeysToCache[ci].res), 600);
          } catch (ePutI) {}
        }
      }

      // Nếu có kèm lô Nhập Trả vùng X5 cần ghi vào LSC5 (bắt rõ kết quả thay vì nuốt lỗi)
      let lsc5WriteResult = null;
      if (lsc5SessionEntries.length > 0) {
        lsc5WriteResult = ghiGhepCX5({
          dateStr: payload.dateStr || (items[0] && items[0].dateStr),
          sessionEntries: lsc5SessionEntries,
          groups: []
        }, true);
      }

      // Nếu có kèm danh sách đánh dấu Xuất trên LSC5 (bắt rõ kết quả thay vì nuốt lỗi)
      let lsc5MarkResult = null;
      if (lsc5Marks.length > 0) {
        lsc5MarkResult = danhDauXuatLSC5NoLock_({
          marks: lsc5Marks,
          dateStr: payload.dateStr || (items[0] && items[0].dateStr),
          loaiText: payload.loaiText || ""
        });
      }

      const sheetOkCount = results.filter(function (r) { return r && r.success; }).length;
      const sheetFailCount = results.length - sheetOkCount;
      const lsc5WriteOk = !lsc5WriteResult || lsc5WriteResult.success !== false;
      const lsc5MarkOk = !lsc5MarkResult || lsc5MarkResult.success !== false;
      const overallOk = sheetOkCount > 0 && lsc5WriteOk && lsc5MarkOk;

      return {
        success: overallOk || (sheetOkCount > 0),
        partialError: sheetFailCount > 0 || !lsc5WriteOk || !lsc5MarkOk,
        sheetOkCount: sheetOkCount,
        sheetFailCount: sheetFailCount,
        lsc5WriteOk: lsc5WriteOk,
        lsc5MarkOk: lsc5MarkOk,
        lsc5WriteResult: lsc5WriteResult,
        lsc5MarkResult: lsc5MarkResult,
        results: results,
        message: !lsc5WriteOk ? ("Đã ghi Sheet tháng nhưng lỗi ghi LSC5: " + (lsc5WriteResult.message || "")) :
                 !lsc5MarkOk ? ("Đã ghi Sheet tháng nhưng lỗi đánh dấu LSC5: " + (lsc5MarkResult.message || "")) :
                 (sheetOkCount === 0 && results.length > 0 ? (results[0].message || "Không ghi được dòng nào") : "")
      };
    } catch (err) {
      return { success: false, message: "Lỗi batch: " + err.message };
    }
  }, hasOuterLock);
}
