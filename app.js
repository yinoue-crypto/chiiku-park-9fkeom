(() => {
  "use strict";

  const ROUNDS = 5;
  const STORAGE_KEY = "wakuwaku-stars";

  const COLORS = [
    { id: "aka", name: "あか", hex: "#ff5a4a" },
    { id: "ao", name: "あお", hex: "#4a8fff" },
    { id: "kiiro", name: "きいろ", hex: "#ffd12a" },
    { id: "midori", name: "みどり", hex: "#4ecb6a" },
    { id: "momo", name: "ももいろ", hex: "#ff7eb3" },
    { id: "orenji", name: "オレンジ", hex: "#ff9a3c" },
  ];

  const COUNT_ITEMS = ["🍎", "🍌", "🍓", "⭐", "🐟", "🐥", "🌸", "🐸", "🚗", "🎈"];

  const MEMORY_EMOJIS = ["🐱", "🐶", "🐰", "🐻", "🐼", "🦊"];

  const SHAPES = [
    { id: "circle", name: "まる", fig: "fig-circle", color: "#ff5a4a" },
    { id: "square", name: "しかく", fig: "fig-square", color: "#4a8fff" },
    { id: "triangle", name: "さんかく", fig: "fig-triangle", color: "#ffd12a" },
    { id: "star", name: "ほし", fig: "fig-star", color: "#ff9a3c", emoji: "⭐" },
    { id: "heart", name: "ハート", fig: "fig-heart", color: "#ff7eb3", emoji: "❤️" },
  ];

  const PRAISE = ["すごい！", "やったね！", "せいかい！", "かんぺき！", "すてき！"];

  const els = {
    home: document.getElementById("screen-home"),
    game: document.getElementById("screen-game"),
    clear: document.getElementById("screen-clear"),
    stage: document.getElementById("game-stage"),
    title: document.getElementById("game-title"),
    prompt: document.getElementById("game-prompt"),
    dots: document.getElementById("progress-dots"),
    starCount: document.getElementById("star-count"),
    btnHome: document.getElementById("btn-home"),
    btnReplay: document.getElementById("btn-replay"),
    btnToHome: document.getElementById("btn-to-home"),
    clearStars: document.getElementById("clear-stars"),
    burst: document.getElementById("star-burst"),
  };

  let stars = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let currentGame = null;
  let round = 0;
  let roundStars = 0;
  let locked = false;
  let audioCtx = null;

  const state = {
    color: null,
    count: null,
    memory: null,
    shape: null,
  };

  /* —— Audio —— */
  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx?.state === "suspended") audioCtx.resume();
  }

  function tone(freq, duration = 0.12, type = "sine", gain = 0.12) {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + duration);
  }

  function sfxClick() {
    tone(520, 0.06, "triangle", 0.08);
  }

  function sfxCorrect() {
    tone(523, 0.1, "sine", 0.1);
    setTimeout(() => tone(659, 0.1, "sine", 0.1), 90);
    setTimeout(() => tone(784, 0.18, "sine", 0.12), 180);
  }

  function sfxWrong() {
    tone(220, 0.15, "square", 0.05);
  }

  function sfxClear() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => tone(f, 0.2, "sine", 0.1), i * 100);
    });
  }

  function sfxFlip() {
    tone(440, 0.08, "triangle", 0.07);
  }

  /* —— UI helpers —— */
  function updateStarDisplay() {
    els.starCount.textContent = String(stars);
  }

  function addStars(n) {
    stars += n;
    localStorage.setItem(STORAGE_KEY, String(stars));
    updateStarDisplay();
  }

  function showScreen(name) {
    [els.home, els.game, els.clear].forEach((s) => {
      s.classList.remove("active");
      s.hidden = true;
    });
    const map = { home: els.home, game: els.game, clear: els.clear };
    const screen = map[name];
    screen.hidden = false;
    screen.classList.add("active");
    els.btnHome.hidden = name === "home";
  }

  function setProgress(current, total) {
    els.dots.innerHTML = "";
    for (let i = 0; i < total; i++) {
      const d = document.createElement("span");
      if (i < current) d.classList.add("done");
      if (i === current) d.classList.add("current");
      els.dots.appendChild(d);
    }
  }

  function showPraise() {
    const el = document.createElement("div");
    el.className = "feedback-ok";
    el.textContent = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  function burstStars(cx = innerWidth / 2, cy = innerHeight * 0.4) {
    const pieces = ["★", "✦", "☆", "●", "◆"];
    for (let i = 0; i < 18; i++) {
      const p = document.createElement("span");
      p.className = "burst-piece";
      p.textContent = pieces[i % pieces.length];
      const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.4;
      const dist = 80 + Math.random() * 140;
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.color = ["#f5b800", "#ff6b5b", "#2eb8a6", "#4a8fff", "#ff9a3c"][i % 5];
      p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      p.style.setProperty("--dy", `${Math.sin(angle) * dist - 40}px`);
      p.style.setProperty("--rot", `${(Math.random() - 0.5) * 360}deg`);
      els.burst.appendChild(p);
      setTimeout(() => p.remove(), 1000);
    }
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr, n) {
    return shuffle(arr).slice(0, n);
  }

  /* —— Navigation —— */
  function goHome() {
    currentGame = null;
    locked = false;
    els.stage.innerHTML = "";
    showScreen("home");
  }

  function startGame(id) {
    ensureAudio();
    sfxClick();
    currentGame = id;
    round = 0;
    roundStars = 0;
    locked = false;
    showScreen("game");

    const titles = {
      color: "いろあわせ",
      count: "かぞえよう",
      memory: "めくりカード",
      shape: "かたちさがし",
    };
    els.title.textContent = titles[id];

    if (id === "memory") {
      setProgress(0, 1);
      startMemory();
    } else {
      setProgress(0, ROUNDS);
      nextRound();
    }
  }

  function nextRound() {
    locked = false;
    if (round >= ROUNDS) {
      finishGame();
      return;
    }
    setProgress(round, ROUNDS);
    if (currentGame === "color") startColorRound();
    else if (currentGame === "count") startCountRound();
    else if (currentGame === "shape") startShapeRound();
  }

  function roundSuccess(btn) {
    if (locked) return;
    locked = true;
    sfxCorrect();
    showPraise();
    if (btn) btn.classList.add("correct-flash");
    roundStars += 1;
    round += 1;
    setProgress(round, ROUNDS);
    burstStars();
    setTimeout(() => nextRound(), 750);
  }

  function roundFail(btn) {
    sfxWrong();
    if (btn) {
      btn.classList.add("wrong-shake");
      setTimeout(() => btn.classList.remove("wrong-shake"), 400);
    }
  }

  function finishGame() {
    const earned = Math.max(1, Math.min(3, Math.ceil(roundStars / 2) || (currentGame === "memory" ? 3 : 1)));
    if (currentGame === "memory") {
      addStars(3);
      showClear(3);
    } else {
      addStars(earned);
      showClear(earned);
    }
  }

  function showClear(earned) {
    sfxClear();
    burstStars(innerWidth / 2, innerHeight * 0.35);
    els.clearStars.innerHTML = "";
    for (let i = 0; i < earned; i++) {
      const s = document.createElement("span");
      s.textContent = "★";
      els.clearStars.appendChild(s);
    }
    showScreen("clear");
  }

  /* —— いろあわせ —— */
  function startColorRound() {
    const target = COLORS[Math.floor(Math.random() * COLORS.length)];
    const others = pick(
      COLORS.filter((c) => c.id !== target.id),
      3
    );
    const choices = shuffle([target, ...others]);
    state.color = { target };

    els.prompt.innerHTML = `このいろをタッチ！ <span class="prompt-swatch" style="background:${target.hex}"></span>`;

    const wrap = document.createElement("div");
    wrap.className = "color-choices";
    choices.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-btn";
      btn.style.background = c.hex;
      btn.setAttribute("aria-label", c.name);
      btn.addEventListener("click", () => {
        if (locked) return;
        ensureAudio();
        if (c.id === target.id) roundSuccess(btn);
        else roundFail(btn);
      });
      wrap.appendChild(btn);
    });
    els.stage.innerHTML = "";
    els.stage.appendChild(wrap);
  }

  /* —— かぞえよう —— */
  function startCountRound() {
    const n = 1 + Math.floor(Math.random() * 5);
    const emoji = COUNT_ITEMS[Math.floor(Math.random() * COUNT_ITEMS.length)];
    state.count = { n };

    els.prompt.textContent = "いくつある？";

    const display = document.createElement("div");
    display.className = "count-display";
    for (let i = 0; i < n; i++) {
      const item = document.createElement("span");
      item.className = "count-item";
      item.textContent = emoji;
      item.style.animationDelay = `${i * 0.08}s`;
      display.appendChild(item);
    }

    const opts = new Set([n]);
    while (opts.size < 4) {
      opts.add(1 + Math.floor(Math.random() * 5));
    }
    const choices = shuffle([...opts]);

    const nums = document.createElement("div");
    nums.className = "number-choices";
    choices.forEach((num) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "num-btn";
      btn.textContent = String(num);
      btn.setAttribute("aria-label", `${num}`);
      btn.addEventListener("click", () => {
        if (locked) return;
        ensureAudio();
        if (num === n) roundSuccess(btn);
        else roundFail(btn);
      });
      nums.appendChild(btn);
    });

    els.stage.innerHTML = "";
    els.stage.appendChild(display);
    els.stage.appendChild(nums);
  }

  /* —— めくりカード —— */
  function startMemory() {
    els.prompt.textContent = "おなじ えを みつけよう";
    const pairs = pick(MEMORY_EMOJIS, 3);
    const deck = shuffle([...pairs, ...pairs]).map((emoji, i) => ({
      id: i,
      emoji,
      matched: false,
    }));

    state.memory = {
      deck,
      flipped: [],
      matchedCount: 0,
      busy: false,
    };

    const grid = document.createElement("div");
    grid.className = "memory-grid";

    deck.forEach((card, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mem-card";
      btn.dataset.index = String(index);
      btn.setAttribute("aria-label", "カード");
      btn.innerHTML = `
        <div class="mem-card-inner">
          <div class="mem-face mem-back">?</div>
          <div class="mem-face mem-front">${card.emoji}</div>
        </div>
      `;
      btn.addEventListener("click", () => onMemoryTap(index, btn));
      grid.appendChild(btn);
    });

    els.stage.innerHTML = "";
    els.stage.appendChild(grid);
  }

  function onMemoryTap(index, btn) {
    const m = state.memory;
    if (!m || m.busy) return;
    const card = m.deck[index];
    if (card.matched || m.flipped.includes(index)) return;

    ensureAudio();
    sfxFlip();
    btn.classList.add("is-flipped");
    m.flipped.push(index);

    if (m.flipped.length < 2) return;

    m.busy = true;
    const [a, b] = m.flipped;
    const cardA = m.deck[a];
    const cardB = m.deck[b];

    if (cardA.emoji === cardB.emoji) {
      cardA.matched = true;
      cardB.matched = true;
      m.matchedCount += 1;
      const btnA = els.stage.querySelector(`[data-index="${a}"]`);
      const btnB = els.stage.querySelector(`[data-index="${b}"]`);
      setTimeout(() => {
        sfxCorrect();
        showPraise();
        btnA?.classList.add("is-matched");
        btnB?.classList.add("is-matched");
        btnA && (btnA.disabled = true);
        btnB && (btnB.disabled = true);
        burstStars();
        m.flipped = [];
        m.busy = false;
        if (m.matchedCount >= 3) {
          setTimeout(() => finishGame(), 600);
        }
      }, 280);
    } else {
      setTimeout(() => {
        sfxWrong();
        const btnA = els.stage.querySelector(`[data-index="${a}"]`);
        const btnB = els.stage.querySelector(`[data-index="${b}"]`);
        btnA?.classList.remove("is-flipped");
        btnB?.classList.remove("is-flipped");
        m.flipped = [];
        m.busy = false;
      }, 700);
    }
  }

  /* —— かたちさがし —— */
  function startShapeRound() {
    const target = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const others = pick(
      SHAPES.filter((s) => s.id !== target.id),
      3
    );
    const choices = shuffle([target, ...others]);
    state.shape = { target };

    els.prompt.textContent = `「${target.name}」をタッチ！`;

    function shapeHtml(s, size) {
      if (s.emoji) {
        return `<div class="shape-fig ${s.fig}" style="width:${size}px;height:${size}px;font-size:${size * 0.85}px">${s.emoji}</div>`;
      }
      return `<div class="shape-fig ${s.fig}" style="color:${s.color};width:${size}px;height:${size}px"></div>`;
    }

    const targetWrap = document.createElement("div");
    targetWrap.className = "shape-target-wrap";
    const targetEl = document.createElement("div");
    targetEl.className = "shape-target";
    targetEl.innerHTML = shapeHtml(target, 80);
    targetWrap.appendChild(targetEl);

    const wrap = document.createElement("div");
    wrap.className = "shape-choices";
    choices.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shape-btn";
      btn.setAttribute("aria-label", s.name);
      btn.innerHTML = shapeHtml(s, 52);
      btn.addEventListener("click", () => {
        if (locked) return;
        ensureAudio();
        if (s.id === target.id) roundSuccess(btn);
        else roundFail(btn);
      });
      wrap.appendChild(btn);
    });

    els.stage.innerHTML = "";
    els.stage.appendChild(targetWrap);
    els.stage.appendChild(wrap);
  }

  /* —— Events —— */
  document.querySelectorAll("[data-game]").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.dataset.game));
  });

  els.btnHome.addEventListener("click", () => {
    ensureAudio();
    sfxClick();
    goHome();
  });

  els.btnToHome.addEventListener("click", () => {
    ensureAudio();
    sfxClick();
    goHome();
  });

  els.btnReplay.addEventListener("click", () => {
    if (currentGame) startGame(currentGame);
  });

  document.addEventListener(
    "pointerdown",
    () => {
      ensureAudio();
    },
    { once: true }
  );

  updateStarDisplay();
})();
