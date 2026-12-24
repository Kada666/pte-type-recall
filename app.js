(() => {
  "use strict";

  const STORAGE_KEY = "pte_recall_type_state_v1";

  const ACCENT_CYCLE = ["en-GB", "en-AU", "en-US"];
  const ACCENT_LABELS = {
    "en-GB": "英音 UK",
    "en-AU": "澳音 AU",
    "en-US": "美音 US"
  };

  const DEFAULT_SETTINGS = {
    theme: "light",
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

    inputWrap: $("input-wrap"),
    wordInput: $("word-input"),
    revealBtn: $("reveal-btn"),
    submitBtn: $("submit-btn"),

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
    themeIconSun: $("theme-icon-sun"),
    themeIconMoon: $("theme-icon-moon"),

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

    const options = [
      { value: "all", label: `全部词库 (${all.length})` },
      { value: "__custom__", label: `我的自定义词 (${all.filter((w) => w.custom).length})` },
      { value: "__builtin__", label: `内置 PTE 高频 (${all.filter((w) => !w.custom).length})` },
      ...tags.map((t) => ({
        value: t,
        label: `标签：${t} (${all.filter((w) => (w.tag || "未分类") === t).length})`
      }))
    ];

    els.tagFilter.innerHTML = options
      .map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`)
      .join("");

    const validValues = options.map((o) => o.value);
    if (validValues.includes(current)) {
      els.tagFilter.value = current;
    } else {
      state.settings.tagFilter = "all";
      els.tagFilter.value = "all";
    }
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
    els.inputWrap.className = "input-wrap";
    els.wordInput.value = "";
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
    els.submitBtn.innerHTML = '检查拼写 <kbd class="kbd-hint light">Enter</kbd>';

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

    if (isCorrect) {
      els.feedbackStatus.textContent = isRetypeSuccess ? "✓ 重打巩固通过" : "✓ 拼写正确";
      els.diffBox.classList.add("hidden");
      els.reinforceTip.classList.add("hidden");
    } else {
      els.feedbackStatus.textContent = isReveal ? "已显示答案（记入错词本）" : "✕ 拼写有误（记入错词本）";
      if (!isReveal && userAttempt) {
        renderDiff(userAttempt, currentWord.word);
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
      els.inputWrap.classList.remove("state-err");
      void els.inputWrap.offsetWidth;
      els.inputWrap.classList.add("state-err");
      els.wordInput.focus();
      return;
    }

    // Retype reinforcement stage after a mistake
    if (cardPhase === "needs_retype") {
      if (normalizedAttempt === normalizedTarget) {
        cardPhase = "correct";
        els.inputWrap.className = "input-wrap state-ok";
        showFeedback({ isCorrect: true, isRetypeSuccess: true });
        els.submitBtn.innerHTML = '下一个词 <kbd class="kbd-hint light">Enter</kbd>';
        els.revealBtn.classList.add("hidden");
        if (state.settings.playOnCorrect) playWordAudio(currentWord.word);
        if (state.settings.autoNext) {
          autoNextTimer = setTimeout(goToNextWord, 850);
        }
      } else {
        els.inputWrap.className = "input-wrap state-err";
        renderDiff(rawAttempt, currentWord.word);
        els.diffBox.classList.remove("hidden");
        els.wordInput.select();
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
      els.inputWrap.className = "input-wrap state-ok";
      showFeedback({ isCorrect: true });
      els.submitBtn.innerHTML = '下一个词 <kbd class="kbd-hint light">Enter</kbd>';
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

      els.inputWrap.className = "input-wrap state-err";
      showFeedback({ isCorrect: false, userAttempt: rawAttempt, isReveal: false });
      playWordAudio(currentWord.word);
      updateStatsUI();

      if (state.settings.requireRetype) {
        cardPhase = "needs_retype";
        els.wordInput.value = "";
        els.wordInput.placeholder = "请重新完整拼写一遍刚才的单词";
        els.submitBtn.innerHTML = '确认重打 <kbd class="kbd-hint light">Enter</kbd>';
        els.revealBtn.classList.add("hidden");
        els.wordInput.focus();
      } else {
        cardPhase = "wrong_ready";
        els.submitBtn.innerHTML = '下一个词 <kbd class="kbd-hint light">Enter</kbd>';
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

    els.inputWrap.className = "input-wrap state-err";
    showFeedback({ isCorrect: false, userAttempt: "", isReveal: true });
    playWordAudio(currentWord.word);
    updateStatsUI();

    if (state.settings.requireRetype) {
      cardPhase = "needs_retype";
      els.wordInput.value = "";
      els.wordInput.placeholder = "看清楚后完整拼打一遍建立肌肉记忆";
      els.submitBtn.innerHTML = '确认拼打 <kbd class="kbd-hint light">Enter</kbd>';
      els.revealBtn.classList.add("hidden");
      els.wordInput.focus();
    } else {
      cardPhase = "wrong_ready";
      els.submitBtn.innerHTML = '下一个词 <kbd class="kbd-hint light">Enter</kbd>';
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
    const theme = state.settings.theme;
    document.documentElement.setAttribute("data-theme", theme);
    els.themeIconSun.classList.toggle("hidden", theme === "dark");
    els.themeIconMoon.classList.toggle("hidden", theme !== "dark");
  }

  function syncSettingsControls() {
    els.modeBtns.forEach((btn) => {
      const isActive = btn.dataset.mode === state.settings.mode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    els.orderSelect.value = state.settings.order;
    els.accentQuickLabel.textContent = ACCENT_LABELS[state.settings.accent] || "英音 UK";

    els.settingEngine.value = state.settings.engine;
    els.settingAccent.value = state.settings.accent;
    els.settingRate.value = String(state.settings.rate);
    els.settingAutoNext.checked = Boolean(state.settings.autoNext);
    els.settingPlayOnCorrect.checked = Boolean(state.settings.playOnCorrect);
    els.settingRequireRetype.checked = Boolean(state.settings.requireRetype);
    els.settingShowPos.checked = Boolean(state.settings.showPos);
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
      refreshTagFilterOptions();
      rebuildQueue(true);
    });

    // Theme toggle
    els.themeToggleBtn.addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      saveState();
      applyTheme();
    });

    // Modal triggers
    els.openWordbookBtn.addEventListener("click", () => {
      renderWordbookTable();
      openModal(els.wordbookModal);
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
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-pane").forEach((p) => p.classList.add("hidden"));
        btn.classList.add("active");
        const pane = $(`wtab-${btn.dataset.wtab}`);
        if (pane) pane.classList.remove("hidden");
      });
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

    bindSetting(els.settingEngine, "engine");
    bindSetting(els.settingAccent, "accent");
    bindSetting(els.settingRate, "rate", Number);
    bindSetting(els.settingAutoNext, "autoNext");
    bindSetting(els.settingPlayOnCorrect, "playOnCorrect");
    bindSetting(els.settingRequireRetype, "requireRetype");
    bindSetting(els.settingShowPos, "showPos");

    // Global Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      // Ctrl+K -> Wordbook
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (els.wordbookModal.classList.contains("hidden")) {
          renderWordbookTable();
          openModal(els.wordbookModal);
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

  /* -------------------- Init -------------------- */

  function init() {
    loadState();
    applyTheme();
    refreshTagFilterOptions();
    syncSettingsControls();
    bindEvents();

    // Warm up speechSynthesis voices list in Chromium
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }

    rebuildQueue(true);
  }

  init();
})();
