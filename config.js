/* ============================================================================
   CONFIG.JS — CẤU HÌNH TẬP TRUNG TOÀN ỨNG DỤNG QUẢN LÝ KHO
   Single Source of Truth cho toàn bộ API Endpoints & Hằng số vận hành
   ============================================================================ */
(function (global) {
  'use strict';

  const APP_CONFIG = {
    API_TIMEOUT_MS: 30000,
    ENDPOINTS: {
      APP_QR: "https://script.google.com/macros/s/AKfycbzXjzccld3X04iJgIpEvKm01in0QT0i7tkjar_oJ6K5-sBGdm9xibe7Mu4UB3mWtha5-w/exec",
      CX1_CX5_QR: "https://script.google.com/macros/s/AKfycbzk7afcuHDOTnL6QSIQ0ZgT-CSiIDNZ8h5S8_IkGXahc7PQRvqZKpLpjkBphioXAyzDKQ/exec",
      CHI_2027: "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec",
      TON_KHO_CX5: "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec",
      BTP: "https://script.google.com/macros/s/AKfycbxjnWLrJXZk1MJN4bSXdf72Wly7Of1Rc7iRtUNpcKk3iZDkxk-N1W7mE965tNMyhA9z1Q/exec"
    },
    getAppToken: function () {
      try {
        return localStorage.getItem("app_api_token") || "";
      } catch (e) {
        return "";
      }
    },
    getNguoiThaoTac: function () {
      try {
        return (localStorage.getItem("tenNhanVien") || localStorage.getItem("ten_nguoi_dung") || "Admin").trim() || "Admin";
      } catch (e) {
        return "Admin";
      }
    },
    resolveEndpoint: function (keyOrUrl) {
      if (!keyOrUrl) return APP_CONFIG.ENDPOINTS.APP_QR;
      if (/^https?:\/\//i.test(keyOrUrl)) return keyOrUrl;
      return APP_CONFIG.ENDPOINTS[keyOrUrl] || keyOrUrl;
    },
    postGas: async function (endpointKeyOrUrl, body, options) {
      const opts = options || {};
      const url = APP_CONFIG.resolveEndpoint(endpointKeyOrUrl);
      const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : APP_CONFIG.API_TIMEOUT_MS;
      const payload = Object.assign({}, body || {});
      const token = APP_CONFIG.getAppToken();
      if (token && !payload.appToken) payload.appToken = token;
      if (!payload.nguoiThaoTac) payload.nguoiThaoTac = APP_CONFIG.getNguoiThaoTac();

      const hasAbort = typeof AbortController !== "undefined";
      const controller = hasAbort ? new AbortController() : null;
      const timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;

      let res;
      try {
        const fetchOpts = {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload),
          redirect: "follow"
        };
        if (controller) fetchOpts.signal = controller.signal;
        res = await fetch(url, fetchOpts);
      } catch (fetchErr) {
        if (timer) clearTimeout(timer);
        const isAbort = fetchErr && fetchErr.name === "AbortError";
        const err = new Error(isAbort
          ? ("Quá thời gian chờ máy chủ (Timeout " + Math.round(timeoutMs / 1000) + "s)")
          : "Mất kết nối mạng hoặc máy chủ không phản hồi");
        err.isNetwork = true;
        err.isTimeout = isAbort;
        throw err;
      }
      if (timer) clearTimeout(timer);

      if (!res.ok) {
        const httpErr = new Error("Lỗi máy chủ HTTP " + res.status);
        httpErr.status = res.status;
        httpErr.isNetwork = res.status >= 500;
        throw httpErr;
      }

      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch (parseErr) {
        const err = new Error("Máy chủ phản hồi không hợp lệ hoặc bị gián đoạn");
        err.isParse = true;
        err.isNetwork = true;
        throw err;
      }
    }
  };

  global.APP_CONFIG = APP_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
