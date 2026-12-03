import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const storage = new Map();
const calls = [];

global.wx = {
  getStorageSync: (key) => (storage.has(key) ? storage.get(key) : ""),
  setStorageSync: (key, value) => storage.set(key, value),
  setTabBarBadge: () => {},
  removeTabBarBadge: () => {},
  showToast: (options) => calls.push(["toast", options.title]),
  showModal: (options) => {
    calls.push(["modal", options.title]);
    if (options.success) options.success({ confirm: true, cancel: false });
  },
  navigateTo: (options) => calls.push(["navigateTo", options.url]),
  redirectTo: (options) => calls.push(["redirectTo", options.url]),
  switchTab: (options) => calls.push(["switchTab", options.url]),
  navigateBack: () => calls.push(["navigateBack"]),
  pageScrollTo: () => {},
  vibrateShort: () => {},
  getWindowInfo: () => ({ windowHeight: 800, windowWidth: 390 }),
  createSelectorQuery: () => {
    const query = {
      select: () => query,
      selectViewport: () => query,
      boundingClientRect: () => query,
      scrollOffset: () => query,
      exec: (callback) => callback([null, null]),
    };
    return query;
  },
};

let captured = null;
global.Page = (config) => {
  captured = config;
};

function loadPage(relative) {
  captured = null;
  const full = path.join(root, "miniprogram", relative);
  delete require.cache[require.resolve(full)];
  require(full);
  assert.ok(captured, `Page() not called for ${relative}`);
  const page = { ...captured, data: JSON.parse(JSON.stringify(captured.data || {})) };
  page.setData = function setData(patch, callback) {
    Object.assign(this.data, patch);
    if (callback) callback();
  };
  return page;
}

const store = require(path.join(root, "miniprogram", "utils", "store.js"));
store.clearAll();
assert.equal(store.QUESTIONS.length, 80);
assert.equal(store.META.domains.length, 4);

const index = loadPage("pages/index/index.js");
index.onShow();
assert.equal(index.data.domains.length, 4);
assert.equal(index.data.total, 80);
assert.equal(index.data.primaryLabel, "开始刷题");

store.startSession({ mode: "all" });
const quiz = loadPage("pages/quiz/quiz.js");
quiz.onLoad();
assert.equal(quiz.data.index, 0);
assert.equal(quiz.data.total, 80);
assert.equal(quiz.data.question.id, 1);
assert.equal(quiz.data.revealed, false);

const q1 = store.questionById(1);
const correctKey = q1.answer[0];
quiz.onOption({ currentTarget: { dataset: { key: correctKey } } });
assert.equal(quiz.data.revealed, true);
assert.equal(quiz.data.record.correct, true);
assert.equal(quiz.data.options.find((option) => option.key === correctKey).state, "✓");

quiz.onNext();
assert.equal(quiz.data.index, 1);
assert.equal(quiz.data.question.id, 2);

// 作答一道错题，然后进入错题本与报告页。
const q2 = store.questionById(2);
const wrongKey = q2.options.map((option) => option.key).find((key) => !q2.answer.includes(key));
quiz.onOption({ currentTarget: { dataset: { key: wrongKey } } });
assert.equal(quiz.data.record.correct, false);

const wrong = loadPage("pages/wrong/wrong.js");
wrong.onShow();
assert.ok(wrong.data.count >= 1);
assert.ok(wrong.data.items.some((item) => item.id === 2));

const report = loadPage("pages/report/report.js");
report.onShow();
assert.equal(report.data.domains.length, 4);
assert.ok(report.data.recent.length >= 2);

store.finishSession();
const result = loadPage("pages/result/result.js");
result.onLoad();
assert.equal(result.data.total, 2);
assert.equal(result.data.correct, 1);
assert.equal(result.data.wrong, 1);
assert.equal(result.data.percent, 50);
assert.equal(result.data.hasWrong, true);

console.log("mini program page tests passed");
