const store = require("../../utils/store");
const { relativeTime } = require("../../utils/format");

const DOMAIN_STYLE = {
  四渡赤水: "#A3322C",
  长征精神: "#B88945",
  机器人原理与编程: "#416878",
  机器人竞赛与安全: "#4F6B4A",
};

Page({
  data: {
    total: store.META.total,
    answered: 0,
    accuracy: 0,
    plays: 0,
    bestStreak: 0,
    mastered: 0,
    heading: "",
    copy: "",
    domains: [],
    recent: [],
    recentCount: 0,
  },

  onShow() {
    this.refresh();
    store.syncTabBadge();
  },

  refresh() {
    const state = store.load();
    const answered = store.answeredCount(state);
    const mastered = store.QUESTIONS.filter((question) => {
      const record = state.progress[question.id];
      return record && record.correct;
    }).length;
    const overall = store.accuracy(state);
    const copy =
      overall >= 90
        ? "准确率很稳，继续保持这种节奏。"
        : overall >= 70
          ? "基础已经扎实，接下来重点看错题本。"
          : overall > 0
            ? "先把错题一道道走对，比刷更多新题更重要。"
            : "还没有开始。第一轮不用求快，读懂解析更要紧。";

    const domains = store.META.domains.map((domain) => {
      const info = store.domainStats(domain.name, state);
      return {
        name: domain.name,
        percent: info.percent,
        answered: info.answered,
        total: info.total,
        color: DOMAIN_STYLE[domain.name] || "#A3322C",
      };
    });

    const recent = state.recent
      .map((entry) => {
        const question = store.questionById(entry.id);
        if (!question) return null;
        return {
          id: question.id,
          key: `${question.id}-${entry.at}`,
          stem: question.stem,
          domain: question.domain,
          correct: entry.correct,
          time: relativeTime(entry.at),
        };
      })
      .filter(Boolean);

    this.setData({
      answered,
      heading: answered === 0 ? "从第一题开始" : `已练 ${answered} / ${store.META.total} 题`,
      accuracy: overall,
      plays: state.stats.plays,
      bestStreak: state.stats.bestStreak,
      mastered,
      copy,
      domains,
      recent,
      recentCount: recent.length,
    });
  },

  onReview(event) {
    const id = Number(event.currentTarget.dataset.id);
    if (!store.questionById(id)) return;
    const session = store.activeSession();
    if (session && Object.keys(session.answers).length > 0) {
      wx.showModal({
        title: "切换练习？",
        content: "当前这一轮还没做完。已答过的题会保留，但这轮练习的位置会被新的练习替换。",
        confirmText: "开始新的",
        confirmColor: "#A3322C",
        success: (result) => {
          if (result.confirm) this.startSingle(id);
        },
      });
      return;
    }
    this.startSingle(id);
  },

  startSingle(id) {
    const session = store.startSession({
      mode: "single",
      ids: [id],
      from: "/pages/report/report",
    });
    if (session) wx.navigateTo({ url: "/pages/quiz/quiz" });
  },

  onClear() {
    wx.showModal({
      title: "清除全部记录？",
      content: "练习进度、错题本、成绩和最近作答都会删除，且无法恢复。",
      confirmText: "确认清除",
      confirmColor: "#A3322C",
      success: (result) => {
        if (!result.confirm) return;
        store.clearAll();
        this.refresh();
        store.syncTabBadge();
        wx.showToast({ title: "记录已清除", icon: "success" });
      },
    });
  },

  onGoPractice() {
    wx.switchTab({ url: "/pages/index/index" });
  },

  onShareAppMessage() {
    return {
      title: "赤水知行 · 学习报告",
      path: "/pages/index/index",
      imageUrl: "/assets/share-cover.png",
    };
  },
});
