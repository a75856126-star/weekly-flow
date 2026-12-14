/**
 * goals.js — Weekly Goals & Notes management for WEEKLY FLOW
 */
(function (global) {
  "use strict";

  const WeeklyFlow = (global.WeeklyFlow = global.WeeklyFlow || {});

  function validateGoal(input) {
    const errors = [];
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title) {
      errors.push("Please enter a goal title.");
    }

    const target = Number(input.target);
    if (!Number.isFinite(target) || target < 1 || target > 999) {
      errors.push("Target must be a number between 1 and 999.");
    }

    const progress = Number(input.progress);
    if (!Number.isFinite(progress) || progress < 0 || progress > 999) {
      errors.push("Progress must be 0 or greater.");
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  function addGoal(goalsList, input) {
    const check = validateGoal(input);
    if (!check.valid) {
      return { ok: false, errors: check.errors, goals: goalsList };
    }

    const target = Math.round(Number(input.target));
    const rawProgress = Math.min(Math.round(Number(input.progress)), target);
    const completed = Boolean(input.completed) || rawProgress >= target;

    const existingIds = new Set(goalsList.map((g) => g.id));
    let id = WeeklyFlow.Storage.generateId("goal");
    while (existingIds.has(id)) {
      id = WeeklyFlow.Storage.generateId("goal");
    }

    const goal = {
      id,
      title: input.title.trim(),
      description: typeof input.description === "string" ? input.description.trim() : "",
      target,
      progress: completed ? target : rawProgress,
      completed,
      createdAt: new Date().toISOString()
    };

    const nextGoals = [goal, ...goalsList];
    WeeklyFlow.Storage.saveGoals(nextGoals);
    return { ok: true, goal, goals: nextGoals };
  }

  function editGoal(goalsList, goalId, input) {
    const check = validateGoal(input);
    if (!check.valid) {
      return { ok: false, errors: check.errors, goals: goalsList };
    }

    const target = Math.round(Number(input.target));
    const rawProgress = Math.min(Math.round(Number(input.progress)), target);
    const completed = Boolean(input.completed) || rawProgress >= target;

    let updated = null;
    const nextGoals = goalsList.map((g) => {
      if (g.id !== goalId) return g;
      updated = {
        ...g,
        title: input.title.trim(),
        description: typeof input.description === "string" ? input.description.trim() : "",
        target,
        progress: completed ? target : rawProgress,
        completed
      };
      return updated;
    });

    if (!updated) {
      return { ok: false, errors: ["Goal not found."], goals: goalsList };
    }

    WeeklyFlow.Storage.saveGoals(nextGoals);
    return { ok: true, goal: updated, goals: nextGoals };
  }

  function stepGoalProgress(goalsList, goalId, delta) {
    let updated = null;
    const nextGoals = goalsList.map((g) => {
      if (g.id !== goalId) return g;
      const nextProgress = Math.max(0, Math.min(g.target, g.progress + delta));
      const completed = nextProgress >= g.target;
      updated = {
        ...g,
        progress: nextProgress,
        completed
      };
      return updated;
    });
    WeeklyFlow.Storage.saveGoals(nextGoals);
    return { goals: nextGoals, goal: updated };
  }

  function toggleGoalCompletion(goalsList, goalId) {
    let updated = null;
    const nextGoals = goalsList.map((g) => {
      if (g.id !== goalId) return g;
      const nextCompleted = !g.completed;
      updated = {
        ...g,
        completed: nextCompleted,
        progress: nextCompleted ? g.target : Math.min(g.progress, Math.max(0, g.target - 1))
      };
      return updated;
    });
    WeeklyFlow.Storage.saveGoals(nextGoals);
    return { goals: nextGoals, goal: updated };
  }

  function deleteGoal(goalsList, goalId) {
    const nextGoals = goalsList.filter((g) => g.id !== goalId);
    WeeklyFlow.Storage.saveGoals(nextGoals);
    return nextGoals;
  }

  function computeGoalStats(goalsList) {
    const total = goalsList.length;
    if (total === 0) {
      return { total: 0, completed: 0, overallPercent: 0 };
    }
    const completed = goalsList.filter((g) => g.completed).length;
    const ratioSum = goalsList.reduce((acc, g) => {
      const ratio = g.completed ? 1 : Math.min(1, g.progress / Math.max(1, g.target));
      return acc + ratio;
    }, 0);
    return {
      total,
      completed,
      overallPercent: Math.round((ratioSum / total) * 100)
    };
  }

  // Notes Management
  function validateNote(input) {
    const errors = [];
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const content = typeof input.content === "string" ? input.content.trim() : "";
    if (!title) {
      errors.push("Please enter a note title.");
    }
    if (!content) {
      errors.push("Please enter note content.");
    }
    return {
      valid: errors.length === 0,
      errors
    };
  }

  function addNote(notesList, input) {
    const check = validateNote(input);
    if (!check.valid) {
      return { ok: false, errors: check.errors, notes: notesList };
    }

    const existingIds = new Set(notesList.map((n) => n.id));
    let id = WeeklyFlow.Storage.generateId("note");
    while (existingIds.has(id)) {
      id = WeeklyFlow.Storage.generateId("note");
    }

    const color = WeeklyFlow.Storage.VALID_NOTE_COLORS.includes(input.color) ? input.color : "lavender";
    const note = {
      id,
      title: input.title.trim(),
      content: input.content.trim(),
      color,
      updatedAt: new Date().toISOString()
    };

    const nextNotes = [note, ...notesList];
    WeeklyFlow.Storage.saveNotes(nextNotes);
    return { ok: true, note, notes: nextNotes };
  }

  function editNote(notesList, noteId, input) {
    const check = validateNote(input);
    if (!check.valid) {
      return { ok: false, errors: check.errors, notes: notesList };
    }

    const color = WeeklyFlow.Storage.VALID_NOTE_COLORS.includes(input.color) ? input.color : "lavender";
    let updated = null;
    const nextNotes = notesList.map((n) => {
      if (n.id !== noteId) return n;
      updated = {
        ...n,
        title: input.title.trim(),
        content: input.content.trim(),
        color,
        updatedAt: new Date().toISOString()
      };
      return updated;
    });

    if (!updated) {
      return { ok: false, errors: ["Note not found."], notes: notesList };
    }

    WeeklyFlow.Storage.saveNotes(nextNotes);
    return { ok: true, note: updated, notes: nextNotes };
  }

  function deleteNote(notesList, noteId) {
    const nextNotes = notesList.filter((n) => n.id !== noteId);
    WeeklyFlow.Storage.saveNotes(nextNotes);
    return nextNotes;
  }

  function searchNotes(notesList, query) {
    const q = typeof query === "string" ? query.trim().toLowerCase() : "";
    if (!q) return notesList;
    return notesList.filter((n) => {
      return (
        (n.title || "").toLowerCase().includes(q) ||
        (n.content || "").toLowerCase().includes(q)
      );
    });
  }

  WeeklyFlow.Goals = {
    validateGoal,
    addGoal,
    editGoal,
    stepGoalProgress,
    toggleGoalCompletion,
    deleteGoal,
    computeGoalStats
  };

  WeeklyFlow.Notes = {
    validateNote,
    addNote,
    editNote,
    deleteNote,
    searchNotes
  };
})(window);
