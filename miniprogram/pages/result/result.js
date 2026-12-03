const store = require("../../utils/store");

Page({
  data: {
    percent: 0,
    correct: 0,
    wrong: 0,
    total: 0,
    title: "",
    sub: "",
    wrongItems: [],
    hasWrong: false,
  },

  onLoad() {
    const result = store.load().lastResult;
    if (!result) {
      wx.switchTab({ url: "/pages/index/index" });
      return;
    }
    let correct = 0;
    const wrongIds = [];
    result.ids.forEach((id) => {
      const record = result.answers[id];
      if (!record) return;
      if (record.correct) correct += 1;
      else wrongIds.push(id);
    });
    const total = correct + wrongIds.length;
    const percent = total ? Math.round((correct / total) * 100) : 0;
    const title =
      percent === 100
        ? "这一轮，满堂彩。"
        : percent >= 80
          ? "这一轮，走得稳。"
          : percent >= 60
            ? "这一轮，再加把劲。"
            : "慢一点，也是在前进。";
    const sub =
      wrongIds.length === 0
        ? "全部答对。错题本今天可以休息，下一轮继续。"
        : `答对 ${correct} 题，答错 ${wrongIds.length} 题。错题已经自动收好，稍后再走一遍。`;
    const wrongItems = wrongIds.slice(0, 8).map((id) => {
      const question = store.questionById(id);
      return {
        id,
        position: result.ids.indexOf(id) + 1,
        stem: question.stem,
        answer: store.answerText(question, question.answer),
      };
    });

    this.setData({
      percent,
      correct,
      wrong: wrongIds.length,
      total,
      title,
      sub,
      wrongItems,
      hasWrong: wrongIds.length > 0,
    });
  },

  onRetry() {
    const result = store.load().lastResult;
    if (!result) return;
    const session = store.startSession({
      mode: "retry",
      ids: result.ids,
      domain: result.domain,
      from: "/pages/result/result",
    });
    if (session) wx.redirectTo({ url: "/pages/quiz/quiz" });
  },

  onRetryWrong() {
    const result = store.load().lastResult;
    if (!result) return;
    const wrongIds = result.ids.filter((id) => {
      const record = result.answers[id];
      return record && !record.correct;
    });
    if (!wrongIds.length) {
      wx.showToast({ title: "这一轮没有错题", icon: "none" });
      return;
    }
    const session = store.startSession({
      mode: "wrong",
      ids: wrongIds,
      from: "/pages/result/result",
    });
    if (session) wx.redirectTo({ url: "/pages/quiz/quiz" });
  },

  onReview(event) {
    const id = Number(event.currentTarget.dataset.id);
    const question = store.questionById(id);
    if (!question) return;
    const session = store.startSession({
      mode: "single",
      ids: [id],
      from: "/pages/result/result",
    });
    if (session) wx.redirectTo({ url: "/pages/quiz/quiz" });
  },

  onHome() {
    wx.switchTab({ url: "/pages/index/index" });
  },

  onShareAppMessage() {
    return {
      title: "赤水知行 · 四渡赤水研学题库",
      path: "/pages/index/index",
      imageUrl: "/assets/share-cover.png",
    };
  },
});
