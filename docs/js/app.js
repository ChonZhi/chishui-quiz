(() => {
  "use strict";

  const DATA = window.QUIZ_DATA;
  if (!DATA || !Array.isArray(DATA.questions)) {
    document.getElementById("main").innerHTML =
      '<div class="empty"><h2>题库加载失败</h2><p>请刷新页面重试。</p></div>';
    return;
  }

  const QUESTIONS = DATA.questions;
  const META = DATA.meta;
  const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
  const TOTAL = QUESTIONS.length;
  const STORAGE_KEY = "chishui-quiz-v1";

  const DOMAIN_COLORS = {
    四渡赤水: "#a3322c",
    长征精神: "#b88945",
    机器人原理与编程: "#416878",
    机器人竞赛与安全: "#4f6b4a",
  };

  const DOMAIN_TINTS = {
    四渡赤水: "#f5e2dc",
    长征精神: "#f7ecd8",
    机器人原理与编程: "#e5eef1",
    机器人竞赛与安全: "#eaf0e5",
  };

  const MODE_LABELS = {
    all: "顺序练习",
    random: "随机 20 题",
    domain: "篇章练习",
    wrong: "错题重练",
    retry: "再练一次",
    single: "单题回顾",
  };

  const ICONS = {
    arrow:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m5 5-5-5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 6.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    refresh:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8.5A7.5 7.5 0 1 0 19.2 15M19 4.8v3.7h-3.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    info:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v5m0-8.2v.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    spark:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9 12 3.5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    trophy:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.5h8v4.2a4 4 0 0 1-8 0V4.5Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 6H5.5v1.4A3.1 3.1 0 0 0 8.6 10M16 6h2.5v1.4a3.1 3.1 0 0 1-3.1 2.6M12 12.8v3.8m-3 2.9h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  };

  const els = {
    main: document.getElementById("main"),
    tabbar: document.getElementById("tabbar"),
    topbarAction: document.getElementById("topbarAction"),
    wrongBadge: document.getElementById("wrongBadge"),
    toast: document.getElementById("toast"),
    modalLayer: document.getElementById("modalLayer"),
    modalTitle: document.getElementById("modalTitle"),
    modalBody: document.getElementById("modalBody"),
    modalOk: document.getElementById("modalOk"),
  };

  let store = loadStore();
  let multiDraft = new Set();
  let toastTimer = 0;
  let modalHandler = null;

  /* ------------------------------------------------------------------ */
  /* storage                                                             */
  /* ------------------------------------------------------------------ */

  function defaultStore() {
    return {
      version: 1,
      progress: {},
      stats: { attempts: 0, correct: 0, plays: 0, streak: 0, bestStreak: 0 },
      recent: [],
      session: null,
      lastResult: null,
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      const parsed = JSON.parse(raw);
      const base = defaultStore();
      return {
        ...base,
        ...parsed,
        progress: parsed.progress && typeof parsed.progress === "object" ? parsed.progress : {},
        stats: { ...base.stats, ...(parsed.stats || {}) },
        recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, 12) : [],
      };
    } catch (error) {
      return defaultStore();
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
      /* 无痕模式或存储已满时，内存状态仍可继续使用 */
    }
  }

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function pct(part, whole) {
    return whole > 0 ? Math.round((part / whole) * 100) : 0;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function domainColor(name) {
    return DOMAIN_COLORS[name] || "#a3322c";
  }

  function typeLabel(type) {
    return { single: "单选题", multiple: "多选题", judge: "判断题" }[type] || "选择题";
  }

  function modeLabel(mode) {
    return MODE_LABELS[mode] || "练习";
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function keyIndex(key) {
    return "ABCD".indexOf(key);
  }

  function answerText(q, keys) {
    if (q.type === "judge") {
      return keys.map((key) => (key === "A" ? "正确" : "错误")).join("、");
    }
    return keys.join("、");
  }

  function progressRecord(id) {
    return store.progress[id] || null;
  }

  function answeredCount() {
    return Object.keys(store.progress).filter((id) => BY_ID.has(Number(id))).length;
  }

  function wrongQuestions() {
    return QUESTIONS.filter((q) => {
      const record = store.progress[q.id];
      return record && !record.correct;
    }).sort((a, b) => (store.progress[b.id].at || 0) - (store.progress[a.id].at || 0));
  }

  function accuracy() {
    return pct(store.stats.correct, store.stats.attempts);
  }

  function domainStats(domain) {
    const items = QUESTIONS.filter((q) => q.domain === domain);
    let answered = 0;
    let correct = 0;
    items.forEach((q) => {
      const record = store.progress[q.id];
      if (record) {
        answered += 1;
        if (record.correct) correct += 1;
      }
    });
    return {
      total: items.length,
      answered,
      correct,
      percent: pct(answered, items.length),
      accuracy: pct(correct, answered),
    };
  }

  function firstUnansweredIndex() {
    return QUESTIONS.findIndex((q) => !store.progress[q.id]);
  }

  function activeSession() {
    const session = store.session;
    if (!session || !Array.isArray(session.ids) || !session.ids.length) return null;
    if (session.index >= session.ids.length) return null;
    return session;
  }

  function relativeTime(timestamp) {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.max(0, now.getTime() - date.getTime());
    if (diff < 60 * 1000) return "刚刚";
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (date.getTime() >= startOfToday) {
      return `今天 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }
    if (date.getTime() >= startOfToday - 86400000) {
      return `昨天 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function toast(message) {
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add("show");
    toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), 2200);
  }

  function openModal({ title, body, okText = "确定", danger = false, onOk }) {
    els.modalTitle.textContent = title;
    els.modalBody.textContent = body;
    els.modalOk.textContent = okText;
    els.modalOk.classList.toggle("button-danger", danger);
    els.modalOk.classList.toggle("button-primary", !danger);
    modalHandler = onOk || null;
    els.modalLayer.hidden = false;
  }

  function closeModal() {
    els.modalLayer.hidden = true;
    modalHandler = null;
  }

  /* ------------------------------------------------------------------ */
  /* routing                                                             */
  /* ------------------------------------------------------------------ */

  function go(path, replace = false) {
    const target = path.startsWith("/") ? path : `/${path}`;
    if (replace) {
      history.replaceState(null, "", `#${target}`);
      render();
      return;
    }
    if (location.hash === `#${target}`) {
      render();
      return;
    }
    location.hash = target;
  }

  function currentPath() {
    const raw = location.hash.replace(/^#/, "") || "/home";
    return raw.split("?")[0] || "/home";
  }

  function render() {
    const path = currentPath();
    const focus = path === "/quiz" || path === "/result";
    document.body.classList.toggle("is-focus", focus);

    if (path === "/quiz") {
      if (!activeSession()) {
        go("/home", true);
        return;
      }
      renderQuiz();
    } else if (path === "/result") {
      if (!store.lastResult) {
        go("/home", true);
        return;
      }
      renderResult();
    } else if (path === "/wrong") {
      renderWrong();
    } else if (path === "/report") {
      renderReport();
    } else {
      renderHome();
    }

    const tab = path === "/wrong" ? "wrong" : path === "/report" ? "report" : "home";
    document.querySelectorAll(".tab").forEach((node) => {
      node.classList.toggle("active", node.dataset.tab === tab);
    });
    const wrongCount = wrongQuestions().length;
    els.wrongBadge.hidden = wrongCount === 0;
    els.wrongBadge.textContent = String(Math.min(wrongCount, 99));
    document.title =
      path === "/quiz"
        ? "刷题 · 赤水知行"
        : path === "/result"
          ? "练习结果 · 赤水知行"
          : path === "/wrong"
            ? "错题本 · 赤水知行"
            : path === "/report"
              ? "学习报告 · 赤水知行"
              : "赤水知行 · 题库刷题";
    window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* home                                                                */
  /* ------------------------------------------------------------------ */

  function renderHome() {
    const answered = answeredCount();
    const wrongCount = wrongQuestions().length;
    const session = activeSession();
    const nextIndex = firstUnansweredIndex();
    let primaryLabel = "开始刷题";
    if (session) primaryLabel = "继续刷题";
    else if (answered > 0 && nextIndex >= 0) primaryLabel = "继续第 " + (nextIndex + 1) + " 题";
    else if (answered >= TOTAL) primaryLabel = "再刷一遍";

    const stats = store.stats;
    const domains = META.domains
      .map((domain, index) => {
        const info = domainStats(domain.name);
        const color = domainColor(domain.name);
        const tint = DOMAIN_TINTS[domain.name] || "#f5e2dc";
        return `
          <button class="domain-card" type="button" data-action="start-domain" data-domain="${esc(domain.name)}" style="--accent:${color};--tint:${tint}">
            <div class="domain-top">
              <span class="domain-no">${String(index + 1).padStart(2, "0")}</span>
              <span class="domain-short">${esc(domain.short || "研习")}</span>
            </div>
            <h3>${esc(domain.name)}</h3>
            <div class="domain-meta">${info.total} 题 · 已练 ${info.answered}</div>
            <div class="domain-bar"><i style="width:${info.percent}%"></i></div>
          </button>`;
      })
      .join("");

    els.main.innerHTML = `
      <section class="hero">
        <span class="hero-watermark" aria-hidden="true">赤</span>
        <p class="kicker">四渡赤水 · 研学题库</p>
        <h1>赤水知行</h1>
        <p class="hero-sub">${TOTAL} 道题，四个篇章。选完即判，错题自动收进错题本；把每一次选择，走成自己的路。</p>
        <div class="hero-actions">
          <button class="button button-cream" type="button" data-action="primary">
            ${esc(primaryLabel)} ${ICONS.arrow}
          </button>
          <button class="button hero-ghost" type="button" data-action="random">
            ${ICONS.spark} 随机 20 题
          </button>
        </div>
        <div class="route" aria-label="四渡赤水路线">
          <div class="route-stop"><b>一渡</b>1935 · 土城</div>
          <div class="route-stop"><b>二渡</b>回师黔北</div>
          <div class="route-stop"><b>三渡</b>茅台调敌</div>
          <div class="route-stop"><b>四渡</b>跳出重围</div>
        </div>
      </section>

      <div class="partner-strip">
        <span class="partner-label">联合出品</span>
        <img class="partner-logo" src="./icons/maoqi-logo.png" alt="茂奇机器人编程中心">
      </div>

      <section class="metrics" aria-label="学习概况">
        <div class="metric"><b>${answered}<small>/${TOTAL}</small></b><span>已练题数</span></div>
        <div class="metric"><b>${accuracy()}<small>%</small></b><span>累计正确率</span></div>
        <div class="metric"><b>${stats.streak}</b><span>连续答对</span></div>
      </section>

      <section class="section">
        <div class="section-head">
          <h2>选择篇章</h2>
          <span>四个篇章 · 各 20 题</span>
        </div>
        <div class="domain-grid">${domains}</div>
      </section>

      ${
        wrongCount > 0
          ? `<section class="section">
              <button class="wrong-toolbar" type="button" data-action="start-wrong" style="width:100%;text-align:left;border:1px solid rgba(184,137,69,.24);">
                <p><b style="color:var(--red);font-family:Georgia,serif;font-size:16px;">${wrongCount}</b> 道错题待巩固<br><span style="color:var(--muted);font-size:10px;">答对后会自动移出错题本</span></p>
                <span class="button button-quiet">去重练 ${ICONS.arrow}</span>
              </button>
            </section>`
          : ""
      }

      <div class="note">
        ${ICONS.info}
        <span>选择后立即判定对错并显示解析；答题进度只保存在当前手机，换设备不会同步，也不需要登录。</span>
      </div>
    `;
  }

  /* ------------------------------------------------------------------ */
  /* quiz                                                                */
  /* ------------------------------------------------------------------ */

  function makeSession({ mode, domain = null, ids = null, index = 0, from = "/home" }) {
    let questionIds = [];
    if (Array.isArray(ids) && ids.length) {
      questionIds = ids.slice();
    } else if (mode === "all") {
      questionIds = QUESTIONS.map((q) => q.id);
    } else if (mode === "random") {
      questionIds = shuffle(QUESTIONS.map((q) => q.id)).slice(0, 20);
    } else if (mode === "domain" && domain) {
      questionIds = QUESTIONS.filter((q) => q.domain === domain).map((q) => q.id);
    } else if (mode === "wrong") {
      questionIds = wrongQuestions().map((q) => q.id);
    }
    if (!questionIds.length) {
      toast("暂时没有可练习的题目");
      return null;
    }
    return {
      mode,
      domain,
      ids: questionIds,
      index: clamp(index, 0, questionIds.length - 1),
      answers: {},
      startedAt: Date.now(),
      updatedAt: Date.now(),
      from,
    };
  }

  function startSession(options) {
    const session = makeSession(options);
    if (!session) return;
    store.session = session;
    saveStore();
    multiDraft = new Set();
    go("/quiz");
  }

  function beginNew(options) {
    const session = activeSession();
    if (session && Object.keys(session.answers).length > 0) {
      openModal({
        title: "切换练习？",
        body: "当前这一轮还没做完。已答过的题会保留，但这轮练习的位置会被新的练习替换。",
        okText: "开始新的",
        onOk: () => startSession(options),
      });
      return;
    }
    startSession(options);
  }

  function renderQuiz() {
    const session = store.session;
    if (!session) {
      go("/home", true);
      return;
    }
    if (session.index >= session.ids.length) {
      finishSession();
      return;
    }
    const q = BY_ID.get(session.ids[session.index]);
    if (!q) {
      finishSession();
      return;
    }
    const record = session.answers[q.id] || null;
    const isLast = session.index >= session.ids.length - 1;
    const progressValue = ((session.index + (record ? 1 : 0)) / session.ids.length) * 100;
    multiDraft = new Set();

    els.main.innerHTML = `
      <div class="quiz-top">
        <button class="icon-button" type="button" data-action="back" aria-label="退出本轮练习">${ICONS.back}</button>
        <div class="quiz-progress-label">第 <b>${session.index + 1}</b> / ${session.ids.length} 题</div>
        <span class="quiz-mode" title="${esc(session.domain || modeLabel(session.mode))}">${esc(session.domain || modeLabel(session.mode))}</span>
      </div>
      <div class="progress-track"><i id="progressFill" style="width:${progressValue}%"></i></div>

      <article class="question-card" id="questionCard">
        <div class="q-meta">
          <span class="q-type">${typeLabel(q.type)}</span>
          <span class="q-difficulty">${esc(q.difficulty)}</span>
          <span class="q-domain">${esc(q.domain)}</span>
        </div>
        <h1 class="stem">${esc(q.stem)}</h1>
        <div class="options ${q.type === "judge" ? "judge" : ""}" id="optionList">
          ${optionsHTML(q, record)}
        </div>
        ${
          record
            ? ""
            : `<div class="quiz-hint">${ICONS.info}<span>${
                q.type === "multiple" ? "可多选，选好后点“提交答案”" : "点击选项后立即判题"
              }</span></div>`
        }
        <div id="feedbackSlot">${record ? feedbackHTML(q, record, false) : ""}</div>
      </article>

      <div class="quiz-footer" id="quizFooter">${footerHTML(q, record, isLast)}</div>
    `;

    const list = document.getElementById("optionList");
    if (list) {
      list.addEventListener("click", (event) => {
        const button = event.target.closest("[data-option]");
        if (!button || button.disabled) return;
        const current = store.session;
        if (!current) return;
        const currentQuestion = BY_ID.get(current.ids[current.index]);
        const existing = current.answers[currentQuestion.id];
        if (existing) return;

        const key = button.dataset.option;
        if (currentQuestion.type === "multiple") {
          if (multiDraft.has(key)) multiDraft.delete(key);
          else multiDraft.add(key);
          button.classList.toggle("is-selected", multiDraft.has(key));
          updateSubmitButton(currentQuestion);
        } else {
          const result = commitAnswer(currentQuestion, [key]);
          if (result) revealAnswer(currentQuestion, result.record, result.previousWrong);
        }
      });
    }

    if (record) {
      window.setTimeout(() => {
        const panel = document.getElementById("feedbackPanel");
        if (panel && panel.getBoundingClientRect().bottom > window.innerHeight) {
          panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 80);
    }
  }

  function optionsHTML(q, record) {
    const selected = record ? record.selected : multiDraft;
    return q.options
      .map((option) => {
        const isSelected = selected.has ? selected.has(option.key) : selected.includes(option.key);
        const isAnswer = q.answer.includes(option.key);
        const classes = ["option"];
        if (record) {
          if (isAnswer) classes.push("is-correct");
          if (isSelected && !isAnswer) classes.push("is-wrong");
          if (!isSelected && !isAnswer) classes.push("is-dim");
        } else if (isSelected) {
          classes.push("is-selected");
        }
        let stateIcon = "";
        if (record && isAnswer) stateIcon = ICONS.check;
        else if (record && isSelected && !isAnswer) stateIcon = ICONS.close;
        const letter =
          q.type === "judge" ? (option.key === "A" ? "✓" : "✕") : option.key;
        return `
          <button class="${classes.join(" ")}" type="button" data-option="${option.key}" ${
            record ? "disabled" : ""
          }>
            <span class="option-letter ${q.type === "judge" ? "judge-icon" : ""}">${letter}</span>
            <span class="option-text">${esc(option.text)}</span>
            <span class="option-state">${stateIcon}</span>
          </button>`;
      })
      .join("");
  }

  function footerHTML(q, record, isLast) {
    if (!record) {
      if (q.type === "multiple") {
        return `<button class="button button-primary button-block" type="button" id="submitBtn" data-action="submit-multi" disabled>请选择答案</button>
          <p class="footer-note">多选题 · 至少选择一项后提交</p>`;
      }
      return `<p class="footer-note">选择后立即显示答案与解析</p>`;
    }
    return `<button class="button button-primary button-block" type="button" data-action="next">${
      isLast ? "查看本轮结果" : "下一题"
    } ${ICONS.arrow}</button>
      <p class="footer-note">${record.correct ? "答对了，继续保持" : "错题已收入错题本"}</p>`;
  }

  function updateSubmitButton(q) {
    const button = document.getElementById("submitBtn");
    if (!button) return;
    const count = multiDraft.size;
    button.disabled = count === 0;
    button.textContent = count === 0 ? "请选择答案" : `提交答案（已选 ${count} 项）`;
    const hint = document.querySelector(".quiz-hint span");
    if (hint && count > 0) hint.textContent = "选好了就提交，提交后显示答案与解析";
  }

  function commitAnswer(q, keys) {
    const session = store.session;
    if (!session) return null;
    const selected = Array.from(new Set(keys))
      .filter((key) => q.options.some((option) => option.key === key))
      .sort((a, b) => keyIndex(a) - keyIndex(b));
    if (!selected.length) return null;
    const previous = store.progress[q.id] || null;
    const correct =
      selected.length === q.answer.length && selected.every((key, index) => key === q.answer[index]);
    const at = Date.now();
    const record = { selected, correct, at };

    session.answers[q.id] = record;
    session.updatedAt = at;
    store.progress[q.id] = record;
    store.stats.attempts += 1;
    if (correct) {
      store.stats.correct += 1;
      store.stats.streak += 1;
      store.stats.bestStreak = Math.max(store.stats.bestStreak, store.stats.streak);
    } else {
      store.stats.streak = 0;
    }
    store.recent.unshift({ id: q.id, selected, correct, at });
    store.recent = store.recent.slice(0, 12);
    saveStore();
    return { record, previousWrong: Boolean(previous && !previous.correct) };
  }

  function feedbackHTML(q, record, previousWrong) {
    const good = record.correct;
    const answer = answerText(q, q.answer);
    const selected = answerText(q, record.selected);
    const note = good && previousWrong ? "这道题已从错题本移出" : "";
    return `
      <div class="feedback ${good ? "good" : "bad"}" id="feedbackPanel">
        <div class="feedback-head">
          <span class="feedback-head-icon">${good ? ICONS.check : ICONS.close}</span>
          <strong>${good ? "答对了" : "答错了"}</strong>
        </div>
        <div class="answer-compare">
          ${
            good
              ? `<span>答案 <b class="ok">${esc(answer)}</b></span>`
              : `<span>你的答案 <b>${esc(selected)}</b></span><span>正确答案 <b class="ok">${esc(
                  answer,
                )}</b></span>`
          }
        </div>
        ${note ? `<div class="feedback-note">${ICONS.check}${note}</div>` : ""}
        <div class="analysis">
          <div class="analysis-label">解析</div>
          <p>${esc(q.analysis)}</p>
        </div>
      </div>`;
  }

  function revealAnswer(q, record, previousWrong) {
    const hint = document.querySelector(".quiz-hint");
    if (hint) hint.remove();
    const list = document.getElementById("optionList");
    if (list) {
      list.querySelectorAll("[data-option]").forEach((button) => {
        const key = button.dataset.option;
        const isAnswer = q.answer.includes(key);
        const isSelected = record.selected.includes(key);
        button.disabled = true;
        button.classList.remove("is-selected");
        button.classList.toggle("is-correct", isAnswer);
        button.classList.toggle("is-wrong", isSelected && !isAnswer);
        button.classList.toggle("is-dim", !isSelected && !isAnswer);
        const state = button.querySelector(".option-state");
        if (state) state.innerHTML = isAnswer ? ICONS.check : isSelected ? ICONS.close : "";
      });
    }
    const slot = document.getElementById("feedbackSlot");
    if (slot) slot.innerHTML = feedbackHTML(q, record, previousWrong);
    const session = store.session;
    const isLast = session && session.index >= session.ids.length - 1;
    const footer = document.getElementById("quizFooter");
    if (footer) footer.innerHTML = footerHTML(q, record, Boolean(isLast));
    const fill = document.getElementById("progressFill");
    if (fill && session) fill.style.width = `${((session.index + 1) / session.ids.length) * 100}%`;
    if (navigator.vibrate) navigator.vibrate(record.correct ? 12 : [18, 45, 18]);
    window.setTimeout(() => {
      const panel = document.getElementById("feedbackPanel");
      if (panel && panel.getBoundingClientRect().bottom > window.innerHeight - 10) {
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 70);
  }

  function submitMulti() {
    const session = store.session;
    if (!session) return;
    const q = BY_ID.get(session.ids[session.index]);
    if (!q || session.answers[q.id]) return;
    if (!multiDraft.size) {
      toast("请至少选择一项");
      return;
    }
    const result = commitAnswer(q, Array.from(multiDraft));
    if (result) revealAnswer(q, result.record, result.previousWrong);
  }

  function nextQuestion() {
    const session = store.session;
    if (!session) return;
    if (session.index >= session.ids.length - 1) {
      finishSession();
      return;
    }
    session.index += 1;
    session.updatedAt = Date.now();
    saveStore();
    multiDraft = new Set();
    render();
  }

  function finishSession() {
    const session = store.session;
    if (!session) return;
    const finishedAt = Date.now();
    store.lastResult = {
      mode: session.mode,
      domain: session.domain,
      ids: session.ids,
      answers: session.answers,
      startedAt: session.startedAt,
      finishedAt,
    };
    store.stats.plays += 1;
    store.session = null;
    saveStore();
    go("/result", true);
  }

  function leaveQuiz() {
    const session = store.session;
    const back = session && session.from ? session.from : "/home";
    go(back);
  }

  /* ------------------------------------------------------------------ */
  /* result                                                              */
  /* ------------------------------------------------------------------ */

  function resultStats(result) {
    let correct = 0;
    let wrong = 0;
    const wrongIds = [];
    result.ids.forEach((id) => {
      const record = result.answers[id];
      if (!record) return;
      if (record.correct) correct += 1;
      else {
        wrong += 1;
        wrongIds.push(id);
      }
    });
    return { correct, wrong, wrongIds, answered: correct + wrong };
  }

  function renderResult() {
    const result = store.lastResult;
    const stats = resultStats(result);
    const percent = pct(stats.correct, stats.answered);
    const title =
      percent === 100
        ? "这一轮，满堂彩。"
        : percent >= 80
          ? "这一轮，走得稳。"
          : percent >= 60
            ? "这一轮，再加把劲。"
            : "慢一点，也是在前进。";
    const sub =
      stats.wrong === 0
        ? "全部答对。错题本今天可以休息，下一轮继续。"
        : `答对 ${stats.correct} 题，答错 ${stats.wrong} 题。错题已经自动收好，稍后再走一遍。`;
    const wrongItems = stats.wrongIds
      .slice(0, 8)
      .map((id) => {
        const q = BY_ID.get(id);
        const position = result.ids.indexOf(id) + 1;
        return `<button class="result-wrong-item" type="button" data-action="review-one" data-id="${id}" style="width:100%;text-align:left;">
          <span class="idx">${position}</span>
          <p>${esc(q.stem)}</p>
          <b>${esc(answerText(q, q.answer))}</b>
        </button>`;
      })
      .join("");

    els.main.innerHTML = `
      <div class="result-wrap">
        <div class="result-eyebrow">本轮完成 · ${esc(modeLabel(result.mode))}</div>
        <h1 class="result-title">${title}</h1>
        <p class="result-sub">${sub}</p>

        <div class="result-ring" id="resultRing" style="--value:0">
          <div class="result-ring-inner">
            <b><span id="resultPercent">0</span><small>%</small></b>
            <span>本轮正确率</span>
          </div>
        </div>

        <div class="result-stats">
          <div class="result-stat"><b>${stats.correct}</b><span>答对</span></div>
          <div class="result-stat"><b>${stats.wrong}</b><span>答错</span></div>
          <div class="result-stat"><b>${stats.answered}</b><span>本轮题数</span></div>
        </div>

        <div class="result-actions">
          ${
            stats.wrong > 0
              ? `<button class="button button-primary button-block" type="button" data-action="retry-wrong">只练错题（${stats.wrong}）${ICONS.arrow}</button>`
              : ""
          }
          <button class="button ${stats.wrong > 0 ? "button-quiet" : "button-primary"} button-block" type="button" data-action="retry">再练一次</button>
          <button class="button button-quiet button-block" type="button" data-action="home">返回首页</button>
        </div>

        <div class="result-note">${ICONS.check} 成绩与错题已保存到本机</div>

        ${
          stats.wrong > 0
            ? `<section class="result-wrong">
                <h2>错题回顾 <span>${stats.wrong}</span></h2>
                <div class="result-wrong-list">${wrongItems}</div>
                ${stats.wrong > 8 ? `<p class="footer-note">仅展示前 8 道，全部错题可在错题本查看</p>` : ""}
              </section>`
            : ""
        }
      </div>
    `;

    animateResultRing(percent);
  }

  function animateResultRing(target) {
    const ring = document.getElementById("resultRing");
    const number = document.getElementById("resultPercent");
    if (!ring || !number) return;
    const duration = 700;
    const start = performance.now();
    function frame(now) {
      const progress = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = target * eased;
      ring.style.setProperty("--value", value.toFixed(1));
      number.textContent = String(Math.round(value));
      if (progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* wrong book                                                          */
  /* ------------------------------------------------------------------ */

  function renderWrong() {
    const items = wrongQuestions();
    const cards = items
      .map((q) => {
        const record = store.progress[q.id];
        return `
          <article class="wrong-card">
            <div class="wrong-card-top">
              <span class="tag tag-red">${typeLabel(q.type)}</span>
              <span class="tag">${esc(q.domain)}</span>
              <span class="tag tag-gold">${esc(q.difficulty)}</span>
            </div>
            <h3>${esc(q.stem)}</h3>
            <div class="wrong-answer-row">
              <span>你的答案 <b>${esc(answerText(q, record.selected))}</b></span>
              <span>正确答案 <b class="ok">${esc(answerText(q, q.answer))}</b></span>
            </div>
            <div class="wrong-card-foot">
              <button class="link-button" type="button" data-action="review-one" data-id="${q.id}">
                再做一次 ${ICONS.arrow}
              </button>
            </div>
          </article>`;
      })
      .join("");

    els.main.innerHTML = `
      <header class="page-head">
        <p class="kicker">错题本</p>
        <div class="head-line">
          <h1>把错的，走对。</h1>
          <span class="count-pill"><b>${items.length}</b> 道</span>
        </div>
        <p class="desc">答错的题会自动收在这里；同一道题答对后，会自动移出。</p>
      </header>

      ${
        items.length
          ? `<div class="wrong-toolbar">
              <p><b style="color:var(--red);font-family:Georgia,serif;font-size:15px;">${items.length}</b> 道待巩固<br><span style="color:var(--muted);font-size:10px;">连续重练，直到全部答对</span></p>
              <button class="button button-primary" type="button" data-action="start-wrong">全部重练</button>
            </div>
            <div class="wrong-list">${cards}</div>`
          : `<div class="empty">
              <div class="empty-illustration">${ICONS.check}</div>
              <h2>错题本是空的</h2>
              <p>现在还没有答错的题。去练习一轮，错题会自动出现在这里。</p>
              <button class="button button-primary" type="button" data-action="primary">去练习 ${ICONS.arrow}</button>
            </div>`
      }
    `;
  }

  /* ------------------------------------------------------------------ */
  /* report                                                              */
  /* ------------------------------------------------------------------ */

  function renderReport() {
    const answered = answeredCount();
    const mastered = QUESTIONS.filter((q) => {
      const record = store.progress[q.id];
      return record && record.correct;
    }).length;
    const overall = accuracy();
    const mastery = META.domains
      .map((domain) => {
        const info = domainStats(domain.name);
        const color = domainColor(domain.name);
        return `<div class="mastery-row" style="--accent:${color}">
          <h3>${esc(domain.name)}</h3>
          <span class="value"><b>${info.percent}</b>% · ${info.answered}/${info.total}</span>
          <div class="mastery-bar"><i style="width:${info.percent}%"></i></div>
        </div>`;
      })
      .join("");

    const recent = store.recent
      .map((entry) => {
        const q = BY_ID.get(entry.id);
        if (!q) return "";
        return `<button class="recent-row" type="button" data-action="review-one" data-id="${q.id}" style="width:100%;text-align:left;">
          <span class="recent-icon ${entry.correct ? "" : "bad"}">${
            entry.correct ? ICONS.check : ICONS.close
          }</span>
          <span class="recent-text"><p>${esc(q.stem)}</p><span>${esc(q.domain)} · ${relativeTime(
            entry.at,
          )}</span></span>
        </button>`;
      })
      .join("");

    const copy =
      overall >= 90
        ? "准确率很稳，继续保持这种节奏。"
        : overall >= 70
          ? "基础已经扎实，接下来重点看错题本。"
          : overall > 0
            ? "先把错题一道道走对，比刷更多新题更重要。"
            : "还没有开始。第一轮不用求快，读懂解析更要紧。";

    els.main.innerHTML = `
      <header class="page-head">
        <p class="kicker">学习报告</p>
        <div class="head-line">
          <h1>走过的路，都算数。</h1>
        </div>
        <p class="desc">数据保存在本机。这里记录你的作答、掌握度和最近练习。</p>
      </header>

      <section class="report-hero">
        <div class="score-ring" style="--value:${overall}">
          <div class="score-ring-inner"><b>${overall}<small>%</small></b><span>累计正确率</span></div>
        </div>
        <div class="report-copy">
          <h2>${answered === 0 ? "从第一题开始" : `已练 ${answered} / ${TOTAL} 题`}</h2>
          <p>${copy}</p>
          <div class="report-mini">
            <div><b>${store.stats.plays}</b><span>完成轮次</span></div>
            <div><b>${store.stats.bestStreak}</b><span>最佳连对</span></div>
            <div><b>${mastered}</b><span>当前答对</span></div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2>篇章掌握度</h2><span>按已练题目计算</span></div>
        <div class="mastery-list">${mastery}</div>
      </section>

      <section class="section">
        <div class="section-head"><h2>最近作答</h2><span>最近 ${store.recent.length} 次</span></div>
        ${
          recent
            ? `<div class="recent-list">${recent}</div>`
            : `<div class="empty" style="margin-top:0;padding:22px;"><p style="margin:0;color:var(--muted);font-size:12px;">还没有作答记录。</p></div>`
        }
      </section>

      <div class="report-danger">
        <p>清除后，练习进度、错题和报告都会<br>回到初始状态，且无法恢复。</p>
        <button class="button button-danger" type="button" data-action="clear-data" style="min-height:38px;font-size:12px;padding:0 13px;">清除记录</button>
      </div>
    `;
  }

  /* ------------------------------------------------------------------ */
  /* events                                                              */
  /* ------------------------------------------------------------------ */

  document.addEventListener("click", (event) => {
    const actionNode = event.target.closest("[data-action]");
    if (!actionNode) return;
    const action = actionNode.dataset.action;

    if (action === "primary") {
      const session = activeSession();
      if (session) {
        go("/quiz");
      } else {
        const nextIndex = firstUnansweredIndex();
        startSession({
          mode: "all",
          index: nextIndex >= 0 ? nextIndex : 0,
          from: currentPath(),
        });
      }
    } else if (action === "random") {
      beginNew({ mode: "random", from: currentPath() });
    } else if (action === "start-domain") {
      beginNew({
        mode: "domain",
        domain: actionNode.dataset.domain,
        from: currentPath(),
      });
    } else if (action === "start-wrong") {
      const ids = wrongQuestions().map((q) => q.id);
      if (!ids.length) {
        toast("错题本是空的");
        return;
      }
      beginNew({ mode: "wrong", ids, from: currentPath() });
    } else if (action === "review-one") {
      const id = Number(actionNode.dataset.id);
      if (!BY_ID.has(id)) return;
      beginNew({ mode: "single", ids: [id], from: currentPath() });
    } else if (action === "back") {
      leaveQuiz();
    } else if (action === "submit-multi") {
      submitMulti();
    } else if (action === "next") {
      nextQuestion();
    } else if (action === "retry") {
      const result = store.lastResult;
      if (!result) return;
      startSession({
        mode: "retry",
        ids: result.ids,
        domain: result.domain,
        from: "/result",
      });
    } else if (action === "retry-wrong") {
      const result = store.lastResult;
      if (!result) return;
      const wrongIds = resultStats(result).wrongIds;
      if (!wrongIds.length) {
        toast("这一轮没有错题");
        return;
      }
      startSession({ mode: "wrong", ids: wrongIds, from: "/result" });
    } else if (action === "home") {
      go("/home");
    } else if (action === "clear-data") {
      openModal({
        title: "清除全部记录？",
        body: "练习进度、错题本、成绩和最近作答都会删除，且无法恢复。",
        okText: "确认清除",
        danger: true,
        onOk: () => {
          store = defaultStore();
          saveStore();
          toast("学习记录已清除");
          render();
        },
      });
    }
  });

  els.topbarAction.addEventListener("click", () => {
    go("/report");
  });

  els.modalLayer.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-modal]")) {
      closeModal();
      return;
    }
    if (event.target.closest("#modalOk")) {
      const handler = modalHandler;
      closeModal();
      if (handler) handler();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.modalLayer.hidden) closeModal();
  });

  window.addEventListener("hashchange", render);

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  render();
})();
