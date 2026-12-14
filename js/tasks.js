/**
 * tasks.js — Task management, validation, filtering, searching & statistics
 */
(function (global) {
  "use strict";

  const WeeklyFlow = (global.WeeklyFlow = global.WeeklyFlow || {});

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatDateYMD(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function parseLocalDate(ymd) {
    if (!WeeklyFlow.Storage.isValidDateString(ymd)) return null;
    const parts = ymd.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function getTodayYMD() {
    return formatDateYMD(new Date());
  }

  function addDaysYMD(ymd, deltaDays) {
    const d = parseLocalDate(ymd);
    if (!d) return getTodayYMD();
    d.setDate(d.getDate() + deltaDays);
    return formatDateYMD(d);
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }

  function formatTimeDisplay(hhmm) {
    if (!hhmm) return "";
    const mins = timeToMinutes(hhmm);
    if (mins === null) return "";
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${pad2(m)} ${period}`;
  }

  function formatTimeRange(startTime, endTime) {
    if (startTime && endTime) {
      return `${formatTimeDisplay(startTime)} – ${formatTimeDisplay(endTime)}`;
    }
    if (startTime) {
      return formatTimeDisplay(startTime);
    }
    if (endTime) {
      return `Until ${formatTimeDisplay(endTime)}`;
    }
    return "Anytime";
  }

  function formatReadableDate(ymd) {
    const d = parseLocalDate(ymd);
    if (!d) return ymd || "";
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function getDeadlineStatus(task, nowDate) {
    if (!task) return "upcoming";
    if (task.completed) return "completed";

    const now = nowDate || new Date();
    const todayStr = formatDateYMD(now);
    const tomorrowStr = addDaysYMD(todayStr, 1);

    if (task.date < todayStr) {
      return "overdue";
    }

    if (task.date === todayStr) {
      if (task.startTime) {
        const startMins = timeToMinutes(task.startTime);
        const nowMins = now.getHours() * 60 + now.getMinutes();
        if (startMins !== null && startMins >= nowMins && startMins - nowMins <= 120) {
          return "soon";
        }
      }
      return "today";
    }

    if (task.date === tomorrowStr) {
      return "soon";
    }

    return "upcoming";
  }

  function isTaskOverdue(task, nowDate) {
    return getDeadlineStatus(task, nowDate) === "overdue";
  }

  function validateTask(input) {
    const Storage = WeeklyFlow.Storage;
    const errors = [];

    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title) {
      errors.push("Please enter a task title.");
    } else if (title.length > 120) {
      errors.push("Task title must be 120 characters or fewer.");
    }

    const date = typeof input.date === "string" ? input.date.trim() : "";
    if (!date) {
      errors.push("Please select a valid date for the task.");
    } else if (!Storage.isValidDateString(date)) {
      errors.push("The selected date is invalid.");
    }

    const startTime = typeof input.startTime === "string" ? input.startTime.trim() : "";
    const endTime = typeof input.endTime === "string" ? input.endTime.trim() : "";

    if (startTime && !Storage.isValidTimeString(startTime)) {
      errors.push("Start time format is invalid.");
    }
    if (endTime && !Storage.isValidTimeString(endTime)) {
      errors.push("End time format is invalid.");
    }
    if (endTime && !startTime) {
      errors.push("Please provide a start time when setting an end time.");
    }
    if (startTime && endTime && endTime <= startTime) {
      errors.push("End time must be later than start time.");
    }

    const category = input.category;
    if (!Storage.VALID_CATEGORIES.includes(category)) {
      errors.push("Please choose a valid category.");
    }

    const priority = input.priority;
    if (!Storage.VALID_PRIORITIES.includes(priority)) {
      errors.push("Please choose a valid priority level.");
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  function sortTasksChronologically(tasks) {
    const priorityRank = { High: 0, Medium: 1, Low: 2 };
    return [...tasks].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const aTime = a.startTime || "99:99";
      const bTime = b.startTime || "99:99";
      if (aTime !== bTime) return aTime < bTime ? -1 : 1;
      const pDiff = (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
      if (pDiff !== 0) return pDiff;
      return (a.title || "").localeCompare(b.title || "");
    });
  }

  function addTask(tasksList, taskInput) {
    const check = validateTask(taskInput);
    if (!check.valid) {
      return { ok: false, errors: check.errors, tasks: tasksList };
    }

    const existingIds = new Set(tasksList.map((t) => t.id));
    let id = WeeklyFlow.Storage.generateId("task");
    while (existingIds.has(id)) {
      id = WeeklyFlow.Storage.generateId("task");
    }

    const newTask = {
      id,
      title: taskInput.title.trim(),
      description: typeof taskInput.description === "string" ? taskInput.description.trim() : "",
      date: taskInput.date.trim(),
      startTime: taskInput.startTime ? taskInput.startTime.trim() : "",
      endTime: taskInput.endTime ? taskInput.endTime.trim() : "",
      category: taskInput.category,
      priority: taskInput.priority,
      completed: Boolean(taskInput.completed),
      createdAt: new Date().toISOString()
    };

    const nextTasks = [...tasksList, newTask];
    WeeklyFlow.Storage.saveTasks(nextTasks);
    return { ok: true, task: newTask, tasks: nextTasks };
  }

  function editTask(tasksList, taskId, taskInput) {
    const check = validateTask(taskInput);
    if (!check.valid) {
      return { ok: false, errors: check.errors, tasks: tasksList };
    }

    let updatedTask = null;
    const nextTasks = tasksList.map((t) => {
      if (t.id !== taskId) return t;
      updatedTask = {
        ...t,
        title: taskInput.title.trim(),
        description: typeof taskInput.description === "string" ? taskInput.description.trim() : "",
        date: taskInput.date.trim(),
        startTime: taskInput.startTime ? taskInput.startTime.trim() : "",
        endTime: taskInput.endTime ? taskInput.endTime.trim() : "",
        category: taskInput.category,
        priority: taskInput.priority,
        completed: Boolean(taskInput.completed)
      };
      return updatedTask;
    });

    if (!updatedTask) {
      return { ok: false, errors: ["Task not found."], tasks: tasksList };
    }

    WeeklyFlow.Storage.saveTasks(nextTasks);
    return { ok: true, task: updatedTask, tasks: nextTasks };
  }

  function deleteTask(tasksList, taskId) {
    const nextTasks = tasksList.filter((t) => t.id !== taskId);
    WeeklyFlow.Storage.saveTasks(nextTasks);
    return nextTasks;
  }

  function toggleTaskCompletion(tasksList, taskId) {
    let toggledTask = null;
    const nextTasks = tasksList.map((t) => {
      if (t.id !== taskId) return t;
      toggledTask = { ...t, completed: !t.completed };
      return toggledTask;
    });
    WeeklyFlow.Storage.saveTasks(nextTasks);
    return { tasks: nextTasks, task: toggledTask };
  }

  function searchTasks(tasksList, query) {
    const q = typeof query === "string" ? query.trim().toLowerCase() : "";
    if (!q) return tasksList;
    return tasksList.filter((t) => {
      const titleMatch = (t.title || "").toLowerCase().includes(q);
      const descMatch = (t.description || "").toLowerCase().includes(q);
      const catMatch = (t.category || "").toLowerCase().includes(q);
      return titleMatch || descMatch || catMatch;
    });
  }

  function filterTasks(tasksList, options) {
    const opts = options || {};
    const filter = opts.filter || "all";
    const categoryFilter = opts.category || "all";
    const query = opts.query || "";

    let list = searchTasks(tasksList, query);

    if (categoryFilter && categoryFilter !== "all") {
      list = list.filter((t) => t.category === categoryFilter);
    }

    switch (filter) {
      case "completed":
        list = list.filter((t) => t.completed);
        break;
      case "pending":
        list = list.filter((t) => !t.completed);
        break;
      case "overdue":
        list = list.filter((t) => isTaskOverdue(t));
        break;
      case "high":
        list = list.filter((t) => t.priority === "High");
        break;
      case "Study":
      case "Work":
      case "Personal":
      case "Health":
      case "Exercise":
      case "Meetings":
      case "Other":
        list = list.filter((t) => t.category === filter);
        break;
      case "all":
      default:
        break;
    }

    return sortTasksChronologically(list);
  }

  function getWeekBounds(anchorDate) {
    const base = anchorDate ? new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate()) : new Date();
    const dayOfWeek = base.getDay(); // 0 = Sun, 1 = Mon...
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMonday);
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      days.push({
        dateObj: d,
        ymd: formatDateYMD(d),
        dayName: d.toLocaleDateString(undefined, { weekday: "long" }),
        shortName: d.toLocaleDateString(undefined, { weekday: "short" }),
        label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      });
    }
    return {
      startYMD: days[0].ymd,
      endYMD: days[6].ymd,
      days
    };
  }

  function computeDashboardStats(tasksList) {
    const total = tasksList.length;
    const completed = tasksList.filter((t) => t.completed).length;
    const pending = total - completed;
    const overdue = tasksList.filter((t) => isTaskOverdue(t)).length;

    const currentWeek = getWeekBounds(new Date());
    const weekTasks = tasksList.filter((t) => t.date >= currentWeek.startYMD && t.date <= currentWeek.endYMD);
    const weekCompleted = weekTasks.filter((t) => t.completed).length;
    const weeklyCompletionRate = weekTasks.length > 0
      ? Math.round((weekCompleted / weekTasks.length) * 100)
      : (total > 0 ? Math.round((completed / total) * 100) : 0);

    const overallCompletionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Daily completion breakdown for current week (Mon - Sun)
    const dailyStats = currentWeek.days.map((day) => {
      const dayTasks = tasksList.filter((t) => t.date === day.ymd);
      const dayDone = dayTasks.filter((t) => t.completed).length;
      return {
        ymd: day.ymd,
        shortName: day.shortName,
        dayName: day.dayName,
        total: dayTasks.length,
        completed: dayDone
      };
    });

    let mostProductiveDay = "—";
    let maxCompleted = 0;
    dailyStats.forEach((d) => {
      if (d.completed > maxCompleted) {
        maxCompleted = d.completed;
        mostProductiveDay = `${d.dayName} (${d.completed})`;
      }
    });

    return {
      total,
      completed,
      pending,
      overdue,
      weekTotal: weekTasks.length,
      weekCompleted,
      weeklyCompletionRate,
      overallCompletionRate,
      dailyStats,
      mostProductiveDay,
      maxCompleted
    };
  }

  WeeklyFlow.Tasks = {
    pad2,
    formatDateYMD,
    parseLocalDate,
    getTodayYMD,
    addDaysYMD,
    timeToMinutes,
    formatTimeDisplay,
    formatTimeRange,
    formatReadableDate,
    getDeadlineStatus,
    isTaskOverdue,
    validateTask,
    sortTasksChronologically,
    addTask,
    editTask,
    deleteTask,
    toggleTaskCompletion,
    searchTasks,
    filterTasks,
    getWeekBounds,
    computeDashboardStats
  };
})(window);
