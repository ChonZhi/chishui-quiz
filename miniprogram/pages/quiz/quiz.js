const store = require("../../utils/store");

Page({
  data: {
    question: null,
    options: [],
    index: 0,
    total: 0,
    progress: 0,
    revealed: false,
    record: null,
    selected: [],
    canSubmit: false,
    submitLabel: "请选择答案",
    isLast: false,
    isJudge: false,
    isMultiple: false,
    showSubmit: false,
    showSingleNote: false,
    hintText: "",
    typeLabel: "",
    modeLabel: "",
    correctText: "",
    selectedText: "",
    feedbackNote: "",
  },

  onLoad() {
    this.loadQuestion();
  },

  loadQuestion() {
    const state = store.load();
    const session = state.session;
    if (!session) {
      wx.showToast({ title: "练习已结束", icon: "none" });
      setTimeout(() => wx.navigateBack(), 500);
      return;
    }
    if (session.index >= session.ids.length) {
      this.finish();
      return;
    }
    const question = store.questionById(session.ids[session.index]);
    if (!question) {
      this.finish();
      return;
    }
    const record = session.answers[question.id] || null;
    const selected = record ? record.selected : [];
    const isMultiple = question.type === "multiple";
    this.previousWrong = false;
    this.setData({
      question,
      options: this.buildOptions(question, record, selected),
      index: session.index,
      total: session.ids.length,
      progress: Math.round(((session.index + (record ? 1 : 0)) / session.ids.length) * 100),
      revealed: Boolean(record),
      record,
      selected,
      canSubmit: selected.length > 0,
      submitLabel:
        selected.length > 0 ? `提交答案（已选 ${selected.length} 项）` : "请选择答案",
      isLast: session.index >= session.ids.length - 1,
      isJudge: question.type === "judge",
      isMultiple,
      showSubmit: !record && isMultiple,
      showSingleNote: !record && !isMultiple,
      hintText: isMultiple ? "可多选，选好后点“提交答案”" : "点击选项后立即判题",
      typeLabel: store.typeLabel(question.type),
      modeLabel: session.domain || store.modeLabel(session.mode),
      correctText: store.answerText(question, question.answer),
      selectedText: record ? store.answerText(question, record.selected) : "",
      feedbackNote: "",
    });
  },

  buildOptions(question, record, selected) {
    return question.options.map((option) => {
      const isSelected = selected.indexOf(option.key) >= 0;
      const isAnswer = question.answer.indexOf(option.key) >= 0;
      let className = "";
      let state = "";
      if (record) {
        if (isAnswer) {
          className = "is-correct";
          state = "✓";
        } else if (isSelected) {
          className = "is-wrong";
          state = "✕";
        } else {
          className = "is-dim";
        }
      } else if (isSelected) {
        className = "is-selected";
      }
      return {
        key: option.key,
        text: option.text,
        className,
        state,
        letter: question.type === "judge" ? (option.key === "A" ? "✓" : "✕") : option.key,
      };
    });
  },

  onOption(event) {
    const key = event.currentTarget.dataset.key;
    const question = this.data.question;
    if (!question || this.data.revealed) return;

    if (question.type === "multiple") {
      const selected = this.data.selected.slice();
      const position = selected.indexOf(key);
      if (position >= 0) selected.splice(position, 1);
      else selected.push(key);
      selected.sort((a, b) => "ABCD".indexOf(a) - "ABCD".indexOf(b));
      this.setData({
        selected,
        options: this.buildOptions(question, null, selected),
        canSubmit: selected.length > 0,
        submitLabel:
          selected.length > 0 ? `提交答案（已选 ${selected.length} 项）` : "请选择答案",
      });
      return;
    }

    this.submit([key]);
  },

  onSubmit() {
    if (!this.data.selected.length) {
      wx.showToast({ title: "请至少选择一项", icon: "none" });
      return;
    }
    this.submit(this.data.selected);
  },

  submit(keys) {
    const question = this.data.question;
    if (!question || this.data.revealed) return;
    const result = store.commitAnswer(question, keys);
    if (!result) return;
    this.previousWrong = result.previousWrong;
    this.setData(
      {
        revealed: true,
        record: result.record,
        selected: result.record.selected,
        options: this.buildOptions(question, result.record, result.record.selected),
        progress: Math.round(((this.data.index + 1) / this.data.total) * 100),
        canSubmit: false,
        showSubmit: false,
        showSingleNote: false,
        selectedText: store.answerText(question, result.record.selected),
        feedbackNote:
          result.record.correct && result.previousWrong ? "这道题已从错题本移出" : "",
      },
      () => {
        this.scrollToFeedback();
      },
    );
    try {
      wx.vibrateShort({ type: result.record.correct ? "light" : "medium" });
    } catch (error) {
      // 部分设备不支持短震动。
    }
    store.syncTabBadge();
  },

  scrollToFeedback() {
    const query = wx.createSelectorQuery();
    query.select("#feedbackPanel").boundingClientRect();
    query.selectViewport().scrollOffset();
    query.exec((result) => {
      const rect = result[0];
      const scroll = result[1];
      if (!rect || !scroll) return;
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const limit = info.windowHeight - 30;
      if (rect.bottom > limit) {
        wx.pageScrollTo({
          scrollTop: scroll.scrollTop + (rect.bottom - limit),
          duration: 220,
        });
      }
    });
  },

  onNext() {
    const session = store.load().session;
    if (!session) {
      this.finish();
      return;
    }
    if (session.index >= session.ids.length - 1) {
      this.finish();
      return;
    }
    store.advanceSession();
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
    this.loadQuestion();
  },

  onBack() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: "/pages/index/index" }),
    });
  },

  finish() {
    store.finishSession();
    wx.redirectTo({ url: "/pages/result/result" });
  },

  onShareAppMessage() {
    return {
      title: "赤水知行 · 一起来刷题",
      path: "/pages/index/index",
      imageUrl: "/assets/share-cover.png",
    };
  },
});
