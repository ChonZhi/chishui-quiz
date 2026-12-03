const store = require("../../utils/store");

Page({
  data: {
    items: [],
    count: 0,
  },

  onShow() {
    this.refresh();
    store.syncTabBadge();
  },

  refresh() {
    const state = store.load();
    const items = store.wrongQuestions(state).map((question) => {
      const record = state.progress[question.id];
      return {
        id: question.id,
        type: store.typeLabel(question.type),
        domain: question.domain,
        difficulty: question.difficulty,
        stem: question.stem,
        selectedText: store.answerText(question, record.selected),
        answerText: store.answerText(question, question.answer),
      };
    });
    this.setData({ items, count: items.length });
  },

  onPracticeAll() {
    if (!this.data.items.length) return;
    this.beginNew(this.data.items.map((item) => item.id));
  },

  onReview(event) {
    const id = Number(event.currentTarget.dataset.id);
    this.beginNew([id]);
  },

  beginNew(ids) {
    const session = store.activeSession();
    if (session && Object.keys(session.answers).length > 0) {
      wx.showModal({
        title: "切换练习？",
        content: "当前这一轮还没做完。已答过的题会保留，但这轮练习的位置会被新的练习替换。",
        confirmText: "开始新的",
        confirmColor: "#A3322C",
        success: (result) => {
          if (result.confirm) this.start(ids);
        },
      });
      return;
    }
    this.start(ids);
  },

  start(ids) {
    const single = ids.length === 1;
    const session = store.startSession({
      mode: single ? "single" : "wrong",
      ids,
      from: "/pages/wrong/wrong",
    });
    if (!session) {
      wx.showToast({ title: "暂时没有可练习的题目", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/quiz/quiz" });
  },

  onGoPractice() {
    wx.switchTab({ url: "/pages/index/index" });
  },

  onShareAppMessage() {
    return {
      title: "赤水知行 · 错题本",
      path: "/pages/index/index",
      imageUrl: "/assets/share-cover.png",
    };
  },
});
