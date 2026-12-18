/* 폰데코 — 내 폰 배경·시계·충전량을 캐릭터로 꾸미는 앱 */
(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* 데이터                                                              */
  /* ------------------------------------------------------------------ */

  const CHARS = [
    // 🐣 귀여움
    { name: 'bunny', label: '아기 토끼', cat: 'cute' },
    { name: 'kitty', label: '치즈 고양이', cat: 'cute' },
    { name: 'bear', label: '곰돌이', cat: 'cute' },
    { name: 'penguin', label: '펭귄', cat: 'cute' },
    { name: 'chick', label: '병아리', cat: 'cute' },
    { name: 'shiba', label: '시바견', cat: 'cute' },
    { name: 'cloud', label: '구름 요정', cat: 'cute' },
    // 👻 무서움
    { name: 'reaper', label: '저승사자', cat: 'dark' },
    { name: 'ghost', label: '유령', cat: 'dark' },
    { name: 'skeleton', label: '해골 기사', cat: 'dark' },
    { name: 'dokkaebi', label: '도깨비', cat: 'dark' },
    { name: 'witchcat', label: '마녀 고양이', cat: 'dark' },
    { name: 'pumpkin', label: '잭오랜턴', cat: 'dark' },
    { name: 'bat', label: '박쥐', cat: 'dark' },
    // 🤪 엽기
    { name: 'banana', label: '근육 바나나', cat: 'weird' },
    { name: 'potato', label: '감자', cat: 'weird' },
    { name: 'frog', label: '청개구리', cat: 'weird' },
    { name: 'alien', label: '라면 외계인', cat: 'weird' },
    { name: 'bungeeoppang', label: '붕어빵', cat: 'weird' },
    { name: 'duck', label: '킹받는 오리', cat: 'weird' },
    { name: 'gagman', label: '개그맨', cat: 'weird' },
    { name: 'raccoon', label: '너구리', cat: 'weird' },
    { name: 'clown', label: '광대', cat: 'weird' },
    { name: 'sweatcat', label: '뻘쭘 고양이', cat: 'weird' },
  ];

  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const STORE_KEY = 'phone-deco-v1';

  const DEFAULT_STATE = {
    theme: 'pastel',
    photo: null,
    clock: { style: 'cute' },
    battery: { style: 'none' },
    bubble: { text: '', style: 'bubble', size: 55, x: 0.5, y: 0.5 },
    manual: false,
    test: { level: 100, charging: false },
    // 상태바 스티커: 캐릭터가 올라탄 이모지 배터리 캡슐 + 참 키링 + 와이파이 캐릭터
    status: {
      on: true,
      y: 0.125,        // 상태바 높이 (화면 비율)
      x: 0,            // 좌우 미세 이동 (화면 비율)
      scale: 1,        // 스티커 크기
      time: true,      // 왼쪽 상태바 시계
      batteryChar: 'bunny',
      showBatteryChar: true,
      wifiChar: 'kitty',
      showWifi: true,
      capsule: 'purple',
      charm: '2027',
      showCharm: true,
    },
    // 시메지 펫
    pets: { on: true, speed: 1, names: [] },
    items: [],
  };

  let state = loadState();
  const imgs = {};
  let photoImg = null;

  /* ------------------------------------------------------------------ */
  /* 작은 도우미                                                          */
  /* ------------------------------------------------------------------ */

  const $ = (sel) => document.querySelector(sel);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad2 = (n) => String(n).padStart(2, '0');

  function uid() {
    return 'i' + Math.random().toString(36).slice(2, 8);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const s = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...s,
        clock: { ...DEFAULT_STATE.clock, ...(s.clock || {}) },
        battery: { ...DEFAULT_STATE.battery, ...(s.battery || {}) },
        bubble: { ...DEFAULT_STATE.bubble, ...(s.bubble || {}) },
        test: { ...DEFAULT_STATE.test, ...(s.test || {}) },
        status: { ...DEFAULT_STATE.status, ...(s.status || {}) },
        pets: { ...DEFAULT_STATE.pets, ...(s.pets || {}) },
        items: Array.isArray(s.items) ? s.items : structuredClone(DEFAULT_STATE.items),
      };
    } catch (e) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } catch (e) {
        try {
          localStorage.setItem(STORE_KEY, JSON.stringify({ ...state, photo: null }));
        } catch (_) { /* 저장 공간 없음 */ }
      }
    }, 180);
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* ------------------------------------------------------------------ */
  /* 배터리                                                              */
  /* ------------------------------------------------------------------ */

  const liveBattery = { level: 0.78, charging: false, has: false };
  let batteryManager = null;

  async function initBattery() {
    if (!navigator.getBattery) return;
    try {
      batteryManager = await navigator.getBattery();
      liveBattery.has = true;
      const sync = () => {
        liveBattery.level = batteryManager.level;
        liveBattery.charging = batteryManager.charging;
        $('#btnLive').hidden = false;
        updateBatteryUI();
      };
      sync();
      batteryManager.addEventListener('levelchange', sync);
      batteryManager.addEventListener('chargingchange', sync);
    } catch (e) {
      liveBattery.has = false;
    }
  }

  function batteryNow() {
    if (liveBattery.has && !state.manual) {
      return { level: clamp(liveBattery.level, 0.01, 1), charging: liveBattery.charging, live: true };
    }
    return { level: clamp(state.test.level / 100, 0.01, 1), charging: !!state.test.charging, live: false };
  }

  /* ------------------------------------------------------------------ */
  /* 배경 테마                                                            */
  /* ------------------------------------------------------------------ */

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function blob(ctx, cx, cy, r, color) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  let starCache = { key: '', list: [] };
  function getStars(W, H) {
    const key = Math.round(W) + 'x' + Math.round(H);
    if (starCache.key === key) return starCache.list;
    const rand = mulberry32(20261217);
    const n = Math.round((W * H) / 4600);
    const list = [];
    for (let i = 0; i < n; i++) {
      list.push({
        x: rand(), y: rand() * 0.95,
        r: 0.35 + rand() * 1.5,
        p: rand() * Math.PI * 2,
        s: 0.5 + rand() * 1.4,
      });
    }
    starCache = { key, list };
    return list;
  }

  const THEMES = {
    pastel: {
      label: '파스텔', dark: false, sw: 'linear-gradient(135deg,#ffd9e8,#e8dcff 55%,#d6f3ff)',
      draw(ctx, W, H, t) {
        const g = ctx.createLinearGradient(0, 0, W * 0.6, H);
        g.addColorStop(0, '#ffe4ef');
        g.addColorStop(0.45, '#f1e5ff');
        g.addColorStop(1, '#dcf4ff');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        blob(ctx, W * 0.18 + Math.sin(t / 5200) * W * 0.03, H * 0.2, W * 0.55, 'rgba(255,178,206,.55)');
        blob(ctx, W * 0.88, H * 0.52 + Math.cos(t / 6100) * H * 0.02, W * 0.6, 'rgba(190,172,255,.45)');
        blob(ctx, W * 0.32, H * 0.9, W * 0.55, 'rgba(150,226,222,.42)');
      },
    },
    night: {
      label: '밤하늘', dark: true, sw: 'linear-gradient(160deg,#0b1230,#1c2a55 60%,#3a2260)',
      draw(ctx, W, H, t) {
        const g = ctx.createLinearGradient(W * 0.2, 0, W * 0.8, H);
        g.addColorStop(0, '#080f28');
        g.addColorStop(0.5, '#16224a');
        g.addColorStop(1, '#37204f');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        blob(ctx, W * 0.78, H * 0.12, W * 0.5, 'rgba(160,180,255,.22)');
        const stars = getStars(W, H);
        const unit = W / 390;
        for (const s of stars) {
          const a = 0.28 + 0.62 * Math.abs(Math.sin(t / (900 + s.s * 700) + s.p));
          ctx.globalAlpha = a;
          ctx.fillStyle = s.r > 1.25 ? '#fff6d8' : '#ffffff';
          ctx.beginPath();
          ctx.arc(s.x * W, s.y * H, s.r * unit, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        // 달
        const mx = W * 0.845, my = H * 0.072, mr = W * 0.055;
        blob(ctx, mx, my, mr * 2.6, 'rgba(255,240,200,.20)');
        ctx.fillStyle = '#fff4cf';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(238,220,175,.55)';
        [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.42, 0.12]].forEach(([dx, dy, r]) => {
          ctx.beginPath();
          ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2);
          ctx.fill();
        });
        // 별똥별
        const sp = (t / 5200) % 1;
        if (sp < 0.22) {
          const k = sp / 0.22;
          const x0 = W * 0.1 + k * W * 0.55, y0 = H * 0.06 + k * H * 0.16;
          const grd = ctx.createLinearGradient(x0 - W * 0.1, y0 - H * 0.05, x0, y0);
          grd.addColorStop(0, 'rgba(255,255,255,0)');
          grd.addColorStop(1, `rgba(255,255,255,${0.85 * (1 - k)})`);
          ctx.strokeStyle = grd;
          ctx.lineWidth = W * 0.006;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x0 - W * 0.1, y0 - H * 0.05);
          ctx.lineTo(x0, y0);
          ctx.stroke();
        }
      },
    },
    sunset: {
      label: '노을', dark: true, sw: 'linear-gradient(180deg,#ffb88c,#ff7e9d 55%,#5b3d8f)',
      draw(ctx, W, H, t) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#ffc48f');
        g.addColorStop(0.34, '#ff8fa5');
        g.addColorStop(0.62, '#c96fae');
        g.addColorStop(1, '#4b3a86');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const sx = W * 0.5, sy = H * 0.55, sr = W * 0.19;
        blob(ctx, sx, sy, sr * 3.4, 'rgba(255,226,160,.75)');
        const sg = ctx.createRadialGradient(sx, sy - sr * 0.3, sr * 0.1, sx, sy, sr);
        sg.addColorStop(0, '#fff8e2');
        sg.addColorStop(1, '#ffc98a');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        // 구름
        ctx.fillStyle = 'rgba(90,45,110,.28)';
        const clouds = [[0.18, 0.36, 0.2], [0.62, 0.28, 0.16], [0.42, 0.44, 0.12]];
        clouds.forEach(([cx, cy, cw], i) => {
          const off = Math.sin(t / 9000 + i) * W * 0.02;
          ctx.beginPath();
          ctx.ellipse(cx * W + off, cy * H, cw * W, cw * W * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        // 수평선
        ctx.fillStyle = 'rgba(60,30,80,.22)';
        ctx.fillRect(0, H * 0.72, W, H * 0.28);
      },
    },
    neon: {
      label: '다크네온', dark: true, sw: 'linear-gradient(160deg,#0a0614,#1b0b34 55%,#0b1b2e)',
      draw(ctx, W, H, t) {
        ctx.fillStyle = '#0a0614';
        ctx.fillRect(0, 0, W, H);
        blob(ctx, W * 0.2, H * 0.18, W * 0.6, 'rgba(255,60,160,.30)');
        blob(ctx, W * 0.9, H * 0.42, W * 0.55, 'rgba(70,200,255,.26)');
        // 바닥 그리드
        const hz = H * 0.62;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, hz, W, H - hz);
        ctx.clip();
        ctx.strokeStyle = 'rgba(140,120,255,.45)';
        ctx.lineWidth = Math.max(1, W * 0.0025);
        for (let i = 0; i <= 12; i++) {
          const x = (i / 12) * W;
          ctx.beginPath();
          ctx.moveTo(W / 2 + (x - W / 2) * 0.12, hz);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        const shift = (t / 2600) % 1;
        for (let i = 0; i < 9; i++) {
          const k = ((i + shift) / 9) ** 2.1;
          const y = hz + k * (H - hz);
          ctx.strokeStyle = `rgba(255,90,180,${0.1 + 0.5 * k})`;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        ctx.restore();
        // 네온 라인
        const lg = ctx.createLinearGradient(0, 0, W, 0);
        lg.addColorStop(0, 'rgba(255,80,170,0)');
        lg.addColorStop(0.5, 'rgba(255,120,200,.85)');
        lg.addColorStop(1, 'rgba(120,220,255,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, hz - 1.5, W, 3);
      },
    },
    grid: {
      label: '모눈노트', dark: false, sw: 'repeating-linear-gradient(0deg,#f7eef0 0 6px,#e9dfe6 6px 7px), repeating-linear-gradient(90deg,#f7eef0 0 6px,#e9dfe6 6px 7px)',
      draw(ctx, W, H, t) {
        ctx.fillStyle = '#fdf8f2';
        ctx.fillRect(0, 0, W, H);
        blob(ctx, W * 0.15, H * 0.12, W * 0.4, 'rgba(255,214,230,.5)');
        blob(ctx, W * 0.9, H * 0.85, W * 0.45, 'rgba(205,235,255,.5)');
        const step = W / 16;
        ctx.strokeStyle = 'rgba(210,170,190,.35)';
        ctx.lineWidth = 1;
        for (let x = step; x < W; x += step) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
        for (let y = step; y < H; y += step) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,140,170,.45)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(step * 2, 0); ctx.lineTo(step * 2, H); ctx.stroke();
      },
    },
    mint: {
      label: '민트', dark: false, sw: 'linear-gradient(150deg,#e6fbf2,#d8f0ff 60%,#f0e8ff)',
      draw(ctx, W, H, t) {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#e8fbf3');
        g.addColorStop(0.55, '#d9f0ff');
        g.addColorStop(1, '#efe8ff');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(120,210,190,.28)';
        ctx.lineWidth = Math.max(1, W * 0.003);
        for (let i = 0; i < 5; i++) {
          const r = W * (0.12 + i * 0.09);
          const cx = W * 0.2 + Math.sin(t / 7000 + i) * W * 0.02;
          const cy = H * 0.24 + i * H * 0.13;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        blob(ctx, W * 0.85, H * 0.8, W * 0.5, 'rgba(160,240,215,.45)');
        blob(ctx, W * 0.1, H * 0.92, W * 0.45, 'rgba(190,205,255,.4)');
      },
    },
    cherry: {
      label: '체리', dark: false, sw: 'linear-gradient(160deg,#ffe0ea,#ffc2d8 55%,#e7b6ff)',
      draw(ctx, W, H, t) {
        const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
        g.addColorStop(0, '#ffe3ec');
        g.addColorStop(0.5, '#ffc9dd');
        g.addColorStop(1, '#e9c0ff');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const rand = mulberry32(777);
        for (let i = 0; i < 14; i++) {
          const x = rand() * W, y = rand() * H, r = W * (0.03 + rand() * 0.09);
          const a = 0.15 + 0.2 * Math.abs(Math.sin(t / 3000 + i));
          ctx.fillStyle = `rgba(255,255,255,${a})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        blob(ctx, W * 0.8, H * 0.18, W * 0.45, 'rgba(255,150,190,.35)');
        blob(ctx, W * 0.2, H * 0.75, W * 0.5, 'rgba(200,150,255,.3)');
      },
    },
    photo: {
      label: '내 사진', dark: true, sw: 'linear-gradient(135deg,#c9c2d8,#8f86a8)',
      draw(ctx, W, H, t) {
        if (!photoImg) {
          THEMES.pastel.draw(ctx, W, H, t);
          ctx.save();
          ctx.fillStyle = 'rgba(90,60,110,.55)';
          ctx.font = `500 ${W * 0.045}px "Gowun Dodum", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('아래에서 내 사진을 골라주세요', W / 2, H * 0.5);
          ctx.restore();
          return;
        }
        const iw = photoImg.naturalWidth || photoImg.width;
        const ih = photoImg.naturalHeight || photoImg.height;
        const scale = Math.max(W / iw, H / ih);
        const dw = iw * scale, dh = ih * scale;
        ctx.drawImage(photoImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(20,10,30,.34)');
        g.addColorStop(0.55, 'rgba(20,10,30,.10)');
        g.addColorStop(1, 'rgba(20,10,30,.46)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      },
    },
  };

  /* ------------------------------------------------------------------ */
  /* 시계 위젯                                                            */
  /* ------------------------------------------------------------------ */

  function clockMetrics(W) {
    const style = state.clock.style;
    const size = style === 'neon' ? { w: W * 0.86, h: W * 0.32 } : { w: W * 0.86, h: W * 0.3 };
    return { ...size, x: W * 0.5, y: (style === 'clean' ? 0.15 : 0.145) * (W ? 1 : 1) };
  }

  // 상태바 스티커 자리 — 크기를 키워도 윗변이 제자리에 있도록
  function statusMetrics(W, H) {
    const s = state.status || {};
    const baseU = W / 390;
    const u = baseU * (s.scale || 1);
    const topY = ((s.y ?? 0.125) * H) - 54 * baseU;
    return { u, baseU, cy: topY + 54 * u, cx: W * 0.5 + (s.x || 0) * W };
  }

  function clockCenterY(W, H) {
    const base = H * 0.145;
    const s = state.status;
    if (!s || s.on === false) return base;
    const { u, cy } = statusMetrics(W, H);
    const fs = W * 0.165;
    return Math.max(base, cy + 44 * u + fs * 0.58 + 12 * u);
  }

  function drawClock(ctx, W, H, t) {
    const dark = !!THEMES[state.theme].dark;
    const now = new Date();
    const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const dateStr = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEK[now.getDay()]}요일`;
    const cx = W * 0.5;
    const cy = clockCenterY(W, H);
    const style = state.clock.style;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (style === 'cute') {
      const fs = W * 0.185;
      ctx.font = `500 ${Math.max(10, W * 0.037)}px "Gowun Dodum", sans-serif`;
      ctx.fillStyle = dark ? 'rgba(255,255,255,.8)' : 'rgba(74,48,85,.72)';
      ctx.fillText(dateStr, cx, cy - fs * 0.66);
      ctx.shadowColor = dark ? 'rgba(255,170,215,.55)' : 'rgba(255,140,180,.4)';
      ctx.shadowBlur = W * 0.045;
      ctx.fillStyle = dark ? '#ffffff' : '#4a3055';
      ctx.font = `${fs}px "Jua", "Gowun Dodum", sans-serif`;
      ctx.fillText(timeStr, cx, cy + fs * 0.04);
    } else if (style === 'clean') {
      const fs = W * 0.16;
      ctx.fillStyle = dark ? 'rgba(255,255,255,.72)' : 'rgba(74,48,85,.6)';
      ctx.font = `400 ${Math.max(10, W * 0.034)}px "Gowun Dodum", sans-serif`;
      ctx.fillText(dateStr, cx, cy - fs * 0.72);
      ctx.fillStyle = dark ? '#fff' : '#3a2b46';
      ctx.font = `300 ${fs}px "Gowun Dodum", "Apple SD Gothic Neo", sans-serif`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${W * 0.012}px`;
      ctx.fillText(timeStr, cx, cy + fs * 0.04);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.strokeStyle = dark ? 'rgba(255,255,255,.35)' : 'rgba(74,48,85,.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - W * 0.14, cy + fs * 0.62);
      ctx.lineTo(cx + W * 0.14, cy + fs * 0.62);
      ctx.stroke();
    } else {
      // neon
      const fs = W * 0.17;
      ctx.font = `${Math.max(10, W * 0.033)}px "Gowun Dodum", sans-serif`;
      ctx.save();
      ctx.shadowColor = 'rgba(20,8,30,.55)';
      ctx.shadowBlur = W * 0.025;
      ctx.fillStyle = dark ? 'rgba(255,190,230,.95)' : 'rgba(105,30,85,.92)';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${W * 0.004}px`;
      ctx.fillText(dateStr, cx, cy - fs * 0.7);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.restore();
      ctx.save();
      ctx.font = `${fs}px "Jua", "Gowun Dodum", sans-serif`;
      if (dark) {
        ctx.shadowColor = 'rgba(255,70,170,.95)';
        ctx.shadowBlur = W * 0.075;
        ctx.fillStyle = '#ffe8f6';
        ctx.fillText(timeStr, cx, cy + fs * 0.06);
        ctx.shadowColor = 'rgba(90,220,255,.75)';
        ctx.shadowBlur = W * 0.05;
        ctx.fillText(timeStr, cx, cy + fs * 0.06);
      } else {
        // 밝은 배경에서는 진한 글씨 + 네온 후광
        ctx.shadowColor = 'rgba(255,80,165,.85)';
        ctx.shadowBlur = W * 0.085;
        ctx.fillStyle = '#5a1f4d';
        ctx.fillText(timeStr, cx, cy + fs * 0.06);
        ctx.shadowColor = 'rgba(255,150,205,.9)';
        ctx.shadowBlur = W * 0.03;
        ctx.fillStyle = '#69264f';
        ctx.fillText(timeStr, cx, cy + fs * 0.06);
      }
      ctx.restore();
      ctx.fillStyle = dark ? 'rgba(120,225,255,.9)' : 'rgba(226,50,135,.85)';
      ctx.shadowColor = dark ? 'rgba(90,220,255,.9)' : 'rgba(255,90,170,.8)';
      ctx.shadowBlur = W * 0.03;
      ctx.fillRect(cx - W * 0.12, cy + fs * 0.66, W * 0.24, Math.max(1.5, W * 0.005));
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 배터리 위젯                                                          */
  /* ------------------------------------------------------------------ */

  function levelColor(lvl) {
    if (lvl <= 20) return ['#ff8a9b', '#ff5f7e'];
    if (lvl <= 45) return ['#ffd08a', '#ffb04f'];
    return ['#a8f0d6', '#5fd6ae'];
  }

  function drawBattery(ctx, W, H, t) {
    const style = state.battery.style;
    if (style === 'none') return;
    const b = batteryNow();
    const lvl = Math.round(b.level * 100);
    const dark = !!THEMES[state.theme].dark;
    const cx = W * 0.5, cy = H * 0.30;
    const pulse = 0.5 + 0.5 * Math.sin(t / 480);
    const ink = dark ? '#ffffff' : '#3a2b46';
    const track = dark ? 'rgba(255,255,255,.16)' : 'rgba(140,100,160,.16)';
    const [c1, c2] = b.charging ? ['#ffa8c8', '#c0a4ff'] : levelColor(lvl);

    ctx.save();
    ctx.lineCap = 'round';

    if (style === 'ring') {
      const r = W * 0.083;
      const lw = W * 0.028;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = track;
      ctx.lineWidth = lw;
      ctx.stroke();

      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.level);
      ctx.strokeStyle = grad;
      ctx.lineWidth = lw;
      ctx.stroke();

      if (b.charging) {
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.45 * pulse;
        ctx.shadowColor = 'rgba(255,160,205,.95)';
        ctx.shadowBlur = W * 0.07;
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.level);
        ctx.strokeStyle = '#ffd6e8';
        ctx.lineWidth = lw * 0.55;
        ctx.stroke();
        ctx.restore();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ink;
      ctx.font = `${W * 0.062}px "Jua", "Gowun Dodum", sans-serif`;
      ctx.fillText(`${lvl}`, cx, cy - W * 0.006);
      ctx.font = `${W * 0.026}px "Jua", sans-serif`;
      ctx.globalAlpha = 0.75;
      ctx.fillText('%', cx + ctx.measureText(`${lvl}`).width * 0.9 + W * 0.012, cy + W * 0.012);
      ctx.globalAlpha = 1;
      if (b.charging) {
        ctx.font = `${W * 0.028}px "Gowun Dodum", sans-serif`;
        ctx.fillStyle = dark ? 'rgba(255,240,246,.9)' : 'rgba(180,70,120,.9)';
        ctx.fillText('충전 중', cx, cy + r + W * 0.05);
      }
    } else if (style === 'pill') {
      const w = W * 0.46, h = W * 0.082;
      const x = cx - w / 2, y = cy - h / 2;
      roundRect(ctx, x, y, w, h, h / 2);
      ctx.fillStyle = dark ? 'rgba(255,255,255,.20)' : 'rgba(255,255,255,.75)';
      ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.9)';
      ctx.lineWidth = Math.max(1, W * 0.004);
      ctx.stroke();

      ctx.save();
      roundRect(ctx, x, y, w, h, h / 2);
      ctx.clip();
      const fw = Math.max(h * 0.5, w * b.level);
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      roundRect(ctx, x, y, fw, h, h / 2);
      ctx.fill();
      if (b.charging) {
        ctx.globalAlpha = 0.12 + 0.22 * pulse;
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, x, y, fw, h, h / 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${W * 0.034}px "Jua", "Gowun Dodum", sans-serif`;
      ctx.fillStyle = b.level > 0.5 ? '#43223f' : (dark ? '#ffffff' : '#43223f');
      ctx.fillText(`${b.charging ? '⚡ ' : ''}${lvl}%${b.charging ? ' 충전 중' : ''}`, cx, cy + 1);
    } else {
      // digital neon
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fs = W * 0.115;
      ctx.save();
      ctx.shadowColor = b.charging ? 'rgba(255,120,200,.95)' : 'rgba(110,240,210,.9)';
      ctx.shadowBlur = W * 0.06;
      ctx.fillStyle = b.charging ? '#ffe1f1' : '#e8fff8';
      ctx.font = `${fs}px "Jua", "Gowun Dodum", sans-serif`;
      ctx.fillText(`${lvl}%`, cx, cy - W * 0.012);
      ctx.restore();
      ctx.font = `500 ${W * 0.026}px "Gowun Dodum", sans-serif`;
      ctx.fillStyle = b.charging ? 'rgba(255,160,210,.95)' : 'rgba(150,235,215,.9)';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${W * 0.006}px`;
      ctx.fillText(b.charging ? 'CHARGING' : 'BATTERY', cx, cy + W * 0.062);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      const bw = W * 0.34, bh = W * 0.014;
      roundRect(ctx, cx - bw / 2, cy + W * 0.085, bw, bh, bh / 2);
      ctx.fillStyle = dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.6)';
      ctx.fill();
      ctx.save();
      roundRect(ctx, cx - bw / 2, cy + W * 0.085, Math.max(bh, bw * b.level), bh, bh / 2);
      ctx.fillStyle = b.charging ? '#ff9ecb' : '#7fe6c8';
      ctx.shadowColor = b.charging ? 'rgba(255,120,200,.9)' : 'rgba(110,240,210,.9)';
      ctx.shadowBlur = W * 0.03;
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------ */
  /* 반짝임 (충전 중)                                                     */
  /* ------------------------------------------------------------------ */

  function drawSparkles(ctx, W, H, t) {
    if (state.battery.style === 'none') return;
    const b = batteryNow();
    if (!b.charging) return;
    const cx = W * 0.5, cy = H * 0.30;
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const seed = i * 137.5;
      const k = ((t / 2600) + i / 12) % 1;
      const x = cx + Math.sin(seed + t / 900) * W * 0.24;
      const y = cy + W * 0.1 - k * H * 0.22;
      const a = Math.sin(k * Math.PI);
      const s = W * 0.012 * (0.6 + 0.6 * Math.sin(seed));
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = i % 3 === 0 ? '#fff6c9' : '#ffffff';
      star(ctx, x, y, s);
    }
    ctx.restore();
  }

  function star(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x + s * 0.18, y - s * 0.18, x + s, y);
    ctx.quadraticCurveTo(x + s * 0.18, y + s * 0.18, x, y + s);
    ctx.quadraticCurveTo(x - s * 0.18, y + s * 0.18, x - s, y);
    ctx.quadraticCurveTo(x - s * 0.18, y - s * 0.18, x, y - s);
    ctx.fill();
  }

  /* ------------------------------------------------------------------ */
  /* 상태바 스티커 — 캐릭터가 올라탄 이모지 배터리 · 와이파이 · 참 키링      */
  /* ------------------------------------------------------------------ */

  const CAPSULES = {
    purple: { label: '보라 은하', a: '#9b53f0', b: '#4a1b96', rim: '#f7edff', ink: '#ffef6a', edge: '#2b0b52', glow: 'rgba(190,120,255,.9)', p1: '#ffe27a', p2: '#ff9fdc' },
    neon: { label: '네온 핑크', a: '#ff5cbb', b: '#8d1364', rim: '#ffe9f8', ink: '#eaffb5', edge: '#40072a', glow: 'rgba(255,120,200,.9)', p1: '#b6ff8a', p2: '#ffd6f4' },
    mint: { label: '민트 소다', a: '#5fe0c2', b: '#12907c', rim: '#e9fff9', ink: '#ffffff', edge: '#07322b', glow: 'rgba(120,240,210,.85)', p1: '#fff3a0', p2: '#9ff0ff' },
    peach: { label: '살구 캔디', a: '#ffb388', b: '#ec6b78', rim: '#fff2e8', ink: '#ffffff', edge: '#7a2333', glow: 'rgba(255,180,150,.85)', p1: '#fff8c8', p2: '#ffc2e0' },
    mono: { label: '모노', a: '#4a4a58', b: '#101018', rim: '#e9e9f2', ink: '#ffffff', edge: '#000000', glow: 'rgba(150,150,255,.45)', p1: '#c9d6ff', p2: '#9aa8ff' },
  };

  const STATUS_INK = {
    dark: { main: 'rgba(255,255,255,.96)', shadow: 'rgba(25,10,40,.55)' },
    light: { main: 'rgba(52,36,66,.9)', shadow: 'rgba(255,255,255,.78)' },
  };

  function drawWifiGlyph(c, x, y, r, color, lw) {
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = lw;
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const rr = r * (0.34 + i * 0.3);
      c.beginPath();
      c.arc(x, y + r * 0.62, rr, -Math.PI * 0.76, -Math.PI * 0.24);
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y + r * 0.56, Math.max(1, lw * 0.85), 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawCapsule(c, cx, cy, w, h, cap, lvl, charging, t) {
    const r = h / 2;
    c.save();
    c.shadowColor = cap.glow;
    c.shadowBlur = h * 0.75;
    const g = c.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h * 0.6);
    g.addColorStop(0, cap.a);
    g.addColorStop(1, cap.b);
    roundRect(c, cx - w / 2, cy - h / 2, w, h, r);
    c.fillStyle = g;
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = Math.max(1.6, h * 0.1);
    c.strokeStyle = cap.rim;
    c.stroke();

    // 유리 반사 + 별가루
    c.save();
    roundRect(c, cx - w / 2, cy - h / 2, w, h, r);
    c.clip();
    const gg = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    gg.addColorStop(0, 'rgba(255,255,255,.34)');
    gg.addColorStop(0.55, 'rgba(255,255,255,0)');
    c.fillStyle = gg;
    c.fillRect(cx - w / 2, cy - h / 2, w, h);
    for (let i = 0; i < 4; i++) {
      c.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t / 950 + i * 1.7));
      c.fillStyle = '#ffffff';
      star(c, cx - w / 2 + w * (0.3 + i * 0.16), cy + h * (i % 2 ? -0.2 : 0.22), h * 0.1);
    }
    c.globalAlpha = 1;
    c.restore();

    // 행성(토성) 또는 충전 번개
    const px = cx - w * 0.33, py = cy;
    const pr = h * 0.2;
    if (charging) {
      c.save();
      c.fillStyle = cap.ink;
      c.beginPath();
      c.moveTo(px + pr * 0.35, py - pr * 1.1);
      c.lineTo(px - pr * 0.75, py + pr * 0.15);
      c.lineTo(px - pr * 0.05, py + pr * 0.15);
      c.lineTo(px - pr * 0.35, py + pr * 1.1);
      c.lineTo(px + pr * 0.8, py - pr * 0.2);
      c.lineTo(px + pr * 0.1, py - pr * 0.2);
      c.closePath();
      c.fill();
      c.restore();
    } else {
      c.save();
      c.translate(px, py);
      c.rotate(-0.32);
      c.beginPath();
      c.ellipse(0, 0, pr * 1.85, pr * 0.55, 0, 0, Math.PI * 2);
      c.strokeStyle = cap.p2;
      c.lineWidth = Math.max(1, pr * 0.32);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, pr, 0, Math.PI * 2);
      c.fillStyle = cap.p1;
      c.fill();
      c.restore();
    }

    // 퍼센트
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${Math.round(h * 0.6)}px "Jua", "Gowun Dodum", sans-serif`;
    const txt = `${lvl}%`;
    const tx = cx + w * 0.11;
    c.lineJoin = 'round';
    c.lineWidth = Math.max(2, h * 0.17);
    c.strokeStyle = cap.edge;
    c.strokeText(txt, tx, cy + h * 0.02);
    c.fillStyle = cap.ink;
    c.fillText(txt, tx, cy + h * 0.02);
    c.restore();
  }

  function drawCharm(c, x, y, u, text, cap, t) {
    const swing = Math.sin(t / 1050) * 0.16;
    c.save();
    c.translate(x, y);
    c.rotate(swing);
    c.beginPath();
    c.arc(0, 3 * u, 3.4 * u, 0, Math.PI * 2);
    c.strokeStyle = cap.rim;
    c.lineWidth = Math.max(1.2, 1.8 * u);
    c.stroke();
    c.beginPath();
    c.moveTo(0, 6 * u);
    c.lineTo(0, 11 * u);
    c.stroke();

    const fs = Math.max(7, 11 * u);
    c.font = `${fs}px "Jua", "Gowun Dodum", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(text).width + fs * 1.2;
    const h = fs * 1.8;
    const top = 11 * u;
    const g = c.createLinearGradient(-w / 2, top, w / 2, top + h);
    g.addColorStop(0, '#dcff5e');
    g.addColorStop(0.55, '#7de84a');
    g.addColorStop(1, '#33ab46');
    c.save();
    c.shadowColor = 'rgba(140,255,120,.7)';
    c.shadowBlur = 9 * u;
    roundRect(c, -w / 2, top, w, h, h * 0.42);
    c.fillStyle = g;
    c.fill();
    c.restore();
    c.lineWidth = Math.max(1.1, 1.6 * u);
    c.strokeStyle = 'rgba(255,255,255,.95)';
    roundRect(c, -w / 2, top, w, h, h * 0.42);
    c.stroke();
    c.lineJoin = 'round';
    c.lineWidth = Math.max(1.6, 2.1 * u);
    c.strokeStyle = '#1d5b2a';
    c.strokeText(text, 0, top + h / 2 + fs * 0.04);
    c.fillStyle = '#ffffff';
    c.fillText(text, 0, top + h / 2 + fs * 0.04);
    c.fillStyle = 'rgba(255,255,255,.92)';
    star(c, -w / 2 + fs * 0.45, top + fs * 0.4, fs * 0.28);
    c.restore();
  }

  function drawStatusBar(c, W, H, t) {
    const s = state.status;
    if (!s || s.on === false) return;
    const dark = !!THEMES[state.theme].dark;
    const ink = dark ? STATUS_INK.dark : STATUS_INK.light;
    const u = (W / 390) * (s.scale || 1);
    const m = statusMetrics(W, H);
    const cy = m.cy;
    const cx = W * 0.5 + (s.x || 0) * W;
    const b = batteryNow();
    const lvl = Math.round(b.level * 100);
    const cap = CAPSULES[s.capsule] || CAPSULES.purple;
    const capW = 84 * u;
    const capH = 24 * u;
    const capCx = cx + 70 * u;

    c.save();

    // 왼쪽 상태바 시계
    if (s.time !== false) {
      const now = new Date();
      const tstr = `${now.getHours()}:${pad2(now.getMinutes())}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = `${Math.round(15 * u)}px "Jua", "Gowun Dodum", sans-serif`;
      const tx = W * 0.066;
      // 스티커가 커지면 시계는 자리를 비켜준다
      if (tx + c.measureText(tstr).width + 3 < cx - 122 * u) {
        c.shadowColor = ink.shadow;
        c.shadowBlur = 9 * u;
        c.fillStyle = ink.main;
        c.fillText(tstr, tx, cy);
        c.shadowBlur = 0;
      }
    }

    // 와이파이 글리프
    if (s.showWifi !== false) {
      c.save();
      c.shadowColor = ink.shadow;
      c.shadowBlur = 8 * u;
      drawWifiGlyph(c, cx - 38 * u, cy - 1 * u, 27 * u, ink.main, Math.max(1.6, 3.1 * u));
      c.restore();
    }

    // 캡슐 위에 올라탄 캐릭터 (캡슐 뒤에 그려 앉은 것처럼)
    if (s.showBatteryChar !== false && s.batteryChar) {
      const img = imgs[s.batteryChar];
      if (img && img.complete && img.naturalWidth) {
        const size = 44 * u;
        const bob = Math.sin(t / 640) * 1.4 * u;
        const tilt = Math.sin(t / 1200) * 0.05;
        c.save();
        c.translate(capCx - 12 * u, cy - capH * 0.5 + 2 * u - size * 0.5 + bob);
        c.rotate(tilt);
        c.drawImage(img, -size / 2, -size / 2, size, size);
        c.restore();
      }
    }

    // 배터리 캡슐
    drawCapsule(c, capCx, cy, capW, capH, cap, lvl, b.charging, t);

    // 참 키링
    if (s.showCharm !== false && (s.charm || '').trim()) {
      drawCharm(c, capCx + 15 * u, cy + capH / 2 - 1 * u, u, s.charm.trim().slice(0, 10), cap, t);
    }

    // 와이파이 옆 캐릭터
    if (s.showWifi !== false && s.wifiChar) {
      const img = imgs[s.wifiChar];
      if (img && img.complete && img.naturalWidth) {
        const size = 48 * u;
        const k = (t / 3200) % 1;
        const hop = k < 0.14 ? Math.sin((k / 0.14) * Math.PI) * 7 * u : 0;
        const bob = Math.sin(t / 950) * 1.1 * u;
        c.save();
        c.translate(cx - 100 * u, cy + 15 * u - size * 0.5 - hop + bob);
        c.drawImage(img, -size / 2, -size / 2, size, size);
        c.restore();
      }
    }

    c.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 시메지 펫                                                            */
  /* ------------------------------------------------------------------ */

  const petWorld = { list: [] };
  const PET_EMOTES = ['!', '?', '♥', '♪', '★', 'ㅎ', '!?'];

  function petNames() {
    const names = (state.pets && state.pets.names ? state.pets.names : []).filter((n) => CHARS.some((ch) => ch.name === n));
    if (names.length) return [...new Set(names)].slice(0, 6);
    const fromItems = [...new Set(state.items.map((i) => i.name))];
    if (fromItems.length) return fromItems.slice(0, 6);
    return ['bunny', 'chick', 'kitty'];
  }

  function makePet(name, W, H, i) {
    return {
      name,
      x: W * (0.15 + Math.random() * 0.7),
      y: -H * (0.12 + i * 0.1),
      vx: 0,
      vy: 0,
      size: 0.125 + Math.random() * 0.05,
      dir: Math.random() < 0.5 ? -1 : 1,
      state: 'air',
      timer: 0.4 + Math.random(),
      squash: 1,
      rot: 0,
      emote: '',
      emoteT: 0,
      hop: Math.random() * 6,
    };
  }

  function syncPets(W, H) {
    if (!state.pets || state.pets.on === false) { petWorld.list = []; return; }
    const names = petNames();
    petWorld.list = petWorld.list.filter((p) => names.includes(p.name));
    const have = new Set(petWorld.list.map((p) => p.name));
    names.forEach((n) => {
      if (!have.has(n)) petWorld.list.push(makePet(n, W, H, petWorld.list.length));
    });
    petWorld.list.forEach((p) => {
      p.x = clamp(p.x, W * 0.04, W * 0.96);
      p.y = Math.min(p.y, H * 1.02);
    });
  }

  function updatePets(dt, W, H) {
    const list = petWorld.list;
    if (!list.length || dt <= 0) return;
    const speedMul = state.pets.speed || 1;
    const groundY = H * 0.982;
    const GRAV = 2700;

    for (const p of list) {
      const px = p.size * W;
      const halfW = px * 0.42;
      if (p.emoteT > 0) {
        p.emoteT -= dt;
        if (p.emoteT <= 0) p.emote = '';
      }
      p.timer -= dt;

      if (p.state === 'walk') {
        p.y = groundY;
        p.x += p.dir * px * 0.5 * speedMul * dt;
        p.rot = Math.sin(p.x / Math.max(1, px * 0.45)) * 0.055;
        if (p.x < halfW) { p.x = halfW; p.dir = 1; }
        if (p.x > W - halfW) { p.x = W - halfW; p.dir = -1; }
        if (p.timer <= 0) {
          const r = Math.random();
          if (r < 0.42) {                       // 폴짝
            p.vy = -px * (4.6 + Math.random() * 1.6);
            p.vx = p.dir * px * 1.1;
            p.state = 'air';
          } else if (r < 0.56) {                // 벽 타기
            const toLeft = p.x < W / 2;
            p.dir = toLeft ? -1 : 1;
            p.x = toLeft ? halfW : W - halfW;
            p.vy = -px * 1.9;
            p.state = 'climb';
            p.timer = 0.8 + Math.random() * 0.9;
          } else if (r < 0.72) {                // 방향 전환
            p.dir *= -1;
            p.timer = 0.7 + Math.random() * 1.3;
          } else {
            p.timer = 0.4 + Math.random() * 1.4;
          }
        }
        p.squash += (1 - p.squash) * Math.min(1, dt * 12);
      } else if (p.state === 'air') {
        p.vy += GRAV * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.dir * dt * (p.vy > 0 ? 0.55 : 0.2);
        if (p.x < halfW) { p.x = halfW; p.vx = Math.abs(p.vx) * 0.5; p.dir = 1; }
        if (p.x > W - halfW) { p.x = W - halfW; p.vx = -Math.abs(p.vx) * 0.5; p.dir = -1; }
        if (p.y >= groundY) {
          p.y = groundY;
          if (Math.abs(p.vy) < px * 0.9) {
            p.state = 'walk';
            p.vy = 0;
            p.vx = 0;
            p.rot = 0;
            p.squash = 0.78;
            p.timer = 0.3 + Math.random() * 1.2;
          } else {
            p.vy *= -0.4;
            p.vx *= 0.65;
            p.squash = 0.84;
          }
        }
        p.squash += (1 - p.squash) * Math.min(1, dt * 9);
      } else if (p.state === 'climb') {
        p.y += p.vy * dt;
        p.rot = p.dir * 0.12;
        if (p.y < H * 0.22 || p.timer <= 0) {
          p.state = 'air';
          p.vx = -p.dir * px * 2.2;
          p.vy = -px * 3.2;
          p.rot = 0;
        }
      }
    }
  }

  function drawPets(c, W, H, t) {
    if (!petWorld.list.length) return;
    const sx = W / stageW;
    const sy = H / stageH;
    const sorted = [...petWorld.list].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const img = imgs[p.name];
      if (!img || !img.complete || !img.naturalWidth) continue;
      const size = p.size * W;
      const ax = p.x * sx;
      const ay = p.y * sy;
      if (p.state !== 'climb') {
        const k = clamp(1 - (stageH * 0.982 - p.y) / (stageH * 0.45), 0.12, 1);
        c.save();
        c.globalAlpha = 0.2 * k;
        c.fillStyle = '#2a1030';
        c.beginPath();
        c.ellipse(ax, ay + size * 0.02, size * 0.27 * k, size * 0.07 * k, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.save();
      c.translate(ax, ay - size * 0.5);
      c.rotate(p.rot);
      c.scale(p.dir >= 0 ? 1 : -1, 1);
      c.scale(2 - p.squash, p.squash);
      const bob = p.state === 'walk' ? Math.abs(Math.sin(t / 150 + p.hop)) * size * 0.018 : 0;
      c.drawImage(img, -size / 2, -size / 2 - bob, size, size);
      c.restore();

      if (p.emote) {
        const fs = Math.max(9, size * 0.24);
        c.save();
        c.globalAlpha = clamp(p.emoteT * 1.8, 0, 1);
        c.font = `${fs}px "Jua", "Gowun Dodum", sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const bw = Math.max(fs * 1.25, c.measureText(p.emote).width + fs * 0.75);
        const bh = fs * 1.5;
        const bx = ax;
        const by = ay - size - fs * 0.6;
        roundRect(c, bx - bw / 2, by - bh / 2, bw, bh, bh / 2);
        c.fillStyle = 'rgba(255,255,255,.96)';
        c.fill();
        c.strokeStyle = 'rgba(255,140,180,.8)';
        c.lineWidth = Math.max(1, fs * 0.09);
        c.stroke();
        c.fillStyle = '#c2457a';
        c.fillText(p.emote, bx, by + fs * 0.04);
        c.restore();
      }
    }
  }

  function petHit(px, py) {
    if (!state.pets || state.pets.on === false) return null;
    for (let i = petWorld.list.length - 1; i >= 0; i--) {
      const p = petWorld.list[i];
      const size = p.size * stageW;
      const cx = p.x;
      const cy = p.y - size * 0.45;
      if (Math.abs(px - cx) < size * 0.48 && Math.abs(py - cy) < size * 0.6) return p;
    }
    return null;
  }

  function pokePet(p) {
    const size = p.size * stageW;
    p.vy = -size * 5.6;
    p.vx = (Math.random() - 0.5) * size * 1.7;
    p.state = 'air';
    p.squash = 0.8;
    p.rot = 0;
    p.emote = PET_EMOTES[Math.floor(Math.random() * PET_EMOTES.length)];
    p.emoteT = 1.4;
  }

  /* ------------------------------------------------------------------ */
  /* 캐릭터                                                              */
  /* ------------------------------------------------------------------ */

  function drawCharacters(ctx, W, H, t) {
    const b = batteryNow();
    const sorted = [...state.items].sort((a, c) => a.z - c.z);
    sorted.forEach((it, i) => {
      const img = imgs[it.name];
      if (!img || !img.complete || !img.naturalWidth) return;
      const size = it.size * W;
      const bob = b.charging
        ? Math.sin(t / 360 + i * 1.9) * W * 0.011
        : Math.sin(t / 1600 + i * 1.4) * W * 0.004;
      const swing = b.charging ? Math.sin(t / 620 + i) * 0.02 : 0;
      ctx.save();
      ctx.translate(it.x * W, it.y * H + bob);
      ctx.rotate((it.rot * Math.PI) / 180 + swing);
      ctx.scale(it.flip >= 0 ? 1 : -1, 1);
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    });
  }

  /* ------------------------------------------------------------------ */
  /* 말풍선                                                              */
  /* ------------------------------------------------------------------ */

  function wrapText(ctx, text, maxW) {
    const lines = [];
    let cur = '';
    for (const ch of text) {
      const next = cur + ch;
      if (ctx.measureText(next).width > maxW && cur) {
        lines.push(cur.trimEnd());
        cur = ch === ' ' ? '' : ch;
      } else {
        cur = next;
      }
    }
    if (cur.trim()) lines.push(cur.trimEnd());
    return lines.slice(0, 3);
  }

  function measureBubble(ctx, W) {
    const text = (state.bubble.text || '').trim();
    if (!text || state.bubble.style === 'off') return null;
    const fontSize = W * 0.05 * (state.bubble.size / 55);
    ctx.save();
    ctx.font = `${fontSize}px "Jua", "Gowun Dodum", sans-serif`;
    const maxW = W * 0.68;
    const lines = wrapText(ctx, text, maxW);
    let tw = 0;
    lines.forEach((l) => { tw = Math.max(tw, ctx.measureText(l).width); });
    ctx.restore();
    const padX = fontSize * 0.8;
    const padY = fontSize * 0.55;
    const lineH = fontSize * 1.34;
    return {
      lines, fontSize, lineH, padX, padY,
      w: Math.min(tw + padX * 2, maxW + padX * 2),
      h: lines.length * lineH + padY * 2,
    };
  }

  function drawBubble(ctx, W, H) {
    const m = measureBubble(ctx, W);
    if (!m) return;
    const cx = state.bubble.x * W;
    const cy = state.bubble.y * H;
    const x = cx - m.w / 2;
    const y = cy - m.h / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (state.bubble.style === 'bubble') {
      ctx.shadowColor = 'rgba(120,60,120,.22)';
      ctx.shadowBlur = W * 0.03;
      ctx.shadowOffsetY = W * 0.008;
      roundRect(ctx, x, y, m.w, m.h, Math.min(m.h / 2.4, W * 0.055));
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,150,190,.55)';
      ctx.lineWidth = Math.max(1, W * 0.004);
      ctx.stroke();
      // 꼬리
      const tailW = m.fontSize * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - tailW * 0.7, y + m.h - 1);
      ctx.lineTo(cx + tailW * 0.55, y + m.h - 1);
      ctx.lineTo(cx + tailW * 0.05, y + m.h + tailW * 0.85);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,150,190,.55)';
      ctx.stroke();

      ctx.fillStyle = '#4a3055';
      ctx.font = `${m.fontSize}px "Jua", "Gowun Dodum", sans-serif`;
      m.lines.forEach((line, i) => {
        ctx.fillText(line, cx, y + m.padY + m.lineH * (i + 0.5));
      });
    } else {
      ctx.font = `${m.fontSize}px "Jua", "Gowun Dodum", sans-serif`;
      ctx.shadowColor = 'rgba(255,255,255,.85)';
      ctx.shadowBlur = W * 0.03;
      ctx.fillStyle = THEMES[state.theme].dark ? '#ffffff' : '#4a3055';
      m.lines.forEach((line, i) => {
        ctx.fillText(line, cx, y + m.padY + m.lineH * (i + 0.5));
      });
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 장면 렌더                                                            */
  /* ------------------------------------------------------------------ */

  let stage, ctx, stageW = 390, stageH = 700;
  let selection = null; // {kind:'char', id} | {kind:'bubble'}
  let standby = false;

  function renderScene(c, W, H, t, opts = {}) {
    const theme = THEMES[state.theme] || THEMES.pastel;
    c.save();
    c.clearRect(0, 0, W, H);
    theme.draw(c, W, H, t);
    drawClock(c, W, H, t);
    drawBattery(c, W, H, t);
    drawSparkles(c, W, H, t);
    drawBubble(c, W, H);
    drawCharacters(c, W, H, t);
    drawStatusBar(c, W, H, t);
    drawPets(c, W, H, t);
    if (opts.selection) drawSelection(c, W, H);
    c.restore();
  }

  function selectedItem() {
    if (!selection) return null;
    if (selection.kind === 'bubble') return state.bubble;
    return state.items.find((i) => i.id === selection.id) || null;
  }

  function drawSelection(c, W, H) {
    if (!selection) return;
    let box = null;
    let rot = 0;
    if (selection.kind === 'bubble') {
      const m = measureBubble(c, W);
      if (!m) return;
      box = { x: state.bubble.x * W - m.w / 2, y: state.bubble.y * H - m.h / 2, w: m.w, h: m.h };
    } else {
      const it = selectedItem();
      if (!it) return;
      const s = it.size * W;
      box = { x: it.x * W - s / 2, y: it.y * H - s / 2, w: s, h: s };
      rot = (it.rot * Math.PI) / 180;
    }
    c.save();
    c.translate(box.x + box.w / 2, box.y + box.h / 2);
    c.rotate(rot);
    c.setLineDash([9, 7]);
    c.lineDashOffset = -(performance.now() / 60) % 16;
    c.strokeStyle = 'rgba(255,120,170,.95)';
    c.lineWidth = Math.max(1.5, W * 0.005);
    roundRect(c, -box.w / 2 - 4, -box.h / 2 - 4, box.w + 8, box.h + 8, 14);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(255,255,255,.95)';
    c.strokeStyle = 'rgba(255,120,170,.95)';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      c.beginPath();
      c.arc((sx * box.w) / 2, (sy * box.h) / 2, Math.max(3, W * 0.009), 0, Math.PI * 2);
      c.fill();
      c.stroke();
    });
    c.restore();
  }

  function resize() {
    const rect = stage.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    stageW = Math.max(1, rect.width);
    stageH = Math.max(1, rect.height);
    stage.width = Math.round(stageW * dpr);
    stage.height = Math.round(stageH * dpr);
    stage.style.width = rect.width + 'px';
    stage.style.height = rect.height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    syncPets(stageW, stageH);
  }

  let rafId = 0;
  let lastTs = 0;
  function loop(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (!document.hidden) {
      if (state.pets && state.pets.on !== false) updatePets(dt, stageW, stageH);
      renderScene(ctx, stageW, stageH, ts, { selection: !!selection });
    }
    rafId = requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------ */
  /* 선택 · 드래그 · 핀치                                                  */
  /* ------------------------------------------------------------------ */

  const pointers = new Map();
  let drag = null;
  let pinch = null;
  let standbyTapTimer = 0;

  function canvasPoint(e) {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function pick(px, py) {
    const list = [];
    const m = measureBubble(ctx, stageW);
    if (m) {
      list.push({
        kind: 'bubble',
        box: { x: state.bubble.x * stageW - m.w / 2, y: state.bubble.y * stageH - m.h / 2, w: m.w, h: m.h },
        rot: 0,
        z: 9999,
      });
    }
    state.items.forEach((it) => {
      const s = it.size * stageW;
      list.push({ kind: 'char', id: it.id, box: { x: it.x * stageW - s / 2, y: it.y * stageH - s / 2, w: s, h: s }, rot: (it.rot * Math.PI) / 180, z: it.z });
    });
    list.sort((a, b) => b.z - a.z);
    for (const c of list) {
      if (insideBox(px, py, c.box, c.rot)) return c;
    }
    return null;
  }

  function insideBox(px, py, box, rot) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const dx = px - cx, dy = py - cy;
    const a = -rot;
    const lx = dx * Math.cos(a) - dy * Math.sin(a);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(lx) <= box.w / 2 && Math.abs(ly) <= box.h / 2;
  }

  stage = document.getElementById('stage');
  ctx = stage.getContext('2d');

  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  stage.addEventListener('pointerdown', (e) => {
    if (standby) {
      const btn = $('#btnExitStandby');
      btn.hidden = false;
      clearTimeout(standbyTapTimer);
      standbyTapTimer = setTimeout(() => { btn.hidden = true; }, 3500);
      return;
    }
    stage.setPointerCapture(e.pointerId);
    const p = canvasPoint(e);
    pointers.set(e.pointerId, p);

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const it = selectedItem();
      if (selection && selection.kind === 'char' && it) {
        pinch = { base: it.size, dist: d };
      } else {
        pinch = { base: 0, dist: d };
      }
      drag = null;
      return;
    }

    const hit = pick(p.x, p.y);
    if (!hit) {
      const pet = petHit(p.x, p.y);
      if (pet) {
        pokePet(pet);
        selection = null;
        updateToolbar();
        hideHint();
        return;
      }
    }
    if (hit) {
      selection = hit.kind === 'char' ? { kind: 'char', id: hit.id } : { kind: 'bubble' };
      const it = selectedItem();
      const isBubble = selection.kind === 'bubble';
      drag = {
        kind: selection.kind,
        id: hit.id,
        dx: (isBubble ? state.bubble.x : it.x) * stageW - p.x,
        dy: (isBubble ? state.bubble.y : it.y) * stageH - p.y,
      };
      updateToolbar();
    } else {
      selection = null;
      drag = null;
      updateToolbar();
    }
    hideHint();
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = canvasPoint(e);
    pointers.set(e.pointerId, p);

    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const it = selectedItem();
      if (selection && selection.kind === 'char' && it && pinch.dist > 4) {
        it.size = clamp(pinch.base * (d / pinch.dist), 0.08, 0.95);
        save();
      }
      return;
    }

    if (!drag) return;
    const target = drag.kind === 'bubble' ? state.bubble : state.items.find((i) => i.id === drag.id);
    if (!target) return;
    target.x = clamp((p.x + drag.dx) / stageW, 0.02, 0.98);
    target.y = clamp((p.y + drag.dy) / stageH, 0.02, 0.98);
    save();
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) drag = null;
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') endPointer(e); });

  function removeSelection() {
    if (!selection) return;
    if (selection.kind === 'bubble') {
      state.bubble.text = '';
      $('#bubbleInput').value = '';
      syncChips();
    } else {
      state.items = state.items.filter((i) => i.id !== selection.id);
    }
    selection = null;
    updateToolbar();
    save();
  }

  /* ------------------------------------------------------------------ */
  /* 툴바                                                                */
  /* ------------------------------------------------------------------ */

  function updateToolbar() {
    const tb = $('#toolbar');
    const it = selectedItem();
    if (!selection || !it) {
      tb.hidden = true;
      return;
    }
    tb.hidden = false;
    const isBubble = selection.kind === 'bubble';
    tb.querySelectorAll('button').forEach((btn) => {
      const act = btn.dataset.act;
      const hide = isBubble && ['rotate', 'flip', 'front'].includes(act);
      btn.style.display = hide ? 'none' : '';
    });
  }

  $('#toolbar').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const act = btn.dataset.act;
    const it = selectedItem();
    if (!it) return;
    if (act === 'delete') { removeSelection(); return; }
    if (act === 'edit') {
      selectTab('text');
      $('#bubbleInput').focus();
      return;
    }
    if (selection.kind === 'bubble') {
      if (act === 'bigger') state.bubble.size = clamp(state.bubble.size + 6, 30, 85);
      if (act === 'smaller') state.bubble.size = clamp(state.bubble.size - 6, 30, 85);
      $('#bubbleSize').value = state.bubble.size;
    } else {
      if (act === 'bigger') it.size = clamp(it.size * 1.12, 0.08, 0.95);
      if (act === 'smaller') it.size = clamp(it.size / 1.12, 0.08, 0.95);
      if (act === 'rotate') it.rot = (it.rot + 15) % 360;
      if (act === 'flip') it.flip = (it.flip >= 0 ? -1 : 1);
      if (act === 'front') {
        it.z = Math.max(0, ...state.items.map((i) => i.z)) + 1;
      }
    }
    save();
  });

  /* ------------------------------------------------------------------ */
  /* UI 빌드                                                             */
  /* ------------------------------------------------------------------ */

  function buildThemeChips() {
    const host = $('#themeChips');
    host.innerHTML = '';
    Object.entries(THEMES).forEach(([key, th]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.theme = key;
      b.innerHTML = `<span class="sw" style="background:${th.sw}"></span><span>${th.label}</span>`;
      b.addEventListener('click', () => {
        state.theme = key;
        if (key === 'photo' && !state.photo) {
          toast('내 사진을 먼저 골라주세요');
        }
        syncChips();
        save();
      });
      host.appendChild(b);
    });
  }

  let charCat = 'all';

  function buildCharGrid() {
    const host = $('#charGrid');
    host.innerHTML = '';
    CHARS.filter((c) => charCat === 'all' || c.cat === charCat).forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = c.label;
      b.dataset.name = c.name;
      b.innerHTML = `<img src="assets/chars/${c.name}.webp" alt=""><span>${c.label}</span>`;
      b.addEventListener('click', () => addChar(c.name));
      host.appendChild(b);
    });
    document.querySelectorAll('#charCats .cat').forEach((el) => {
      el.classList.toggle('active', el.dataset.cat === charCat);
    });
  }

  function findSpot(size) {
    let best = { x: 0.5, y: 0.72 };
    let bestScore = -Infinity;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 6; col++) {
        const x = 0.13 + col * 0.148;
        const y = 0.52 + row * 0.078;
        let clearance = 9;
        state.items.forEach((o) => {
          const d = Math.hypot(o.x - x, (o.y - y) * 1.85);
          clearance = Math.min(clearance, d - (o.size + size) / 2);
        });
        if (clearance > bestScore) { bestScore = clearance; best = { x, y }; }
      }
    }
    return { spot: best, score: bestScore };
  }

  function addChar(name) {
    // 이미 놓인 캐릭터와 가장 넉넉한 자리를 고른다 (자리가 없으면 조금 작게)
    let size = 0.24;
    let found = findSpot(size);
    if (found.score < -0.01) {
      const small = findSpot(0.19);
      if (small.score > found.score) { found = small; size = 0.19; }
    }
    const best = found.spot;
    const it = {
      id: uid(),
      name,
      x: clamp(best.x + (Math.random() - 0.5) * 0.02, 0.1, 0.9),
      y: clamp(best.y + (Math.random() - 0.5) * 0.02, 0.08, 0.9),
      size,
      rot: 0,
      flip: 1,
      z: Math.max(0, ...state.items.map((i) => i.z)) + 1,
    };
    state.items.push(it);
    selection = { kind: 'char', id: it.id };
    updateToolbar();
    hideHint();
    save();
  }

  const CLOCK_STYLES = [
    { id: 'cute', label: '귀여운' },
    { id: 'clean', label: '심플' },
    { id: 'neon', label: '네온' },
  ];
  const BATTERY_STYLES = [
    { id: 'none', label: '숨김' },
    { id: 'ring', label: '원형 게이지' },
    { id: 'pill', label: '알약 바' },
    { id: 'digital', label: '네온 숫자' },
  ];
  const CAPSULE_LIST = Object.entries(CAPSULES).map(([id, c]) => ({ id, label: c.label }));
  const CHARM_PRESETS = [
    { id: '2027', label: '2027' },
    { id: '대박', label: '대박' },
    { id: 'LOVE', label: 'LOVE' },
    { id: '충전중', label: '충전중' },
    { id: '부자되자', label: '부자되자' },
  ];
  const PET_SPEEDS = [
    { id: '0.65', label: '느긋' },
    { id: '1', label: '보통' },
    { id: '1.5', label: '부지런' },
  ];
  const BUBBLE_STYLES = [
    { id: 'bubble', label: '말풍선' },
    { id: 'plain', label: '글자만' },
    { id: 'off', label: '숨김' },
  ];

  function buildChoiceChips(hostSel, list, getter, setter) {
    const host = $(hostSel);
    host.innerHTML = '';
    list.forEach((o) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.id = o.id;
      b.textContent = o.label;
      b.addEventListener('click', () => { setter(o.id); syncChips(); save(); });
      host.appendChild(b);
    });
  }

  function buildCharPicker(hostSel, setter) {
    const host = $(hostSel);
    if (!host) return;
    host.innerHTML = '';
    CHARS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.name = c.name;
      b.title = c.label;
      b.innerHTML = `<img src="assets/chars/${c.name}.webp" alt="${c.label}">`;
      b.addEventListener('click', () => {
        setter(c.name);
        syncStatusUI();
        save();
      });
      host.appendChild(b);
    });
  }

  function buildPetGrid() {
    const host = $('#petGrid');
    if (!host) return;
    host.innerHTML = '';
    CHARS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.name = c.name;
      b.title = c.label;
      b.innerHTML = `<img src="assets/chars/${c.name}.webp" alt=""><span>${c.label}</span>`;
      b.addEventListener('click', () => togglePet(c.name));
      host.appendChild(b);
    });
    syncPetUI();
  }

  function togglePet(name) {
    let names = petNames();
    if (names.includes(name)) {
      if (names.length <= 1) { toast('펫은 한 마리 이상 있어야 해요'); return; }
      names = names.filter((n) => n !== name);
    } else {
      if (names.length >= 6) { toast('펫은 6마리까지 함께 뛰어놀아요'); return; }
      names = [...names, name];
    }
    state.pets.names = names;
    state.pets.on = true;
    syncPets(stageW, stageH);
    syncPetUI();
    save();
  }

  function syncStatusUI() {
    const s = state.status;
    if (!s) return;
    document.querySelectorAll('#capsuleChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === s.capsule);
    });
    document.querySelectorAll('#charmChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === (s.charm || ''));
    });
    document.querySelectorAll('#battCharPicker button').forEach((el) => {
      el.classList.toggle('active', el.dataset.name === s.batteryChar && s.showBatteryChar !== false);
    });
    document.querySelectorAll('#wifiCharPicker button').forEach((el) => {
      el.classList.toggle('active', el.dataset.name === s.wifiChar && s.showWifi !== false);
    });
    const setCheck = (sel, v) => { const el = $(sel); if (el) el.checked = v; };
    setCheck('#statusToggle', s.on !== false);
    setCheck('#wifiToggle', s.showWifi !== false);
    setCheck('#charmToggle', s.showCharm !== false);
    setCheck('#statusTime', s.time !== false);
    const sc = $('#statusScale');
    if (sc) sc.value = Math.round((s.scale || 1) * 100);
    const ci = $('#charmInput');
    if (ci && document.activeElement !== ci) ci.value = s.charm || '';
  }

  function syncPetUI() {
    const on = state.pets ? state.pets.on !== false : false;
    const t = $('#petToggle');
    if (t) t.checked = on;
    const names = petNames();
    document.querySelectorAll('#petGrid button').forEach((el) => {
      el.classList.toggle('active', on && names.includes(el.dataset.name));
    });
    document.querySelectorAll('#petSpeedChips .chip').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.id) === Number(state.pets.speed || 1));
    });
  }

  function syncChips() {
    document.querySelectorAll('#themeChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.theme === state.theme);
    });
    document.querySelectorAll('#clockChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === state.clock.style);
    });
    document.querySelectorAll('#batteryChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === state.battery.style);
    });
    document.querySelectorAll('#bubbleChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === state.bubble.style);
    });
    $('#bubbleSize').value = state.bubble.size;
    syncStatusUI();
    syncPetUI();
    updateBatteryUI();
  }

  function updateBatteryUI() {
    const b = batteryNow();
    $('#levelRange').value = Math.round(b.level * 100);
    $('#testLevelText').textContent = Math.round(b.level * 100) + '%';
    $('#chargingToggle').checked = !!b.charging;
    const src = $('#batterySource');
    src.textContent = b.live ? '실시간' : '테스트';
    src.classList.toggle('live', b.live);
    $('#btnLive').hidden = !(liveBattery.has && state.manual);
  }

  let currentTab = 'bg';
  function selectTab(name) {
    currentTab = name;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === name));
  }

  document.querySelectorAll('.tab').forEach((t) => {
    t.addEventListener('click', () => selectTab(t.dataset.tab));
  });

  /* ------------------------------------------------------------------ */
  /* 이벤트 연결                                                          */
  /* ------------------------------------------------------------------ */

  $('#levelRange').addEventListener('input', (e) => {
    state.manual = true;
    state.test.level = Number(e.target.value);
    updateBatteryUI();
    save();
  });

  $('#chargingToggle').addEventListener('change', (e) => {
    state.manual = true;
    state.test.charging = e.target.checked;
    updateBatteryUI();
    save();
  });

  $('#btnLive').addEventListener('click', () => {
    state.manual = false;
    updateBatteryUI();
    save();
  });

  /* 이모지 배터리 · 와이파이 스티커 */
  const onEl = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn); };

  onEl('#statusToggle', 'change', (e) => { state.status.on = e.target.checked; save(); });
  onEl('#wifiToggle', 'change', (e) => { state.status.showWifi = e.target.checked; syncStatusUI(); save(); });
  onEl('#charmToggle', 'change', (e) => { state.status.showCharm = e.target.checked; syncStatusUI(); save(); });
  onEl('#statusTime', 'change', (e) => { state.status.time = e.target.checked; save(); });
  onEl('#charmInput', 'input', (e) => {
    state.status.charm = e.target.value.slice(0, 10);
    if (e.target.value.trim()) state.status.showCharm = true;
    document.querySelectorAll('#charmChips .chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === state.status.charm);
    });
    save();
  });
  onEl('#statusScale', 'input', (e) => { state.status.scale = Number(e.target.value) / 100; save(); });
  onEl('#nudge', 'click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.status.x = clamp((state.status.x || 0) + Number(btn.dataset.nx) * 0.008, -0.24, 0.24);
    state.status.y = clamp((state.status.y ?? 0.125) + Number(btn.dataset.ny) * 0.006, 0.02, 0.5);
    save();
  });

  /* 시메지 펫 */
  onEl('#petToggle', 'change', (e) => {
    state.pets.on = e.target.checked;
    syncPets(stageW, stageH);
    syncPetUI();
    save();
  });

  $('#bubbleInput').addEventListener('input', (e) => {
    state.bubble.text = e.target.value;
    if (e.target.value.trim() && state.bubble.style === 'off') state.bubble.style = 'bubble';
    syncChips();
    save();
  });

  $('#bubbleSize').addEventListener('input', (e) => {
    state.bubble.size = Number(e.target.value);
    save();
  });

  $('#photoInput').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await shrinkImage(file, 1080, 0.84);
      state.photo = dataUrl;
      state.theme = 'photo';
      await loadPhoto(dataUrl);
      syncChips();
      save();
      toast('내 사진으로 배경을 바꿨어요');
    } catch (err) {
      toast('사진을 불러오지 못했어요');
    }
    e.target.value = '';
  });

  $('#btnReset').addEventListener('click', () => {
    if (!confirm('지금까지 꾸민 내용을 지우고 처음 상태로 돌아갈까요?')) return;
    state = structuredClone(DEFAULT_STATE);
    selection = null;
    photoImg = null;
    petWorld.list = [];
    updateToolbar();
    $('#bubbleInput').value = '';
    syncChips();
    syncPets(stageW, stageH);
    save();
    toast('처음 상태로 돌아왔어요');
  });

  function shrinkImage(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onerror = reject;
      fr.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const s = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * s);
          c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function loadPhoto(src) {
    return new Promise((resolve) => {
      if (!src) { photoImg = null; resolve(); return; }
      const img = new Image();
      img.onload = () => { photoImg = img; resolve(); };
      img.onerror = () => { photoImg = null; resolve(); };
      img.src = src;
    });
  }

  /* ------------------------------------------------------------------ */
  /* 저장 (1080×1920 PNG)                                                */
  /* ------------------------------------------------------------------ */

  async function exportPNG() {
    const W = 1440, H = 2560;
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d');
    // 저장할 때는 펫을 바닥에 가지런히 세운다
    const saved = petWorld.list.map((p) => ({ p, y: p.y, state: p.state, rot: p.rot, emote: p.emote }));
    saved.forEach((s) => {
      s.p.y = stageH * 0.965;
      s.p.state = 'walk';
      s.p.rot = 0;
      s.p.emote = '';
    });
    renderScene(c, W, H, performance.now(), { selection: false });
    saved.forEach((s) => {
      s.p.y = s.y;
      s.p.state = s.state;
      s.p.rot = s.rot;
      s.p.emote = s.emote;
    });

    const blob = await new Promise((res) => off.toBlob(res, 'image/png'));
    if (!blob) { toast('이미지를 만들지 못했어요'); return; }

    const now = new Date();
    const name = `phone-deco-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}.png`;
    const file = new File([blob], name, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: '폰데코 잠금화면' });
        toast('공유 창을 열었어요');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 6000);
    toast('잠금화면 이미지를 저장했어요 (1440×2560)');
  }

  $('#btnSave').addEventListener('click', exportPNG);

  /* ------------------------------------------------------------------ */
  /* 스탠바이 모드                                                        */
  /* ------------------------------------------------------------------ */

  let wakeLock = null;

  async function enterStandby() {
    selection = null;
    updateToolbar();
    standby = true;
    document.body.classList.add('standby');
    resize();
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch (e) { /* 전체화면 미지원 */ }
    try {
      if ('wakeLock' in navigator) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { /* 절전 방지 미지원 */ }
    hideHint();
    toast('충전 거치대 모드 · 화면을 누르면 나갈 수 있어요');
  }

  async function exitStandby() {
    standby = false;
    document.body.classList.remove('standby');
    $('#btnExitStandby').hidden = true;
    if (wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; }
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (e) {}
    }
    resize();
  }

  $('#btnStandby').addEventListener('click', enterStandby);
  $('#btnExitStandby').addEventListener('click', exitStandby);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && standby) {
      /* 사용자가 전체화면만 끈 경우에도 스탠바이 유지 */
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && standby) exitStandby();
    if ((e.key === 'Delete' || e.key === 'Backspace') && selection) removeSelection();
  });

  /* ------------------------------------------------------------------ */
  /* 시작                                                                */
  /* ------------------------------------------------------------------ */

  let hintTimer = 0;
  function hideHint() {
    const h = $('#hint');
    if (!h) return;
    h.classList.add('gone');
    clearTimeout(hintTimer);
  }

  function boot() {
    buildThemeChips();
    buildCharGrid();
    document.querySelectorAll('#charCats .cat').forEach((el) => {
      el.addEventListener('click', () => {
        charCat = el.dataset.cat;
        buildCharGrid();
        $('#charGrid').scrollTop = 0;
      });
    });
    buildChoiceChips('#clockChips', CLOCK_STYLES, () => state.clock.style, (id) => { state.clock.style = id; });
    buildChoiceChips('#batteryChips', BATTERY_STYLES, () => state.battery.style, (id) => { state.battery.style = id; });
    buildChoiceChips('#bubbleChips', BUBBLE_STYLES, () => state.bubble.style, (id) => { state.bubble.style = id; });
    buildCharPicker('#battCharPicker', (n) => { state.status.batteryChar = n; state.status.showBatteryChar = true; });
    buildCharPicker('#wifiCharPicker', (n) => { state.status.wifiChar = n; state.status.showWifi = true; });
    buildChoiceChips('#capsuleChips', CAPSULE_LIST, () => state.status.capsule, (id) => { state.status.capsule = id; });
    buildChoiceChips('#charmChips', CHARM_PRESETS, () => state.status.charm, (id) => { state.status.charm = id; state.status.showCharm = true; });
    buildChoiceChips('#petSpeedChips', PET_SPEEDS, () => String(state.pets.speed || 1), (id) => { state.pets.speed = Number(id); });
    buildPetGrid();

    $('#bubbleInput').value = state.bubble.text || '';
    syncChips();

    // 캐릭터 이미지 미리 불러오기
    CHARS.forEach((c) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = `assets/chars/${c.name}.webp`;
      imgs[c.name] = img;
    });

    if (state.photo) loadPhoto(state.photo);

    resize();
    new ResizeObserver(() => resize()).observe($('#stageWrap'));
    window.addEventListener('orientationchange', () => setTimeout(resize, 250));

    initBattery().then(() => {
      if (!liveBattery.has) { state.manual = true; }
      updateBatteryUI();
    });

    requestAnimationFrame(loop);
    hintTimer = setTimeout(hideHint, 6000);

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
