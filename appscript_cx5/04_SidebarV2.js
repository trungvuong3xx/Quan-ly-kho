const CX1_EXTERNAL_CFG_26_ = {
  SPREADSHEET_ID: '1B8GJ5KRnEH4deU2gTkciKuSeT6wAdtVhSPjNR5_oEAg',
  SHEET_NAME: 'CX1',
  START_ROW: 5
};

function formatNgayNganCX1Ext26_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd/MM');
  }
  const s = String(val).trim().split(/[\sT]/)[0];
  let p = s.split('/');
  if (p.length >= 2) {
    if (p.length >= 3 && p[0].length === 4) return p[2].padStart(2, '0') + '/' + p[1].padStart(2, '0');
    return p[0].padStart(2, '0') + '/' + p[1].padStart(2, '0');
  }
  p = s.split('-');
  if (p.length === 3) {
    if (p[0].length === 4) return p[2].padStart(2, '0') + '/' + p[1].padStart(2, '0');
    return p[0].padStart(2, '0') + '/' + p[1].padStart(2, '0');
  }
  return s;
}

function parseNgayCX1Ext26ToNum_(val) {
  if (!val) return 0;
  if (val instanceof Date) {
    return parseInt(Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyyMMdd'), 10) || 0;
  }
  const s = String(val).trim().split(/[\sT]/)[0];
  let p = s.split('/');
  if (p.length === 3) {
    if (p[0].length === 4) return parseInt(p[0] + p[1].padStart(2, '0') + p[2].padStart(2, '0'), 10) || 0;
    return parseInt(p[2] + p[1].padStart(2, '0') + p[0].padStart(2, '0'), 10) || 0;
  }
  p = s.split('-');
  if (p.length === 3) {
    if (p[0].length === 4) return parseInt(p[0] + p[1].padStart(2, '0') + p[2].padStart(2, '0'), 10) || 0;
    return parseInt(p[2] + p[1].padStart(2, '0') + p[0].padStart(2, '0'), 10) || 0;
  }
  return 0;
}

function formatNgayDayDuCX1Ext26_(val) {
  if (!val) return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
  if (val instanceof Date) return Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  const s = String(val).trim();
  const p = s.split('-');
  if (p.length === 3 && p[0].length === 4) {
    return p[2].padStart(2, '0') + '/' + p[1].padStart(2, '0') + '/' + p[0];
  }
  return s;
}

function layTonChuaXuatCX1Ext26_() {
  try {
    const cx1Ss = SpreadsheetApp.openById(CX1_EXTERNAL_CFG_26_.SPREADSHEET_ID);
    const sh = cx1Ss.getSheetByName(CX1_EXTERNAL_CFG_26_.SHEET_NAME);
    if (!sh) return { success: true, itemsByMsp: {} };

    const lastRow = sh.getLastRow();
    if (lastRow < CX1_EXTERNAL_CFG_26_.START_ROW) return { success: true, itemsByMsp: {} };

    const numRows = lastRow - CX1_EXTERNAL_CFG_26_.START_ROW + 1;
    const data = sh.getRange(CX1_EXTERNAL_CFG_26_.START_ROW, 2, numRows, 9).getValues();
    const itemsByMsp = {};

    for (let i = 0; i < data.length; i++) {
      const r = data[i];
      const rowNum = CX1_EXTERNAL_CFG_26_.START_ROW + i;
      const msp = String(r[0] || '').trim();
      const ten = String(r[1] || '').trim();
      if (!msp) continue;

      const trangThaiG = String(r[5] || '').trim().toUpperCase();
      if (trangThaiG === 'ĐÃ XUẤT' || trangThaiG === 'DA XUAT') continue;

      const baoGoc = Number(r[2]) || 0;
      const kgGoc = Math.round((parseFloat(r[3]) || 0) * 100) / 100;
      const tonJ = String(r[8] || '').trim();

      let conBao = baoGoc;
      let conKg = kgGoc;
      if (trangThaiG === 'CÒN' && tonJ) {
        const m = tonJ.match(/^([\d.,]+)\s*\((\d+)\)$/);
        if (m) {
          conKg = Math.round((parseFloat(String(m[1]).replace(',', '.')) || 0) * 100) / 100;
          conBao = parseInt(m[2], 10) || 0;
        }
      }

      if (conBao <= 0 || conKg <= 0) continue;

      const ngayNgan = formatNgayNganCX1Ext26_(r[4]);
      if (!itemsByMsp[msp]) itemsByMsp[msp] = [];
      itemsByMsp[msp].push({
        source: 'CX1',
        row: rowNum,
        msp: msp,
        ten: ten,
        ngay: formatNgayDayDuCX1Ext26_(r[4]),
        ngayNum: parseNgayCX1Ext26ToNum_(r[4]),
        ngayNgan: ngayNgan,
        bao: conBao,
        kg: conKg,
        trangThai: trangThaiG,
        loaiNhap: 'Chỉ X1',
        vung: 'X1',
        bags: []
      });
    }

    Object.keys(itemsByMsp).forEach(function (k) {
      itemsByMsp[k].sort(function (a, b) {
        if ((b.ngayNum || 0) !== (a.ngayNum || 0)) return (b.ngayNum || 0) - (a.ngayNum || 0);
        return (Number(b.row) || 0) - (Number(a.row) || 0);
      });
    });

    return { success: true, itemsByMsp: itemsByMsp };
  } catch (err) {
    return { success: false, itemsByMsp: {}, error: err.message };
  }
}

function danhDauXuatCX1Ext26_(marks, dateStr, loaiText) {
  if (!Array.isArray(marks) || marks.length === 0) {
    return { success: true, count: 0, skippedCount: 0, errors: [] };
  }

  const sLock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = sLock.tryLock(10000);
    const cx1Ss = SpreadsheetApp.openById(CX1_EXTERNAL_CFG_26_.SPREADSHEET_ID);
    const sh = cx1Ss.getSheetByName(CX1_EXTERNAL_CFG_26_.SHEET_NAME);
    if (!sh) return { success: false, count: 0, skippedCount: 0, errors: [], message: 'Không tìm thấy sheet CX1' };

    const defaultNgay = formatNgayDayDuCX1Ext26_(dateStr);
    const defaultLoai = String(loaiText || 'Đã xuất').trim();
    const lastRow = sh.getLastRow();
    let updatedCount = 0;
    let skippedCount = 0;
    const errors = [];
    const hardErrors = [];

    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      if (!m) continue;
      const row = Number(m.row || m.lotRow);
      if (!Number.isInteger(row) || row < CX1_EXTERNAL_CFG_26_.START_ROW || row > lastRow) {
        skippedCount++;
        const msg = 'Dòng CX1 không hợp lệ: ' + row;
        errors.push(msg);
        hardErrors.push(msg);
        continue;
      }

      const rowData = sh.getRange(row, 2, 1, 9).getValues()[0];
      const rowMsp = String(rowData[0] || '').trim();
      const reqMsp = String(m.msp || '').trim();
      if (reqMsp && rowMsp && rowMsp !== reqMsp) {
        skippedCount++;
        const msg = 'Dòng ' + row + ' lệch MSP (Sheet: ' + rowMsp + ', yêu cầu: ' + reqMsp + ')';
        errors.push(msg);
        hardErrors.push(msg);
        continue;
      }

      const trangThaiG = String(rowData[5] || '').trim().toUpperCase();
      if (trangThaiG === 'ĐÃ XUẤT' || trangThaiG === 'DA XUAT') {
        skippedCount++;
        errors.push('Dòng ' + row + ' đã được đánh dấu ĐÃ XUẤT trước đó');
        continue;
      }

      const mNgay = m.ngayXuat ? formatNgayDayDuCX1Ext26_(m.ngayXuat) : defaultNgay;
      const mLoai = String(m.loaiText || defaultLoai).trim();

      if (m.type === 'LOT' && !m.isPartial) {
        sh.getRange(row, 7, 1, 4).setValues([['ĐÃ XUẤT', mNgay, mLoai, '']]);
        updatedCount++;
      } else {
        let conBao = Number(rowData[2]) || 0;
        let conKg = Math.round((parseFloat(rowData[3]) || 0) * 100) / 100;
        const tonJ = String(rowData[8] || '').trim();
        if (trangThaiG === 'CÒN' && tonJ) {
          const match = tonJ.match(/^([\d.,]+)\s*\((\d+)\)$/);
          if (match) {
            conKg = Math.round((parseFloat(String(match[1]).replace(',', '.')) || 0) * 100) / 100;
            conBao = parseInt(match[2], 10) || 0;
          }
        }
        const baoXuat = Number(m.bao);
        const kgXuat = Math.round((parseFloat(m.kg) || 0) * 100) / 100;
        if (!isFinite(baoXuat) || baoXuat <= 0 || !isFinite(kgXuat) || kgXuat < 0) {
          skippedCount++;
          const msg = 'Dòng ' + row + ' số bao/kg xuất không hợp lệ';
          errors.push(msg);
          hardErrors.push(msg);
          continue;
        }
        const newBao = conBao - baoXuat;
        const newKg = Math.round((conKg - kgXuat) * 100) / 100;
        if (newBao <= 0 || newKg <= 0.05) {
          sh.getRange(row, 7, 1, 4).setValues([['ĐÃ XUẤT', mNgay, mLoai, '']]);
        } else {
          sh.getRange(row, 7, 1, 4).setValues([['CÒN', mNgay, mLoai, newKg + '(' + newBao + ')']]);
        }
        updatedCount++;
      }
    }

    SpreadsheetApp.flush();
    const ok = updatedCount > 0 || hardErrors.length === 0;
    return {
      success: ok,
      count: updatedCount,
      skippedCount: skippedCount,
      errors: errors,
      message: (!ok && hardErrors.length > 0) ? hardErrors[0] : ''
    };
  } catch (err) {
    return { success: false, count: 0, skippedCount: 0, errors: [err.message], message: 'Lỗi đánh dấu CX1: ' + err.message };
  } finally {
    if (hasLock) {
      try { sLock.releaseLock(); } catch (e) {}
    }
  }
}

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
    const cx1MarkTasks = [];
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
          const mSrcRaw = String(m.source || 'LSC5').toUpperCase();
          const isCx1Mark = (mSrcRaw === 'CX1' || mSrcRaw === 'LSCX');
          const markObj = {
            type: m.type === 'BAG' ? 'BAG' : 'LOT',
            source: isCx1Mark ? 'CX1' : 'LSC5',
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
          };
          if (isCx1Mark) cx1MarkTasks.push({ idx: i, mark: markObj });
          else lsc5MarkTasks.push({ idx: i, mark: markObj });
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

    if (cx1MarkTasks.length > 0) {
      cx1MarkTasks.forEach(function (t) {
        const mResX = danhDauXuatCX1Ext26_([t.mark], t.mark.ngayXuat, t.mark.loaiText);
        const okX = !!(mResX && mResX.success !== false && (Number(mResX.count) || 0) > 0);
        outResults[t.idx].markedSource = 'CX1';
        outResults[t.idx].markOk = okX;
        if (!okX) {
          outResults[t.idx].markMessage = (mResX && (mResX.message || (mResX.errors && mResX.errors[0]))) || 'Không đánh dấu được trên CX1';
        }
      });
    }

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
    const rX = layTonChuaXuatCX1Ext26_();
    return {
      success: true,
      lsc5: (r5 && r5.itemsByMsp) ? r5.itemsByMsp : {},
      lscx: (rX && rX.itemsByMsp) ? rX.itemsByMsp : {},
      cx1Error: (rX && rX.error) ? rX.error : '',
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
    const lscxMarks = (payload && Array.isArray(payload.lscxMarks)) ? payload.lscxMarks : [];
    const dateStr = (payload && payload.dateStr) || '';
    const loaiText = (payload && payload.loaiText) || 'Đã xuất';

    let r5 = { success: true, count: 0 };
    let rX = { success: true, count: 0, skippedCount: 0, message: '' };

    if (lsc5Marks.length > 0) {
      r5 = (typeof danhDauXuatLSC5 === 'function')
        ? danhDauXuatLSC5({ marks: lsc5Marks, dateStr: dateStr, loaiText: loaiText }, false)
        : { success: false, message: 'Thiếu hàm danhDauXuatLSC5' };
    }
    if (lscxMarks.length > 0) {
      rX = danhDauXuatCX1Ext26_(lscxMarks, dateStr, loaiText);
    }

    const ok5 = !r5 || r5.success !== false;
    const okX = !rX || rX.success !== false;
    return {
      success: ok5 && okX,
      count: (Number(r5 && r5.count) || 0) + (Number(rX && rX.count) || 0),
      skippedCount: Number(rX && rX.skippedCount) || 0,
      message: !ok5 ? ((r5 && r5.message) || 'Lỗi đánh dấu LSC5') : (!okX ? ((rX && rX.message) || 'Lỗi đánh dấu CX1') : ''),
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
