/* ============================================================================
   VIRTUAL-KEYBOARD.JS — BÀN PHÍM ẢO CHUYÊN DỤNG CHO KHO PWA (P0 + P1 + P2)
   - 3 chế độ chuyên biệt: decimal (Kg) | integer (Bao, không dấu .) | qc (+ ABC QWERTY + nút ⌨ hệ thống)
   - Hỗ trợ đầy đủ vị trí con trỏ (selectionStart/selectionEnd), bôi đen thay thế, giữ xóa liên tục (Hold-to-Delete)
   - Phát chuẩn Event('input'), bảo vệ Detached DOM, nút chuyển trường theo ngữ cảnh (không phá trang nền trong popup)
   - Chống chồng 2 bàn phím trên Android & iOS (focusin + visualViewport guard), tương thích ngược moBanPhimCX5/dongBanPhimCX5
   - P2: 1 Tay Trái/Phải (lưu localStorage), cache chiều cao panel chống reflow, cuộn thông minh giữ nút xác nhận
   ============================================================================ */
(function (global) {
  'use strict';

  const LEGACY_DECIMAL_IDS = new Set([
    'cx5-kg', 'cx1-kg', 'qr-kg', 'cx5-sl-them-kg', 'cx5-sl-xuat-kg',
    'cx5-dcc-add-sx', 'cx5-sx-kg', 'cx1-them-kg', 'qr-them-kg'
  ]);
  const LEGACY_INTEGER_IDS = new Set([
    'cx5-bao', 'cx1-bao', 'qr-bao', 'cx5-sl-xuat-bao', 'cx5-sx-bao', 'cx5-dcc-add-bao'
  ]);
  const LEGACY_QC_IDS = new Set([
    'cx5-ten', 'cx1-ten', 'qr-ten', 'cx5-sx-ten', 'cx5-sl-ten-tim'
  ]);

  const QC_FAST_ROW1 = ['A', 'B', 'C', 'D', 'E', 'R'];
  const QC_FAST_ROW2 = ['M', 'P', 'S', 'X', '/', '-'];
  const ABC_ROW1 = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'];
  const ABC_ROW2 = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'];
  const ABC_ROW3 = ['Z', 'X', 'C', 'V', 'B', 'N', 'M'];

  let activeEl = null;
  let activeMode = null; // 'decimal' | 'integer' | 'qc'
  let qcSubMode = 'fast'; // 'fast' | 'abc'
  let abcUpper = true;
  let isOpenState = false;
  let initialized = false;
  let oneHandSide = 'right'; // 'right' | 'left'
  const panelHeightCache = { num: 0, qc_fast: 0, qc_abc: 0 };
  let lastAppliedPaddingH = 0;

  let numPanel = null;
  let qcPanel = null;
  let scrollTimer = null;
  let holdTimeout = null;
  let holdInterval = null;
  let pressedKeyEl = null;
  let activePointerId = null;
  let shieldTimer = null;
  let lastOpenTs = 0;
  let baselineViewportHeight = (typeof global.innerHeight === 'number' && global.innerHeight > 0) ? global.innerHeight : 0;
  let lastPanelTapTs = 0;
  let lastPanelTapX = -9999;
  let lastPanelTapY = -9999;
  let lastPanelTapHandled = false;

  function setBodyVkOpen(isOpen) {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    if (isOpen) document.body.classList.add('vk-open');
    else document.body.classList.remove('vk-open');
  }

  function activateGhostClickShield(durationMs) {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    document.body.classList.add('vk-shield');
    if (shieldTimer) clearTimeout(shieldTimer);
    shieldTimer = setTimeout(() => {
      shieldTimer = null;
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.remove('vk-shield');
      }
    }, durationMs || 400);
  }

  function resolveMode(el, explicitMode) {
    if (!el || el.tagName !== 'INPUT') return null;
    const attr = (el.getAttribute && el.getAttribute('data-vk')) || '';
    if (attr === 'decimal' || attr === 'integer' || attr === 'qc') return attr;

    if (LEGACY_INTEGER_IDS.has(el.id)) return 'integer';
    if (LEGACY_DECIMAL_IDS.has(el.id)) return 'decimal';
    if (LEGACY_QC_IDS.has(el.id)) return 'qc';

    if (explicitMode === 'integer' || explicitMode === 'decimal' || explicitMode === 'qc') return explicitMode;
    if (explicitMode === 'kg') return 'decimal';
    return null;
  }

  function isVkEligible(el) {
    if (!el || el.tagName !== 'INPUT') return false;
    if (el.disabled || el.readOnly) return false;
    if (el.dataset && el.dataset.vkTempSys === '1') return false;
    if (typeof el.offsetParent !== 'undefined' && el.offsetParent === null) {
      // Cho phép chạy trong môi trường unit test không có layout thực
      if (typeof document !== 'undefined' && document.body && document.body.offsetHeight > 0) {
        return false;
      }
    }
    return !!resolveMode(el);
  }

  function getFieldLabel(el, mode) {
    if (el && el.getAttribute) {
      const custom = el.getAttribute('data-vk-label');
      if (custom) return custom;
    }
    if (mode === 'integer') return 'Số bao';
    if (mode === 'qc') return 'Quy cách (QC)';
    return 'Số kg';
  }

  function resolveNextSpec(el, mode) {
    if (!el) return { type: 'close', label: 'Xong' };
    const attr = el.getAttribute ? el.getAttribute('data-vk-next') : null;
    if (attr === 'close' || attr === 'none') return { type: 'close', label: 'Xong' };
    if (attr === 'qc') return { type: 'qc', label: 'QC ⇦' };
    if (attr && attr.charAt(0) === '#') {
      const targetId = attr.slice(1);
      const isBaoTarget = targetId.includes('bao');
      const isKgTarget = targetId.includes('kg');
      return {
        type: 'selector',
        targetId: targetId,
        label: isKgTarget ? 'Kg ⇨' : (isBaoTarget ? 'Bao ⇄' : 'Tiếp ⇨')
      };
    }

    // Fallback ngữ cảnh an toàn: nếu nằm trong popup/overlay thì KHÔNG BAO GIỜ đụng trang nền
    const inOverlay = !!(el.closest && el.closest('.overlay'));
    if (inOverlay) {
      if (el.id === 'cx5-sl-xuat-bao') return { type: 'selector', targetId: 'cx5-sl-xuat-kg', label: 'Kg ⇨' };
      if (el.id === 'cx5-sl-xuat-kg') return { type: 'selector', targetId: 'cx5-sl-xuat-bao', label: 'Bao ⇄' };
      if (el.id === 'cx5-dcc-add-bao') return { type: 'selector', targetId: 'cx5-dcc-add-sx', label: 'Kg ⇨' };
      return { type: 'close', label: 'Xong' };
    }
    if (mode === 'integer') {
      if (el.id === 'cx5-bao') return { type: 'selector', targetId: 'cx5-kg', label: 'Kg ⇨' };
      if (el.id === 'cx1-bao') return { type: 'selector', targetId: 'cx1-kg', label: 'Kg ⇨' };
      if (el.id === 'qr-bao') return { type: 'selector', targetId: 'qr-kg', label: 'Kg ⇨' };
      if (el.id === 'cx5-sx-bao') return { type: 'selector', targetId: 'cx5-sx-kg', label: 'Kg ⇨' };
    }
    if (el.id === 'cx5-kg' || el.id === 'cx1-kg' || el.id === 'qr-kg' || el.id === 'cx5-sx-kg') {
      return { type: 'qc', label: 'QC ⇦' };
    }
    return { type: 'close', label: 'Xong' };
  }

  function isElementVisible(el) {
    if (!el) return false;
    if (typeof el.isConnected === 'boolean' && !el.isConnected) return false;
    if (typeof el.closest === 'function') {
      const parentOverlay = el.closest('.overlay');
      if (parentOverlay && parentOverlay.classList && !parentOverlay.classList.contains('show')) {
        return false;
      }
    }
    if (typeof global !== 'undefined' && typeof global.getComputedStyle === 'function' && typeof el.offsetParent !== 'undefined') {
      try {
        let cur = el;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          const st = global.getComputedStyle(cur);
          if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
          cur = cur.parentElement;
        }
        if (el.offsetParent === null) {
          const selfSt = global.getComputedStyle(el);
          if (!selfSt || selfSt.position !== 'fixed') return false;
        }
      } catch (e) {}
    }
    return true;
  }

  function resolveLiveActiveEl() {
    if (!activeEl) return null;
    if (typeof activeEl.isConnected === 'boolean' && !activeEl.isConnected) {
      // Bảo vệ Detached DOM: nếu popup vừa re-render innerHTML (vd #cx5-dcc-add-sx) thì tự bắt lại đúng ô mới
      const oldId = activeEl.id;
      const fresh = oldId && typeof document !== 'undefined' ? document.getElementById(oldId) : null;
      if (fresh && fresh.isConnected && isElementVisible(fresh)) {
        activeEl = fresh;
        activeEl.classList.add('vk-active-input');
        try { activeEl.focus({ preventScroll: true }); } catch (e) { try { activeEl.focus(); } catch (e2) {} }
        return activeEl;
      }
      close({ skipBlur: true });
      return null;
    }
    if (!isElementVisible(activeEl)) {
      close({ skipBlur: true });
      return null;
    }
    if (activeEl.disabled || activeEl.readOnly) return null;
    return activeEl;
  }

  function getSelectionBounds(el) {
    const val = String(el.value || '');
    let start = val.length;
    let end = val.length;
    try {
      if (typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
        start = el.selectionStart;
        end = el.selectionEnd;
      }
    } catch (e) {}
    if (start < 0) start = 0;
    if (end < 0) end = 0;
    if (start > val.length) start = val.length;
    if (end > val.length) end = val.length;
    if (start > end) {
      const tmp = start;
      start = end;
      end = tmp;
    }
    return { start, end, val };
  }

  function setValueAndCaret(el, nextVal, nextCaret) {
    el.value = nextVal;
    try {
      if (typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(nextCaret, nextCaret);
      }
    } catch (e) {}
    try {
      if (typeof Event === 'function') {
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } catch (e) {
      // Fallback gọi tay nếu môi trường test không hỗ trợ Event
      triggerLegacyInputHandlers(el);
    }
  }

  function triggerLegacyInputHandlers(el) {
    if (!el) return;
    if (el.id === 'cx5-kg' && typeof global.onInputKgCX5 === 'function') global.onInputKgCX5();
    else if (el.id === 'cx5-ten' && typeof global.onInputCX5 === 'function') global.onInputCX5();
    else if (el.id === 'cx1-ten' && typeof global.onInputCX1 === 'function') global.onInputCX1();
    else if (el.id === 'qr-ten' && typeof global.onInputQR === 'function') global.onInputQR();
    else if (el.id === 'cx5-sx-ten' && typeof global.onInputSXCX5 === 'function') global.onInputSXCX5();
    else if (el.id === 'cx5-sl-ten-tim' && typeof global.onInputSLLuotCX5 === 'function') global.onInputSLLuotCX5();
  }

  function insertText(rawKey) {
    const el = resolveLiveActiveEl();
    if (!el || rawKey == null) return false;
    const mode = activeMode || resolveMode(el) || 'decimal';
    let text = String(rawKey);
    const { start, end, val } = getSelectionBounds(el);

    if (mode === 'integer') {
      if (!/^\d+$/.test(text)) return false;
    } else if (mode === 'decimal') {
      if (text === '.') {
        const remaining = val.slice(0, start) + val.slice(end);
        if (remaining.includes('.')) return false;
        // Gõ "." ở đầu ô rỗng (hoặc thay thế toàn bộ) tự thành "0." thay vì "." đơn lẻ
        if (val.slice(0, start) === '') {
          text = '0.';
        }
      } else if (!/^\d+$/.test(text)) {
        return false;
      }
    } else if (mode === 'qc' && qcSubMode === 'abc' && /^[A-Za-z]$/.test(text)) {
      text = abcUpper ? text.toUpperCase() : text.toLowerCase();
    }

    const nextVal = val.slice(0, start) + text + val.slice(end);
    const nextCaret = start + text.length;
    setValueAndCaret(el, nextVal, nextCaret);
    return true;
  }

  function incrementInteger(delta) {
    const el = resolveLiveActiveEl();
    if (!el) return false;
    const cur = parseInt(String(el.value || '').trim(), 10);
    const nextNum = Math.max(1, (isNaN(cur) ? 0 : cur) + (delta || 1));
    const nextStr = String(nextNum);
    setValueAndCaret(el, nextStr, nextStr.length);
    return true;
  }

  function deleteBackward() {
    const el = resolveLiveActiveEl();
    if (!el) return false;
    const { start, end, val } = getSelectionBounds(el);
    if (end > start) {
      const nextVal = val.slice(0, start) + val.slice(end);
      setValueAndCaret(el, nextVal, start);
      return true;
    }
    if (start > 0) {
      const nextVal = val.slice(0, start - 1) + val.slice(start);
      setValueAndCaret(el, nextVal, start - 1);
      return true;
    }
    return false;
  }

  function clearValue() {
    const el = resolveLiveActiveEl();
    if (!el) return false;
    if (el.value === '') return true;
    setValueAndCaret(el, '', 0);
    return true;
  }

  function moveCaret(delta) {
    const el = resolveLiveActiveEl();
    if (!el) return false;
    const { start, end, val } = getSelectionBounds(el);
    let nextPos;
    if (end > start) {
      nextPos = delta < 0 ? start : end;
    } else {
      nextPos = Math.max(0, Math.min(val.length, start + (delta < 0 ? -1 : 1)));
    }
    try {
      if (typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(nextPos, nextPos);
      }
    } catch (e) {}
    return true;
  }

  function handleNumEnter() {
    const el = resolveLiveActiveEl();
    if (!el) return;
    const id = el.id;
    if (id === 'cx5-kg') {
      if (typeof global.themDongCX5 === 'function') global.themDongCX5();
    } else if (id === 'cx5-bao') {
      focusAndOpen(document.getElementById('cx5-kg'), 'decimal');
      if (typeof global.hienGoiYKgCX5 === 'function') global.hienGoiYKgCX5();
    } else if (id === 'cx1-kg') {
      if (typeof global.themDongNhapTayCX1 === 'function') global.themDongNhapTayCX1();
    } else if (id === 'cx1-bao') {
      focusAndOpen(document.getElementById('cx1-kg'), 'decimal');
    } else if (id === 'qr-kg') {
      if (typeof global.themMaNhapTayQR === 'function') global.themMaNhapTayQR();
    } else if (id === 'qr-bao') {
      focusAndOpen(document.getElementById('qr-kg'), 'decimal');
    } else if (id === 'cx5-sl-them-kg') {
      if (typeof global.themKgVaoLuotCX5 === 'function') global.themKgVaoLuotCX5();
    } else if (id === 'cx5-sl-xuat-bao') {
      focusAndOpen(document.getElementById('cx5-sl-xuat-kg'), 'decimal');
    } else if (id === 'cx5-sl-xuat-kg') {
      if (typeof global.luuSuaLuotXuatCX5 === 'function') global.luuSuaLuotXuatCX5();
    } else if (id === 'cx5-dcc-add-bao') {
      focusAndOpen(document.getElementById('cx5-dcc-add-sx'), 'decimal');
    } else if (id === 'cx5-dcc-add-sx') {
      if (typeof global.themSoSXTrongPopupCX5 === 'function') global.themSoSXTrongPopupCX5();
      // Sau khi popup re-render, tự gắn lại vào ô mới để nhập tiếp nhanh (chỉ khi popup vẫn đang hiện)
      setTimeout(() => {
        const fresh = document.getElementById('cx5-dcc-add-sx');
        if (fresh && fresh.isConnected && isElementVisible(fresh)) {
          focusAndOpen(fresh, 'decimal');
        }
      }, 30);
    } else if (id === 'cx5-sx-bao') {
      focusAndOpen(document.getElementById('cx5-sx-kg'), 'decimal');
    } else if (id === 'cx5-sx-kg') {
      if (typeof global.themDongSXCX5 === 'function') global.themDongSXCX5();
    } else if (id === 'cx1-them-kg') {
      if (typeof global.themKgVaoDotCX1 === 'function') global.themKgVaoDotCX1();
    } else if (id === 'qr-them-kg') {
      if (typeof global.themKgVaoDotQR === 'function') global.themKgVaoDotQR();
    } else {
      try {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      } catch (e) {}
    }
  }

  function handleNumNext() {
    const el = resolveLiveActiveEl();
    if (!el) return;
    const spec = resolveNextSpec(el, activeMode);
    if (spec.type === 'close') {
      close();
      return;
    }
    if (spec.type === 'selector' && spec.targetId) {
      const nextEl = document.getElementById(spec.targetId);
      if (nextEl) {
        focusAndOpen(nextEl, resolveMode(nextEl) || 'decimal');
        if (nextEl.id === 'cx5-kg' && typeof global.hienGoiYKgCX5 === 'function') {
          global.hienGoiYKgCX5();
        }
      }
      return;
    }
    // Chuyển sang ô QC trong ĐÚNG ngữ cảnh màn hình hiện tại (KHÔNG phá trang nền khi đang trong overlay)
    if (el.id === 'cx1-kg' || el.id === 'cx1-bao') {
      if (typeof global.moKhoaQCCX1 === 'function') global.moKhoaQCCX1();
      focusAndOpen(document.getElementById('cx1-ten'), 'qc');
      return;
    }
    if (el.id === 'qr-kg' || el.id === 'qr-bao') {
      if (typeof global.moKhoaQCQR === 'function') global.moKhoaQCQR();
      focusAndOpen(document.getElementById('qr-ten'), 'qc');
      return;
    }
    if (el.id === 'cx5-sx-kg') {
      const sxTen = document.getElementById('cx5-sx-ten');
      const sxMsp = document.getElementById('cx5-sx-msp');
      const sxBao = document.getElementById('cx5-sx-bao');
      el.value = '';
      if (sxBao) sxBao.value = '';
      if (sxTen) {
        sxTen.value = '';
        if (sxMsp) sxMsp.value = '';
        if (typeof global.closeDropdownSXCX5 === 'function') global.closeDropdownSXCX5();
        focusAndOpen(sxTen, 'qc');
      }
      return;
    }
    if (el.id === 'cx5-kg' || el.id === 'cx5-bao') {
      if (typeof global.moKhoaQCCX5 === 'function') global.moKhoaQCCX5();
      focusAndOpen(document.getElementById('cx5-ten'), 'qc');
      return;
    }
    close();
  }

  function handleQcEnter() {
    const el = resolveLiveActiveEl();
    if (!el) return;
    const id = el.id;
    if (id === 'cx1-ten') {
      if (typeof global.chonQCActiveTrongCX1_ === 'function') {
        global.chonQCActiveTrongCX1_();
      } else {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      }
    } else if (id === 'qr-ten') {
      if (typeof global.chonQCActiveTrongQR_ === 'function') {
        global.chonQCActiveTrongQR_();
      } else {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      }
    } else if (id === 'cx5-ten' || id === 'cx5-sx-ten' || id === 'cx5-sl-ten-tim') {
      if (typeof global.chonQCActiveTrongCX5_ === 'function') {
        global.chonQCActiveTrongCX5_(id);
      } else {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      }
    } else {
      try {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      } catch (e) {}
    }
  }

  function focusAndOpen(targetEl, mode) {
    if (!targetEl) return;
    try { targetEl.focus({ preventScroll: true }); } catch (e) { try { targetEl.focus(); } catch (e2) {} }
    open(targetEl, mode);
  }

  function stopHoldDelete() {
    if (holdTimeout) {
      clearTimeout(holdTimeout);
      holdTimeout = null;
    }
    if (holdInterval) {
      clearInterval(holdInterval);
      holdInterval = null;
    }
  }

  function clearPressedVisual() {
    if (pressedKeyEl) {
      pressedKeyEl.classList.remove('is-pressed');
      pressedKeyEl = null;
    }
  }

  function stopPointerInteractions(ev) {
    if (ev && typeof ev.pointerId === 'number' && activePointerId !== null && ev.pointerId !== activePointerId) {
      return;
    }
    activePointerId = null;
    stopHoldDelete();
    clearPressedVisual();
  }

  function armGhostClickShield(e, durationMs) {
    lastPanelTapTs = Date.now();
    lastPanelTapX = (e && typeof e.clientX === 'number') ? e.clientX : -9999;
    lastPanelTapY = (e && typeof e.clientY === 'number') ? e.clientY : -9999;
    lastPanelTapHandled = true;
    activateGhostClickShield(durationMs || 420);
  }

  let tempSysState = null;

  function clearStaleTempSys_(incomingEl) {
    if (!tempSysState || !tempSysState.el) return;
    const prevEl = tempSysState.el;
    const isSameStillActive = (incomingEl && prevEl === incomingEl && isElementVisible(prevEl) && typeof document !== 'undefined' && document.activeElement === prevEl);
    if (isSameStillActive) return;
    if (!incomingEl && isElementVisible(prevEl) && typeof document !== 'undefined' && document.activeElement === prevEl) return;
    const restoreFn = tempSysState.restore;
    tempSysState = null;
    if (typeof restoreFn === 'function') restoreFn();
  }

  function switchToSystemKeyboard() {
    const el = resolveLiveActiveEl();
    if (!el) return;
    clearStaleTempSys_(null);
    const prevMode = (el.getAttribute && el.getAttribute('inputmode')) || 'none';
    if (el.dataset) el.dataset.vkTempSys = '1';
    if (typeof el.setAttribute === 'function') el.setAttribute('inputmode', 'text');
    close({ skipBlur: true, keepDropdown: true });

    // Thực hiện blur -> focus đồng bộ ngay trong user gesture (cần thiết cho iOS Safari & Android WebView nhận inputmode mới)
    // CHỈ gắn listener khôi phục SAU khi blur/focus hoàn tất để tránh tự hủy vkTempSys ngay lập tức
    try { if (typeof el.blur === 'function') el.blur(); } catch (e) {}
    try { if (typeof el.focus === 'function') el.focus(); } catch (e) {}

    let restored = false;
    const restoreOnce = () => {
      if (restored) return;
      restored = true;
      if (tempSysState && tempSysState.el === el) tempSysState = null;
      if (el.dataset) delete el.dataset.vkTempSys;
      if (typeof el.setAttribute === 'function') el.setAttribute('inputmode', prevMode);
    };
    tempSysState = { el: el, restore: restoreOnce };
    if (typeof el.addEventListener === 'function') {
      el.addEventListener('blur', restoreOnce, { once: true });
    }
  }

  function setQcSubMode(sub) {
    qcSubMode = (sub === 'abc') ? 'abc' : 'fast';
    if (!qcPanel) return;
    const fastWrap = qcPanel.querySelector('.vk-qc-fast');
    const abcWrap = qcPanel.querySelector('.vk-qc-abc');
    if (fastWrap) fastWrap.style.display = qcSubMode === 'fast' ? '' : 'none';
    if (abcWrap) abcWrap.style.display = qcSubMode === 'abc' ? '' : 'none';
    if (isOpenState && activeMode === 'qc') {
      syncLayoutPadding();
    }
  }

  function toggleAbcCase() {
    abcUpper = !abcUpper;
    if (!qcPanel) return;
    qcPanel.querySelectorAll('.vk-abc-char').forEach(btn => {
      const base = btn.getAttribute('data-val') || '';
      btn.textContent = abcUpper ? base.toUpperCase() : base.toLowerCase();
    });
    const shiftBtn = qcPanel.querySelector('[data-action="shift"]');
    if (shiftBtn) {
      shiftBtn.classList.toggle('active', abcUpper);
      shiftBtn.textContent = abcUpper ? 'AA' : 'aa';
    }
  }

  function updateNumPanelUI(el, mode) {
    if (!numPanel) return;
    const labelEl = numPanel.querySelector('.vk-field-label');
    if (labelEl) labelEl.textContent = getFieldLabel(el, mode);

    const auxKey = numPanel.querySelector('[data-slot="aux"]');
    if (auxKey) {
      if (mode === 'integer') {
        auxKey.setAttribute('data-action', 'inc');
        auxKey.setAttribute('data-val', '1');
        auxKey.textContent = '+1';
        auxKey.classList.add('cx5-bp-key-fn');
      } else {
        auxKey.setAttribute('data-action', 'so');
        auxKey.setAttribute('data-val', '.');
        auxKey.textContent = '.';
        auxKey.classList.remove('cx5-bp-key-fn');
      }
    }

    const nextSpec = resolveNextSpec(el, mode);
    const nextKey = numPanel.querySelector('[data-slot="next"]');
    if (nextKey) {
      nextKey.textContent = nextSpec.label;
    }
  }

  function updateQcPanelUI(el) {
    if (!qcPanel) return;
    const labelEl = qcPanel.querySelector('.vk-field-label');
    if (labelEl) labelEl.textContent = getFieldLabel(el, 'qc');
  }

  function getActivePanel() {
    if (!isOpenState) return null;
    return activeMode === 'qc' ? qcPanel : numPanel;
  }

  function getLayoutCacheKey() {
    if (activeMode === 'qc') return qcSubMode === 'abc' ? 'qc_abc' : 'qc_fast';
    return 'num';
  }

  function invalidateHeightCache() {
    panelHeightCache.num = 0;
    panelHeightCache.qc_fast = 0;
    panelHeightCache.qc_abc = 0;
  }

  function getPanelHeight(panel) {
    if (!panel) return 260;
    const key = getLayoutCacheKey();
    if (panelHeightCache[key] > 0) return panelHeightCache[key];
    const measured = panel.offsetHeight || (panel.getBoundingClientRect ? Math.round(panel.getBoundingClientRect().height) : 0) || 0;
    if (measured > 0) {
      panelHeightCache[key] = measured;
      return measured;
    }
    return 260;
  }

  function syncLayoutPadding(force) {
    const panel = getActivePanel();
    if (!panel || typeof document === 'undefined') return;
    const h = getPanelHeight(panel);
    const px = h + 'px';
    if (document.documentElement && document.documentElement.style && typeof document.documentElement.style.setProperty === 'function') {
      if (force || lastAppliedPaddingH !== h) {
        document.documentElement.style.setProperty('--vk-pad-bottom', px);
      }
    }
    if ((force || lastAppliedPaddingH !== h) && document.body && document.body.style.paddingBottom !== px) {
      document.body.style.paddingBottom = px;
    }
    document.querySelectorAll('.overlay.show').forEach(ol => {
      if (ol.style.paddingBottom !== px) ol.style.paddingBottom = px;
    });
    lastAppliedPaddingH = h;
  }

  function clearLayoutPadding() {
    lastAppliedPaddingH = 0;
    if (typeof document === 'undefined') return;
    if (document.documentElement && document.documentElement.style && typeof document.documentElement.style.setProperty === 'function') {
      document.documentElement.style.setProperty('--vk-pad-bottom', '0px');
    }
    if (document.body && document.body.style.paddingBottom !== '') {
      document.body.style.paddingBottom = '';
    }
    document.querySelectorAll('.overlay').forEach(ol => {
      if (ol.style.paddingBottom !== '') ol.style.paddingBottom = '';
    });
  }

  function closeAllDropdowns() {
    if (typeof global.closeDropdownCX5 === 'function') global.closeDropdownCX5();
    if (typeof global.closeDropdownKgCX5 === 'function') global.closeDropdownKgCX5();
    if (typeof global.closeDropdownSXCX5 === 'function') global.closeDropdownSXCX5();
    if (typeof global.closeDropdownSLLuotCX5 === 'function') global.closeDropdownSLLuotCX5();
    if (typeof global.closeDropdownQR === 'function') global.closeDropdownQR();
    if (typeof global.closeDropdownCX1 === 'function') global.closeDropdownCX1();
    else if (typeof global.dongDropdownCX1 === 'function') global.dongDropdownCX1();

    if (typeof document !== 'undefined') {
      document.querySelectorAll('.cx5-dropdown.open').forEach(d => {
        d.classList.remove('open');
        if (d.id === 'cx1-dropdown' || d.id === 'qr-dropdown') {
          d.style.display = 'none';
        }
      });
      const kgKhuCX1 = document.getElementById('cx1-kg-khu');
      if (kgKhuCX1 && kgKhuCX1.style.display === 'none') kgKhuCX1.style.display = '';
      const kgKhuQR = document.getElementById('qr-kg-khu');
      if (kgKhuQR && kgKhuQR.style.display === 'none') kgKhuQR.style.display = '';
    }
  }

  function updateFlipButtonsUI() {
    const isLeft = oneHandSide === 'left';
    const iconHtml = isLeft
      ? '<i class="ti ti-arrow-bar-to-right"></i>'
      : '<i class="ti ti-arrow-bar-to-left"></i>';
    const tip = isLeft ? 'Đẩy bàn phím sang phải' : 'Đẩy bàn phím sang trái';
    [numPanel, qcPanel].forEach(p => {
      if (!p || !p.querySelector) return;
      const btn = p.querySelector('.cx5-bp-flip-btn');
      if (!btn) return;
      btn.innerHTML = iconHtml;
      btn.setAttribute('title', tip);
      btn.setAttribute('aria-label', tip);
    });
  }

  function setOneHandSide(side) {
    ensureInit();
    oneHandSide = (side === 'left') ? 'left' : 'right';
    const isLeft = oneHandSide === 'left';
    if (numPanel) numPanel.classList.toggle('one-hand-left', isLeft);
    if (qcPanel) qcPanel.classList.toggle('one-hand-left', isLeft);
    updateFlipButtonsUI();
    try { localStorage.setItem('cx5_bp_onehand_side', oneHandSide); } catch (e) {}
  }

  function flipOneHandSide() {
    setOneHandSide(oneHandSide === 'left' ? 'right' : 'left');
  }

  function setOneHand(enable) {
    ensureInit();
    const isOn = !!enable;
    if (numPanel) numPanel.classList.toggle('one-handed', isOn);
    if (qcPanel) qcPanel.classList.toggle('one-handed', isOn);
    const btnNum = typeof document !== 'undefined' ? document.getElementById('cx5-onehand-btn') : null;
    const btnQc = typeof document !== 'undefined' ? document.getElementById('cx5-onehand-qc-btn') : null;
    if (btnNum) btnNum.classList.toggle('active', isOn);
    if (btnQc) btnQc.classList.toggle('active', isOn);
    invalidateHeightCache();
    try { localStorage.setItem('cx5_bp_onehand', isOn ? '1' : '0'); } catch (e) {}
    if (isOpenState) syncLayoutPadding(true);
  }

  function toggleOneHand() {
    ensureInit();
    const isOn = !!(numPanel && numPanel.classList.contains('one-handed'));
    setOneHand(!isOn);
  }

  function open(el, explicitMode) {
    ensureInit();
    if (!el || el.tagName !== 'INPUT') return false;
    if (el.disabled || el.readOnly) return false;
    clearStaleTempSys_(el);
    if (!isElementVisible(el)) return false;
    if (el.dataset && el.dataset.vkTempSys === '1') return false;

    const mode = resolveMode(el, explicitMode);
    if (!mode) return false;

    // Chống gọi trùng idempotent (không đo lại layout / không tạo timer cuộn kép khi đã mở đúng ô & chế độ)
    if (isOpenState && activeEl === el && activeMode === mode) {
      return true;
    }

    if (activeEl && activeEl !== el && activeEl.classList) {
      activeEl.classList.remove('vk-active-input');
    }

    const wasOpen = isOpenState;
    const switchingPanel = wasOpen && ((mode === 'qc' && activeMode !== 'qc') || (mode !== 'qc' && activeMode === 'qc'));

    activeEl = el;
    activeMode = mode;
    isOpenState = true;
    lastOpenTs = Date.now();
    setBodyVkOpen(true);
    if (activeEl.classList) activeEl.classList.add('vk-active-input');

    const incomingPanel = (mode === 'qc') ? qcPanel : numPanel;
    const outgoingPanel = (mode === 'qc') ? numPanel : qcPanel;

    if (mode === 'qc') {
      setQcSubMode('fast');
      updateQcPanelUI(el);
    } else {
      updateNumPanelUI(el, mode);
    }

    if (switchingPanel) {
      // Đổi panel tức thì (không trượt xuống/lên gây khoảng trống xuyên qua .bottom-nav)
      activateGhostClickShield(400);
      if (incomingPanel && incomingPanel.classList) {
        incomingPanel.classList.add('vk-instant');
        incomingPanel.classList.add('show');
      }
      if (outgoingPanel && outgoingPanel.classList) {
        outgoingPanel.classList.add('vk-instant');
        outgoingPanel.classList.remove('show');
      }
      setTimeout(() => {
        if (incomingPanel && incomingPanel.classList) incomingPanel.classList.remove('vk-instant');
        if (outgoingPanel && outgoingPanel.classList) outgoingPanel.classList.remove('vk-instant');
      }, 30);
    } else {
      if (outgoingPanel && outgoingPanel.classList) outgoingPanel.classList.remove('show');
      if (incomingPanel && incomingPanel.classList) incomingPanel.classList.add('show');
    }

    syncLayoutPadding();

    if (scrollTimer) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }
    scrollTimer = setTimeout(() => {
      scrollTimer = null;
      if (!isOpenState || activeEl !== el || !el.isConnected) return;
      const panel = getActivePanel();
      if (!panel || !el.getBoundingClientRect) return;
      const panelH = getPanelHeight(panel);
      const rect = el.getBoundingClientRect();
      // Dự phòng 56px bên dưới ô nhập để nút xác nhận / '+' nằm liền kề không bị bàn phím che khuất
      const safeBottom = (global.innerHeight || 700) - panelH - 56;
      if (rect.bottom > safeBottom || rect.top < 12) {
        if (typeof el.scrollIntoView === 'function') {
          try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
        }
      }
    }, 90);

    return true;
  }

  function close(opts) {
    const o = opts || {};
    stopPointerInteractions();
    if (scrollTimer) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }

    if (isOpenState) activateGhostClickShield(400);
    setBodyVkOpen(false);
    if (numPanel) numPanel.classList.remove('show');
    if (qcPanel) qcPanel.classList.remove('show');
    clearLayoutPadding();

    const prevEl = activeEl;
    activeEl = null;
    activeMode = null;
    isOpenState = false;

    if (prevEl) {
      if (prevEl.classList) prevEl.classList.remove('vk-active-input');
      if (!o.skipBlur && prevEl.isConnected && typeof prevEl.blur === 'function') {
        try { prevEl.blur(); } catch (e) {}
      }
    }

    if (!o.keepDropdown) {
      closeAllDropdowns();
    }
  }

  function buildPanels() {
    if (typeof document === 'undefined' || !document.body) return;

    // 1. Panel số chuyên dụng (dùng chung cho decimal Kg & integer Bao, thay đổi động nút phụ)
    numPanel = document.getElementById('cx5-bp-kg');
    if (!numPanel) {
      numPanel = document.createElement('div');
      numPanel.id = 'cx5-bp-kg';
      numPanel.className = 'cx5-bp-panel';
      numPanel.setAttribute('role', 'region');
      numPanel.setAttribute('aria-label', 'Bàn phím số kho');
      document.body.appendChild(numPanel);
    }
    numPanel.innerHTML =
      '<div class="cx5-bp-header">' +
        '<span class="vk-field-label">Số kg</span>' +
        '<div class="vk-header-actions">' +
          '<span class="vk-caret-group">' +
            '<button type="button" class="cx5-bp-caret-btn" data-action="caret-left" title="Dịch con trỏ trái" aria-label="Dịch con trỏ trái"><i class="ti ti-chevron-left"></i></button>' +
            '<button type="button" class="cx5-bp-caret-btn" data-action="caret-right" title="Dịch con trỏ phải" aria-label="Dịch con trỏ phải"><i class="ti ti-chevron-right"></i></button>' +
          '</span>' +
          '<button type="button" class="cx5-bp-flip-btn" data-action="flip-hand" title="Đẩy bàn phím sang trái" aria-label="Đẩy bàn phím sang trái"><i class="ti ti-arrow-bar-to-left"></i></button>' +
          '<button type="button" id="cx5-onehand-btn" class="cx5-bp-onehand-btn" data-action="onehand"><i class="ti ti-hand-stop"></i> 1 Tay</button>' +
          '<button type="button" class="cx5-bp-close" data-action="close"><i class="ti ti-chevron-down"></i> Đóng</button>' +
        '</div>' +
      '</div>' +
      '<div class="cx5-bp-grid">' +
        '<div class="cx5-bp-key" data-action="so" data-val="7">7</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="8">8</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="9">9</div>' +
        '<div class="cx5-bp-key cx5-bp-key-fn" data-action="del" aria-label="Xóa lùi">⌫</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="4">4</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="5">5</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="6">6</div>' +
        '<div class="cx5-bp-key cx5-bp-key-fn" data-action="clear" aria-label="Xóa hết">C</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="1">1</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="2">2</div>' +
        '<div class="cx5-bp-key" data-action="so" data-val="3">3</div>' +
        '<div class="cx5-bp-key cx5-bp-key-enter" data-action="enter">Enter</div>' +
        '<div class="cx5-bp-key cx5-bp-key-zero-kg" data-action="so" data-val="0">0</div>' +
        '<div class="cx5-bp-key" data-slot="aux" data-action="so" data-val=".">.</div>' +
        '<div class="cx5-bp-key cx5-bp-key-next" data-slot="next" data-action="next">QC ⇦</div>' +
      '</div>';

    // 2. Panel tìm Quy Cách (2 hàng chữ nhanh dễ bấm + số + chế độ ABC QWERTY + nút ⌨ hệ thống)
    qcPanel = document.getElementById('cx5-bp-qc');
    if (!qcPanel) {
      qcPanel = document.createElement('div');
      qcPanel.id = 'cx5-bp-qc';
      qcPanel.className = 'cx5-bp-panel';
      qcPanel.setAttribute('role', 'region');
      qcPanel.setAttribute('aria-label', 'Bàn phím tìm quy cách');
      document.body.appendChild(qcPanel);
    }

    const row1Html = QC_FAST_ROW1.map(l => '<div class="cx5-bp-letter-key" data-action="letter" data-val="' + l + '">' + l + '</div>').join('');
    const row2Html = QC_FAST_ROW2.map(l => '<div class="cx5-bp-letter-key" data-action="letter" data-val="' + l + '">' + l + '</div>').join('');

    const abcRow1Html = ABC_ROW1.map(l => '<div class="cx5-bp-abc-key vk-abc-char" data-action="letter" data-val="' + l + '">' + l + '</div>').join('');
    const abcRow2Html = ABC_ROW2.map(l => '<div class="cx5-bp-abc-key vk-abc-char" data-action="letter" data-val="' + l + '">' + l + '</div>').join('');
    const abcRow3Html = ABC_ROW3.map(l => '<div class="cx5-bp-abc-key vk-abc-char" data-action="letter" data-val="' + l + '">' + l + '</div>').join('');

    qcPanel.innerHTML =
      '<div class="cx5-bp-header">' +
        '<span class="vk-field-label">Quy cách (QC)</span>' +
        '<div class="vk-header-actions">' +
          '<span class="vk-caret-group">' +
            '<button type="button" class="cx5-bp-caret-btn" data-action="caret-left" title="Dịch con trỏ trái" aria-label="Dịch con trỏ trái"><i class="ti ti-chevron-left"></i></button>' +
            '<button type="button" class="cx5-bp-caret-btn" data-action="caret-right" title="Dịch con trỏ phải" aria-label="Dịch con trỏ phải"><i class="ti ti-chevron-right"></i></button>' +
          '</span>' +
          '<button type="button" class="cx5-bp-sys-btn" data-action="syskb" title="Dùng bàn phím điện thoại"><i class="ti ti-keyboard"></i></button>' +
          '<button type="button" class="cx5-bp-flip-btn" data-action="flip-hand" title="Đẩy bàn phím sang trái" aria-label="Đẩy bàn phím sang trái"><i class="ti ti-arrow-bar-to-left"></i></button>' +
          '<button type="button" id="cx5-onehand-qc-btn" class="cx5-bp-onehand-btn" data-action="onehand"><i class="ti ti-hand-stop"></i> 1 Tay</button>' +
          '<button type="button" class="cx5-bp-close" data-action="close"><i class="ti ti-chevron-down"></i> Đóng</button>' +
        '</div>' +
      '</div>' +
      '<div class="vk-qc-fast">' +
        '<div class="cx5-bp-letter-bar vk-letter-row">' + row1Html + '</div>' +
        '<div class="cx5-bp-letter-bar vk-letter-row">' + row2Html + '</div>' +
        '<div class="cx5-bp-grid">' +
          '<div class="cx5-bp-key" data-action="so" data-val="7">7</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="8">8</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="9">9</div>' +
          '<div class="cx5-bp-key cx5-bp-key-fn" data-action="del" aria-label="Xóa lùi">⌫</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="4">4</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="5">5</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="6">6</div>' +
          '<div class="cx5-bp-key cx5-bp-key-fn" data-action="clear" aria-label="Xóa hết">C</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="1">1</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="2">2</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="3">3</div>' +
          '<div class="cx5-bp-key cx5-bp-key-enter" data-action="enter">Enter</div>' +
          '<div class="cx5-bp-key cx5-bp-key-fn vk-mode-key" data-action="to-abc">ABC</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val="0">0</div>' +
          '<div class="cx5-bp-key" data-action="so" data-val=".">.</div>' +
        '</div>' +
      '</div>' +
      '<div class="vk-qc-abc" style="display:none;">' +
        '<div class="vk-abc-row">' + abcRow1Html + '</div>' +
        '<div class="vk-abc-row vk-abc-row--pad">' + abcRow2Html + '</div>' +
        '<div class="vk-abc-row">' +
          '<div class="cx5-bp-abc-key cx5-bp-abc-fn active" data-action="shift" aria-label="Chữ hoa/thường">AA</div>' +
          abcRow3Html +
          '<div class="cx5-bp-abc-key cx5-bp-abc-fn" data-action="del" aria-label="Xóa lùi">⌫</div>' +
        '</div>' +
        '<div class="vk-abc-row vk-abc-row--bottom">' +
          '<div class="cx5-bp-abc-key cx5-bp-abc-fn" style="flex:1.25" data-action="to-fast">123</div>' +
          '<div class="cx5-bp-abc-key cx5-bp-abc-fn" style="flex:0.85" data-action="clear" aria-label="Xóa hết">C</div>' +
          '<div class="cx5-bp-abc-key" style="flex:0.8" data-action="letter" data-val="/">/</div>' +
          '<div class="cx5-bp-abc-key" style="flex:0.8" data-action="letter" data-val="-">-</div>' +
          '<div class="cx5-bp-abc-key" style="flex:1.8" data-action="letter" data-val=" ">Cách</div>' +
          '<div class="cx5-bp-abc-key" style="flex:0.8" data-action="letter" data-val=".">.</div>' +
          '<div class="cx5-bp-abc-key cx5-bp-abc-enter" style="flex:1.5" data-action="enter">Chọn</div>' +
        '</div>' +
      '</div>';

    bindPanelEvents(numPanel, 'num');
    bindPanelEvents(qcPanel, 'qc');

    try {
      if (localStorage.getItem('cx5_bp_onehand') === '1') {
        setOneHand(true);
      }
      const savedSide = localStorage.getItem('cx5_bp_onehand_side');
      if (savedSide === 'left' || savedSide === 'right') {
        setOneHandSide(savedSide);
      }
    } catch (e) {}
  }

  function bindPanelEvents(panel, kind) {
    if (!panel) return;
    panel.addEventListener('pointerdown', function (e) {
      if (e && e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      // Chặn toàn bộ sự kiện mousedown/focus trên panel để KHÔNG BAO GIỜ giật mất con trỏ khỏi <input>
      e.preventDefault();
      e.stopPropagation();

      const target = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!target) return;

      activePointerId = (typeof e.pointerId === 'number') ? e.pointerId : null;
      clearPressedVisual();
      pressedKeyEl = target;
      target.classList.add('is-pressed');

      const act = target.getAttribute('data-action');
      const val = target.getAttribute('data-val');

      if (act === 'close') {
        armGhostClickShield(e, 420);
        close();
        return;
      }
      if (act === 'onehand') {
        toggleOneHand();
        return;
      }
      if (act === 'flip-hand') {
        flipOneHandSide();
        return;
      }
      if (act === 'syskb') {
        armGhostClickShield(e, 420);
        switchToSystemKeyboard();
        return;
      }
      if (act === 'to-abc') {
        armGhostClickShield(e, 320);
        setQcSubMode('abc');
        return;
      }
      if (act === 'to-fast') {
        armGhostClickShield(e, 320);
        setQcSubMode('fast');
        return;
      }
      if (act === 'shift') {
        toggleAbcCase();
        return;
      }
      if (act === 'caret-left' || act === 'caret-right') {
        const step = act === 'caret-left' ? -1 : 1;
        moveCaret(step);
        stopHoldDelete();
        holdTimeout = setTimeout(() => {
          holdInterval = setInterval(() => {
            if (!isOpenState || !moveCaret(step)) {
              stopHoldDelete();
            }
          }, 75);
        }, 380);
        return;
      }

      if (act === 'del') {
        deleteBackward();
        stopHoldDelete();
        holdTimeout = setTimeout(() => {
          holdInterval = setInterval(() => {
            if (!isOpenState || !deleteBackward()) {
              stopHoldDelete();
            }
          }, 65);
        }, 380);
        return;
      }
      if (act === 'clear') {
        clearValue();
        return;
      }
      if (act === 'inc') {
        incrementInteger(parseInt(val || '1', 10));
        return;
      }
      if (act === 'so' || act === 'letter') {
        insertText(val);
        return;
      }
      if (act === 'enter') {
        armGhostClickShield(e, 420);
        if (kind === 'qc') handleQcEnter();
        else handleNumEnter();
        return;
      }
      if (act === 'next') {
        armGhostClickShield(e, 420);
        handleNumNext();
      }
    });

    // Chặn cuộn trang bên dưới khi vuốt ở khoảng trắng (chế độ 1 tay / khe giữa phím) hoặc lăn chuột trên bàn phím
    const blockPanelScroll = function (e) {
      if (e && e.cancelable !== false && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      if (e && typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
    };
    panel.addEventListener('touchmove', blockPanelScroll, { passive: false });
    panel.addEventListener('wheel', blockPanelScroll, { passive: false });

    // Chặn trình duyệt tự sinh synthetic click sau khi nhấc tay khỏi bàn phím (tránh xuyên xuống .bottom-nav)
    panel.addEventListener('touchend', function (e) {
      if (!e || !e.touches || e.touches.length === 0) {
        stopPointerInteractions();
      }
      if (e && e.cancelable) e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    }, { passive: false });

    panel.addEventListener('click', function (e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    });

    panel.addEventListener('pointerup', stopPointerInteractions);
    panel.addEventListener('pointercancel', stopPointerInteractions);
    panel.addEventListener('pointerleave', stopPointerInteractions);
  }

  function bindGlobalListeners() {
    if (typeof document === 'undefined') return;

    document.addEventListener('pointerup', stopPointerInteractions, { passive: true });
    document.addEventListener('pointercancel', stopPointerInteractions, { passive: true });

    // 0. Lá chắn ghost-click (capture phase): chặn triệt để click rơi xuống .bottom-nav (BTP/CX1)
    // hoặc cùng tọa độ phím Enter ngay sau khi bàn phím xử lý pointerdown/chuyển panel/đóng
    document.addEventListener('click', function (e) {
      if (!lastPanelTapHandled) return;
      const elapsed = Date.now() - lastPanelTapTs;
      if (elapsed > 420) {
        lastPanelTapHandled = false;
        return;
      }
      const t = e && e.target;
      if (!t || (t.closest && t.closest('.cx5-bp-panel'))) return;
      const hitBottomNav = !!(t.closest && t.closest('.bottom-nav'));
      const dx = (typeof e.clientX === 'number' && lastPanelTapX > -9000) ? Math.abs(e.clientX - lastPanelTapX) : 9999;
      const dy = (typeof e.clientY === 'number' && lastPanelTapY > -9000) ? Math.abs(e.clientY - lastPanelTapY) : 9999;
      const sameSpot = dx < 48 && dy < 48;
      if (hitBottomNav || (sameSpot && !isVkEligible(t))) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
      }
    }, true);

    // 1. Focusin tập trung: mở VK cho ô có data-vk; đóng ngay VK nếu người dùng focus vào input hệ thống (chống chồng 2 bàn phím)
    document.addEventListener('focusin', function (e) {
      const target = e.target;
      if (!target) return;
      if (target.closest && target.closest('.cx5-bp-panel')) return;

      if (isVkEligible(target)) {
        open(target);
      } else if (isOpenState && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        close({ skipBlur: true });
      }
    });

    // 2. Click thông minh: mở lại nếu chạm vào ô VK khi panel đang đóng; đóng nếu chạm ra ngoài vùng nhập liệu
    document.addEventListener('click', function (e) {
      const target = e.target;
      if (!target) return;
      if (target.closest && target.closest('.cx5-bp-panel')) return;

      if (isVkEligible(target)) {
        if (!isOpenState || activeEl !== target) {
          open(target);
        }
        return;
      }

      if (!isOpenState) return;
      // Nếu một nút onclick (vd Đổi QC) vừa đồng bộ focus & mở bàn phím trong chính lượt click này -> không đóng ngay
      if ((Date.now() - lastOpenTs) < 50 && activeEl && document.activeElement === activeEl) {
        return;
      }
      const inKeepZone = target.closest && target.closest(
        '[data-vk-keep], .cx5-ten-wrap, #cx5-kg-wrap, #cx1-qc-tim-wrap, #qr-qc-tim-wrap, .cx5-dropdown, #cx5-qc-khoa, #cx1-qc-khoa, #qr-qc-khoa, #cx5-sl-btn-sua-qc, #cx5-sl-lot-picker'
      );
      if (!inKeepZone && target !== activeEl) {
        close();
      }
    });

    // 3. Chống chồng 2 bàn phím trên iOS/Android qua visualViewport (hỗ trợ cả Android WebView adjustResize & bỏ qua pinch-zoom iOS)
    if (typeof global.visualViewport !== 'undefined' && global.visualViewport && typeof global.visualViewport.addEventListener === 'function') {
      if (typeof global.visualViewport.height === 'number' && global.visualViewport.height > baselineViewportHeight) {
        baselineViewportHeight = global.visualViewport.height;
      }
      global.visualViewport.addEventListener('resize', function () {
        const vv = global.visualViewport;
        if (!vv) return;
        const scale = typeof vv.scale === 'number' ? vv.scale : 1;
        // Bỏ qua pinch-zoom / auto-zoom (scale > 1.05) để không đóng nhầm bàn phím ảo trên iOS
        if (scale > 1.05) return;
        if (vv.height > baselineViewportHeight) {
          baselineViewportHeight = vv.height;
        }
        if (!isOpenState) return;
        const diffInner = (global.innerHeight || 0) - vv.height;
        const diffBaseline = baselineViewportHeight - vv.height;
        if (diffInner > 130 || diffBaseline > 130) {
          // Bàn phím hệ thống bất ngờ bật lên -> thu bàn phím ảo ngay để tuyệt đối không chồng 2 bàn phím
          close({ skipBlur: true });
        } else {
          syncLayoutPadding();
        }
      });
    }

    if (typeof global.addEventListener === 'function') {
      const handleViewportResize = () => {
        const vvH = (global.visualViewport && typeof global.visualViewport.height === 'number') ? global.visualViewport.height : 0;
        const curH = Math.max(global.innerHeight || 0, vvH);
        if (curH > baselineViewportHeight) baselineViewportHeight = curH;
        invalidateHeightCache();
        if (isOpenState) syncLayoutPadding(true);
      };
      const handleOrientationChange = () => {
        baselineViewportHeight = 0;
        handleViewportResize();
      };
      global.addEventListener('resize', handleViewportResize, { passive: true });
      global.addEventListener('orientationchange', handleOrientationChange, { passive: true });
      global.addEventListener('blur', () => stopPointerInteractions());
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        stopPointerInteractions();
      } else if (document.visibilityState === 'visible') {
        invalidateHeightCache();
        clearStaleTempSys_(null);
        if (isOpenState) {
          const live = resolveLiveActiveEl();
          if (!live) {
            close({ skipBlur: true });
          } else {
            syncLayoutPadding(true);
          }
        }
      }
    });
  }

  function ensureInit() {
    if (initialized) return;
    initialized = true;
    buildPanels();
    bindGlobalListeners();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', ensureInit, { once: true });
    } else {
      ensureInit();
    }
  }

  const VirtualKeyboard = {
    init: ensureInit,
    open: open,
    close: close,
    isOpen: () => isOpenState,
    getActiveEl: () => activeEl,
    getMode: () => activeMode,
    getQcSubMode: () => qcSubMode,
    resolveMode: resolveMode,
    resolveNextSpec: resolveNextSpec,
    insertText: insertText,
    incrementInteger: incrementInteger,
    deleteBackward: deleteBackward,
    clearValue: clearValue,
    moveCaret: moveCaret,
    toggleOneHand: toggleOneHand,
    setOneHand: setOneHand,
    setOneHandSide: setOneHandSide,
    flipOneHandSide: flipOneHandSide,
    getOneHandSide: () => oneHandSide,
    invalidateHeightCache: invalidateHeightCache,
    getPanelHeightCache: () => ({ ...panelHeightCache }),
    setQcSubMode: setQcSubMode,
    toggleAbcCase: toggleAbcCase,
    switchToSystemKeyboard: switchToSystemKeyboard
  };

  global.VirtualKeyboard = VirtualKeyboard;

  // ── Lớp tương thích ngược 100% với tên hàm/biến cũ trên toàn bộ app ────────
  global.moBanPhimCX5 = (el, loai) => VirtualKeyboard.open(el, loai);
  global.dongBanPhimCX5 = (opts) => VirtualKeyboard.close(opts);
  global.toggleOneHandCX5 = () => VirtualKeyboard.toggleOneHand();
  global.setOneHandCX5 = (enable) => VirtualKeyboard.setOneHand(enable);
  global.bpKgSoCX5 = (ky) => VirtualKeyboard.insertText(ky);
  global.bpKgXoaLuiCX5 = () => VirtualKeyboard.deleteBackward();
  global.bpKgXoaHetCX5 = () => VirtualKeyboard.clearValue();
  global.bpKgEnterCX5 = () => handleNumEnter();
  global.bpKgNextCX5 = () => handleNumNext();
  global.bpQcSoCX5 = (ky) => VirtualKeyboard.insertText(ky);
  global.bpQcXoaLuiCX5 = () => VirtualKeyboard.deleteBackward();
  global.bpQcXoaHetCX5 = () => VirtualKeyboard.clearValue();
  global.bpQcEnterCX5 = () => handleQcEnter();

  try {
    Object.defineProperty(global, 'banPhimActiveElCX5', {
      get: () => activeEl,
      configurable: true
    });
    Object.defineProperty(global, 'banPhimLoaiCX5', {
      get: () => activeMode,
      configurable: true
    });
  } catch (e) {}
})(typeof window !== 'undefined' ? window : globalThis);
