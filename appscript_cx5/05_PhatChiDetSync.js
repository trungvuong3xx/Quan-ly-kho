const PLS_SYNC_CFG = {
  SPREADSHEET_ID: '1sxdc1tduMs2ATpl2Aoo6mAVE9yyE_Ngofmrl0-y5SUw',
  TARGET_SHEET: 'PHÁT CHỈ DỆT 編網領線',
  LSX_SHEET: 'LSX',
  TC_SHEET: 'tieu chuan',
  LS_SHEET: 'LS',
  START_ROW: 3,
  LSX_START_ROW: 5,
  TC_START_ROW: 4,
  COL_SYNC_ID: 20,
  WASTE_FACTOR: 1.03,
  OVER_LIMIT_KG: -1000,
  CACHE_META_KEY: 'pls_em_meta_v1',
  CACHE_CHUNK_PREFIX: 'pls_em_c_',
  CACHE_TTL_SEC: 300,
  CACHE_CHUNK_SIZE: 75000,
  QUEUE_PROP_KEY: 'SYNC_PLS_QUEUE_V1'
};

function plsParseDateVN_(raw) {
  if (raw instanceof Date) {
    if (isNaN(raw.getTime())) return new Date(NaN);
    return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return new Date(NaN);
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    return new Date(parseInt(dmy[3], 10), parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10));
  }
  const parsed = parseLocalDateStr_(s);
  if (isNaN(parsed.getTime())) return new Date(NaN);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function plsFormatYmd_(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function plsNum_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v == null || v === '' || v === '-') return 0;
  const s = String(v).replace(/,/g, '').trim();
  const n = Number(s);
  return isFinite(n) ? n : 0;
}

function plsRound1_(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

function plsRound2_(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function plsCleanStr_(v) {
  if (v == null) return '';
  return String(v).replace(/\s+/g, ' ').trim();
}

function plsNormDon_(raw) {
  const s = String(raw == null ? '' : raw).replace(/\s+/g, '').toUpperCase();
  if (!s) return '';
  return s.indexOf('EM') === 0 ? s : ('EM' + s);
}

function plsReadEmCache_() {
  try {
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get(PLS_SYNC_CFG.CACHE_META_KEY);
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    if (!meta || !meta.count || meta.count < 1) return null;

    const keys = [];
    for (let i = 0; i < meta.count; i++) {
      keys.push(PLS_SYNC_CFG.CACHE_CHUNK_PREFIX + i);
    }
    const parts = cache.getAll(keys);
    let joined = '';
    for (let i = 0; i < keys.length; i++) {
      if (!parts[keys[i]]) return null;
      joined += parts[keys[i]];
    }
    return JSON.parse(joined);
  } catch (e) {
    return null;
  }
}

function plsWriteEmCache_(compactRows) {
  try {
    const json = JSON.stringify(compactRows || []);
    const size = PLS_SYNC_CFG.CACHE_CHUNK_SIZE;
    const count = Math.max(1, Math.ceil(json.length / size));
    const payload = {};
    for (let i = 0; i < count; i++) {
      payload[PLS_SYNC_CFG.CACHE_CHUNK_PREFIX + i] = json.slice(i * size, (i + 1) * size);
    }
    payload[PLS_SYNC_CFG.CACHE_META_KEY] = JSON.stringify({ count: count, ts: Date.now() });
    CacheService.getScriptCache().putAll(payload, PLS_SYNC_CFG.CACHE_TTL_SEC);
  } catch (e) {}
}

function plsClearEmCache_() {
  try {
    const cache = CacheService.getScriptCache();
    const keys = [PLS_SYNC_CFG.CACHE_META_KEY];
    for (let i = 0; i < 12; i++) keys.push(PLS_SYNC_CFG.CACHE_CHUNK_PREFIX + i);
    cache.removeAll(keys);
  } catch (e) {}
}

function layDanhSachDonEMChoSidebar(forceRefresh) {
  const t0 = Date.now();
  try {
    if (!forceRefresh) {
      const cached = plsReadEmCache_();
      if (Array.isArray(cached)) {
        return {
          success: true,
          targetSheet: PLS_SYNC_CFG.TARGET_SHEET,
          overLimitKg: PLS_SYNC_CFG.OVER_LIMIT_KG,
          items: cached,
          cached: true,
          _perf: { serverMs: Date.now() - t0 }
        };
      }
    }

    const plsSs = SpreadsheetApp.openById(PLS_SYNC_CFG.SPREADSHEET_ID);
    const shTarget = plsSs.getSheetByName(PLS_SYNC_CFG.TARGET_SHEET);
    const shLsx = plsSs.getSheetByName(PLS_SYNC_CFG.LSX_SHEET);
    const shTc = plsSs.getSheetByName(PLS_SYNC_CFG.TC_SHEET);

    if (!shTarget || !shLsx || !shTc) {
      return {
        success: false,
        error: 'Thiếu sheet trên PHÁT LIỆU SX (' + PLS_SYNC_CFG.TARGET_SHEET + ' / LSX / tieu chuan)',
        items: []
      };
    }

    const tcMap = {};
    const tcLastRow = shTc.getLastRow();
    if (tcLastRow >= PLS_SYNC_CFG.TC_START_ROW) {
      const tcVals = shTc.getRange(
        PLS_SYNC_CFG.TC_START_ROW, 2,
        tcLastRow - PLS_SYNC_CFG.TC_START_ROW + 1, 24
      ).getValues();
      for (let i = 0; i < tcVals.length; i++) {
        const sp = String(tcVals[i][0] || '').trim();
        if (!sp || tcMap[sp]) continue;
        const pt = plsNum_(tcVals[i][18]);
        const pb = plsNum_(tcVals[i][19]);
        const xRaw = plsCleanStr_(tcVals[i][22]);
        const yRaw = plsCleanStr_(tcVals[i][23]);
        tcMap[sp] = {
          pt: pt,
          pb: pb,
          maBien: (xRaw === '-' ? '' : xRaw),
          qcBien: (yRaw === '-' ? '' : yRaw)
        };
      }
    }

    const issuedThan = {};
    const issuedBien = {};
    const lastTargetRowMap = {};
    const tLastRow = shTarget.getLastRow();
    if (tLastRow >= PLS_SYNC_CFG.START_ROW) {
      const tVals = shTarget.getRange(
        PLS_SYNC_CFG.START_ROW, 2,
        tLastRow - PLS_SYNC_CFG.START_ROW + 1, 17
      ).getValues();
      for (let i = 0; i < tVals.length; i++) {
        const em = plsNormDon_(tVals[i][0]);
        if (!em) continue;
        const nVal = plsNum_(tVals[i][12]);
        const pVal = plsNum_(tVals[i][14]);
        const qVal = plsNum_(tVals[i][15]);
        const rVal = plsNum_(tVals[i][16]);
        issuedThan[em] = (issuedThan[em] || 0) + (nVal - qVal);
        issuedBien[em] = (issuedBien[em] || 0) + (pVal - rVal);
        lastTargetRowMap[em] = PLS_SYNC_CFG.START_ROW + i;
      }
    }

    const seenEm = {};
    const compactRows = [];
    const lsxLastRow = shLsx.getLastRow();
    if (lsxLastRow >= PLS_SYNC_CFG.LSX_START_ROW) {
      const lsxVals = shLsx.getRange(
        PLS_SYNC_CFG.LSX_START_ROW, 1,
        lsxLastRow - PLS_SYNC_CFG.LSX_START_ROW + 1, 30
      ).getValues();

      for (let i = 0; i < lsxVals.length; i++) {
        const row = lsxVals[i];
        const em = plsNormDon_(row[0]);
        if (!em || seenEm[em]) continue;
        seenEm[em] = true;

        const sp = String(row[10] || '').trim();
        const tam = plsNum_(row[17]);
        const tlDh = plsNum_(row[19]);
        const tcTp = plsNum_(row[21]);
        const baseKg = tlDh > 0 ? tlDh : (tam * tcTp);
        const lastTRow = lastTargetRowMap[em] || 0;
        if (baseKg <= 0 && lastTRow === 0) continue;

        const g = baseKg * PLS_SYNC_CFG.WASTE_FACTOR;
        const tc = tcMap[sp];
        let dmThan = g;
        let dmBien = 0;
        if (tc) {
          if (tc.pt > 0) dmThan = g * tc.pt;
          else if (tc.pb > 0) dmThan = 0;
          if (tc.pb > 0) dmBien = g * tc.pb;
        }

        const conThan = plsRound1_(dmThan - (issuedThan[em] || 0));
        const conBien = plsRound1_(dmBien - (issuedBien[em] || 0));
        const erpChi = plsCleanStr_(row[28]);
        let qcChi = plsCleanStr_(row[29]);
        if (qcChi === '-') qcChi = '';
        if (qcChi.length > 70) qcChi = qcChi.slice(0, 70);

        compactRows.push([
          em,
          erpChi,
          qcChi,
          tc ? tc.maBien : '',
          tc ? tc.qcBien : '',
          plsRound1_(dmThan),
          plsRound1_(dmBien),
          conThan,
          conBien,
          lastTRow,
          PLS_SYNC_CFG.LSX_START_ROW + i
        ]);
      }
    }

    plsWriteEmCache_(compactRows);
    return {
      success: true,
      targetSheet: PLS_SYNC_CFG.TARGET_SHEET,
      overLimitKg: PLS_SYNC_CFG.OVER_LIMIT_KG,
      items: compactRows,
      cached: false,
      _perf: { serverMs: Date.now() - t0 }
    };
  } catch (err) {
    return {
      success: false,
      error: err.message,
      items: [],
      _perf: { serverMs: Date.now() - t0 }
    };
  }
}

function plsBuildEmNote_(allocations, userNote) {
  const cleanUser = String(userNote || '').trim();
  if (!Array.isArray(allocations) || allocations.length === 0) return cleanUser;
  let tag = '';
  if (allocations.length === 1) {
    const a = allocations[0];
    tag = plsNormDon_(a.don) + (a.loaiChi === 'BIEN' ? ' (Biên)' : '');
  } else {
    tag = allocations.map(function (a) {
      return plsNormDon_(a.don) + (a.loaiChi === 'BIEN' ? '(B)' : '') + ':' + plsRound2_(a.kg);
    }).join(' + ');
  }
  if (!tag) return cleanUser;
  if (!cleanUser) return tag;
  if (cleanUser.indexOf(tag) !== -1) return cleanUser;
  return tag + ' | ' + cleanUser;
}

function plsReadQueue_() {
  try {
    const raw = PropertiesService.getDocumentProperties().getProperty(PLS_SYNC_CFG.QUEUE_PROP_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function plsWriteQueue_(queueArr) {
  try {
    const props = PropertiesService.getDocumentProperties();
    if (!queueArr || queueArr.length === 0) {
      props.deleteProperty(PLS_SYNC_CFG.QUEUE_PROP_KEY);
    } else {
      props.setProperty(PLS_SYNC_CFG.QUEUE_PROP_KEY, JSON.stringify(queueArr));
    }
  } catch (e) {}
}

function plsEnqueueFailedTasks_(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0) return;
  const q = plsReadQueue_();
  const seen = {};
  q.forEach(function (item) { if (item && item.entryId) seen[item.entryId] = true; });
  tasks.forEach(function (t) {
    if (t && t.entryId && !seen[t.entryId]) {
      seen[t.entryId] = true;
      q.push({
        entryId: t.entryId,
        dateStr: t.dateStr,
        loai: t.loai,
        ghiChuUser: t.ghiChuUser || '',
        allocations: t.allocations || [],
        queuedAt: new Date().toISOString()
      });
    }
  });
  plsWriteQueue_(q);
}

function plsRemoveFromQueueByEntryId_(entryId) {
  if (!entryId) return;
  const q = plsReadQueue_();
  if (!q.length) return;
  const next = q.filter(function (item) { return item && item.entryId !== entryId; });
  if (next.length !== q.length) plsWriteQueue_(next);
}

function plsEnsureSyncIdCol_(targetSh) {
  if (targetSh.getMaxColumns() < PLS_SYNC_CFG.COL_SYNC_ID) {
    targetSh.insertColumnAfter(targetSh.getMaxColumns());
  }
  const h2 = String(targetSh.getRange(2, PLS_SYNC_CFG.COL_SYNC_ID).getValue() || '').trim();
  if (h2 !== 'SyncID') {
    targetSh.getRange(2, PLS_SYNC_CFG.COL_SYNC_ID).setValue('SyncID');
  }
  try { targetSh.hideColumns(PLS_SYNC_CFG.COL_SYNC_ID); } catch (e) {}
}

function plsFindNextRowTarget_(targetSh) {
  const start = PLS_SYNC_CFG.START_ROW;
  const maxRows = targetSh.getMaxRows();
  if (maxRows < start) {
    targetSh.insertRowsAfter(maxRows, start - maxRows + 50);
    return start;
  }
  const colB = targetSh.getRange(start, 2, maxRows - start + 1, 1).getValues();
  for (let i = colB.length - 1; i >= 0; i--) {
    if (String(colB[i][0] || '').trim() !== '') return start + i + 1;
  }
  return start;
}

function plsEnsureLsSheet_(plsSs) {
  let lsSh = plsSs.getSheetByName(PLS_SYNC_CFG.LS_SHEET);
  if (!lsSh) {
    lsSh = plsSs.insertSheet(PLS_SYNC_CFG.LS_SHEET);
    lsSh.getRange(1, 1).setValue('LỊCH SỬ NHẬP PHÁT CHỈ');
    lsSh.getRange(2, 1, 1, 6).setValues([['Đơn', 'Loại', 'KG', 'Ngày', 'Dòng', 'SyncID']]).setFontWeight('bold');
  } else {
    if (lsSh.getMaxColumns() < 6) lsSh.insertColumnAfter(lsSh.getMaxColumns());
    const f2 = String(lsSh.getRange(2, 6).getValue() || '').trim();
    if (!f2) lsSh.getRange(2, 6).setValue('SyncID');
  }
  return lsSh;
}

function plsSyncEntriesAfterSave_(syncTasks, fromRetryQueue) {
  const resultMap = {};
  if (!Array.isArray(syncTasks) || syncTasks.length === 0) {
    return { ok: true, byEntryId: resultMap };
  }

  const sLock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = sLock.tryLock(10000);
    const plsSs = SpreadsheetApp.openById(PLS_SYNC_CFG.SPREADSHEET_ID);
    const targetSh = plsSs.getSheetByName(PLS_SYNC_CFG.TARGET_SHEET);
    if (!targetSh) throw new Error('Không thấy sheet "' + PLS_SYNC_CFG.TARGET_SHEET + '"');

    plsEnsureSyncIdCol_(targetSh);
    const lsSh = plsEnsureLsSheet_(plsSs);

    const existingSyncIds = {};
    const tLastRow = Math.max(targetSh.getLastRow(), PLS_SYNC_CFG.START_ROW);
    if (tLastRow >= PLS_SYNC_CFG.START_ROW) {
      const idVals = targetSh.getRange(
        PLS_SYNC_CFG.START_ROW, PLS_SYNC_CFG.COL_SYNC_ID,
        tLastRow - PLS_SYNC_CFG.START_ROW + 1, 1
      ).getValues();
      for (let i = 0; i < idVals.length; i++) {
        const sid = String(idVals[i][0] || '').trim();
        if (sid) existingSyncIds[sid] = PLS_SYNC_CFG.START_ROW + i;
      }
    }

    const rowsToWrite = [];
    for (let tIdx = 0; tIdx < syncTasks.length; tIdx++) {
      const t = syncTasks[tIdx];
      if (!t || !t.entryId || !Array.isArray(t.allocations) || !t.allocations.length) continue;

      const dateObj = plsParseDateVN_(t.dateStr);
      const isTra = (t.loai === 'NHAP_TRA');
      const ghiChuUser = String(t.ghiChuUser || '').trim();
      resultMap[t.entryId] = { ok: true, rows: [], skippedDup: 0 };

      for (let k = 0; k < t.allocations.length; k++) {
        const alloc = t.allocations[k];
        if (!alloc) continue;
        const don = plsNormDon_(alloc.don);
        const kg = plsRound2_(alloc.kg);
        if (!don || don === 'EM' || kg <= 0) continue;

        const isBien = (alloc.loaiChi === 'BIEN');
        const syncId = t.entryId + '#' + (k + 1);
        if (existingSyncIds[syncId]) {
          resultMap[t.entryId].rows.push(existingSyncIds[syncId]);
          resultMap[t.entryId].skippedDup++;
          continue;
        }

        const lsLabel = isTra ? (isBien ? 'Chỉ Biên Trả' : 'Chỉ Dệt Trả') : (isBien ? 'Chỉ Biên' : 'Chỉ Dệt');
        rowsToWrite.push({
          entryId: t.entryId,
          syncId: syncId,
          dateObj: dateObj,
          don: don,
          xuatDet: (!isTra && !isBien) ? kg : '',
          xuatBien: (!isTra && isBien) ? kg : '',
          traDet: (isTra && !isBien) ? kg : '',
          traBien: (isTra && isBien) ? kg : '',
          ghiChuUser: ghiChuUser,
          kg: kg,
          lsLabel: lsLabel
        });
      }
    }

    if (rowsToWrite.length === 0) {
      return { ok: true, byEntryId: resultMap, writtenCount: 0 };
    }

    const nextRow = plsFindNextRowTarget_(targetSh);
    const maxRows = targetSh.getMaxRows();
    if (nextRow + rowsToWrite.length + 10 > maxRows) {
      targetSh.insertRowsAfter(maxRows, Math.max(200, rowsToWrite.length + 50));
    }

    const valsAB = rowsToWrite.map(function (r) { return [r.dateObj, r.don]; });
    const valsN = rowsToWrite.map(function (r) { return [r.xuatDet]; });
    const valsPT = rowsToWrite.map(function (r) { return [r.xuatBien, r.traDet, r.traBien, r.ghiChuUser, r.syncId]; });

    targetSh.getRange(nextRow, 1, rowsToWrite.length, 2).setValues(valsAB);
    targetSh.getRange(nextRow, 1, rowsToWrite.length, 1).setNumberFormat('dd/MM/yyyy');
    targetSh.getRange(nextRow, 14, rowsToWrite.length, 1).setValues(valsN);
    targetSh.getRange(nextRow, 16, rowsToWrite.length, 5).setValues(valsPT);

    const existingLsSyncIds = {};
    const lsLastRow = lsSh.getLastRow();
    if (lsLastRow >= 3) {
      const fVals = lsSh.getRange(3, 6, lsLastRow - 2, 1).getValues();
      for (let i = 0; i < fVals.length; i++) {
        const sid = String(fVals[i][0] || '').trim();
        if (sid) existingLsSyncIds[sid] = true;
      }
    }

    const lsRows = [];
    rowsToWrite.forEach(function (r, idx) {
      const targetRowNum = nextRow + idx;
      if (resultMap[r.entryId]) resultMap[r.entryId].rows.push(targetRowNum);
      if (!existingLsSyncIds[r.syncId]) {
        lsRows.push([r.don, r.lsLabel, r.kg, r.dateObj, targetRowNum, r.syncId]);
      }
    });

    if (lsRows.length > 0) {
      const lsNextRow = Math.max(lsLastRow + 1, 3);
      if (lsNextRow + lsRows.length + 10 > lsSh.getMaxRows()) {
        lsSh.insertRowsAfter(lsSh.getMaxRows(), 200);
      }
      lsSh.getRange(lsNextRow, 1, lsRows.length, 6).setValues(lsRows);
      lsSh.getRange(lsNextRow, 4, lsRows.length, 1).setNumberFormat('dd/MM/yyyy');
    }

    SpreadsheetApp.flush();
    plsClearEmCache_();
    return { ok: true, byEntryId: resultMap, writtenCount: rowsToWrite.length };
  } catch (err) {
    if (!fromRetryQueue) {
      plsEnqueueFailedTasks_(syncTasks);
    }
    syncTasks.forEach(function (t) {
      if (t && t.entryId) {
        resultMap[t.entryId] = { ok: false, queued: !fromRetryQueue, message: err.message };
      }
    });
    return { ok: false, queued: !fromRetryQueue, message: err.message, byEntryId: resultMap };
  } finally {
    if (hasLock) {
      try { sLock.releaseLock(); } catch (e) {}
    }
  }
}

function plsThemMenu_() {
  SpreadsheetApp.getUi()
    .createMenu('🧵 Phát Chỉ Dệt')
    .addItem('🔄 Đẩy bù hàng đợi sang PHÁT LIỆU SX', 'plsChayDayBuHangDoi')
    .addItem('🔍 Đối soát ngày: CHỈ 2026 vs PHÁT CHỈ DỆT', 'plsDoiSoatNgay')
    .addSeparator()
    .addItem('♻️ Làm mới cache đơn EM', 'plsLamMoiCacheEM')
    .addToUi();
}

function plsLamMoiCacheEM() {
  const ui = SpreadsheetApp.getUi();
  plsClearEmCache_();
  const res = layDanhSachDonEMChoSidebar(true);
  if (res && res.success) {
    ui.alert(
      '♻️ Làm mới cache đơn EM',
      'Đã nạp thành công ' + (res.items ? res.items.length : 0) + ' đơn EM từ PHÁT LIỆU SX (' + res.targetSheet + ').',
      ui.ButtonSet.OK
    );
  } else {
    ui.alert(
      '⚠ Lỗi làm mới cache đơn EM',
      (res && res.error) ? res.error : 'Không rõ nguyên nhân',
      ui.ButtonSet.OK
    );
  }
}

function plsChayDayBuHangDoi() {
  const ui = SpreadsheetApp.getUi();
  const queue = plsReadQueue_();
  if (!queue.length) {
    ui.alert(
      '🔄 Đẩy bù hàng đợi',
      'Hàng đợi đang trống. Tất cả giao dịch đã đồng bộ sang ' + PLS_SYNC_CFG.TARGET_SHEET + '.',
      ui.ButtonSet.OK
    );
    return;
  }

  const res = plsSyncEntriesAfterSave_(queue, true);
  if (res && res.ok) {
    plsWriteQueue_([]);
    ui.alert(
      '✅ Đẩy bù thành công',
      'Đã đẩy bù ' + queue.length + ' lượt (' + (res.writtenCount || 0) + ' dòng mới) sang "' + PLS_SYNC_CFG.TARGET_SHEET + '".',
      ui.ButtonSet.OK
    );
  } else {
    ui.alert(
      '⚠ Đẩy bù thất bại',
      'Không đẩy được ' + queue.length + ' lượt trong hàng đợi.\nLỗi: ' + ((res && res.message) || 'Không rõ'),
      ui.ButtonSet.OK
    );
  }
}

function plsDoiSoatNgay() {
  const ui = SpreadsheetApp.getUi();
  const todayVN = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
  const prompt = ui.prompt(
    '🔍 Đối soát ngày: CHỈ 2026 vs PHÁT CHỈ DỆT',
    'Nhập ngày cần đối soát (dd/MM/yyyy hoặc yyyy-MM-dd).\nĐể trống hoặc bấm OK để lấy hôm nay (' + todayVN + '):',
    ui.ButtonSet.OK_CANCEL
  );
  if (prompt.getSelectedButton() !== ui.Button.OK) return;

  const rawInput = String(prompt.getResponseText() || '').trim() || todayVN;
  const targetDate = plsParseDateVN_(rawInput);
  if (!targetDate || isNaN(targetDate.getTime())) {
    ui.alert('⚠ Sai định dạng ngày', 'Không hiểu ngày "' + rawInput + '". Hãy nhập dạng dd/MM/yyyy hoặc yyyy-MM-dd.', ui.ButtonSet.OK);
    return;
  }

  const targetYmd = plsFormatYmd_(targetDate);
  const displayDate = Utilities.formatDate(targetDate, Session.getScriptTimeZone(), 'dd/MM/yyyy');

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const lsSh = ss.getSheetByName('LS');
    let chiXuatKg = 0;
    let chiXuatCount = 0;
    let chiTraKg = 0;
    let chiTraCount = 0;

    if (lsSh && lsSh.getLastRow() >= 3) {
      const vals = lsSh.getRange(3, 1, lsSh.getLastRow() - 2, 7).getValues();
      for (let i = 0; i < vals.length; i++) {
        const r = vals[i];
        const d = plsParseDateVN_(r[5]);
        if (!d || isNaN(d.getTime()) || plsFormatYmd_(d) !== targetYmd) continue;
        const loai = String(r[2] || '').trim();
        const kg = plsNum_(r[4]);
        if (loai === 'Xuất SX') { chiXuatKg += kg; chiXuatCount++; }
        else if (loai === 'Nhập Trả') { chiTraKg += kg; chiTraCount++; }
      }
    }

    const plsSs = SpreadsheetApp.openById(PLS_SYNC_CFG.SPREADSHEET_ID);
    const targetSh = plsSs.getSheetByName(PLS_SYNC_CFG.TARGET_SHEET);
    if (!targetSh) throw new Error('Không tìm thấy sheet "' + PLS_SYNC_CFG.TARGET_SHEET + '"');

    let plsXuatKg = 0;
    let plsTraKg = 0;
    let plsRowCount = 0;
    let plsManualCount = 0;
    const manualLines = [];

    const tLastRow = targetSh.getLastRow();
    const tCols = Math.min(20, targetSh.getMaxColumns());
    if (tLastRow >= PLS_SYNC_CFG.START_ROW) {
      const tVals = targetSh.getRange(
        PLS_SYNC_CFG.START_ROW, 1,
        tLastRow - PLS_SYNC_CFG.START_ROW + 1, tCols
      ).getValues();
      for (let i = 0; i < tVals.length; i++) {
        const r = tVals[i];
        const d = plsParseDateVN_(r[0]);
        if (!d || isNaN(d.getTime()) || plsFormatYmd_(d) !== targetYmd) continue;
        const em = plsNormDon_(r[1]);
        const xKg = plsNum_(r[13]) + plsNum_(r[15]);
        const tKg = plsNum_(r[16]) + plsNum_(r[17]);
        if (!em && xKg === 0 && tKg === 0) continue;

        plsRowCount++;
        plsXuatKg += xKg;
        plsTraKg += tKg;

        const sid = tCols >= 20 ? String(r[19] || '').trim() : '';
        if (!sid) {
          plsManualCount++;
          if (manualLines.length < 10) {
            manualLines.push('  • Dòng ' + (PLS_SYNC_CFG.START_ROW + i) + ': ' + (em || '(trống EM)') + ' | Xuất ' + plsRound1_(xKg) + ' | Trả ' + plsRound1_(tKg));
          }
        }
      }
    }

    const queue = plsReadQueue_();
    const diffXuat = plsRound1_(chiXuatKg - plsXuatKg);
    const diffTra = plsRound1_(chiTraKg - plsTraKg);

    const lines = [
      'Sheet đối chiếu: ' + PLS_SYNC_CFG.TARGET_SHEET,
      '',
      '📤 XUẤT DỆT (LS Xuất SX vs Cột N+P):',
      '  • CHỈ 2026: ' + chiXuatCount + ' lượt = ' + plsRound1_(chiXuatKg) + ' kg',
      '  • PHÁT CHỈ DỆT: ' + plsRound1_(plsXuatKg) + ' kg',
      '  • Chênh lệch: ' + (diffXuat === 0 ? 'KHỚP 0 kg ✅' : (diffXuat + ' kg ⚠')),
      '',
      '📥 TRẢ DỆT (LS Nhập Trả vs Cột Q+R):',
      '  • CHỈ 2026: ' + chiTraCount + ' lượt = ' + plsRound1_(chiTraKg) + ' kg',
      '  • PHÁT CHỈ DỆT: ' + plsRound1_(plsTraKg) + ' kg',
      '  • Chênh lệch: ' + (diffTra === 0 ? 'KHỚP 0 kg ✅' : (diffTra + ' kg ⚠')),
      '',
      '🧾 Tổng số dòng bên Phát Chỉ Dệt: ' + plsRowCount,
      '  • Dòng nhập tay bên Phát Chỉ Dệt (chưa có SyncID): ' + plsManualCount
    ];
    manualLines.forEach(function (m) { lines.push(m); });
    if (plsManualCount > manualLines.length) lines.push('    ... (+' + (plsManualCount - manualLines.length) + ' dòng nữa)');

    if (queue.length > 0) {
      lines.push('');
      lines.push('⏳ Hàng đợi đẩy bù hiện có: ' + queue.length + ' lượt.');
    }

    ui.alert('🔍 Đối soát ' + displayDate, lines.join('\n'), ui.ButtonSet.OK);
  } catch (err) {
    ui.alert('⚠ Lỗi đối soát', err.message, ui.ButtonSet.OK);
  }
}
