(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.SRS = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * SuperMemo-2 (SM-2) Spaced Repetition Algorithm
   * Reference: P. A. Wozniak (1987), Application of a computer to improve the results
   * obtained in working with the SuperMemo method.
   *
   * Quality ratings:
   * 0 - Complete blackout (Again)
   * 1 - Incorrect response, remembered upon seeing answer (Again)
   * 2 - Incorrect response, seemed easy to recall (Hard/Again)
   * 3 - Correct response recalled with serious difficulty (Hard)
   * 4 - Correct response after hesitation (Good)
   * 5 - Perfect response (Easy)
   */
  const DAY_MS = 24 * 60 * 60 * 1000;

  function reviewCard(srsState, quality, nowDate = new Date()) {
    const q = Math.max(0, Math.min(5, Math.round(Number(quality))));
    const now = nowDate instanceof Date ? nowDate : new Date(nowDate);
    const state = Object.assign({
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      dueDate: now.toISOString(),
      lastReviewedAt: null,
      lapses: 0,
      totalReviews: 0,
      correctCount: 0,
      wrongCount: 0
    }, srsState || {});

    state.totalReviews += 1;
    state.lastReviewedAt = now.toISOString();

    if (q < 3) {
      // Failed recall -> reset repetition chain and increment lapse count
      state.repetitions = 0;
      state.intervalDays = 1;
      state.lapses += 1;
      state.wrongCount += 1;
    } else {
      state.correctCount += 1;
      if (state.repetitions === 0) {
        state.intervalDays = 1;
      } else if (state.repetitions === 1) {
        state.intervalDays = 6;
      } else {
        state.intervalDays = Math.round(state.intervalDays * state.easeFactor);
      }
      state.repetitions += 1;
    }

    // Update Ease Factor (minimum clamped at 1.3 per SM-2 spec)
    const nextEf = state.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    state.easeFactor = Math.max(1.3, Number(nextEf.toFixed(4)));

    // Easy bonus for q === 5 on initial learning
    if (q === 5 && state.repetitions === 1) {
      state.intervalDays = 4;
    }

    const dueTime = new Date(now.getTime() + state.intervalDays * DAY_MS);
    state.dueDate = dueTime.toISOString();

    return state;
  }

  function isDue(srsState, nowDate = new Date()) {
    if (!srsState || !srsState.dueDate) return true;
    const now = nowDate instanceof Date ? nowDate.getTime() : new Date(nowDate).getTime();
    return new Date(srsState.dueDate).getTime() <= now;
  }

  function getMasteryLevel(srsState) {
    if (!srsState || srsState.totalReviews === 0) return 'new';
    if (srsState.repetitions === 0 || srsState.intervalDays < 6) return 'learning';
    if (srsState.intervalDays < 21) return 'review';
    return 'mastered';
  }

  function computeStats(entries, nowDate = new Date()) {
    const list = Array.isArray(entries) ? entries : [];
    let dueCount = 0;
    let totalReviews = 0;
    let totalCorrect = 0;
    let totalWrong = 0;
    let needsReviewCount = 0;
    const mastery = { new: 0, learning: 0, review: 0, mastered: 0 };
    const byLanguage = {};
    const byTag = {};

    list.forEach((entry) => {
      const srs = entry.srs || {};
      if (isDue(srs, nowDate)) dueCount += 1;
      if (entry.reviewStatus === 'auto_needs_review') needsReviewCount += 1;

      const level = getMasteryLevel(srs);
      mastery[level] += 1;

      totalReviews += srs.totalReviews || 0;
      totalCorrect += srs.correctCount || 0;
      totalWrong += srs.wrongCount || 0;

      const lang = entry.language || 'unknown';
      if (!byLanguage[lang]) {
        byLanguage[lang] = { language: lang, total: 0, due: 0, reviews: 0, correct: 0, wrong: 0 };
      }
      byLanguage[lang].total += 1;
      if (isDue(srs, nowDate)) byLanguage[lang].due += 1;
      byLanguage[lang].reviews += srs.totalReviews || 0;
      byLanguage[lang].correct += srs.correctCount || 0;
      byLanguage[lang].wrong += srs.wrongCount || 0;

      (entry.tags || []).forEach((tag) => {
        if (!byTag[tag]) {
          byTag[tag] = { tag, total: 0, reviews: 0, wrong: 0, lapses: 0 };
        }
        byTag[tag].total += 1;
        byTag[tag].reviews += srs.totalReviews || 0;
        byTag[tag].wrong += srs.wrongCount || 0;
        byTag[tag].lapses += srs.lapses || 0;
      });
    });

    const accuracy = totalReviews > 0
      ? Math.round((totalCorrect / totalReviews) * 1000) / 10
      : 0;

    const hardestWords = list
      .filter((e) => e.srs && (e.srs.wrongCount > 0 || e.srs.lapses > 0))
      .sort((a, b) => {
        const scoreA = (a.srs.lapses * 3) + a.srs.wrongCount - (a.srs.correctCount * 0.25);
        const scoreB = (b.srs.lapses * 3) + b.srs.wrongCount - (b.srs.correctCount * 0.25);
        return scoreB - scoreA;
      })
      .slice(0, 10);

    return {
      totalWords: list.length,
      dueCount,
      needsReviewCount,
      totalReviews,
      totalCorrect,
      totalWrong,
      accuracy,
      mastery,
      byLanguage,
      byTag,
      hardestWords
    };
  }

  return {
    reviewCard,
    isDue,
    getMasteryLevel,
    computeStats
  };
}));
