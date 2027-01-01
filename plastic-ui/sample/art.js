/* デモで使うアイコン（24×24 の線画）・絵（160×120）・補助関数
   閉じた形のアイコンは、オンの間だけ塗る（SOLID）。中の線は class="cut" にして、塗った上でも見えるようにする */
const Art = (() => {
  const I = {
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    find: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    heart:
      '<path d="M12 20S3 14.5 3 8.7C3 5.8 5.2 4 7.5 4c2 0 3.6 1.1 4.5 2.8C12.9 5.1 14.5 4 16.5 4 18.8 4 21 5.8 21 8.7 21 14.5 12 20 12 20z"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21c0-4.5 3.5-7 7.5-7s7.5 2.5 7.5 7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
    week: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
    cal: '<path d="M4 6h16v14H4zM8.5 3v4M15.5 3v4"/><path class="cut" d="M4 10.5h16"/>',
    flag: '<path d="M6 21V4h12l-3 4.5L18 13H6"/>',
    star: '<path d="M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17.1 6.7 20l1.1-6L3.4 9.8l6-.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    photo: '<path d="M4 5h16v14H4z"/><path class="cut" d="M4.5 16L9 11l4 4 2.5-2.5 4 4"/>',
    up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    keep: '<path d="M6 4h12v16l-6-4.5L6 20z"/>',
    copy: '<path d="M9 9h11v11H9z"/><path fill="none" d="M5 15H4V4h11v1"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 13l5 5 9-11"/>',
    wave: '<path d="M3 9c3-3.5 6-3.5 9 0s6 3.5 9 0M3 16c3-3.5 6-3.5 9 0s6 3.5 9 0"/>',
    mount: '<path d="M2.5 19L9 7l4.5 8 2.5-4 5.5 8z"/>',
    city: '<path d="M4 20V9h6v11M10 20V4h10v16M14 8.5h2M14 13h2M2.5 20h19"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    tree: '<path d="M12 3L6 11h3l-4 6h14l-4-6h3zM12 17v4"/>',
    flower:
      '<circle cx="12" cy="8" r="2.2"/><path d="M12 5.8c-1-3 4-3 2.2 1.1C17.5 6.5 17.5 11 14 9.5c1 3-5 3-4 0C6.5 11 6.5 6.5 9.8 6.9M12 12v9M12 18c-3 0-4.5-1.5-5-3.5"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
    set: '<path d="M3 18h18M7 14a5 5 0 0 1 10 0M12 4v2M4.5 8.5L6 10M19.5 8.5L18 10"/>',
    half: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 8h7.5M12 12h8.5M12 16h7.5"/>',
    drop: '<path d="M12 3.5s6.5 7 6.5 11a6.5 6.5 0 0 1-13 0c0-4 6.5-11 6.5-11z"/>',
    fire: '<path d="M14 14.3V5a2 2 0 0 0-4 0v9.3a4 4 0 1 0 4 0zM12 9.5v7M17 6h2.5M17 9.5h2.5"/>',
    blur: '<path d="M4 8h10M18 8h2M4 12h4M12 12h8M4 16h12M19.5 16h.5"/>',
    fold: '<path d="M14 6l-6 6 6 6M19 5v14"/>',
    inbox:
      '<path d="M4 13L6.5 5h11L20 13v6H4z"/><path class="cut" d="M4.5 13H9l1.5 2.5h3L15 13h4.5"/>',
    pen: '<path d="M4 20l1.2-4.8L16.5 4l3.5 3.5L8.8 18.8z"/>',
    send: '<path d="M20.5 3.5L3.5 10.5l6.5 3 3 6.5z"/>',
    map: '<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path class="cut" d="M9 4.5v12.5M15 7v12.5"/>',
    train:
      '<path d="M6 4h12v12H6zM9 16l-3 5M15 16l3 5"/><path class="cut" d="M6.5 10h11M9.5 13h.1M14.5 13h.1"/>',
    bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3 7H6M15 9l-.7-3H17"/>',
    here: '<circle cx="12" cy="12" r="5.5"/><path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path class="cut" d="M12 7v5l3.5 2"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle class="cut" cx="12" cy="10" r="2"/>',
    swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    marker: '<path d="M5 20h6M8.5 15.5L16 4l4 2.6L12.5 18l-5 1z"/>',
    eraser: '<path d="M9 19L3.5 13.5 13 4l7 7-8 8zM9 19h11"/><path class="cut" d="M8.5 8.5l7 7"/>',
    stamp: '<rect x="5" y="5" width="14" height="14" rx="3.5"/>',
    undo: '<path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9"/>',
    grip: '<path d="M9 5v14M15 5v14"/>',
    bulb: '<path d="M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0L15 17.5H9z"/>',
    snd: '<path d="M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
    bold: '<path d="M7 4.5h6a3.7 3.7 0 0 1 0 7.5H7zM7 12h7a3.8 3.8 0 0 1 0 7.5H7z" stroke-width="3"/>',
    ital: '<path d="M10 4.5h7M7 19.5h7M14 4.5l-4 15"/>',
    mute: '<path d="M4 9.5v5h4l5 4v-13l-5 4zM17 9.5l4.5 5M21.5 9.5l-4.5 5"/>',
    rot: '<path d="M5 5v5h5M5.5 10a7.5 7.5 0 1 1-1 5"/>',
    save: '<path d="M4.5 4.5h11.5l3.5 3.5v11.5h-15z"/><path class="cut" d="M8.5 5v4h6V5M8 19v-5.5h8V19"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    redo: '<path d="M16 5l4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h5"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    top: '<path d="M5 4h14M12 20V8.5M6.5 14L12 8.5l5.5 5.5"/>',
    cmp: '<path d="M4 5h16v14H4z"/><path d="M12 5h8v14h-8z" fill="currentColor"/>',
    big: '<path d="M3 19L8.5 5h1L15 19M5 14.5h8M19 6v6M16 9h6"/>',
    small: '<path d="M4 19L9 6.5h1L15 19M6 15h7M17 9h5"/>',
    yoko: '<path d="M4 5.5h16M4 11.5h16M4 18h9M10.5 15l3 3-3 3"/>',
    tate: '<path d="M18.5 4v16M12.5 4v16M6 4v9M3 10.5l3 3 3-3"/>',
    hh: '<path d="M7 5v14M17 5v14M7 12h10"/>',
    tt: '<path d="M5 6h14M12 6v13"/>',
    note: '<path d="M7 7l10 10M17 7L7 17M12 4.5h.1M12 19.5h.1M4.5 12h.1M19.5 12h.1"/>',
    t1: '<rect x="5" y="5" width="14" height="14" rx="4" fill="#49e0b2" stroke="none"/>',
    t2: '<rect x="5" y="5" width="14" height="14" rx="4" fill="#77737a" stroke="none"/>',
    t3: '<g stroke="none"><rect x="4" y="4" width="7.3" height="7.3" rx="2.2" fill="#fc7e74"/><rect x="12.7" y="4" width="7.3" height="7.3" rx="2.2" fill="#ffc93c"/><rect x="4" y="12.7" width="7.3" height="7.3" rx="2.2" fill="#70b7fa"/><rect x="12.7" y="12.7" width="7.3" height="7.3" rx="2.2" fill="#8c79f5"/></g>',
    under: '<path d="M7 4v7a5 5 0 0 0 10 0V4M6 20.5h12"/>',
    al: '<path d="M4 6h16M4 12h10M4 18h13"/>',
    ac: '<path d="M4 6h16M7 12h10M5.5 18h13"/>',
    ar: '<path d="M4 6h16M10 12h10M7 18h13"/>',
  };
  document.body.insertAdjacentHTML(
    "beforeend",
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${[
      ["g0", "#2f6fd0", "#a9d2f3"],
      ["g1", "#a8d8f0", "#eef8fb"],
      ["g2", "#ef6f58", "#ffd48a"],
      ["g3", "#5f74c9", "#f6bba2"],
      ["g4", "#141b40", "#3b4a94"],
      ["g5", "#d9efcf", "#f3f9e6"],
      ["g6", "#9fd6f7", "#e6f6ff"],
      ["g7", "#8fb1d3", "#e3eef8"],
    ]
      .map(
        ([i, a, b]) =>
          `<linearGradient id="${i}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`,
      )
      .join(
        "",
      )}<pattern id="pw" width="9" height="10" patternUnits="userSpaceOnUse"><path d="M2.5 3h3.5v4H2.5z" fill="#ffdf8a"/></pattern></defs></svg>`,
  );
  const tr = (x, y, s, f) =>
    `<path d="M${x - 1.5 * s} ${y - 2}h${3 * s}v${6 * s}h${-3 * s}z" fill="#7a5a44"/><path d="M${x} ${y - 34 * s}l${13 * s} ${18 * s}h${-5 * s}l${8 * s} ${16 * s}h${-32 * s}l${8 * s} ${-16 * s}h${-5 * s}z" fill="${f}"/>`;
  const tulip = (x, y, s, f) =>
    `<path d="M${x} ${y}v${26 * s}M${x} ${y + 20 * s}q${-8 * s} ${-2 * s} ${-9 * s} ${-10 * s}" stroke="#3b8a4c" stroke-width="${2 * s}" fill="none" stroke-linecap="round"/><path d="M${x - 7 * s} ${y - 9 * s}l${3.5 * s} ${4 * s} ${3.5 * s} ${-6 * s} ${3.5 * s} ${6 * s} ${3.5 * s} ${-4 * s}q${2 * s} ${13 * s} ${-7 * s} ${13 * s}t${-7 * s} ${-13 * s}z" fill="${f}"/>`;
  const SC = [
    '<circle cx="122" cy="30" r="12" fill="#fff3c4"/><path d="M0 66h160v54H0z" fill="#3a78c9"/><path d="M0 88q20-5 40 0t40 0 40 0 40 0v32H0z" fill="#1f55a5"/><path d="M14 78q8-3 16 0t16 0M104 74q8-3 16 0t16 0M62 104q8-3 16 0t16 0" stroke="#9cc7f2" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M72 34v37H50z" fill="#fff"/><path d="M75 42v29h17z" fill="#ffd45e"/><path d="M48 74h50l-8 12H56z" fill="#e5482b"/><path d="M53 78h40l-2 3H55z" fill="#fff" opacity=".5"/>',
    '<path d="M-8 100L40 30l34 46 32-38 64 62z" fill="#7d9fc4"/><path d="M40 30L26 50l8 4 6-5 7 6 7-5zM106 38L92 54l8 3 5-4 8 5 7-5z" fill="#fff"/><path d="M40 30l34 46-10 24H36z" fill="#6688b0" opacity=".45"/><path d="M0 92q40-16 84-3t76-6v37H0z" fill="#6bb36e"/><path d="M0 106q50-12 160 2v12H0z" fill="#478f58"/>' +
      tr(24, 106, 0.7, "#2f7048") +
      tr(38, 110, 0.9, "#38805a") +
      tr(136, 104, 0.7, "#2f7048"),
    '<circle cx="80" cy="70" r="25" fill="#fff0b8"/><path d="M0 70h160v50H0z" fill="#9c3f6b"/><path d="M62 76h36M66 83h28M58 90h44M70 97h20M64 105h32" stroke="#ffd08a" stroke-width="3" stroke-linecap="round"/><path d="M0 70q18-14 40-9t26 9z" fill="#5e2a56"/><path d="M160 70q-12-9-34 0z" fill="#5e2a56"/><path d="M100 26q5-5 9 0 4-5 9 0M120 36q4-4 7 0 3-4 7 0" stroke="#5e2a56" stroke-width="2" fill="none" stroke-linecap="round"/>',
    '<path d="M0 56h22v64H0zM46 44h26v76H46zM100 50h24v70h-24zM142 40h18v80h-18z" fill="#6a76bb"/><path d="M18 66h32v54H18zM68 30h34v90H68zM120 62h28v58h-28z" fill="#39417a"/><path d="M20 70h28v50H20zM71 36h28v84H71zM122 66h26v54h-26z" fill="url(#pw)"/><path d="M85 30V18" stroke="#39417a" stroke-width="2.5"/><path d="M0 114h160v6H0z" fill="#2a305e"/>',
    '<circle cx="116" cy="32" r="15" fill="#fff3c4"/><circle cx="110" cy="28" r="13" fill="#232d63"/><path d="M20 22h.1M44 40h.1M66 16h.1M88 44h.1M30 58h.1M146 60h.1M72 62h.1M140 14h.1" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M0 90q36-24 78-6t82-10v46H0z" fill="#27356f"/><path d="M0 106q60-18 160 0v14H0z" fill="#151d47"/><path d="M52 82l13-11 13 11v16H52z" fill="#0f1536"/><path d="M61 86h8v8h-8z" fill="#ffd45e"/>',
    '<path d="M0 84q50-16 160-4v40H0z" fill="#a9d48f"/>' +
      tr(20, 88, 1.2, "#5da574") +
      tr(140, 86, 1.3, "#5da574") +
      tr(50, 92, 1.6, "#3f8a5d") +
      tr(112, 94, 1.7, "#3f8a5d") +
      tr(82, 100, 2.1, "#2c6e4a") +
      '<path d="M0 104q60-10 160 2v14H0z" fill="#7dbb68"/>',
    '<circle cx="28" cy="26" r="10" fill="#fff"/><circle cx="41" cy="28" r="8" fill="#fff"/><circle cx="18" cy="30" r="7" fill="#fff"/><path d="M0 74q60-14 160-2v48H0z" fill="#8bcf78"/><path d="M0 96q70-10 160 0v24H0z" fill="#5fae5a"/>' +
      tulip(24, 70, 1.1, "#fc7e74") +
      tulip(52, 64, 1.4, "#ffc93c") +
      tulip(84, 58, 1.7, "#f17b99") +
      tulip(116, 68, 1.3, "#fc7e74") +
      tulip(142, 62, 1.5, "#ffc93c"),
    '<path d="M0 78q44-28 92-8t68-10v60H0z" fill="#d5e3f1"/><path d="M0 98q70-18 160 0v22H0z" fill="#fff"/>' +
      tr(126, 94, 1.2, "#5b86a5") +
      tr(146, 98, 0.9, "#6f9ab8") +
      '<path d="M36 74l22-19 22 19v26H36z" fill="#fff3dc"/><path d="M31 76l27-24 27 24-4 4-23-20-23 20z" fill="#d9503f"/><path d="M52 82h12v18H52z" fill="#8a5a3c"/><path d="M20 20h.1M50 34h.1M80 16h.1M104 40h.1M134 24h.1M12 52h.1M150 50h.1M94 62h.1" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  ];
  const NAMES = ["うみ", "やま", "ゆうひ", "まち", "よる", "もり", "はな", "ゆき"];
  const SOLID = new Set(
    "home save heart me sun cal flag star photo keep drop moon inbox pen send map train clock pin marker eraser stamp bulb copy mount tree fire".split(
      " ",
    ),
  );
  const icon = (name, cls = "") =>
    `<svg class="${SOLID.has(name) ? "solid" : ""} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[name]}</svg>`;
  const scene = (k) =>
    `<svg class="pic" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h160v120H0z" fill="url(#g${k})"/>${SC[k]}</svg>`;
  const COLORS = [
    ["赤", "#fc7e74"],
    ["だいだい", "#fba342"],
    ["黄", "#ffc93c"],
    ["黄緑", "#cfe000"],
    ["緑", "#49e0b2"],
    ["水色", "#70b7fa"],
    ["青紫", "#8c79f5"],
    ["紫", "#bb7afc"],
    ["赤紫", "#dd88ff"],
    ["桃", "#f17b99"],
  ];
  // 日付と時刻は、「5 分前」とは書かず、常に「2026-12-31 13:26:56」の形式で表示する。back は何秒前か
  const stamp = (back = 0) => {
    const d = new Date(Date.now() - back * 1000);
    const two = (n) => String(n).padStart(2, "0");
    const day = [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join("-");
    return `${day} ${[d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(":")}`;
  };
  // Ctrl+Z で元に戻す対象。最後に操作したデモの、元に戻す関数を入れる
  const last = { undo: null };
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((go) => setTimeout(go, ms));
  return { icon, scene, stamp, $, wait, NAMES, COLORS, last };
})();
