const LOAI_LABELS_26_ = {
  NHAP_SX: 'Nhập SX',
  NHAP_TRA: 'Nhập Trả',
  NHAP_FOR: 'Nhập FOR',
  XUAT_SX: 'Xuất SX',
  XUAT_TRA: 'Xuất Trả',
  XUAT_GIACONG: 'Xuất Gia công',
  XUAT_VA: 'Xuất Vá',
  XUAT_BAN: 'Xuất Bán',
  XUAT_BT: 'Xuất Bình Thuận',
  XUAT_FOR: 'Xuất FOR'
};

function docThongTinSheetThangSidebar26_(sheet) {
  const thuongSet = new Set();
  const forSet = new Set();
  const tonX5Map = {};
  const tonX1Map = {};
  const maErpMap = {};

  if (!sheet) {
    return { thuongSet: thuongSet, forSet: forSet, tonX5Map: tonX5Map, tonX1Map: tonX1Map, maErpMap: maErpMap };
  }

  const startRow = MONTH_SHEET_START_ROW;
  const endRow = Math.min(MONTH_SHEET_END_ROW, sheet.getMaxRows());
  const numRows = endRow - startRow + 1;
  if (numRows <= 0) {
    return { thuongSet: thuongSet, forSet: forSet, tonX5Map: tonX5Map, tonX1Map: tonX1Map, maErpMap: maErpMap };
  }

  // Đọc 1 lần dải D..K: [0]=D(Mã ERP), [3]=G(MSP), [6]=J(Tồn Cuối Bao), [7]=K(Tồn Cuối Kg)
  const values = sheet.getRange(startRow, 4, numRows, 8).getValues();
  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const msp = String(r[3] == null ? '' : r[3]).trim();
    if (!msp) continue;
    const rowNum = startRow + i;
    const isFor = isRowInRanges_(rowNum, VUNG_FOR_RANGES);
    const isThuong = !isFor && isRowInRanges_(rowNum, VUNG_THUONG_RANGES);
    if (!isFor && !isThuong) continue;

    const maErp = String(r[0] == null ? '' : r[0]).trim();
    if (maErp && !maErpMap[msp]) maErpMap[msp] = maErp;

    const bao = parseCellNumber_(r[6]);
    const kg = parseCellNumber_(r[7]);

    if (isFor) {
      forSet.add(msp);
      if (!tonX1Map[msp]) tonX1Map[msp] = { bao: 0, kg: 0 };
      tonX1Map[msp].bao = Math.round((tonX1Map[msp].bao + bao) * 10) / 10;
      tonX1Map[msp].kg = Math.round((tonX1Map[msp].kg + kg) * 10) / 10;
    } else {
      thuongSet.add(msp);
      if (!tonX5Map[msp]) tonX5Map[msp] = { bao: 0, kg: 0 };
      tonX5Map[msp].bao = Math.round((tonX5Map[msp].bao + bao) * 10) / 10;
      tonX5Map[msp].kg = Math.round((tonX5Map[msp].kg + kg) * 10) / 10;
    }
  }

  return { thuongSet: thuongSet, forSet: forSet, tonX5Map: tonX5Map, tonX1Map: tonX1Map, maErpMap: maErpMap };
}

function khoiTaoFormSidebar26(dateStr, forceRefresh) {
  const t0 = Date.now();
  try {
    const date = parseLocalDateStr_(dateStr);
    if (isNaN(date.getTime())) {
      return { exists: false, sheetName: '', error: 'Ngày không hợp lệ', mspList: [] };
    }

    const sheetName = String(date.getMonth() + 1);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(sheetName);
    const exists = !!sheet;
    const cache = CacheService.getScriptCache();
    const cacheKey = 'mspSidebar26_v1_' + sheetName;

    if (forceRefresh) {
      try {
        cache.remove(cacheKey);
        cache.remove('mspListFull_v2_' + sheetName);
        cache.remove('vungSets_v2_' + sheetName);
        cache.remove('tonKhoDanhSach_v1');
      } catch (e) {}
      if (typeof plsClearEmCache_ === 'function') plsClearEmCache_();
    } else if (exists) {
      try {
        const cached = cache.get(cacheKey);
        if (cached) {
          const compact = JSON.parse(cached);
          if (Array.isArray(compact)) {
            const mspListFromCache = compact.map(function (c) {
              return {
                ten: c[0],
                msp: c[1],
                vung: c[2] === 1 ? 'X1' : 'X5',
                count: c[3] || 0,
                tonX5: { bao: c[4] || 0, kg: c[5] || 0 },
                tonX1: { bao: c[6] || 0, kg: c[7] || 0 },
                maErp: c[8] || ''
              };
            });
            return { exists: true, sheetName: sheetName, mspList: mspListFromCache, cached: true, _perf: { serverMs: Date.now() - t0 } };
          }
        }
      } catch (eC) {}
    }

    if (!exists) {
      return { exists: false, sheetName: sheetName, mspList: [], _perf: { serverMs: Date.now() - t0 } };
    }

    const listSheet = ss.getSheetByName(CONFIG.LIST_SHEET_NAME);
    if (!listSheet) {
      return { exists: true, sheetName: sheetName, error: 'Không tìm thấy sheet "' + CONFIG.LIST_SHEET_NAME + '"', mspList: [] };
    }

    const lastRow = listSheet.getLastRow();
    if (lastRow < CONFIG.LIST_START_ROW) {
      return { exists: true, sheetName: sheetName, mspList: [], _perf: { serverMs: Date.now() - t0 } };
    }

    const listVals = listSheet.getRange(CONFIG.LIST_START_ROW, 1, lastRow - CONFIG.LIST_START_ROW + 1, 4).getValues();
    const info = docThongTinSheetThangSidebar26_(sheet);

    const mspList = [];
    const compactRows = [];

    for (let i = 0; i < listVals.length; i++) {
      const r = listVals[i];
      const ten = String(r[CONFIG.LIST_COL_TEN - 1] || '').trim();
      const msp = String(r[CONFIG.LIST_COL_MSP - 1] || '').trim();
      if (!ten || !msp) continue;

      const countThuong = Number(r[CONFIG.LIST_COL_SOLAN_THUONG - 1]) || 0;
      const countFor = Number(r[CONFIG.LIST_COL_SOLAN_FOR - 1]) || 0;
      const coThuong = info.thuongSet.has(msp);
      const coFor = info.forSet.has(msp);
      const t5 = info.tonX5Map[msp] || { bao: 0, kg: 0 };
      const t1 = info.tonX1Map[msp] || { bao: 0, kg: 0 };
      const maErp = info.maErpMap[msp] || '';

      const pushEntry = function (dispTen, vungLabel, cnt) {
        mspList.push({
          ten: dispTen,
          msp: msp,
          vung: vungLabel,
          count: cnt,
          tonX5: { bao: t5.bao, kg: t5.kg },
          tonX1: { bao: t1.bao, kg: t1.kg },
          maErp: maErp
        });
        compactRows.push([dispTen, msp, vungLabel === 'X1' ? 1 : 0, cnt, t5.bao, t5.kg, t1.bao, t1.kg, maErp]);
      };

      if (coThuong && coFor) {
        pushEntry(ten, 'X5', countThuong);
        pushEntry(ten + ' X1', 'X1', countFor);
      } else if (coFor) {
        pushEntry(ten, 'X1', countFor);
      } else {
        pushEntry(ten, 'X5', countThuong);
      }
    }

    try {
      const jsonStr = JSON.stringify(compactRows);
      if (jsonStr.length < 95000) cache.put(cacheKey, jsonStr, 14400);
    } catch (ePut) {}

    return { exists: true, sheetName: sheetName, mspList: mspList, _perf: { serverMs: Date.now() - t0 } };
  } catch (err) {
    return { exists: false, sheetName: '', error: err.message, mspList: [] };
  }
}

function batchSubmitEntriesSidebar26(payloadList) {
  const t0 = Date.now();
  if (!Array.isArray(payloadList) || payloadList.length === 0) {
    return { success: false, message: 'Danh sách trống', results: [] };
  }

  const lock = LockService.getDocumentLock();
  let lockReleased = false;
  try {
    lock.waitLock(15000);
    const tLock = Date.now();

    const batchItems = [];
    const metaByIdx = [];
    const entryIds = [];

    for (let i = 0; i < payloadList.length; i++) {
      const p = payloadList[i] || {};
      const entryId = 'SB26_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 6);
      entryIds.push(entryId);

      const loai = String(p.loai || 'NHAP_SX').trim();
      const loaiLabel = LOAI_LABELS_26_[loai] || loai;
      const vung26 = (p.vung === 'X1' || p.vung === 'FOR') ? 'FOR' : 'NORMAL';
      const vungLabel = vung26 === 'FOR' ? 'X1' : 'X5';
      const isPlsLoai = (loai === 'XUAT_SX' || loai === 'NHAP_TRA');
      const hasAllocs = isPlsLoai && Array.isArray(p.plsAllocations) && p.plsAllocations.length > 0;

      const ghiChuUser = p.ghiChuUser !== undefined ? String(p.ghiChuUser || '').trim() : String(p.ghiChu || '').trim();
      let finalGhiChu = String(p.ghiChu || '').trim();
      if (hasAllocs && typeof plsBuildEmNote_ === 'function' && p.ghiChuUser === undefined) {
        finalGhiChu = plsBuildEmNote_(p.plsAllocations, ghiChuUser);
      }

      batchItems.push({
        key: String(i),
        dateStr: p.dateStr || '',
        loai: loai,
        vung: vung26,
        msp: String(p.msp || '').trim(),
        ten: String(p.qcFallback || p.ten || '').trim(),
        bao: p.bao,
        kg: p.kg,
        ghiChu: finalGhiChu
      });

      metaByIdx.push({
        entryId: entryId,
        loai: loai,
        loaiLabel: loaiLabel,
        vung26: vung26,
        vungLabel: vungLabel,
        ghiChuUser: ghiChuUser,
        hasAllocs: hasAllocs,
        payload: p
      });
    }

    const batchRes = batchSubmitEntryX5({ items: batchItems, dateStr: (payloadList[0] && payloadList[0].dateStr) || '' }, true);
    const rawResults = (batchRes && Array.isArray(batchRes.results)) ? batchRes.results : [];
    const byKey = {};
    for (let j = 0; j < rawResults.length; j++) {
      if (rawResults[j] && rawResults[j].key !== undefined) {
        byKey[String(rawResults[j].key)] = rawResults[j];
      }
    }

    const outResults = [];
    const lsc5MarkTasks = [];
    const plsSyncTasks = [];
    const dirtyMonths = {};

    for (let i = 0; i < payloadList.length; i++) {
      const meta = metaByIdx[i];
      const p = meta.payload;
      const r = byKey[String(i)] || rawResults[i] || { success: false, message: 'Không có phản hồi ghi dữ liệu' };
      const vungFinal = r.vung ? (r.vung === 'FOR' ? 'X1' : 'X5') : meta.vungLabel;

      const outItem = {
        success: !!r.success,
        message: r.message || '',
        entryId: meta.entryId,
        vung: vungFinal,
        loaiLabel: meta.loaiLabel,
        qc: String(p.qcFallback || p.ten || '').trim()
      };

      if (outItem.success) {
        const dObj = parseLocalDateStr_(p.dateStr);
        if (!isNaN(dObj.getTime())) {
          dirtyMonths[String(dObj.getMonth() + 1)] = true;
        }

        if (typeof ghiLichSu === 'function') {
          ghiLichSu({
            dateStr: p.dateStr || '',
            loaiText: meta.loaiLabel,
            ten: outItem.qc,
            msp: String(p.msp || '').trim(),
            bao: Number(p.bao) || 0,
            kg: Number(p.kg) || 0,
            vung: vungFinal === 'X1' ? 'FOR' : 'NORMAL'
          });
        }

        if (meta.loai.indexOf('XUAT_') === 0 && p.lsc5Mark && typeof p.lsc5Mark === 'object') {
          const m = p.lsc5Mark;
          lsc5MarkTasks.push({
            idx: i,
            mark: {
              type: m.type === 'BAG' ? 'BAG' : 'LOT',
              source: 'LSC5',
              msp: String(p.msp || m.msp || '').trim(),
              row: Number(m.row || m.lotRow) || 0,
              lotRow: Number(m.lotRow || m.row) || 0,
              palletId: String(m.palletId || '').trim(),
              bagRow: Number(m.bagRow) || 0,
              bagCol: Number(m.bagCol) || 0,
              bao: Number(m.bao || p.bao) || 0,
              kg: Number(m.kg || p.kg) || 0,
              ngayXuat: p.dateStr || '',
              loaiText: meta.loaiLabel
            }
          });
        }

        if (meta.hasAllocs) {
          plsSyncTasks.push({
            resIdx: i,
            entryId: meta.entryId,
            dateStr: p.dateStr || '',
            loai: meta.loai,
            ghiChuUser: meta.ghiChuUser,
            allocations: p.plsAllocations
          });
        }
      }

      outResults.push(outItem);
    }

    if (lsc5MarkTasks.length > 0 && typeof danhDauXuatLSC5NoLock_ === 'function') {
      const mRes5 = danhDauXuatLSC5NoLock_({
        marks: lsc5MarkTasks.map(function (t) { return t.mark; }),
        dateStr: lsc5MarkTasks[0].mark.ngayXuat,
        loaiText: lsc5MarkTasks[0].mark.loaiText
      });
      const ok5 = !!(mRes5 && mRes5.success !== false);
      lsc5MarkTasks.forEach(function (t) {
        outResults[t.idx].markedSource = 'LSC5';
        outResults[t.idx].markOk = ok5;
        if (!ok5) outResults[t.idx].markMessage = (mRes5 && mRes5.message) || 'Lỗi đánh dấu LSC5';
      });
    }

    const monthKeys = Object.keys(dirtyMonths);
    if (monthKeys.length > 0) {
      try {
        const c = CacheService.getScriptCache();
        monthKeys.forEach(function (mk) {
          c.remove('mspSidebar26_v1_' + mk);
        });
      } catch (eCache) {}
    }

    SpreadsheetApp.flush();
    try { lock.releaseLock(); } catch (eRel) {}
    lockReleased = true;

    if (plsSyncTasks.length > 0 && typeof plsSyncEntriesAfterSave_ === 'function') {
      try {
        const pRes = plsSyncEntriesAfterSave_(plsSyncTasks, false);
        const byId = (pRes && pRes.byEntryId) || {};
        plsSyncTasks.forEach(function (t) {
          const rItem = outResults[t.resIdx];
          const itemRes = byId[t.entryId];
          if (itemRes && itemRes.ok) {
            rItem.plsSyncOk = true;
            rItem.plsRows = itemRes.rows || [];
          } else {
            rItem.plsSyncOk = false;
            rItem.plsSyncQueued = !!(itemRes ? itemRes.queued : (pRes && pRes.queued));
            rItem.plsSyncMsg = (itemRes && itemRes.message) || (pRes && pRes.message) || 'Lỗi đồng bộ Phát Chỉ Dệt';
          }
        });
      } catch (ePls) {
        plsSyncTasks.forEach(function (t) {
          outResults[t.resIdx].plsSyncOk = false;
          outResults[t.resIdx].plsSyncQueued = false;
          outResults[t.resIdx].plsSyncMsg = ePls.message;
        });
      }
    }

    const anyOk = outResults.some(function (r) { return r && r.success; });
    return {
      success: anyOk,
      results: outResults,
      _perf: { lockMs: tLock - t0, serverMs: Date.now() - t0 }
    };
  } catch (err) {
    return { success: false, message: 'Lỗi ghi dữ liệu: ' + err.message, results: [] };
  } finally {
    if (!lockReleased) {
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function layTonChuaXuatChoSidebar26() {
  const t0 = Date.now();
  try {
    const r5 = (typeof layTonChuaXuatLSC5 === 'function') ? layTonChuaXuatLSC5({}) : { success: true, itemsByMsp: {} };
    return {
      success: true,
      lsc5: (r5 && r5.itemsByMsp) ? r5.itemsByMsp : {},
      lscx: {},
      _perf: { serverMs: Date.now() - t0 }
    };
  } catch (err) {
    return { success: false, error: err.message, lsc5: {}, lscx: {} };
  }
}

function danhDauXuatNhanhSidebar26(payload) {
  const t0 = Date.now();
  try {
    const lsc5Marks = (payload && Array.isArray(payload.lsc5Marks)) ? payload.lsc5Marks : [];
    const dateStr = (payload && payload.dateStr) || '';
    const loaiText = (payload && payload.loaiText) || 'Đã xuất';

    if (lsc5Marks.length === 0) {
      return { success: true, count: 0, skippedCount: 0, message: '', _perf: { serverMs: Date.now() - t0 } };
    }

    const r5 = (typeof danhDauXuatLSC5 === 'function')
      ? danhDauXuatLSC5({ marks: lsc5Marks, dateStr: dateStr, loaiText: loaiText }, false)
      : { success: false, message: 'Thiếu hàm danhDauXuatLSC5' };

    const ok5 = !r5 || r5.success !== false;
    return {
      success: ok5,
      count: Number(r5 && r5.count) || 0,
      skippedCount: 0,
      message: ok5 ? '' : ((r5 && r5.message) || 'Lỗi đánh dấu LSC5'),
      _perf: { serverMs: Date.now() - t0 }
    };
  } catch (err) {
    return { success: false, message: 'Lỗi đánh dấu nhanh: ' + err.message };
  }
}

function capNhatNhieuSoLanDungSidebar26(countMap) {
  if (!countMap || typeof countMap !== 'object') return;
  const keys = Object.keys(countMap);
  if (!keys.length) return;

  withDocLockCX5_(function () {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const listSheet = ss.getSheetByName(CONFIG.LIST_SHEET_NAME);
    if (!listSheet) return;
    const lastRow = listSheet.getLastRow();
    if (lastRow < CONFIG.LIST_START_ROW) return;

    const numRows = lastRow - CONFIG.LIST_START_ROW + 1;
    const data = listSheet.getRange(CONFIG.LIST_START_ROW, CONFIG.LIST_COL_MSP, numRows, 3).getValues();
    const rowIdxByMsp = {};
    const countsCD = [];
    for (let i = 0; i < data.length; i++) {
      const m = String(data[i][0] || '').trim();
      if (m && rowIdxByMsp[m] === undefined) rowIdxByMsp[m] = i;
      countsCD.push([Number(data[i][1]) || 0, Number(data[i][2]) || 0]);
    }

    let changed = false;
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k];
      const inc = Number(countMap[key]) || 0;
      if (inc <= 0) continue;
      const parts = key.split('|');
      const msp = String(parts[0] || '').trim();
      const vung = String(parts[1] || 'X5').trim().toUpperCase();
      const idx = rowIdxByMsp[msp];
      if (idx === undefined) continue;
      if (vung === 'X1' || vung === 'FOR') {
        countsCD[idx][1] = (countsCD[idx][1] || 0) + inc;
      } else {
        countsCD[idx][0] = (countsCD[idx][0] || 0) + inc;
      }
      changed = true;
    }

    if (changed) {
      listSheet.getRange(CONFIG.LIST_START_ROW, CONFIG.LIST_COL_SOLAN_THUONG, numRows, 2).setValues(countsCD);
    }
  }, false);
}

function layLichSuSidebar26(dateStr) {
  return layLichSu(dateStr);
}
