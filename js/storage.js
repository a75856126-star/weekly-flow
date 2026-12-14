/**
 * storage.js — Safe localStorage persistence, validation & recovery for WEEKLY FLOW
 */
(function (global) {
  "use strict";

  const WeeklyFlow = (global.WeeklyFlow = global.WeeklyFlow || {});

  const KEYS = {
    TASKS: "weeklyFlow_tasks",
    GOALS: "weeklyFlow_goals",
    NOTES: "weeklyFlow_notes",
    THEME: "weeklyFlow_theme",
    SETTINGS: "weeklyFlow_settings"
  };

  const VALID_CATEGORIES = ["Study", "Work", "Personal", "Health", "Exercise", "Meetings", "Other"];
  const VALID_PRIORITIES = ["High", "Medium", "Low"];
  const VALID_NOTE_COLORS = ["lavender", "pink", "cream", "mint"];

  const DEFAULT_SETTINGS = {
    calendarView: "weekly",
    inAppReminders: true
  };

  // In-memory fallback if localStorage is unavailable
  const memoryStore = {};
  let storageWarningShown = false;

  function isLocalStorageAvailable() {
    try {
      const testKey = "__weeklyFlow_storage_test__";
      global.localStorage.setItem(testKey, "1");
      global.localStorage.removeItem(testKey);
      return true;
    } catch (err) {
      return false;
    }
  }

  const hasLocalStorage = isLocalStorageAvailable();

  function readRaw(key) {
    try {
      if (hasLocalStorage) {
        return global.localStorage.getItem(key);
      }
      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
    } catch (err) {
      return null;
    }
  }

  function writeRaw(key, value) {
    try {
      if (hasLocalStorage) {
        global.localStorage.setItem(key, value);
      } else {
        memoryStore[key] = value;
      }
      return true;
    } catch (err) {
      memoryStore[key] = value;
      return false;
    }
  }

  function removeRaw(key) {
    try {
      if (hasLocalStorage) {
        global.localStorage.removeItem(key);
      }
      delete memoryStore[key];
      return true;
    } catch (err) {
      delete memoryStore[key];
      return false;
    }
  }

  function isValidDateString(str) {
    if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return false;
    }
    const parts = str.split("-").map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return (
      d.getFullYear() === parts[0] &&
      d.getMonth() === parts[1] - 1 &&
      d.getDate() === parts[2]
    );
  }

  function isValidTimeString(str) {
    if (str === "" || str === null || typeof str === "undefined") {
      return true;
    }
    return typeof str === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(str);
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function sanitizeTask(item, seenIds) {
    if (!item || typeof item !== "object") return null;

    const title = typeof item.title === "string" ? item.title.trim() : "";
    if (!title) return null;

    if (!isValidDateString(item.date)) return null;

    let startTime = isValidTimeString(item.startTime) ? item.startTime || "" : "";
    let endTime = isValidTimeString(item.endTime) ? item.endTime || "" : "";
    if (startTime && endTime && endTime <= startTime) {
      endTime = "";
    }

    const category = VALID_CATEGORIES.includes(item.category) ? item.category : "Other";
    const priority = VALID_PRIORITIES.includes(item.priority) ? item.priority : "Medium";

    let id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : generateId("task");
    while (seenIds.has(id)) {
      id = generateId("task");
    }
    seenIds.add(id);

    return {
      id,
      title: title.slice(0, 120),
      description: typeof item.description === "string" ? item.description.slice(0, 600) : "",
      date: item.date,
      startTime,
      endTime,
      category,
      priority,
      completed: Boolean(item.completed),
      createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString()
    };
  }

  function sanitizeGoal(item, seenIds) {
    if (!item || typeof item !== "object") return null;

    const title = typeof item.title === "string" ? item.title.trim() : "";
    if (!title) return null;

    const targetNum = Number(item.target);
    const target = Number.isFinite(targetNum) && targetNum >= 1 ? Math.min(Math.round(targetNum), 999) : 1;

    const progressNum = Number(item.progress);
    const progress = Number.isFinite(progressNum) && progressNum >= 0 ? Math.min(Math.round(progressNum), target) : 0;

    let id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : generateId("goal");
    while (seenIds.has(id)) {
      id = generateId("goal");
    }
    seenIds.add(id);

    const completed = Boolean(item.completed) || progress >= target;

    return {
      id,
      title: title.slice(0, 100),
      description: typeof item.description === "string" ? item.description.slice(0, 160) : "",
      target,
      progress: completed ? target : progress,
      completed,
      createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString()
    };
  }

  function sanitizeNote(item, seenIds) {
    if (!item || typeof item !== "object") return null;

    const title = typeof item.title === "string" ? item.title.trim() : "";
    const content = typeof item.content === "string" ? item.content.trim() : "";
    if (!title && !content) return null;

    let id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : generateId("note");
    while (seenIds.has(id)) {
      id = generateId("note");
    }
    seenIds.add(id);

    const color = VALID_NOTE_COLORS.includes(item.color) ? item.color : "lavender";

    return {
      id,
      title: (title || "Untitled Note").slice(0, 100),
      content: content.slice(0, 2000),
      color,
      updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : new Date().toISOString()
    };
  }

  function loadArray(key, sanitizer) {
    const raw = readRaw(key);
    if (!raw) return { items: [], recovered: false };
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return { items: [], recovered: true };
      }
      const seenIds = new Set();
      const items = [];
      let recovered = false;
      for (let i = 0; i < parsed.length; i += 1) {
        const clean = sanitizer(parsed[i], seenIds);
        if (clean) {
          items.push(clean);
        } else {
          recovered = true;
        }
      }
      return { items, recovered };
    } catch (err) {
      return { items: [], recovered: true };
    }
  }

  function loadTasks() {
    const result = loadArray(KEYS.TASKS, sanitizeTask);
    if (result.recovered) {
      saveTasks(result.items);
    }
    return result.items;
  }

  function saveTasks(tasks) {
    return writeRaw(KEYS.TASKS, JSON.stringify(Array.isArray(tasks) ? tasks : []));
  }

  function loadGoals() {
    const result = loadArray(KEYS.GOALS, sanitizeGoal);
    if (result.recovered) {
      saveGoals(result.items);
    }
    return result.items;
  }

  function saveGoals(goals) {
    return writeRaw(KEYS.GOALS, JSON.stringify(Array.isArray(goals) ? goals : []));
  }

  function loadNotes() {
    const result = loadArray(KEYS.NOTES, sanitizeNote);
    if (result.recovered) {
      saveNotes(result.items);
    }
    return result.items;
  }

  function saveNotes(notes) {
    return writeRaw(KEYS.NOTES, JSON.stringify(Array.isArray(notes) ? notes : []));
  }

  function loadTheme() {
    const raw = readRaw(KEYS.THEME);
    if (raw === "dark" || raw === "light") {
      return raw;
    }
    return "light";
  }

  function saveTheme(theme) {
    const safeTheme = theme === "dark" ? "dark" : "light";
    return writeRaw(KEYS.THEME, safeTheme);
  }

  function loadSettings() {
    const raw = readRaw(KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return { ...DEFAULT_SETTINGS };
      }
      return {
        calendarView: parsed.calendarView === "daily" ? "daily" : "weekly",
        inAppReminders: typeof parsed.inAppReminders === "boolean" ? parsed.inAppReminders : true
      };
    } catch (err) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(settings) {
    const clean = {
      calendarView: settings && settings.calendarView === "daily" ? "daily" : "weekly",
      inAppReminders: settings && typeof settings.inAppReminders === "boolean" ? settings.inAppReminders : true
    };
    return writeRaw(KEYS.SETTINGS, JSON.stringify(clean));
  }

  function clearAllData() {
    removeRaw(KEYS.TASKS);
    removeRaw(KEYS.GOALS);
    removeRaw(KEYS.NOTES);
    removeRaw(KEYS.THEME);
    removeRaw(KEYS.SETTINGS);
  }

  function getStorageStatus() {
    return {
      available: hasLocalStorage,
      warningShown: storageWarningShown,
      markWarningShown: function () {
        storageWarningShown = true;
      }
    };
  }

  WeeklyFlow.Storage = {
    KEYS,
    VALID_CATEGORIES,
    VALID_PRIORITIES,
    VALID_NOTE_COLORS,
    isValidDateString,
    isValidTimeString,
    generateId,
    loadTasks,
    saveTasks,
    loadGoals,
    saveGoals,
    loadNotes,
    saveNotes,
    loadTheme,
    saveTheme,
    loadSettings,
    saveSettings,
    clearAllData,
    getStorageStatus
  };
})(window);
