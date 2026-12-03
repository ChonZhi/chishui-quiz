const DATA = require("../data/questions");

const QUESTIONS = DATA.questions;
const META = DATA.meta;
const BY_ID = {};
QUESTIONS.forEach((question) => {
  BY_ID[question.id] = question;
});
const STORAGE_KEY = "chishui_quiz_v1";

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

function load() {
  let saved = null;
  try {
    saved = wx.getStorageSync(STORAGE_KEY);
  } catch (error) {
    saved = null;
  }
  const base = defaultStore();
  if (!saved || typeof saved !== "object") return base;
  return {
    ...base,
    ...saved,
    progress: saved.progress && typeof saved.progress === "object" ? saved.progress : {},
    stats: { ...base.stats, ...(saved.stats || {}) },
    recent: Array.isArray(saved.recent) ? saved.recent.slice(0, 12) : [],
  };
}

function save(store) {
  try {
    wx.setStorageSync(STORAGE_KEY, store);
  } catch (error) {
    // 存储失败时不影响当前页面继续作答。
  }
}

function questionById(id) {
  return BY_ID[id] || null;
}

function activeSession(store) {
  const state = store || load();
  const session = state.session;
  if (!session || !Array.isArray(session.ids) || !session.ids.length) return null;
  if (session.index >= session.ids.length) return null;
  return session;
}

function answeredCount(store) {
  const state = store || load();
  return Object.keys(state.progress).filter((id) => BY_ID[id]).length;
}

function wrongQuestions(store) {
  const state = store || load();
  return QUESTIONS.filter((question) => {
    const record = state.progress[question.id];
    return record && !record.correct;
  }).sort((a, b) => {
    return (state.progress[b.id].at || 0) - (state.progress[a.id].at || 0);
  });
}

function accuracy(store) {
  const state = store || load();
  return state.stats.attempts > 0
    ? Math.round((state.stats.correct / state.stats.attempts) * 100)
    : 0;
}

function domainStats(domain, store) {
  const state = store || load();
  const items = QUESTIONS.filter((question) => question.domain === domain);
  let answered = 0;
  let correct = 0;
  items.forEach((question) => {
    const record = state.progress[question.id];
    if (record) {
      answered += 1;
      if (record.correct) correct += 1;
    }
  });
  return {
    total: items.length,
    answered,
    correct,
    percent: items.length ? Math.round((answered / items.length) * 100) : 0,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
  };
}

function firstUnansweredIndex(store) {
  const state = store || load();
  return QUESTIONS.findIndex((question) => !state.progress[question.id]);
}

function shuffle(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function startSession(options) {
  const store = load();
  const mode = options.mode;
  let ids = Array.isArray(options.ids) && options.ids.length ? options.ids.slice() : null;
  if (!ids) {
    if (mode === "all") ids = QUESTIONS.map((question) => question.id);
    else if (mode === "random") ids = shuffle(QUESTIONS.map((question) => question.id)).slice(0, 20);
    else if (mode === "domain" && options.domain) {
      ids = QUESTIONS.filter((question) => question.domain === options.domain).map(
        (question) => question.id,
      );
    } else if (mode === "wrong") {
      ids = wrongQuestions(store).map((question) => question.id);
    }
  }
  if (!ids || !ids.length) return null;
  const session = {
    mode,
    domain: options.domain || null,
    ids,
    index: clamp(options.index || 0, 0, ids.length - 1),
    answers: {},
    startedAt: Date.now(),
    updatedAt: Date.now(),
    from: options.from || "/pages/index/index",
  };
  store.session = session;
  save(store);
  return session;
}

function commitAnswer(question, keys) {
  const store = load();
  const session = store.session;
  if (!session) return null;
  const selected = Array.from(new Set(keys))
    .filter((key) => question.options.some((option) => option.key === key))
    .sort((a, b) => "ABCD".indexOf(a) - "ABCD".indexOf(b));
  if (!selected.length) return null;
  const previous = store.progress[question.id] || null;
  const correct =
    selected.length === question.answer.length &&
    selected.every((key, index) => key === question.answer[index]);
  const record = { selected, correct, at: Date.now() };

  session.answers[question.id] = record;
  session.updatedAt = Date.now();
  store.progress[question.id] = record;
  store.stats.attempts += 1;
  if (correct) {
    store.stats.correct += 1;
    store.stats.streak += 1;
    store.stats.bestStreak = Math.max(store.stats.bestStreak, store.stats.streak);
  } else {
    store.stats.streak = 0;
  }
  store.recent.unshift({ id: question.id, selected, correct, at: record.at });
  store.recent = store.recent.slice(0, 12);
  save(store);
  return { record, previousWrong: Boolean(previous && !previous.correct) };
}

function advanceSession() {
  const store = load();
  const session = store.session;
  if (!session) return false;
  if (session.index >= session.ids.length - 1) return false;
  session.index += 1;
  session.updatedAt = Date.now();
  save(store);
  return true;
}

function finishSession() {
  const store = load();
  const session = store.session;
  if (!session) return null;
  const result = {
    mode: session.mode,
    domain: session.domain,
    ids: session.ids,
    answers: session.answers,
    startedAt: session.startedAt,
    finishedAt: Date.now(),
  };
  store.lastResult = result;
  store.stats.plays += 1;
  store.session = null;
  save(store);
  return result;
}

function clearAll() {
  save(defaultStore());
}

function answerText(question, keys) {
  if (question.type === "judge") {
    return keys.map((key) => (key === "A" ? "正确" : "错误")).join("、");
  }
  return keys.join("、");
}

function typeLabel(type) {
  return { single: "单选题", multiple: "多选题", judge: "判断题" }[type] || "选择题";
}

function modeLabel(mode) {
  return (
    {
      all: "顺序练习",
      random: "随机 20 题",
      domain: "篇章练习",
      wrong: "错题重练",
      retry: "再练一次",
      single: "单题回顾",
    }[mode] || "练习"
  );
}

function syncTabBadge(store) {
  const count = wrongQuestions(store).length;
  try {
    if (count > 0) {
      wx.setTabBarBadge({ index: 1, text: count > 99 ? "99+" : String(count) });
    } else {
      wx.removeTabBarBadge({ index: 1 });
    }
  } catch (error) {
    // 非 tabBar 页面调用时会失败，忽略即可。
  }
}

module.exports = {
  META,
  QUESTIONS,
  load,
  save,
  questionById,
  activeSession,
  answeredCount,
  wrongQuestions,
  accuracy,
  domainStats,
  firstUnansweredIndex,
  startSession,
  commitAnswer,
  advanceSession,
  finishSession,
  clearAll,
  answerText,
  typeLabel,
  modeLabel,
  syncTabBadge,
};
