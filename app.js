(() => {
  "use strict";

  const STORAGE_KEY = "pte_recall_type_state_v1";

  const ACCENT_CYCLE = ["en-GB", "en-AU", "en-US"];
  const ACCENT_LABELS = {
    "en-GB": "英音 UK",
    "en-AU": "澳音 AU",
    "en-US": "美音 US"
  };

  const THEME_CYCLE = ["white", "cream", "dark"];
  const THEME_SHORT_LABELS = {
    white: "纯白",
    cream: "米白",
    dark: "深色"
  };
  const THEME_FULL_LABELS = {
    white: "纯白极简",
    cream: "护眼米白",
    dark: "深色极光"
  };

  const DEFAULT_SETTINGS = {
    theme: "white", // 'white' | 'cream' | 'dark'
    mode: "meaning", // 'meaning' | 'audio' | 'both' | 'mistakes'
    tagFilter: "all",
    order: "shuffle", // 'shuffle' | 'mistakes-first' | 'sequential'
    engine: "hybrid", // 'hybrid' | 'webspeech'
    accent: "en-GB",
    rate: 1,
    autoNext: false,
    playOnCorrect: true,
    requireRetype: true,
    showPos: true
  };

  // Persistent state
  let state = {
    settings: { ...DEFAULT_SETTINGS },
    customWords: [], // { id, word, meaning, pos, phonetic, tag, note, custom: true }
    removedBuiltinIds: [],
    stats: {}, // { [wordId]: { right: 0, wrong: 0, inMistakes: false, lastSeen: 0 } }
    daily: { date: todayStr(), count: 0 }
  };

  // Runtime session state
  let queue = [];
  let queueIndex = 0;
  let currentWord = null;
  let cardPhase = "answering"; // 'answering' | 'correct' | 'needs_retype' | 'wrong_ready'
  let retypeAttempts = 0;
  let sessionCorrect = 0;
  let sessionTotal = 0;
  let streak = 0;
  let peekedMeaning = false;
  let autoNextTimer = null;
  let activeAudioObj = null;
  let toastTimer = null;

  // DOM Elements
  const $ = (id) => document.getElementById(id);

  const els = {
    modeBtns: document.querySelectorAll(".mode-btn"),
    mistakeBadge: $("mistake-badge"),
    tagFilter: $("tag-filter"),
    orderSelect: $("order-select"),
    accentQuickBtn: $("accent-quick-btn"),
    accentQuickLabel: $("accent-quick-label"),

    statProgress: $("stat-progress"),
    statAccuracy: $("stat-accuracy"),
    statStreak: $("stat-streak"),
    statToday: $("stat-today"),
    progressFill: $("progress-fill"),

    emptyState: $("empty-state"),
    emptyTitle: $("empty-title"),
    emptyDesc: $("empty-desc"),
    emptyActionBtn: $("empty-action-btn"),
    practiceCard: $("practice-card"),

    cardTag: $("card-tag"),
    cardPos: $("card-pos"),
    cardHistoryHint: $("card-history-hint"),

    promptArea: $("prompt-area"),
    meaningBlock: $("meaning-block"),
    coreMeaning: $("core-meaning"),
    audioBlock: $("audio-block"),
    speakerBtn: $("speaker-btn"),
    speakerLabel: $("speaker-label"),
    peekMeaningBtn: $("peek-meaning-btn"),

    inputRow: $("input-row"),
    inputWrap: $("input-wrap"),
    wordInput: $("word-input"),
    clearDropletBtn: $("clear-droplet-btn"),
    inputStatusPill: $("input-status-pill"),
    revealBtn: $("reveal-btn"),
    submitBtn: $("submit-btn"),
    submitBtnText: $("submit-btn-text"),

    feedbackPanel: $("feedback-panel"),
    feedbackStatus: $("feedback-status"),
    feedbackPhonetic: $("feedback-phonetic"),
    feedbackWord: $("feedback-word"),
    feedbackMeaning: $("feedback-meaning"),
    diffBox: $("diff-box"),
    diffTokens: $("diff-tokens"),
    feedbackNote: $("feedback-note"),
    reinforceTip: $("reinforce-tip"),

    themeToggleBtn: $("theme-toggle-btn"),
    themeIconWhite: $("theme-icon-white"),
    themeIconCream: $("theme-icon-cream"),
    themeIconDark: $("theme-icon-dark"),
    themeLabel: $("theme-label"),
    settingTheme: $("setting-theme"),

    openWordbookBtn: $("open-wordbook-btn"),
    openSettingsBtn: $("open-settings-btn"),
    wordbookModal: $("wordbook-modal"),
    settingsModal: $("settings-modal"),

    totalWordCount: $("total-word-count"),
    wordSearchInput: $("word-search-input"),
    wordSourceFilter: $("word-source-filter"),
    wordTableBody: $("word-table-body"),
    batchTagInput: $("batch-tag-input"),
    batchPosInput: $("batch-pos-input"),
    batchWordsTextarea: $("batch-words-textarea"),
    batchAddBtn: $("batch-add-btn"),
    batchAddStatus: $("batch-add-status"),
    exportJsonBtn: $("export-json-btn"),
    importJsonInput: $("import-json-input"),
    resetStatsBtn: $("reset-stats-btn"),
    backupStatus: $("backup-status"),

    settingEngine: $("setting-engine"),
    settingAccent: $("setting-accent"),
    settingRate: $("setting-rate"),
    settingAutoNext: $("setting-auto-next"),
    settingPlayOnCorrect: $("setting-play-on-correct"),
    settingRequireRetype: $("setting-require-retype"),
    settingShowPos: $("setting-show-pos"),

    toast: $("toast")
  };

  /* -------------------- Utilities -------------------- */

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function normalizeText(str) {
    return String(str || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 2400);
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /* -------------------- Persistence -------------------- */

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
        if (state.settings.theme === "light" || !THEME_CYCLE.includes(state.settings.theme)) {
          state.settings.theme = "white";
        }
        state.customWords = Array.isArray(parsed.customWords) ? parsed.customWords : [];
        state.removedBuiltinIds = Array.isArray(parsed.removedBuiltinIds) ? parsed.removedBuiltinIds : [];
        state.stats = parsed.stats && typeof parsed.stats === "object" ? parsed.stats : {};
        state.daily = parsed.daily && parsed.daily.date === todayStr()
          ? parsed.daily
          : { date: todayStr(), count: 0 };
      }
    } catch (err) {
      console.warn("Failed to load state:", err);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Failed to save state:", err);
    }
  }

  /* -------------------- Word Catalog -------------------- */

  function getAllWords() {
    const builtins = (window.BUILTIN_PTE_WORDS || [])
      .filter((w) => !state.removedBuiltinIds.includes(w.id))
      .map((w) => ({ ...w, custom: false }));

    const customByWord = new Map();
    state.customWords.forEach((cw) => {
      customByWord.set(normalizeText(cw.word), { ...cw, custom: true });
    });

    // If user added a custom word with the same spelling as a builtin, prefer user's version
    const merged = builtins.filter((bw) => !customByWord.has(normalizeText(bw.word)));
    return [...state.customWords.map((w) => ({ ...w, custom: true })), ...merged];
  }

  function getWordStat(wordId) {
    if (!state.stats[wordId]) {
      state.stats[wordId] = { right: 0, wrong: 0, inMistakes: false, lastSeen: 0 };
    }
    return state.stats[wordId];
  }

  function getMistakeCount() {
    const all = getAllWords();
    return all.filter((w) => state.stats[w.id]?.inMistakes).length;
  }

  function getFilteredPool() {
    const all = getAllWords();
    let pool = all;

    if (state.settings.mode === "mistakes") {
      pool = pool.filter((w) => state.stats[w.id]?.inMistakes);
    }

    const tag = state.settings.tagFilter;
    if (tag === "__custom__") {
      pool = pool.filter((w) => w.custom);
    } else if (tag === "__builtin__") {
      pool = pool.filter((w) => !w.custom);
    } else if (tag !== "all") {
      pool = pool.filter((w) => (w.tag || "未分类") === tag);
    }

    const order = state.settings.order;
    if (order === "shuffle") {
      return shuffleArray(pool);
    }
    if (order === "mistakes-first") {
      return pool.slice().sort((a, b) => {
        const sa = state.stats[a.id] || { wrong: 0, right: 0, inMistakes: false };
        const sb = state.stats[b.id] || { wrong: 0, right: 0, inMistakes: false };
        const scoreA = (sa.inMistakes ? 100 : 0) + sa.wrong * 5 - sa.right;
        const scoreB = (sb.inMistakes ? 100 : 0) + sb.wrong * 5 - sb.right;
        return scoreB - scoreA;
      });
    }
    return pool;
  }

  function refreshTagFilterOptions() {
    const all = getAllWords();
    const tags = Array.from(new Set(all.map((w) => w.tag || "未分类")));
    const current = state.settings.tagFilter;

    const scopeOptions = [
      { value: "all", label: "全部词库", count: all.length },
      { value: "__custom__", label: "我的自定义词", count: all.filter((w) => w.custom).length },
      { value: "__builtin__", label: "内置 PTE 高频", count: all.filter((w) => !w.custom).length }
    ];

    const tagOptions = tags.map((t) => ({
      value: t,
      label: t,
      count: all.filter((w) => (w.tag || "未分类") === t).length
    }));

    const renderOpt = (o) =>
      `<option value="${escapeHtml(o.value)}" data-count="${o.count}">${escapeHtml(o.label)}</option>`;

    els.tagFilter.innerHTML =
      `<optgroup label="词库范围">${scopeOptions.map(renderOpt).join("")}</optgroup>` +
      `<optgroup label="按标签筛选">${tagOptions.map(renderOpt).join("")}</optgroup>`;

    const validValues = [...scopeOptions, ...tagOptions].map((o) => o.value);
    if (validValues.includes(current)) {
      els.tagFilter.value = current;
    } else {
      state.settings.tagFilter = "all";
      els.tagFilter.value = "all";
    }
    syncAllGlassSelects(false);
  }

  /* -------------------- Audio Engine -------------------- */

  function stopAudio() {
    if (activeAudioObj) {
      activeAudioObj.pause();
      activeAudioObj = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    els.speakerBtn.classList.remove("playing");
  }

  function pickWebSpeechVoice(accent) {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const exact = voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(accent.toLowerCase()));
    if (prefix) return prefix;
    const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    return anyEn || null;
  }

  function speakViaWebSpeech(text) {
    if (!("speechSynthesis" in window)) {
      showToast("当前浏览器不支持本地语音合成");
      els.speakerBtn.classList.remove("playing");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const accent = state.settings.accent;
    utter.lang = accent;
    utter.rate = Number(state.settings.rate) || 1;
    const voice = pickWebSpeechVoice(accent);
    if (voice) utter.voice = voice;

    els.speakerBtn.classList.add("playing");
    utter.onend = () => els.speakerBtn.classList.remove("playing");
    utter.onerror = () => els.speakerBtn.classList.remove("playing");
    window.speechSynthesis.speak(utter);
  }

  function playWordAudio(wordText) {
    if (!wordText) return;
    stopAudio();

    const accent = state.settings.accent;
    const engine = state.settings.engine;

    // For AU accent or offline-only setting, use Web Speech API directly
    if (engine === "webspeech" || accent === "en-AU") {
      speakViaWebSpeech(wordText);
      return;
    }

    // Hybrid mode for UK / US: try natural Youdao dictvoice first, seamlessly fallback to Web Speech API
    const type = accent === "en-GB" ? 1 : 2;
    const url = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(wordText)}&type=${type}`;

    const audio = new Audio(url);
    audio.playbackRate = Number(state.settings.rate) || 1;
    activeAudioObj = audio;

    let fellBack = false;
    const fallback = () => {
      if (fellBack) return;
      fellBack = true;
      if (activeAudioObj === audio) activeAudioObj = null;
      speakViaWebSpeech(wordText);
    };

    els.speakerBtn.classList.add("playing");
    audio.onended = () => {
      if (activeAudioObj === audio) activeAudioObj = null;
      els.speakerBtn.classList.remove("playing");
    };
    audio.onerror = fallback;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(fallback);
    }
  }

  /* -------------------- Character-Level Aligned Diff -------------------- */

  function computeAlignedDiff(attemptRaw, targetRaw) {
    const a = normalizeText(attemptRaw);
    const b = normalizeText(targetRaw);
    const m = a.length;
    const n = b.length;

    // Levenshtein DP for clean vertical alignment (substitutions pair in the same column)
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][n] = m - i;
    for (let j = 0; j <= n; j++) dp[m][j] = n - j;

    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (a[i] === b[j]) {
          dp[i][j] = dp[i + 1][j + 1];
        } else {
          dp[i][j] = 1 + Math.min(dp[i + 1][j + 1], dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    const cols = [];
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) {
        cols.push({ kind: "match", top: a[i], bottom: b[j] });
        i++;
        j++;
      } else if (dp[i][j] === dp[i + 1][j + 1] + 1) {
        cols.push({ kind: "replace", top: a[i], bottom: b[j] });
        i++;
        j++;
      } else if (dp[i][j] === dp[i + 1][j] + 1) {
        cols.push({ kind: "extra", top: a[i], bottom: "" });
        i++;
      } else {
        cols.push({ kind: "missing", top: "", bottom: b[j] });
        j++;
      }
    }
    while (i < m) {
      cols.push({ kind: "extra", top: a[i], bottom: "" });
      i++;
    }
    while (j < n) {
      cols.push({ kind: "missing", top: "", bottom: b[j] });
      j++;
    }
    return cols;
  }

  function summarizeDiffIssue(cols) {
    const missing = [];
    const extra = [];
    const replaces = [];

    cols.forEach((c, idx) => {
      if (c.kind === "missing") missing.push(c.bottom);
      else if (c.kind === "extra") extra.push(c.top);
      else if (c.kind === "replace") replaces.push({ idx, top: c.top, bottom: c.bottom });
    });

    const totalErr = missing.length + extra.length + replaces.length;
    if (totalErr === 0) return "";
    if (totalErr > 4) return "拼写差异较大，请对照下方正确拼写";

    const parts = [];
    // Detect adjacent letter transposition (e.g. o/r vs r/o)
    if (
      replaces.length === 2 &&
      replaces[1].idx === replaces[0].idx + 1 &&
      replaces[0].top === replaces[1].bottom &&
      replaces[0].bottom === replaces[1].top
    ) {
      parts.push(`「${replaces[0].bottom}」「${replaces[1].bottom}」顺序颠倒`);
    } else if (replaces.length === 1) {
      parts.push(`把「${replaces[0].bottom}」打成了「${replaces[0].top}」`);
    } else if (replaces.length > 1) {
      parts.push(`有 ${replaces.length} 处字母拼错`);
    }

    if (missing.length > 0) {
      parts.push(`漏打了字母「${missing.join("")}」`);
    }
    if (extra.length > 0) {
      parts.push(`多打了字母「${extra.join("")}」`);
    }
    return parts.slice(0, 2).join("，");
  }

  function showInputStatus(type, message) {
    if (!els.inputStatusPill) return;
    if (!message) {
      els.inputStatusPill.className = "input-status-pill hidden";
      els.inputStatusPill.textContent = "";
      return;
    }
    els.inputStatusPill.className = "input-status-pill hidden";
    void els.inputStatusPill.offsetWidth;
    els.inputStatusPill.textContent = message;
    els.inputStatusPill.className = `input-status-pill is-${type}`;
  }

  function setInputShellState(stateClass) {
    els.inputWrap.className = "glass-input-shell";
    if (!stateClass) return;
    void els.inputWrap.offsetWidth;
    els.inputWrap.classList.add(stateClass);
  }

  function setSubmitButtonStyle(variant) {
    els.submitBtn.classList.remove("is-success", "is-retry");
    if (variant === "success") els.submitBtn.classList.add("is-success");
    else if (variant === "retry") els.submitBtn.classList.add("is-retry");
  }

  function renderDiff(attempt, target) {
    const cols = computeAlignedDiff(attempt, target);
    const fmt = (ch) => (ch === " " ? "␣" : escapeHtml(ch));

    els.diffTokens.innerHTML = cols
      .map((c) => {
        if (c.kind === "match") {
          return `<span class="diff-col" title="拼写正确"><span class="diff-cell match">${fmt(c.top)}</span><span class="diff-cell match-bottom">${fmt(c.bottom)}</span></span>`;
        }
        if (c.kind === "replace") {
          return `<span class="diff-col" title="拼错：你打了 ${escapeHtml(c.top)}，应为 ${escapeHtml(c.bottom)}"><span class="diff-cell wrong">${fmt(c.top)}</span><span class="diff-cell expected">${fmt(c.bottom)}</span></span>`;
        }
        if (c.kind === "extra") {
          return `<span class="diff-col" title="多打了 ${escapeHtml(c.top)}"><span class="diff-cell wrong">${fmt(c.top)}</span><span class="diff-cell empty-slot">·</span></span>`;
        }
        // missing
        return `<span class="diff-col" title="漏掉了 ${escapeHtml(c.bottom)}"><span class="diff-cell missing-slot">_</span><span class="diff-cell expected">${fmt(c.bottom)}</span></span>`;
      })
      .join("");

    els.diffBox.classList.remove("is-updated");
    void els.diffBox.offsetWidth;
    els.diffBox.classList.add("is-updated");
    return summarizeDiffIssue(cols);
  }

  /* -------------------- Practice Flow -------------------- */

  function rebuildQueue(resetIndex = true) {
    clearTimeout(autoNextTimer);
    queue = getFilteredPool();
    if (resetIndex) {
      queueIndex = 0;
    } else if (queueIndex >= queue.length) {
      queueIndex = 0;
    }
    renderCurrentCard();
    updateStatsUI();
  }

  function renderCurrentCard() {
    clearTimeout(autoNextTimer);
    stopAudio();
    peekedMeaning = false;

    if (!queue.length) {
      els.practiceCard.classList.add("hidden");
      els.emptyState.classList.remove("hidden");

      if (state.settings.mode === "mistakes") {
        els.emptyTitle.textContent = "错词本已清空";
        els.emptyDesc.textContent = "目前没有待攻克的错词，切换其他模式继续刷词吧。";
        els.emptyActionBtn.textContent = "回到纯意思模式";
      } else {
        els.emptyTitle.textContent = "当前筛选下暂无词汇";
        els.emptyDesc.textContent = "可以切换顶部的词库筛选，或在「词库」中批量添加你的 PTE 核心词。";
        els.emptyActionBtn.textContent = "查看全部词库";
      }
      updateStatsUI();
      return;
    }

    els.emptyState.classList.add("hidden");
    els.practiceCard.classList.remove("hidden");

    currentWord = queue[queueIndex];
    cardPhase = "answering";
    retypeAttempts = 0;

    // Card metadata
    els.cardTag.textContent = currentWord.tag || "未分类";
    if (state.settings.showPos && currentWord.pos) {
      els.cardPos.textContent = currentWord.pos;
      els.cardPos.classList.remove("hidden");
    } else {
      els.cardPos.classList.add("hidden");
    }

    const st = state.stats[currentWord.id];
    if (st && (st.right > 0 || st.wrong > 0)) {
      els.cardHistoryHint.textContent = `历史：对 ${st.right} · 错 ${st.wrong}`;
    } else {
      els.cardHistoryHint.textContent = "新词";
    }

    // Mode presentation
    const mode = state.settings.mode;
    els.coreMeaning.textContent = currentWord.meaning;

    if (mode === "audio") {
      els.promptArea.classList.add("audio-only");
      els.meaningBlock.classList.add("hidden");
      els.peekMeaningBtn.classList.remove("hidden");
      els.peekMeaningBtn.textContent = "看核心释义";
      els.speakerLabel.textContent = "点击听音拼写";
    } else if (mode === "both") {
      els.promptArea.classList.remove("audio-only");
      els.meaningBlock.classList.remove("hidden");
      els.peekMeaningBtn.classList.add("hidden");
      els.speakerLabel.textContent = "播放发音";
    } else {
      // meaning or mistakes
      els.promptArea.classList.remove("audio-only");
      els.meaningBlock.classList.remove("hidden");
      els.peekMeaningBtn.classList.add("hidden");
      els.speakerLabel.textContent = "听音提示";
    }

    // Reset input & feedback
    setInputShellState("");
    showInputStatus("", "");
    setSubmitButtonStyle("");
    els.wordInput.value = "";
    syncClearDroplet();
    els.wordInput.disabled = false;
    els.wordInput.placeholder =
      mode === "audio"
        ? "听音后完整拼出单词，按 Enter 确认"
        : "凭记忆完整拼出单词，按 Enter 确认";

    els.feedbackPanel.className = "feedback-panel hidden";
    els.diffBox.classList.add("hidden");
    els.feedbackNote.classList.add("hidden");
    els.reinforceTip.classList.add("hidden");

    els.revealBtn.classList.remove("hidden");
    setSubmitLabel("检查拼写", false);

    updateStatsUI();

    // Auto-play audio in Audio-Only and Both modes
    if (mode === "audio" || mode === "both") {
      setTimeout(() => {
        if (currentWord) playWordAudio(currentWord.word);
      }, 120);
    }

    els.wordInput.focus();
  }

  function showFeedback({ isCorrect, userAttempt, isReveal, isRetypeSuccess }) {
    els.feedbackPanel.className = `feedback-panel ${isCorrect ? "ok" : "err"}`;
    els.feedbackWord.textContent = currentWord.word;
    els.feedbackPhonetic.textContent = currentWord.phonetic || "";
    els.feedbackMeaning.textContent = currentWord.meaning;

    if (currentWord.note) {
      els.feedbackNote.textContent = `拼写提示：${currentWord.note}`;
      els.feedbackNote.classList.remove("hidden");
    } else {
      els.feedbackNote.classList.add("hidden");
    }

    let issueSummary = "";
    if (isCorrect) {
      els.feedbackStatus.textContent = isRetypeSuccess ? "✓ 重打巩固通过" : "✓ 拼写正确";
      els.diffBox.classList.add("hidden");
      els.reinforceTip.classList.add("hidden");
    } else {
      els.feedbackStatus.textContent = isReveal ? "已显示答案（记入错词本）" : "✕ 拼写有误（记入错词本）";
      if (!isReveal && userAttempt) {
        issueSummary = renderDiff(userAttempt, currentWord.word);
        els.diffBox.classList.remove("hidden");
      } else {
        els.diffBox.classList.add("hidden");
      }

      if (state.settings.requireRetype) {
        els.reinforceTip.classList.remove("hidden");
      } else {
        els.reinforceTip.classList.add("hidden");
      }
    }

    // In audio mode, reveal the core meaning block after submission so meaning links with sound
    if (state.settings.mode === "audio") {
      els.meaningBlock.classList.remove("hidden");
      els.peekMeaningBtn.classList.add("hidden");
    }
    return issueSummary;
  }

  function incrementDailyCount() {
    if (state.daily.date !== todayStr()) {
      state.daily = { date: todayStr(), count: 0 };
    }
    state.daily.count += 1;
  }

  function handleSubmit() {
    if (!currentWord) return;

    // Already finished this card -> advance to next
    if (cardPhase === "correct" || cardPhase === "wrong_ready") {
      goToNextWord();
      return;
    }

    const rawAttempt = els.wordInput.value;
    const normalizedAttempt = normalizeText(rawAttempt);
    const normalizedTarget = normalizeText(currentWord.word);

    if (!normalizedAttempt) {
      setInputShellState("state-err");
      showInputStatus("err", "请先输入单词再按 Enter 确认");
      els.wordInput.focus();
      return;
    }

    // Retype reinforcement stage after a mistake
    if (cardPhase === "needs_retype") {
      if (normalizedAttempt === normalizedTarget) {
        cardPhase = "correct";
        setInputShellState("state-ok");
        showInputStatus("ok", "✓ 订正成功！按 Enter 进入下一词");
        setSubmitButtonStyle("success");
        showFeedback({ isCorrect: true, isRetypeSuccess: true });
        setSubmitLabel("下一个词", true);
        els.revealBtn.classList.add("hidden");
        if (state.settings.playOnCorrect) playWordAudio(currentWord.word);
        if (state.settings.autoNext) {
          autoNextTimer = setTimeout(goToNextWord, 850);
        }
      } else {
        retypeAttempts += 1;
        setInputShellState("state-err");
        setSubmitButtonStyle("retry");
        const issue = renderDiff(rawAttempt, currentWord.word);
        els.diffBox.classList.remove("hidden");
        els.feedbackStatus.textContent = `✕ 重打仍有误（第 ${retypeAttempts} 次订正）`;
        showInputStatus("err", `✕ 重打仍有误：${issue || "请对照下方正确拼写"}`);
        // Keep cursor cleanly at the end instead of jarring select-all highlight
        const endPos = els.wordInput.value.length;
        els.wordInput.focus();
        els.wordInput.setSelectionRange(endPos, endPos);
      }
      return;
    }

    // Initial attempt evaluation
    const st = getWordStat(currentWord.id);
    st.lastSeen = Date.now();
    sessionTotal += 1;
    incrementDailyCount();

    if (normalizedAttempt === normalizedTarget) {
      sessionCorrect += 1;
      streak += 1;
      st.right += 1;
      // Clear from mistakes list when typed correctly!
      if (st.inMistakes) {
        st.inMistakes = false;
      }
      saveState();

      cardPhase = "correct";
      setInputShellState("state-ok");
      showInputStatus("ok", streak >= 3 ? `✓ 拼写完全正确！已连对 ${streak} 词` : "✓ 拼写完全正确！");
      setSubmitButtonStyle("success");
      showFeedback({ isCorrect: true });
      setSubmitLabel("下一个词", true);
      els.revealBtn.classList.add("hidden");
      updateStatsUI();

      if (state.settings.playOnCorrect) {
        playWordAudio(currentWord.word);
      }

      if (state.settings.autoNext) {
        autoNextTimer = setTimeout(goToNextWord, 850);
      }
    } else {
      streak = 0;
      st.wrong += 1;
      st.inMistakes = true;
      saveState();

      setInputShellState("state-err");
      const issue = showFeedback({ isCorrect: false, userAttempt: rawAttempt, isReveal: false });
      showInputStatus("err", `✕ ${issue || "拼写有误"}`);
      playWordAudio(currentWord.word);
      updateStatsUI();

      if (state.settings.requireRetype) {
        cardPhase = "needs_retype";
        setSubmitButtonStyle("retry");
        els.wordInput.value = "";
        syncClearDroplet();
        els.wordInput.placeholder = "请对照下方提示重新完整拼写一遍";
        setSubmitLabel("确认重打", true);
        els.revealBtn.classList.add("hidden");
        els.wordInput.focus();
      } else {
        cardPhase = "wrong_ready";
        setSubmitButtonStyle("");
        setSubmitLabel("下一个词", true);
        els.revealBtn.classList.add("hidden");
      }
    }
  }

  function handleReveal() {
    if (!currentWord || cardPhase !== "answering") return;

    const st = getWordStat(currentWord.id);
    st.lastSeen = Date.now();
    st.wrong += 1;
    st.inMistakes = true;
    sessionTotal += 1;
    streak = 0;
    incrementDailyCount();
    saveState();

    setInputShellState("state-err");
    showFeedback({ isCorrect: false, userAttempt: "", isReveal: true });
    showInputStatus("err", "已展示答案并记入错词本");
    playWordAudio(currentWord.word);
    updateStatsUI();

    if (state.settings.requireRetype) {
      cardPhase = "needs_retype";
      setSubmitButtonStyle("retry");
      els.wordInput.value = "";
      syncClearDroplet();
      els.wordInput.placeholder = "看清楚后完整拼打一遍建立肌肉记忆";
      setSubmitLabel("确认拼打", true);
      els.revealBtn.classList.add("hidden");
      els.wordInput.focus();
    } else {
      cardPhase = "wrong_ready";
      setSubmitButtonStyle("");
      setSubmitLabel("下一个词", true);
      els.revealBtn.classList.add("hidden");
    }
  }

  function goToNextWord() {
    clearTimeout(autoNextTimer);

    // In mistakes mode, refresh pool if the word was cleared
    if (state.settings.mode === "mistakes") {
      const remaining = getFilteredPool();
      if (!remaining.length) {
        queue = [];
        renderCurrentCard();
        return;
      }
      // Keep advancing cleanly
      queueIndex += 1;
      if (queueIndex >= queue.length) {
        queue = remaining;
        queueIndex = 0;
      } else {
        // Skip words already cleared in this round
        while (queueIndex < queue.length && !state.stats[queue[queueIndex].id]?.inMistakes) {
          queueIndex += 1;
        }
        if (queueIndex >= queue.length) {
          queue = remaining;
          queueIndex = 0;
        }
      }
      renderCurrentCard();
      return;
    }

    queueIndex += 1;
    if (queueIndex >= queue.length) {
      showToast("本轮词库已刷完，已自动开启新一轮！");
      rebuildQueue(true);
      return;
    }
    renderCurrentCard();
  }

  /* -------------------- UI Sync -------------------- */

  function updateStatsUI() {
    const mistakeCount = getMistakeCount();
    els.mistakeBadge.textContent = String(mistakeCount);
    els.mistakeBadge.classList.toggle("zero", mistakeCount === 0);
    syncAllGlassTabs(false);

    const total = queue.length;
    const currentDisplay = total ? Math.min(queueIndex + 1, total) : 0;
    els.statProgress.textContent = `${currentDisplay} / ${total}`;

    const pct = total ? Math.round((currentDisplay / total) * 100) : 0;
    els.progressFill.style.width = `${pct}%`;

    els.statAccuracy.textContent =
      sessionTotal > 0 ? `${Math.round((sessionCorrect / sessionTotal) * 100)}%` : "—";
    els.statStreak.textContent = String(streak);
    els.statToday.textContent = String(state.daily.date === todayStr() ? state.daily.count : 0);
  }

  function applyTheme() {
    const theme = THEME_CYCLE.includes(state.settings.theme) ? state.settings.theme : "white";
    state.settings.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    els.themeIconWhite.classList.toggle("hidden", theme !== "white");
    els.themeIconCream.classList.toggle("hidden", theme !== "cream");
    els.themeIconDark.classList.toggle("hidden", theme !== "dark");
    els.themeLabel.textContent = THEME_SHORT_LABELS[theme] || "纯白";
    if (els.settingTheme) els.settingTheme.value = theme;
  }

  function syncSettingsControls() {
    els.modeBtns.forEach((btn) => {
      const isActive = btn.dataset.mode === state.settings.mode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    els.orderSelect.value = state.settings.order;
    els.accentQuickLabel.textContent = ACCENT_LABELS[state.settings.accent] || "英音 UK";

    els.settingTheme.value = state.settings.theme;
    els.settingEngine.value = state.settings.engine;
    els.settingAccent.value = state.settings.accent;
    els.settingRate.value = String(state.settings.rate);
    els.settingAutoNext.checked = Boolean(state.settings.autoNext);
    els.settingPlayOnCorrect.checked = Boolean(state.settings.playOnCorrect);
    els.settingRequireRetype.checked = Boolean(state.settings.requireRetype);
    els.settingShowPos.checked = Boolean(state.settings.showPos);
    syncAllGlassSelects(false);
  }

  /* -------------------- Wordbook Modal -------------------- */

  function renderWordbookTable() {
    const all = getAllWords();
    els.totalWordCount.textContent = String(all.length);

    const keyword = normalizeText(els.wordSearchInput.value);
    const source = els.wordSourceFilter.value;

    const filtered = all.filter((w) => {
      if (source === "custom" && !w.custom) return false;
      if (source === "builtin" && w.custom) return false;
      if (source === "mistakes" && !state.stats[w.id]?.inMistakes) return false;
      if (keyword) {
        const hay = `${w.word} ${w.meaning} ${w.tag || ""} ${w.note || ""}`.toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      els.wordTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-soft);padding:24px;">没有找到匹配的词汇</td></tr>`;
      return;
    }

    els.wordTableBody.innerHTML = filtered
      .map((w) => {
        const st = state.stats[w.id] || { right: 0, wrong: 0, inMistakes: false };
        const statText = st.inMistakes
          ? `<span style="color:var(--err);font-weight:600;">错词 (${st.right}/${st.wrong})</span>`
          : `对 ${st.right} / 错 ${st.wrong}`;
        return `
          <tr>
            <td class="td-word">${escapeHtml(w.word)}</td>
            <td>${escapeHtml(w.meaning)}</td>
            <td><span class="td-tag ${w.custom ? "custom" : ""}">${escapeHtml(w.tag || "未分类")}</span></td>
            <td>${statText}</td>
            <td>
              <div class="td-actions">
                <button class="mini-btn" data-speak="${escapeHtml(w.word)}" title="试听">听</button>
                <button class="mini-btn del" data-delete-id="${escapeHtml(w.id)}" data-is-custom="${w.custom}" title="移除">删</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function parseBatchLines(rawText, defaultTag, defaultPos) {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const added = [];
    for (const line of lines) {
      // Support separators: | , tab , Chinese comma , English comma
      let parts;
      if (line.includes("|")) {
        parts = line.split("|");
      } else if (line.includes("\t")) {
        parts = line.split("\t");
      } else if (line.includes("，")) {
        parts = line.split("，");
      } else if (line.includes(",")) {
        parts = line.split(",");
      } else {
        continue;
      }

      const word = (parts[0] || "").trim();
      const meaning = (parts[1] || "").trim();
      const note = (parts[2] || "").trim();

      if (!word || !meaning) continue;

      added.push({
        id: `custom-${normalizeText(word).replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        word,
        meaning,
        pos: defaultPos.trim(),
        phonetic: "",
        tag: defaultTag.trim() || "我的核心词",
        note,
        custom: true
      });
    }
    return added;
  }

  function handleBatchAdd() {
    const raw = els.batchWordsTextarea.value;
    const tag = els.batchTagInput.value;
    const pos = els.batchPosInput.value;
    const parsed = parseBatchLines(raw, tag, pos);

    if (!parsed.length) {
      els.batchAddStatus.style.color = "var(--err)";
      els.batchAddStatus.textContent = "未识别到有效词条，请按「英文 | 核心释义」格式输入";
      return;
    }

    let inserted = 0;
    let updated = 0;

    parsed.forEach((item) => {
      const idx = state.customWords.findIndex(
        (cw) => normalizeText(cw.word) === normalizeText(item.word)
      );
      if (idx >= 0) {
        state.customWords[idx] = {
          ...state.customWords[idx],
          meaning: item.meaning,
          tag: item.tag,
          pos: item.pos || state.customWords[idx].pos,
          note: item.note || state.customWords[idx].note
        };
        updated += 1;
      } else {
        state.customWords.unshift(item);
        inserted += 1;
      }
    });

    saveState();
    refreshTagFilterOptions();
    renderWordbookTable();
    rebuildQueue(false);

    els.batchWordsTextarea.value = "";
    els.batchAddStatus.style.color = "var(--ok)";
    els.batchAddStatus.textContent = `已新增 ${inserted} 个词${updated ? `，更新 ${updated} 个词` : ""}！`;
    showToast(`成功保存 ${inserted + updated} 个词条`);
  }

  function handleExportJson() {
    const payload = {
      app: "pte-type-recall",
      version: 1,
      exportedAt: new Date().toISOString(),
      customWords: state.customWords,
      removedBuiltinIds: state.removedBuiltinIds,
      stats: state.stats
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pte-recall-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    els.backupStatus.textContent = "已导出 JSON 备份文件！";
  }

  function handleImportJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || "{}"));
        let mergedWords = 0;

        if (Array.isArray(data.customWords)) {
          data.customWords.forEach((item) => {
            if (!item || !item.word || !item.meaning) return;
            const exists = state.customWords.some(
              (cw) => normalizeText(cw.word) === normalizeText(item.word)
            );
            if (!exists) {
              state.customWords.push({
                id: item.id || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                word: item.word,
                meaning: item.meaning,
                pos: item.pos || "",
                phonetic: item.phonetic || "",
                tag: item.tag || "导入词库",
                note: item.note || "",
                custom: true
              });
              mergedWords += 1;
            }
          });
        }

        if (data.stats && typeof data.stats === "object") {
          state.stats = { ...state.stats, ...data.stats };
        }

        saveState();
        refreshTagFilterOptions();
        renderWordbookTable();
        rebuildQueue(true);
        els.backupStatus.style.color = "var(--ok)";
        els.backupStatus.textContent = `导入成功：合并了 ${mergedWords} 个新词并同步了练习记录。`;
        showToast("备份导入成功");
      } catch (err) {
        els.backupStatus.style.color = "var(--err)";
        els.backupStatus.textContent = "导入失败：JSON 文件格式无效。";
      }
    };
    reader.readAsText(file);
  }

  /* -------------------- Modals & Events -------------------- */

  function openModal(modalEl) {
    modalEl.classList.remove("hidden");
  }

  function closeModal(modalEl) {
    closeActiveGlassSelect(false);
    modalEl.classList.add("hidden");
    els.wordInput.focus();
  }

  function isAnyModalOpen() {
    return (
      !els.wordbookModal.classList.contains("hidden") ||
      !els.settingsModal.classList.contains("hidden")
    );
  }

  function bindEvents() {
    // Mode switching
    els.modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.settings.mode = btn.dataset.mode;
        saveState();
        syncSettingsControls();
        syncGlassTabLens($("mode-switcher"), true);
        rebuildQueue(true);
      });
    });

    // Filters & Order
    els.tagFilter.addEventListener("change", () => {
      state.settings.tagFilter = els.tagFilter.value;
      saveState();
      rebuildQueue(true);
    });

    els.orderSelect.addEventListener("change", () => {
      state.settings.order = els.orderSelect.value;
      saveState();
      rebuildQueue(true);
    });

    // Quick accent cycle
    els.accentQuickBtn.addEventListener("click", () => {
      const idx = ACCENT_CYCLE.indexOf(state.settings.accent);
      const next = ACCENT_CYCLE[(idx + 1) % ACCENT_CYCLE.length];
      state.settings.accent = next;
      saveState();
      syncSettingsControls();
      showToast(`已切换发音：${ACCENT_LABELS[next]}`);
      if (currentWord) playWordAudio(currentWord.word);
    });

    // Speaker & Peek meaning
    els.speakerBtn.addEventListener("click", () => {
      if (currentWord) playWordAudio(currentWord.word);
      els.wordInput.focus();
    });

    els.peekMeaningBtn.addEventListener("click", () => {
      peekedMeaning = !peekedMeaning;
      els.meaningBlock.classList.toggle("hidden", !peekedMeaning);
      els.peekMeaningBtn.textContent = peekedMeaning ? "隐藏释义" : "看核心释义";
      els.wordInput.focus();
    });

    // Submit & Reveal
    els.submitBtn.addEventListener("click", handleSubmit);
    els.revealBtn.addEventListener("click", handleReveal);

    els.emptyActionBtn.addEventListener("click", () => {
      if (state.settings.mode === "mistakes") {
        state.settings.mode = "meaning";
      } else {
        state.settings.tagFilter = "all";
      }
      saveState();
      syncSettingsControls();
      syncGlassTabLens($("mode-switcher"), true);
      refreshTagFilterOptions();
      rebuildQueue(true);
    });

    // Theme toggle (cycles 纯白 -> 米白 -> 深色)
    els.themeToggleBtn.addEventListener("click", () => {
      const idx = THEME_CYCLE.indexOf(state.settings.theme);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      state.settings.theme = next;
      saveState();
      applyTheme();
      syncAllGlassSelects(false);
      showToast(`背景已切换：${THEME_FULL_LABELS[next]}`);
    });

    // Modal triggers
    els.openWordbookBtn.addEventListener("click", () => {
      renderWordbookTable();
      openModal(els.wordbookModal);
      requestAnimationFrame(() => syncAllGlassTabs(false));
    });

    els.openSettingsBtn.addEventListener("click", () => {
      syncSettingsControls();
      openModal(els.settingsModal);
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = $(btn.dataset.closeModal);
        if (target) closeModal(target);
      });
    });

    [els.wordbookModal, els.settingsModal].forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    // Wordbook modal tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-selected", "false");
        });
        document.querySelectorAll(".tab-pane").forEach((p) => p.classList.add("hidden"));
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        const pane = $(`wtab-${btn.dataset.wtab}`);
        if (pane) pane.classList.remove("hidden");
        const tabsRoot = btn.closest("[data-glass-tabs]");
        if (tabsRoot) syncGlassTabLens(tabsRoot, true);
      });
    });

    // GlassInput pinch-off clear droplet & clear stale error border when user resumes typing
    els.wordInput.addEventListener("input", () => {
      syncClearDroplet();
      if (els.inputWrap.classList.contains("state-err")) {
        els.inputWrap.classList.remove("state-err");
      }
    });
    els.clearDropletBtn.addEventListener("click", () => {
      els.wordInput.value = "";
      syncClearDroplet();
      els.wordInput.focus();
    });

    els.wordSearchInput.addEventListener("input", renderWordbookTable);
    els.wordSourceFilter.addEventListener("change", renderWordbookTable);

    els.wordTableBody.addEventListener("click", (e) => {
      const speakBtn = e.target.closest("[data-speak]");
      if (speakBtn) {
        playWordAudio(speakBtn.dataset.speak);
        return;
      }
      const delBtn = e.target.closest("[data-delete-id]");
      if (delBtn) {
        const id = delBtn.dataset.deleteId;
        const isCustom = delBtn.dataset.isCustom === "true";
        if (isCustom) {
          state.customWords = state.customWords.filter((w) => w.id !== id);
        } else {
          if (!state.removedBuiltinIds.includes(id)) {
            state.removedBuiltinIds.push(id);
          }
        }
        delete state.stats[id];
        saveState();
        refreshTagFilterOptions();
        renderWordbookTable();
        rebuildQueue(false);
        showToast("已移除该词条");
      }
    });

    els.batchAddBtn.addEventListener("click", handleBatchAdd);
    els.exportJsonBtn.addEventListener("click", handleExportJson);
    els.importJsonInput.addEventListener("change", (e) => {
      handleImportJson(e.target.files?.[0]);
      e.target.value = "";
    });

    els.resetStatsBtn.addEventListener("click", () => {
      if (!confirm("确定清空所有错词本记录与练习统计吗？（你自定义添加的词会保留）")) return;
      state.stats = {};
      state.daily = { date: todayStr(), count: 0 };
      sessionCorrect = 0;
      sessionTotal = 0;
      streak = 0;
      saveState();
      renderWordbookTable();
      rebuildQueue(true);
      els.backupStatus.style.color = "var(--ok)";
      els.backupStatus.textContent = "练习统计与错词本已重置。";
      showToast("已重置学习统计");
    });

    // Settings changes
    const bindSetting = (el, key, parse = (v) => v) => {
      el.addEventListener("change", () => {
        state.settings[key] = parse(el.type === "checkbox" ? el.checked : el.value);
        saveState();
        syncSettingsControls();
        if (key === "showPos") renderCurrentCard();
      });
    };

    bindSetting(els.settingTheme, "theme");
    els.settingTheme.addEventListener("change", () => {
      applyTheme();
      showToast(`背景已切换：${THEME_FULL_LABELS[state.settings.theme]}`);
    });
    bindSetting(els.settingEngine, "engine");
    bindSetting(els.settingAccent, "accent");
    bindSetting(els.settingRate, "rate", Number);
    bindSetting(els.settingAutoNext, "autoNext");
    bindSetting(els.settingPlayOnCorrect, "playOnCorrect");
    bindSetting(els.settingRequireRetype, "requireRetype");
    bindSetting(els.settingShowPos, "showPos");

    // Global Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      // Let an open GlassSelect own navigation & Escape before anything else
      if (activeGlassSelect) {
        if (handleGlassSelectKeydown(e)) return;
      }

      // Ctrl+K -> Wordbook
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (els.wordbookModal.classList.contains("hidden")) {
          renderWordbookTable();
          openModal(els.wordbookModal);
          requestAnimationFrame(() => syncAllGlassTabs(false));
        } else {
          closeModal(els.wordbookModal);
        }
        return;
      }

      if (isAnyModalOpen()) {
        if (e.key === "Escape") {
          closeModal(els.wordbookModal);
          closeModal(els.settingsModal);
        }
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        if (currentWord) playWordAudio(currentWord.word);
        els.wordInput.focus();
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        if (cardPhase === "answering") {
          handleReveal();
        } else if (cardPhase === "needs_retype") {
          goToNextWord();
        }
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        if ((e.ctrlKey || e.metaKey) && cardPhase === "needs_retype") {
          goToNextWord();
          return;
        }
        handleSubmit();
      }
    });
  }

  /* -------------------- Liquid Glass Physics Engine -------------------- */

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function syncClearDroplet() {
    if (!els.inputRow || !els.wordInput) return;
    els.inputRow.classList.toggle("has-value", els.wordInput.value.length > 0);
  }

  function setSubmitLabel(text, animate = true) {
    if (!els.submitBtnText) return;
    if (els.submitBtnText.textContent === text) return;
    els.submitBtnText.textContent = text;
    if (!animate || prefersReducedMotion()) return;
    els.submitBtnText.classList.remove("swapping");
    void els.submitBtnText.offsetWidth;
    els.submitBtnText.classList.add("swapping");
  }

  // 1. Pointer-following specular rim light ([data-glass-light])
  function initGlassPointerLight() {
    document.querySelectorAll("[data-glass-light]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        el.style.setProperty("--my", `${e.clientY - rect.top}px`);
        el.style.setProperty("--gl-opacity", "1");
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--gl-opacity", "0");
      });
    });
  }

  // 2. Tactile swell + gel-pull spring physics on glass buttons ([data-glass-pull])
  function initGlassGelPull() {
    if (prefersReducedMotion()) return;
    document.querySelectorAll("[data-glass-pull]").forEach((btn) => {
      let dragging = false;
      let startX = 0;
      let startY = 0;

      const reset = () => {
        dragging = false;
        btn.style.transition = "transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)";
        btn.style.transform = "";
      };

      btn.addEventListener("pointerenter", () => {
        if (!dragging) {
          btn.style.transition = "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)";
          btn.style.transform = "scale(1.022)";
        }
      });

      btn.addEventListener("pointerleave", () => {
        if (!dragging) reset();
      });

      btn.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        btn.style.transition = "transform 110ms cubic-bezier(0.23, 1, 0.32, 1)";
        btn.style.transform = "scale(0.965)";
      });

      window.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const dist = Math.hypot(dx, dy);
        if (dist < 2) return;
        // Soft gel-like saturation pull (max ~6.5px displacement + slight directional stretch)
        const pullX = Math.tanh(dx / 42) * 6.5;
        const pullY = Math.tanh(dy / 42) * 5.0;
        const stretchX = 1 + Math.min(0.05, Math.abs(pullX) * 0.008) - Math.min(0.025, Math.abs(pullY) * 0.004);
        const stretchY = 1 + Math.min(0.05, Math.abs(pullY) * 0.008) - Math.min(0.025, Math.abs(pullX) * 0.004);
        btn.style.transition = "none";
        btn.style.transform = `translate3d(${pullX.toFixed(2)}px, ${pullY.toFixed(2)}px, 0) scale(${(0.98 * stretchX).toFixed(3)}, ${(0.98 * stretchY).toFixed(3)})`;
      });

      window.addEventListener("pointerup", () => {
        if (dragging) reset();
      });
      window.addEventListener("pointercancel", () => {
        if (dragging) reset();
      });
    });
  }

  // 3. Sliding Liquid-Glass Lens Tabs ([data-glass-tabs]) with damped spring & drag-to-switch
  const glassTabControllers = new WeakMap();

  function setupGlassTabsContainer(container) {
    const lens = container.querySelector(".glass-lens");
    if (!lens) return null;

    const ctrl = {
      x: 0,
      w: 0,
      vx: 0,
      vw: 0,
      tx: 0,
      tw: 0,
      initialized: false,
      raf: 0,
      dragging: false
    };

    const getTabs = () => Array.from(container.querySelectorAll('[role="tab"]'));

    const measureActive = () => {
      const active = container.querySelector('[role="tab"].active') || getTabs()[0];
      if (!active) return null;
      const cRect = container.getBoundingClientRect();
      const aRect = active.getBoundingClientRect();
      if (aRect.width === 0) return null;
      return { x: aRect.left - cRect.left, w: aRect.width };
    };

    const applyLens = (sx = 1, sy = 1) => {
      lens.style.width = `${Math.max(12, ctrl.w)}px`;
      lens.style.transform = `translate3d(${ctrl.x}px, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    };

    const tick = () => {
      // Critically/underdamped spring matching Apple liquid lens glide
      const stiffness = 0.24;
      const damping = 0.68;

      const fx = (ctrl.tx - ctrl.x) * stiffness;
      const fw = (ctrl.tw - ctrl.w) * stiffness;
      ctrl.vx = (ctrl.vx + fx) * damping;
      ctrl.vw = (ctrl.vw + fw) * damping;
      ctrl.x += ctrl.vx;
      ctrl.w += ctrl.vw;

      const speed = Math.abs(ctrl.vx) + Math.abs(ctrl.vw) * 0.5;
      const swell = Math.min(1, speed / 14);
      const sx = 1 + swell * 0.055;
      const sy = 1 + swell * 0.16;

      container.classList.toggle("is-traveling", swell > 0.08 || ctrl.dragging);
      applyLens(sx, sy);

      const settled =
        Math.abs(ctrl.tx - ctrl.x) < 0.25 &&
        Math.abs(ctrl.tw - ctrl.w) < 0.25 &&
        Math.abs(ctrl.vx) < 0.12 &&
        Math.abs(ctrl.vw) < 0.12;

      if (settled && !ctrl.dragging) {
        ctrl.x = ctrl.tx;
        ctrl.w = ctrl.tw;
        ctrl.vx = 0;
        ctrl.vw = 0;
        container.classList.remove("is-traveling");
        applyLens(1, 1);
        ctrl.raf = 0;
        return;
      }
      ctrl.raf = requestAnimationFrame(tick);
    };

    ctrl.sync = (animate = true) => {
      const m = measureActive();
      if (!m) return;
      ctrl.tx = m.x;
      ctrl.tw = m.w;
      if (!ctrl.initialized || !animate || prefersReducedMotion()) {
        ctrl.initialized = true;
        ctrl.x = m.x;
        ctrl.w = m.w;
        ctrl.vx = 0;
        ctrl.vw = 0;
        container.classList.remove("is-traveling");
        applyLens(1, 1);
        return;
      }
      if (!ctrl.raf) {
        ctrl.raf = requestAnimationFrame(tick);
      }
    };

    // Press-and-drag across tabs to slide the liquid glass lens live!
    let startClientX = 0;
    let movedFar = false;

    const findTabAt = (clientX) => {
      const tabs = getTabs();
      let best = tabs[0];
      let bestDist = Infinity;
      tabs.forEach((t) => {
        const r = t.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const d = Math.abs(clientX - cx);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      });
      return best;
    };

    container.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || prefersReducedMotion()) return;
      const tab = e.target.closest('[role="tab"]');
      if (!tab) return;
      ctrl.dragging = true;
      movedFar = false;
      startClientX = e.clientX;
      container.classList.add("is-traveling");
    });

    window.addEventListener("pointermove", (e) => {
      if (!ctrl.dragging) return;
      if (Math.abs(e.clientX - startClientX) < 6 && !movedFar) return;
      movedFar = true;
      const cRect = container.getBoundingClientRect();
      const targetTab = findTabAt(e.clientX);
      if (targetTab) {
        const tRect = targetTab.getBoundingClientRect();
        ctrl.tw = tRect.width;
        const rawX = e.clientX - cRect.left - ctrl.tw / 2;
        ctrl.tx = Math.max(4, Math.min(cRect.width - ctrl.tw - 4, rawX));
        if (!ctrl.raf) ctrl.raf = requestAnimationFrame(tick);
      }
    });

    window.addEventListener("pointerup", (e) => {
      if (!ctrl.dragging) return;
      ctrl.dragging = false;
      if (movedFar) {
        const chosen = findTabAt(e.clientX);
        if (chosen && !chosen.classList.contains("active")) {
          chosen.click();
        } else {
          ctrl.sync(true);
        }
      } else {
        ctrl.sync(true);
      }
    });

    glassTabControllers.set(container, ctrl);
    return ctrl;
  }

  function syncGlassTabLens(container, animate = true) {
    if (!container) return;
    let ctrl = glassTabControllers.get(container);
    if (!ctrl) ctrl = setupGlassTabsContainer(container);
    if (ctrl) ctrl.sync(animate);
  }

  function syncAllGlassTabs(animate = false) {
    document.querySelectorAll("[data-glass-tabs]").forEach((c) => {
      syncGlassTabLens(c, animate);
    });
  }

  // 4. Liquid Glass Select (Gooey Stretch Popup, Staggered Items, Sliding Hover Pill)
  const glassSelectMap = new WeakMap();
  let activeGlassSelect = null;

  function parseSelectGroups(selectEl) {
    const blocks = [];
    Array.from(selectEl.children).forEach((child) => {
      if (child.tagName === "OPTGROUP") {
        const items = Array.from(child.children)
          .filter((o) => o.tagName === "OPTION")
          .map((o) => ({
            value: o.value,
            label: o.textContent.trim(),
            count: o.dataset.count !== undefined ? o.dataset.count : null,
            disabled: o.disabled
          }));
        if (items.length) blocks.push({ group: child.label, items });
      } else if (child.tagName === "OPTION") {
        let last = blocks[blocks.length - 1];
        if (!last || last.group) {
          last = { group: null, items: [] };
          blocks.push(last);
        }
        last.items.push({
          value: child.value,
          label: child.textContent.trim(),
          count: child.dataset.count !== undefined ? child.dataset.count : null,
          disabled: child.disabled
        });
      }
    });
    return blocks;
  }

  function closeActiveGlassSelect(restoreFocus = false) {
    if (!activeGlassSelect) return false;
    const ctrl = activeGlassSelect;
    activeGlassSelect = null;
    ctrl.close(restoreFocus);
    return true;
  }

  function handleGlassSelectKeydown(e) {
    const ctrl = activeGlassSelect;
    if (!ctrl) return false;

    if (e.key === "Escape") {
      e.preventDefault();
      closeActiveGlassSelect(true);
      return true;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      ctrl.moveHighlight(e.key === "ArrowDown" ? 1 : -1);
      return true;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ctrl.pickHighlighted();
      return true;
    }
    if (e.key === "Tab") {
      closeActiveGlassSelect(false);
      return false;
    }
    return false;
  }

  function setupGlassSelect(selectEl) {
    if (glassSelectMap.has(selectEl)) return glassSelectMap.get(selectEl);

    selectEl.classList.add("glass-native-select");
    selectEl.setAttribute("tabindex", "-1");
    selectEl.setAttribute("aria-hidden", "true");

    const size = selectEl.dataset.glassSelectSize || "compact";
    const align = selectEl.dataset.glassAlign || "left";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = `glass-select-trigger size-${size}`;
    trigger.setAttribute("data-glass-light", "");
    trigger.setAttribute("data-glass-pull", "");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    if (selectEl.getAttribute("aria-label")) {
      trigger.setAttribute("aria-label", selectEl.getAttribute("aria-label"));
    }

    trigger.innerHTML = `
      <span class="glass-select-value"></span>
      <svg class="glass-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m6 9 6 6 6-6"></path>
      </svg>
    `;

    const valueSpan = trigger.querySelector(".glass-select-value");
    selectEl.parentNode.insertBefore(trigger, selectEl.nextSibling);

    let popupEl = null;
    let closeTimer = null;
    let optionEls = [];
    let highlightIdx = -1;
    let hoverPill = null;

    const triggerJolt = () => {
      if (prefersReducedMotion()) return;
      trigger.classList.remove("is-jolting");
      void trigger.offsetWidth;
      trigger.classList.add("is-jolting");
    };

    const updateTriggerLabel = (animate = false) => {
      const selectedOpt = selectEl.options[selectEl.selectedIndex];
      const text = selectedOpt ? selectedOpt.textContent.trim() : "";
      const count = selectedOpt && selectedOpt.dataset.count !== undefined ? selectedOpt.dataset.count : null;
      const html = count !== null
        ? `<span>${escapeHtml(text)}</span><span class="glass-select-count-pill">${escapeHtml(count)}</span>`
        : `<span>${escapeHtml(text)}</span>`;

      if (valueSpan.innerHTML === html) return;
      valueSpan.innerHTML = html;
      if (animate && !prefersReducedMotion()) {
        valueSpan.classList.remove("swapping");
        void valueSpan.offsetWidth;
        valueSpan.classList.add("swapping");
      }
    };

    const moveHoverPill = (optEl) => {
      if (!hoverPill || !optEl) return;
      hoverPill.style.opacity = "1";
      hoverPill.style.height = `${optEl.offsetHeight}px`;
      hoverPill.style.transform = `translate3d(0, ${optEl.offsetTop}px, 0)`;
    };

    const setHighlight = (idx) => {
      if (!optionEls.length) return;
      const clamped = (idx + optionEls.length) % optionEls.length;
      highlightIdx = clamped;
      const el = optionEls[highlightIdx];
      moveHoverPill(el);
      el.scrollIntoView({ block: "nearest" });
    };

    const positionPopup = (el) => {
      const tRect = trigger.getBoundingClientRect();
      const minW = Math.max(tRect.width, 198);
      el.style.minWidth = `${minW}px`;

      // Measure natural height after attaching
      const pRect = el.getBoundingClientRect();
      const gap = 10;
      const spaceBelow = window.innerHeight - tRect.bottom - gap - 12;
      const spaceAbove = tRect.top - gap - 12;
      const openAbove = spaceBelow < Math.min(pRect.height, 260) && spaceAbove > spaceBelow;

      let left = align === "right" ? tRect.right - pRect.width : tRect.left;
      left = Math.max(12, Math.min(window.innerWidth - pRect.width - 12, left));

      const top = openAbove
        ? Math.max(12, tRect.top - pRect.height - gap)
        : Math.min(window.innerHeight - pRect.height - 12, tRect.bottom + gap);

      el.classList.toggle("side-top", openAbove);
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;

      // Align liquid neck droplet directly under/over trigger center
      const neck = el.querySelector(".glass-select-neck");
      if (neck) {
        const triggerCenter = tRect.left + tRect.width / 2 - left;
        const clampedNeck = Math.max(28, Math.min(pRect.width - 28, triggerCenter));
        neck.style.left = `${clampedNeck}px`;
      }
    };

    const selectValue = (val) => {
      const changed = selectEl.value !== val;
      selectEl.value = val;
      updateTriggerLabel(changed);
      closeActiveGlassSelect(false);
      if (changed) {
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };

    const open = () => {
      if (activeGlassSelect === ctrl) {
        closeActiveGlassSelect(false);
        return;
      }
      closeActiveGlassSelect(false);
      clearTimeout(closeTimer);

      const blocks = parseSelectGroups(selectEl);
      popupEl = document.createElement("div");
      popupEl.className = "glass-select-popup opening";
      popupEl.setAttribute("role", "listbox");
      popupEl.setAttribute("data-glass-light", "");

      const neck = document.createElement("span");
      neck.className = "glass-select-neck";
      neck.setAttribute("aria-hidden", "true");
      popupEl.appendChild(neck);

      const listEl = document.createElement("div");
      listEl.className = "glass-select-list";

      hoverPill = document.createElement("div");
      hoverPill.className = "glass-select-hover-pill";
      hoverPill.setAttribute("aria-hidden", "true");
      listEl.appendChild(hoverPill);

      optionEls = [];
      let cascadeIdx = 0;

      blocks.forEach((blk, bIdx) => {
        if (bIdx > 0 && blk.group) {
          const div = document.createElement("div");
          div.className = "glass-select-divider";
          listEl.appendChild(div);
        }
        if (blk.group) {
          const gl = document.createElement("div");
          gl.className = "glass-select-group-label";
          gl.style.setProperty("--glass-i", String(cascadeIdx));
          gl.textContent = blk.group;
          listEl.appendChild(gl);
        }
        blk.items.forEach((item) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "glass-select-option";
          btn.setAttribute("role", "option");
          btn.dataset.value = item.value;
          btn.style.setProperty("--glass-i", String(cascadeIdx++));
          const isSelected = item.value === selectEl.value;
          btn.setAttribute("aria-selected", String(isSelected));
          if (isSelected) btn.classList.add("is-selected");

          const countHtml = item.count !== null
            ? `<span class="glass-select-count-pill">${escapeHtml(item.count)}</span>`
            : "";

          btn.innerHTML = `
            <span class="glass-select-option-main">
              <span class="glass-select-option-text">${escapeHtml(item.label)}</span>
            </span>
            <span class="glass-select-option-right">
              ${countHtml}
              <svg class="glass-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5"></path>
              </svg>
            </span>
          `;

          const myIndex = optionEls.length;
          btn.addEventListener("pointerenter", () => {
            highlightIdx = myIndex;
            moveHoverPill(btn);
          });
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            selectValue(item.value);
          });

          listEl.appendChild(btn);
          optionEls.push(btn);
        });
      });

      listEl.addEventListener("pointerleave", () => {
        const selectedEl = optionEls.find((o) => o.classList.contains("is-selected"));
        if (selectedEl) {
          moveHoverPill(selectedEl);
        } else if (hoverPill) {
          hoverPill.style.opacity = "0";
        }
      });

      popupEl.appendChild(listEl);
      document.body.appendChild(popupEl);

      // Attach pointer rim light to the floating glass popup
      popupEl.addEventListener("pointermove", (e) => {
        const rect = popupEl.getBoundingClientRect();
        popupEl.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        popupEl.style.setProperty("--my", `${e.clientY - rect.top}px`);
        popupEl.style.setProperty("--gl-opacity", "1");
      });
      popupEl.addEventListener("pointerleave", () => {
        popupEl.style.setProperty("--gl-opacity", "0");
      });

      positionPopup(popupEl);
      trigger.setAttribute("aria-expanded", "true");
      triggerJolt();
      activeGlassSelect = ctrl;

      // Highlight selected option immediately
      const selIdx = optionEls.findIndex((o) => o.classList.contains("is-selected"));
      if (selIdx >= 0) {
        highlightIdx = selIdx;
        requestAnimationFrame(() => moveHoverPill(optionEls[selIdx]));
      }
    };

    const close = (restoreFocus = false) => {
      trigger.setAttribute("aria-expanded", "false");
      if (!popupEl) return;
      const el = popupEl;
      popupEl = null;
      optionEls = [];
      hoverPill = null;
      highlightIdx = -1;

      if (prefersReducedMotion()) {
        el.remove();
      } else {
        el.classList.remove("opening");
        el.classList.add("closing");
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => el.remove(), 200);
      }
      if (restoreFocus) trigger.focus();
    };

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      open();
    });

    trigger.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        if (activeGlassSelect !== ctrl) {
          e.preventDefault();
          open();
        }
      }
    });

    const ctrl = {
      trigger,
      sync: (animate = false) => updateTriggerLabel(animate),
      close,
      contains: (node) => trigger.contains(node) || (popupEl && popupEl.contains(node)),
      moveHighlight: (delta) => {
        if (highlightIdx < 0) setHighlight(delta > 0 ? 0 : optionEls.length - 1);
        else setHighlight(highlightIdx + delta);
      },
      pickHighlighted: () => {
        if (highlightIdx >= 0 && optionEls[highlightIdx]) {
          selectValue(optionEls[highlightIdx].dataset.value);
        }
      }
    };

    glassSelectMap.set(selectEl, ctrl);
    updateTriggerLabel(false);
    return ctrl;
  }

  function syncAllGlassSelects(animate = false) {
    document.querySelectorAll("select[data-glass-select]").forEach((sel) => {
      const ctrl = glassSelectMap.get(sel);
      if (ctrl) ctrl.sync(animate);
    });
  }

  function initGlassSelects() {
    document.querySelectorAll("select[data-glass-select]").forEach((sel) => {
      setupGlassSelect(sel);
    });

    document.addEventListener("pointerdown", (e) => {
      if (activeGlassSelect && !activeGlassSelect.contains(e.target)) {
        closeActiveGlassSelect(false);
      }
    });

    window.addEventListener("resize", () => closeActiveGlassSelect(false));
    window.addEventListener("scroll", (e) => {
      if (activeGlassSelect && !(e.target instanceof Element && e.target.closest(".glass-select-popup"))) {
        closeActiveGlassSelect(false);
      }
    }, true);
  }

  function initGlassEffects() {
    initGlassSelects();
    initGlassPointerLight();
    initGlassGelPull();
    document.querySelectorAll("[data-glass-tabs]").forEach((c) => {
      setupGlassTabsContainer(c);
    });
    requestAnimationFrame(() => syncAllGlassTabs(false));
    window.addEventListener("resize", () => syncAllGlassTabs(false));
  }

  /* -------------------- Init -------------------- */

  function init() {
    loadState();
    applyTheme();
    refreshTagFilterOptions();
    syncSettingsControls();
    bindEvents();
    initGlassEffects();

    // Warm up speechSynthesis voices list in Chromium
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }

    rebuildQueue(true);
  }

  init();
})();
