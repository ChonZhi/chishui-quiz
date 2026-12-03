const store = require("../../utils/store");

const DOMAIN_STYLE = {
  四渡赤水: { color: "#A3322C", tint: "#F5E2DC" },
  长征精神: { color: "#B88945", tint: "#F7ECD8" },
  机器人原理与编程: { color: "#416878", tint: "#E5EEF1" },
  机器人竞赛与安全: { color: "#4F6B4A", tint: "#EAF0E5" },
};

Page({
  data: {
    total: store.META.total,
    answered: 0,
    accuracy: 0,
    streak: 0,
    wrongCount: 0,
    primaryLabel: "开始刷题",
    domains: [],
  },

  onShow() {
    this.refresh();
    store.syncTabBadge();
  },

  refresh() {
    const state = store.load();
    const answered = store.answeredCount(state);
    const wrongCount = store.wrongQuestions(state).length;
    const session = store.activeSession(state);
    const nextIndex = store.firstUnansweredIndex(state);
    let primaryLabel = "开始刷题";
    if (session) primaryLabel = "继续刷题";
    else if (answered > 0 && nextIndex >= 0) primaryLabel = `继续第 ${nextIndex + 1} 题`;
    else if (answered >= store.META.total) primaryLabel = "再刷一遍";

    const domains = store.META.domains.map((domain, index) => {
      const info = store.domainStats(domain.name, state);
      const style = DOMAIN_STYLE[domain.name] || DOMAIN_STYLE["四渡赤水"];
      return {
        ...domain,
        no: String(index + 1).padStart(2, "0"),
        color: style.color,
        tint: style.tint,
        answered: info.answered,
        percent: info.percent,
      };
    });

    this.setData({
      answered,
      accuracy: store.accuracy(state),
      streak: state.stats.streak,
      wrongCount,
      primaryLabel,
      domains,
    });
  },

  onPrimary() {
    const state = store.load();
    if (store.activeSession(state)) {
      wx.navigateTo({ url: "/pages/quiz/quiz" });
      return;
    }
    const nextIndex = store.firstUnansweredIndex(state);
    this.start({ mode: "all", index: nextIndex >= 0 ? nextIndex : 0 });
  },

  onRandom() {
    this.beginNew({ mode: "random" });
  },

  onDomain(event) {
    this.beginNew({
      mode: "domain",
      domain: event.currentTarget.dataset.name,
    });
  },

  onWrongPractice() {
    const ids = store.wrongQuestions().map((question) => question.id);
    if (!ids.length) {
      wx.showToast({ title: "错题本是空的", icon: "none" });
      return;
    }
    this.beginNew({ mode: "wrong", ids });
  },

  beginNew(options) {
    const session = store.activeSession();
    if (session && Object.keys(session.answers).length > 0) {
      wx.showModal({
        title: "切换练习？",
        content: "当前这一轮还没做完。已答过的题会保留，但这轮练习的位置会被新的练习替换。",
        confirmText: "开始新的",
        confirmColor: "#A3322C",
        success: (result) => {
          if (result.confirm) this.start(options);
        },
      });
      return;
    }
    this.start(options);
  },

  start(options) {
    const session = store.startSession({
      ...options,
      from: "/pages/index/index",
    });
    if (!session) {
      wx.showToast({ title: "暂时没有可练习的题目", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/quiz/quiz" });
  },

  onShareAppMessage() {
    return {
      title: "赤水知行 · 四渡赤水研学题库",
      path: "/pages/index/index",
      imageUrl: "/assets/share-cover.png",
    };
  },
});
