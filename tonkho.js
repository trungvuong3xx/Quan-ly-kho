const API_TONKHO = "https://script.google.com/macros/s/AKfycbxr2gkfEJqDsuLwIMameWlcqv1U-TLlaefXo1ag_TJfDnsfJDiMYOzWacUMNxEenPK8/exec";
const TK_FREQ_KEY = "tk_search_freq";

let tkListCache = null;
let tkListPromise = null;
let tkFilteredList = [];
let tkActiveIndex = -1;

function tkChuanHoaTimKiem(str) {
  const norm = String(str || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
  const clean = norm.replace(/[^a-z0-9]+/g, " ").trim();
  const compact = clean.replace(/\s+/g, "");
  return { norm, clean, compact };
}

function tkChuanBiChiMucDanhSach(list) {
  if (!Array.isArray(list)) return [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it || typeof it !== "object") continue;
    const t = tkChuanHoaTimKiem(it.ten);
    const m = tkChuanHoaTimKiem(it.msp);
    const tokens = t.clean ? t.clean.split(" ") : [];
    Object.defineProperties(it, {
      _tenNorm: { value: t.norm, enumerable: false, configurable: true, writable: true },
      _tenClean: { value: t.clean, enumerable: false, configurable: true, writable: true },
      _tenCompact: { value: t.compact, enumerable: false, configurable: true, writable: true },
      _tenTokens: { value: tokens, enumerable: false, configurable: true, writable: true },
      _mspNorm: { value: m.norm, enumerable: false, configurable: true, writable: true },
      _mspClean: { value: m.clean, enumerable: false, configurable: true, writable: true },
      _mspCompact: { value: m.compact, enumerable: false, configurable: true, writable: true }
    });
  }
  return list;
}
if (typeof window !== "undefined") {
  window.tkChuanBiChiMucDanhSach = tkChuanBiChiMucDanhSach;
}

// Lấy lịch sử tần suất tìm kiếm từ localStorage
function tkLayLichSuTanSuat() {
  try {
    return JSON.parse(localStorage.getItem(TK_FREQ_KEY) || "{}");
  } catch (e) {
    return {};
  }
}

// Ghi nhận tần suất tìm kiếm khi người dùng chọn/tìm sản phẩm
function tkGhiNhanTanSuat(ten) {
  if (!ten) return;
  try {
    const freq = tkLayLichSuTanSuat();
    freq[ten] = (freq[ten] || 0) + 1;
    localStorage.setItem(TK_FREQ_KEY, JSON.stringify(freq));
    tkRenderFreqChips();
  } catch (e) {}
}

// Hiển thị chip gợi ý nhanh các mã tra cứu thường xuyên nhất từ tk_search_freq
function tkRenderFreqChips() {
  const wrap = document.getElementById("tk-freq-chips");
  if (!wrap) return;
  const freq = tkLayLichSuTanSuat();
  const topKeys = Object.keys(freq)
    .filter(k => k && freq[k] > 0)
    .sort((a, b) => freq[b] - freq[a])
    .slice(0, 6);

  if (topKeys.length === 0) {
    wrap.style.display = "none";
    wrap.innerHTML = "";
    return;
  }

  const safeEsc = typeof escapeHtml === "function" ? escapeHtml : (s => String(s == null ? "" : s).replace(/[&<>"']/g, ""));
  wrap.style.display = "flex";
  wrap.innerHTML = '<span class="tk-freq-label"><i class="ti ti-flame"></i> Hay tra:</span>' + topKeys.map((ten, idx) =>
    '<button type="button" class="tk-freq-chip" data-idx="' + idx + '">' + safeEsc(ten) + '</button>'
  ).join("");

  wrap.querySelectorAll(".tk-freq-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.getAttribute("data-idx"), 10);
      const ten = topKeys[idx];
      if (!ten) return;
      const input = document.getElementById("tk-ten");
      if (input) {
        input.value = ten;
        tkCapNhatNutXoa();
        tkDongDropdown();
        tkTimTonKho();
      }
    });
  });
}

function tkHienGoiYNhanh() {
  tkRenderFreqChips();
}
window.tkHienGoiYNhanh = tkHienGoiYNhanh;

// Lọc gợi ý tìm kiếm thông minh theo cơ chế chấm điểm ưu tiên (Tier Scoring Engine):
// 1. Ưu tiên TUYỆT ĐỐI cho TÊN Quy Cách (khớp phân đoạn / bắt đầu từ / chứa từ).
// 2. Chặn tìm kiếm chuỗi ngắn (< 4 số) ở giữa mã MSP để không bị dính tiền tố trùng lặp (ví dụ 11130...).
// 3. Cho phép tìm theo MSP khi gõ đủ 4 số cuối hoặc khớp trọn vẹn mã MSP.
// 4. Tần suất (lịch sử thiết bị freqMap & số lượt sheet count) dùng làm điểm cộng phụ, không đè độ khớp tên.
// 5. Lọc vùng NORMAL/FOR chuẩn theo quy tắc dự án.
function tkLocDanhSach(list, query, gioiHan = 30, isLoaiXuat = false) {
  if (!query || !query.trim()) return [];
  const { norm: qNorm, clean: qClean, compact: qCompact } = tkChuanHoaTimKiem(query);
  const qWords = qClean ? qClean.split(" ") : [];
  if (qWords.length === 0 && !qCompact) return [];

  const freqMap = tkLayLichSuTanSuat();
  const scoredItems = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const tenNormObj = item._tenNorm !== undefined && item._tenCompact !== undefined
      ? { norm: item._tenNorm, clean: item._tenClean, compact: item._tenCompact }
      : tkChuanHoaTimKiem(item.ten);
    const mspNormObj = item._mspNorm !== undefined && item._mspCompact !== undefined
      ? { norm: item._mspNorm, clean: item._mspClean, compact: item._mspCompact }
      : tkChuanHoaTimKiem(item.msp);
    const tenNorm = tenNormObj.norm, tenClean = tenNormObj.clean, tenCompact = tenNormObj.compact;
    const mspNorm = mspNormObj.norm, mspClean = mspNormObj.clean, mspCompact = mspNormObj.compact;
    const tokens = Array.isArray(item._tenTokens)
      ? item._tenTokens
      : (tenClean ? tenClean.split(" ") : []);

    let score = 0;

    if (qWords.length === 1) {
      // Query đơn từ (ví dụ: "30", "380", "pe", "70021b")
      const singleQ = qWords[0];
      const tokenExact = tokens.some(t => t === singleQ);
      const tokenStarts = tokens.some(t => t.startsWith(singleQ));

      if (tenNorm === singleQ || tenClean === singleQ) {
        score += 12000; // Khớp chính xác cả tên
      } else if (tokenExact) {
        score += 10000; // Khớp chính xác phân đoạn/từ riêng (ví dụ: /30 trong 365d/30)
      } else if (tenNorm.startsWith(singleQ) || tenClean.startsWith(singleQ)) {
        score += 8500;  // Tên bắt đầu bằng từ khóa (ví dụ: 300D/...)
      } else if (tokenStarts) {
        score += 7500;  // Phân đoạn bắt đầu bằng từ khóa (ví dụ: 30EX, 30B)
      } else if (tenClean.includes(singleQ)) {
        score += 4500;  // Chứa ở giữa từ (ví dụ: 330Đen)
      } else if (singleQ.length >= 3 && tenCompact.includes(singleQ)) {
        score += 3000;  // Hỗ trợ gõ dính không bấm "/" (ví dụ: 70021b -> 700/21B)
        if (tenCompact === singleQ) score += 800;
        else if (tenCompact.startsWith(singleQ)) score += 400;
      }
    } else if (qWords.length > 1) {
      // Query đa từ (ví dụ: "380 30", "380/30", "380 / 15", "700/21B")
      const allInTen = qWords.every(w => tenClean.includes(w));
      if (allInTen) {
        if (tenClean === qClean || tenNorm === qNorm) {
          score += 12000; // Khớp trọn vẹn cả tên ("700/21B" luôn đứng trên "700/21B Xanh")
        } else {
          score += 6000;
          if (qWords.every(w => tokens.includes(w))) {
            score += 2500; // Khớp đúng ranh giới từng phân đoạn ("380/15" đứng trên "380/150")
          } else if (qWords.every(w => tokens.some(t => t.startsWith(w)))) {
            score += 1500;
          }
          if (tenClean.includes(qClean)) {
            score += 1200; // Khớp đúng thứ tự liền nhau
            if ((" " + tenClean + " ").includes(" " + qClean + " ")) {
              score += 500;
            }
          }
          if (tenClean.startsWith(qClean)) {
            score += 600;
          }
        }
      } else if (qCompact.length >= 3 && tenCompact.includes(qCompact)) {
        score += 3000; // Hỗ trợ gõ "380/15 bx" khớp "380/15BX"
        if (tenCompact === qCompact) score += 800;
        else if (tenCompact.startsWith(qCompact)) score += 400;
      }
    }

    // Khớp theo mã MSP (chỉ xét khi TÊN chưa khớp để không làm nhiễu kết quả quy cách)
    if (score === 0) {
      if (mspNorm === qNorm || mspClean === qClean || (qCompact && mspCompact === qCompact)) {
        score += 5000; // Khớp chính xác toàn bộ mã MSP
      } else if (mspNorm.startsWith(qNorm) || (qCompact && mspCompact.startsWith(qCompact))) {
        score += 2000; // Khớp tiền tố mã MSP
      } else if (qCompact.length >= 4 && mspCompact.endsWith(qCompact)) {
        score += 1500; // Khớp đuôi mã MSP (4 số cuối)
      } else if (qCompact.length >= 4 && mspCompact.includes(qCompact)) {
        score += 800;  // Chứa chuỗi nếu query đủ dài (>= 4 ký tự)
      }
    }

    if (score > 0) {
      // Điểm cộng phụ CÓ TRẦN (tối đa 900 điểm) -> không bao giờ đè lên tầng khớp tên chính xác hơn
      const localCount = Number(freqMap[item.ten] || 0);
      const sheetCount = Number(item.count || item.countThuong || item.countFor || 0);
      const localBonus = localCount > 0 ? Math.min(Math.round(Math.log2(localCount + 1) * 140), 700) : 0;
      const sheetBonus = sheetCount > 0 ? Math.min(Math.round(Math.log2(sheetCount + 1) * 35), 200) : 0;
      score += localBonus + sheetBonus;

      scoredItems.push({ item, score });
    }
  }

  scoredItems.sort((a, b) => b.score - a.score || String(a.item.ten).localeCompare(String(b.item.ten), 'vi'));

  const matched = scoredItems.map(s => s.item);

  // Quy tắc lọc vùng chuẩn 2027 (hỗ trợ cả X5/X1 lẫn NORMAL/FOR cũ):
  let filteredResult;
  if (!isLoaiXuat) {
    const x5MspSet = new Set(matched.filter(i => i.vung === "X5" || i.vung === "NORMAL").map(i => i.msp));
    filteredResult = matched.filter(item => (item.vung !== "X1" && item.vung !== "FOR") || !x5MspSet.has(item.msp));
  } else {
    filteredResult = matched;
  }

  return filteredResult.slice(0, gioiHan);
}

function tkMoTonKho() {
  if (typeof chuyenTrangKhongNav === "function") {
    chuyenTrangKhongNav("tonKho");
  }
  tkRenderFreqChips();
  tkTaiDanhSachLIST();
}

function tkEscapeHtml_(s) {
  if (typeof window.escapeHtml === "function") return window.escapeHtml(s);
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function tkTaiDanhSachLIST(forceRefresh = false) {
  if (!forceRefresh && tkListCache) return tkListCache;
  if (!forceRefresh && tkListPromise) return tkListPromise;

  tkListPromise = (async () => {
    try {
      let res;
      if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
        res = await window.APP_CONFIG.postGas("TON_KHO_CX5", { action: "layDanhSachSanPhamTonKhoCX5" }, { timeoutMs: 25000 });
      } else {
        res = await fetch(API_TONKHO, {
          method: "POST",
          body: JSON.stringify({ action: "layDanhSachSanPhamTonKhoCX5" }),
          redirect: "follow"
        }).then(async r => {
          const text = await r.text();
          try { return JSON.parse(text); } catch (e) { return { list: [] }; }
        });
      }

      if (res && res.list && Array.isArray(res.list)) {
        tkListCache = tkChuanBiChiMucDanhSach(res.list.slice());
      } else {
        tkListCache = [];
      }
    } catch (e) {
      tkListCache = null;
    }
    tkListPromise = null;
    return tkListCache;
  })();

  return tkListPromise;
}

function tkClearKetQua() {
  const el = document.getElementById("tk-ket-qua");
  if (el) el.innerHTML = "";
}

function tkBaoLoi(text) {
  const el = document.getElementById("tk-ket-qua");
  const msg = typeof rutGonThongBaoLoi === "function" ? rutGonThongBaoLoi(text) : text;
  if (el) el.innerHTML = '<div class="tk-loi">' + tkEscapeHtml_(msg) + "</div>";
}

function tkLayNgayLocal_() {
  if (typeof layNgayHomNayLocal === "function") return layNgayHomNayLocal();
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

async function tkTimTonKho() {
  const input = document.getElementById("tk-ten");
  if (!input) return;
  const query = input.value.trim();
  if (!query) { tkBaoLoi("Vui lòng nhập tên sản phẩm cần tra."); input.focus(); return; }

  tkClearKetQua();
  const loadingEl = document.getElementById("tk-loading");
  if (loadingEl) loadingEl.style.display = "flex";

  try {
    const listData = await tkTaiDanhSachLIST();
    if (!listData || listData.length === 0) {
      tkBaoLoi("Không thể tải dữ liệu danh sách sản phẩm. Vui lòng kiểm tra kết nối mạng.");
      return;
    }

    const ungVien = tkLocDanhSach(listData, query, 30);
    if (ungVien.length === 0) {
      tkBaoLoi('Không tìm thấy sản phẩm nào khớp với "' + query + '".');
      return;
    }
    tkGhiNhanTanSuat(ungVien[0].ten);

    const dateVal = document.getElementById("tk-ngay") ? document.getElementById("tk-ngay").value : "";
    const dateStr = dateVal || tkLayNgayLocal_();

    const tenTheoMsp = {};
    const msps = [];
    ungVien.forEach(v => {
      if (!(v.msp in tenTheoMsp)) { tenTheoMsp[v.msp] = v.ten; msps.push(v.msp); }
    });

    let res;
    if (window.APP_CONFIG && typeof window.APP_CONFIG.postGas === "function") {
      res = await window.APP_CONFIG.postGas("TON_KHO_CX5", { action: "layTonKhoCX5", payload: { dateStr, msps } }, { timeoutMs: 25000 });
    } else {
      res = await fetch(API_TONKHO, {
        method: "POST",
        body: JSON.stringify({ action: "layTonKhoCX5", payload: { dateStr, msps } }),
        redirect: "follow"
      }).then(async r => {
        const text = await r.text();
        try { return JSON.parse(text); } catch (e) { return { error: "Máy chủ phản hồi chậm hoặc gián đoạn (Timeout)" }; }
      });
    }

    if (!res || res.error) {
      tkBaoLoi((res && res.error) || "Không tra được tồn kho.");
      return;
    }
    if (!res.list || res.list.length === 0) {
      tkBaoLoi('Không tìm thấy tồn kho cho "' + query + '" trong sheet tháng này.');
      return;
    }

    const ketQua = res.list.map(k => ({ ...k, ten: tenTheoMsp[k.msp] || k.msp }));
    tkHienKetQua(ketQua);
  } catch (err) {
    tkBaoLoi(err.message || "Lỗi không xác định.");
  } finally {
    if (loadingEl) loadingEl.style.display = "none";
  }
}

let tkKetQuaTimKiemHienTai = [];

function xuatExcelTonKho() {
  if (!tkKetQuaTimKiemHienTai || tkKetQuaTimKiemHienTai.length === 0) {
    if (typeof showCanhBao === "function") showCanhBao("Chưa có kết quả tra cứu tồn kho để xuất Excel!", "warning");
    return;
  }
  const dateVal = document.getElementById("tk-ngay") ? document.getElementById("tk-ngay").value : "";
  const dateStr = dateVal || tkLayNgayLocal_();
  const exportData = tkKetQuaTimKiemHienTai.map((item, idx) => ({
    "STT": idx + 1,
    "Ngày tra cứu": dateStr,
    "Tên sản phẩm": item.ten,
    "Mã MSP": item.msp,
    "Khu vực kho": (item.kho === "X1" || item.kho === "FOR") ? "Kho X1" : "Kho X5",
    "Bao đầu": item.baoDau,
    "Kg đầu": item.kgDau,
    "Bao cuối": item.baoCuoi,
    "Kg cuối": item.kgCuoi
  }));
  if (typeof exportToExcel === "function") {
    exportToExcel("TonKho_" + dateStr, "Tồn Kho " + dateStr, exportData);
  }
}
window.xuatExcelTonKho = xuatExcelTonKho;

function tkHienKetQua(ketQua) {
  tkKetQuaTimKiemHienTai = ketQua;
  const el = document.getElementById("tk-ket-qua");
  if (!el) return;

  const ngayEl = document.getElementById("tk-ngay");
  const ngayStr = ngayEl && ngayEl.value ? ngayEl.value.split("-").reverse().join("/") : "";
  const metaHtml = `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:12px; padding:8px 12px; border-radius:10px; background:var(--surface-2); border:1px solid var(--border-card); font-size:12.5px; color:var(--text-muted);">
      <span>Ngày tra cứu: <strong style="color:var(--text-main); font-family:var(--font-mono);">${ngayStr || "Hôm nay"}</strong></span>
      <span><strong style="color:var(--primary-text);">${ketQua.length}</strong> kết quả</span>
    </div>
  `;

  const btnHtml = `
    <div style="margin-top:10px; margin-bottom:10px;">
      <button class="btn btn-excel btn-full" onclick="xuatExcelTonKho()">
        <i class="ti ti-file-spreadsheet"></i> Xuất File Excel Kết Quả
      </button>
    </div>
  `;

  const cardsHtml = ketQua.map(k => {
    const isX1 = (k.kho === "X1" || k.kho === "FOR");
    const safeTen = typeof escapeHtml === "function" ? escapeHtml(k.ten) : String(k.ten || "").replace(/</g, "&lt;");
    const safeMsp = typeof escapeHtml === "function" ? escapeHtml(k.msp) : String(k.msp || "").replace(/</g, "&lt;");
    return `
      <div class="tk-card">
        <div class="tk-card-header">
          <div>
            <div class="tk-card-ten">${safeTen}</div>
            <div class="tk-card-msp">MSP: <span>${safeMsp}</span></div>
          </div>
          <div class="tk-badge ${isX1 ? "tk-badge-for" : "tk-badge-thuong"}">${isX1 ? "Kho X1" : "Kho X5"}</div>
        </div>

        <div class="tk-stat-grid" style="grid-template-columns: 1fr 1fr;">
          <div class="tk-stat-box">
            <div class="tk-stat-label">TỒN ĐẦU</div>
            <div class="tk-stat-val">${k.baoDau} <small>bao</small></div>
            <div class="tk-stat-val" style="font-size:14px">${k.kgDau} <small>kg</small></div>
          </div>
          <div class="tk-stat-box highlight">
            <div class="tk-stat-label">TỒN CUỐI</div>
            <div class="tk-stat-val main-ton">${k.baoCuoi} <small>bao</small></div>
            <div class="tk-stat-val" style="font-size:14px">${k.kgCuoi} <small>kg</small></div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  el.innerHTML = metaHtml + btnHtml + cardsHtml;
}

function tkDongDropdown() {
  tkFilteredList = [];
  tkActiveIndex = -1;
  const el = document.getElementById("tk-dropdown");
  if (!el) return;
  el.classList.remove("show");
  el.innerHTML = "";
}

function tkRenderDropdown() {
  const el = document.getElementById("tk-dropdown");
  if (!el) return;
  if (tkFilteredList.length === 0) {
    el.classList.remove("show");
    el.innerHTML = "";
    return;
  }

  el.innerHTML = tkFilteredList.map((item, idx) => {
    const safeTen = tkEscapeHtml_(item.ten || "");
    const safeMsp = item.msp ? tkEscapeHtml_(item.msp) : "";
    return '<div class="tk-dropdown-item' + (idx === tkActiveIndex ? ' active' : '') + '" data-idx="' + idx + '" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">'
      + '<span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + safeTen + '</span>'
      + (safeMsp ? '<span style="font-size:11px;font-family:\'IBM Plex Mono\',monospace;color:var(--row-muted);flex-shrink:0;">' + safeMsp + '</span>' : '')
      + '</div>';
  }).join("");
  el.classList.add("show");

  Array.from(el.children).forEach(child => {
    const pick = e => {
      e.preventDefault();
      const idx = parseInt(child.getAttribute("data-idx"), 10);
      if (tkFilteredList[idx]) {
        tkChonGoiY(tkFilteredList[idx]);
      }
    };
    child.addEventListener("mousedown", pick);
    child.addEventListener("click", pick);
  });
}

async function tkOnInputTen() {
  const input = document.getElementById("tk-ten");
  if (!input) return;
  const query = input.value.trim();
  tkCapNhatNutXoa();
  if (!query) { tkDongDropdown(); return; }

  if (!tkListCache) {
    const el = document.getElementById("tk-dropdown");
    if (el) {
      el.innerHTML = '<div class="tk-dropdown-loading">Đang tải danh sách sản phẩm...</div>';
      el.classList.add("show");
    }
  }

  const list = await tkTaiDanhSachLIST();
  if (!list) { tkDongDropdown(); return; }

  if (document.getElementById("tk-ten").value.trim() !== query) return;

  tkFilteredList = tkLocDanhSach(list, query, 30);
  tkActiveIndex = -1;
  tkRenderDropdown();
}

function tkOnKeydownTen(e) {
  if (e.key === "ArrowDown") {
    if (!tkFilteredList.length) return;
    e.preventDefault();
    tkActiveIndex = Math.min(tkActiveIndex + 1, tkFilteredList.length - 1);
    tkRenderDropdown();
  } else if (e.key === "ArrowUp") {
    if (!tkFilteredList.length) return;
    e.preventDefault();
    tkActiveIndex = Math.max(tkActiveIndex - 1, 0);
    tkRenderDropdown();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (tkFilteredList.length) tkChonGoiY(tkFilteredList[tkActiveIndex >= 0 ? tkActiveIndex : 0]);
    else tkTimTonKho();
  } else if (e.key === "Escape") {
    tkDongDropdown();
  }
}

function tkCapNhatNutXoa() {
  const input = document.getElementById("tk-ten");
  const btn = document.getElementById("tk-clear-btn");
  if (!input || !btn) return;
  btn.classList.toggle("show", input.value.length > 0);
}

function tkXoaOTen() {
  const input = document.getElementById("tk-ten");
  if (!input) return;
  input.value = "";
  tkCapNhatNutXoa();
  tkDongDropdown();
  input.focus();
}

function tkChonGoiY(item) {
  const input = document.getElementById("tk-ten");
  if (!input) return;
  input.value = item.ten;
  tkGhiNhanTanSuat(item.ten);
  tkCapNhatNutXoa();
  tkDongDropdown();
  tkTimTonKho();
}

document.addEventListener("click", e => {
  const wrap = document.querySelector(".tk-ten-wrap");
  if (wrap && !wrap.contains(e.target)) tkDongDropdown();

  const ngayEl = document.getElementById("tk-ngay");
  if (ngayEl && e.target !== ngayEl) ngayEl.blur();
});

function tkDoiNgay() {
  const el = document.getElementById("tk-ngay");
  if (el) el.blur();
  tkClearKetQua();
  tkTaiDanhSachLIST(true);
}

(function tkKhoiTaoNgay() {
  const el = document.getElementById("tk-ngay");
  if (el && !el.value) {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    el.value = d.getFullYear() + "-" + m + "-" + day;
  }
})();

window.tkXoaOTen = tkXoaOTen;
window.tkOnInputTen = tkOnInputTen;
window.tkOnKeydownTen = tkOnKeydownTen;
window.tkDoiNgay = tkDoiNgay;
window.tkMoTonKho = tkMoTonKho;
window.tkTimTonKho = tkTimTonKho;
