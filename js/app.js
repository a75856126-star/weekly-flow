/**
 * app.js — Application state, initialization & event coordination for WEEKLY FLOW
 */
(function (global) {
  "use strict";

  const WeeklyFlow = (global.WeeklyFlow = global.WeeklyFlow || {});

  const state = {
    activeSection: "dashboard",
    tasks: [],
    goals: [],
    notes: [],
    theme: "light",
    settings: {
      calendarView: "weekly",
      inAppReminders: true
    },
    calendarView: "weekly",
    weekAnchorYMD: "",
    dailyDateYMD: "",
    searchQuery: "",
    taskFilter: "all",
    taskCategoryFilter: "all",
    notesSearchQuery: "",
    selectedTaskId: null,
    pendingConfirmCallback: null
  };

  function renderAll() {
    const UI = WeeklyFlow.UI;
    const Calendar = WeeklyFlow.Calendar;

    UI.updateHeaderGreeting();
    UI.updateNavigation(state.activeSection);
    UI.renderCalendarViewMode(state.calendarView);
    UI.renderDashboard(state);
    Calendar.renderCalendar(state);
    Calendar.renderDailySchedule(state);
    UI.renderAllTasksSection(state);
    UI.renderGoalsSection(state);
    UI.renderNotesSection(state);
    UI.syncSettingsUI(state);
  }

  function navigateTo(sectionName) {
    const valid = ["dashboard", "week", "tasks", "goals", "notes", "settings"];
    if (!valid.includes(sectionName)) return;
    state.activeSection = sectionName;
    WeeklyFlow.UI.updateNavigation(sectionName);
    WeeklyFlow.UI.setMobileSidebarOpen(false);

    if (sectionName === "week") {
      WeeklyFlow.Calendar.renderCalendar(state);
      WeeklyFlow.Calendar.renderDailySchedule(state);
    } else if (sectionName === "dashboard") {
      WeeklyFlow.UI.renderDashboard(state);
    }
  }

  function showFormError(bannerId, messages) {
    const el = document.getElementById(bannerId);
    if (!el) return;
    if (!messages || !messages.length) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = messages.join(" ");
  }

  function openTaskModalForCreate(prefillDate, prefillStartTime) {
    const form = document.getElementById("taskForm");
    if (!form) return;
    form.reset();
    showFormError("taskFormError", []);

    document.getElementById("taskIdInput").value = "";
    document.getElementById("taskModalTitle").textContent = "Add New Task";
    document.getElementById("saveTaskBtn").textContent = "Save Task";
    document.getElementById("taskDateInput").value = prefillDate || WeeklyFlow.Tasks.getTodayYMD();

    if (prefillStartTime) {
      document.getElementById("taskStartTimeInput").value = prefillStartTime;
      const startMins = WeeklyFlow.Tasks.timeToMinutes(prefillStartTime);
      if (startMins !== null) {
        const endMins = Math.min(23 * 60 + 59, startMins + 60);
        const hh = WeeklyFlow.Tasks.pad2(Math.floor(endMins / 60));
        const mm = WeeklyFlow.Tasks.pad2(endMins % 60);
        document.getElementById("taskEndTimeInput").value = `${hh}:${mm}`;
      }
    }

    document.getElementById("taskCategoryInput").value = "Study";
    document.getElementById("taskPriorityInput").value = "Medium";
    document.getElementById("taskCompletedInput").checked = false;

    WeeklyFlow.UI.openModal("taskModal");
  }

  function openTaskModalForEdit(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    showFormError("taskFormError", []);
    document.getElementById("taskIdInput").value = task.id;
    document.getElementById("taskModalTitle").textContent = "Edit Task";
    document.getElementById("saveTaskBtn").textContent = "Update Task";
    document.getElementById("taskTitleInput").value = task.title;
    document.getElementById("taskDescInput").value = task.description || "";
    document.getElementById("taskDateInput").value = task.date;
    document.getElementById("taskStartTimeInput").value = task.startTime || "";
    document.getElementById("taskEndTimeInput").value = task.endTime || "";
    document.getElementById("taskCategoryInput").value = task.category;
    document.getElementById("taskPriorityInput").value = task.priority;
    document.getElementById("taskCompletedInput").checked = Boolean(task.completed);

    WeeklyFlow.UI.openModal("taskModal");
  }

  function openTaskDetailModal(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    state.selectedTaskId = task.id;
    const Tasks = WeeklyFlow.Tasks;

    const badgesEl = document.getElementById("detailTaskBadges");
    const titleEl = document.getElementById("detailTaskTitle");
    const metaEl = document.getElementById("detailTaskMeta");
    const descEl = document.getElementById("detailTaskDescription");
    const toggleBtn = document.getElementById("detailToggleCompleteBtn");

    const catSlug = String(task.category || "Other").toLowerCase();
    const prioSlug = String(task.priority || "Medium").toLowerCase();
    const status = Tasks.getDeadlineStatus(task);

    if (badgesEl) {
      badgesEl.innerHTML = `
        <span class="pill-badge cat-${catSlug}">${task.category}</span>
        <span class="priority-badge priority-${prioSlug}">${task.priority} Priority</span>
        <span class="pill-badge ${task.completed ? "cat-health" : "pill-badge--accent"}">${
          task.completed ? "✓ Completed" : status === "overdue" ? "Overdue" : "Pending"
        }</span>
      `;
    }

    if (titleEl) titleEl.textContent = task.title;
    if (metaEl) {
      metaEl.innerHTML = `
        <div><strong>Date:</strong> ${Tasks.formatReadableDate(task.date)}</div>
        <div><strong>Time:</strong> ${Tasks.formatTimeRange(task.startTime, task.endTime)}</div>
      `;
    }
    if (descEl) {
      descEl.textContent = task.description ? task.description : "No description provided.";
    }
    if (toggleBtn) {
      toggleBtn.textContent = task.completed ? "Mark Pending" : "Mark Completed";
    }

    WeeklyFlow.UI.openModal("taskDetailModal");
  }

  function openGoalModal(goalId) {
    const form = document.getElementById("goalForm");
    if (!form) return;
    form.reset();
    showFormError("goalFormError", []);

    if (goalId) {
      const goal = state.goals.find((g) => g.id === goalId);
      if (!goal) return;
      document.getElementById("goalIdInput").value = goal.id;
      document.getElementById("goalModalTitle").textContent = "Edit Weekly Goal";
      document.getElementById("goalTitleInput").value = goal.title;
      document.getElementById("goalDescInput").value = goal.description || "";
      document.getElementById("goalTargetInput").value = goal.target;
      document.getElementById("goalProgressInput").value = goal.progress;
      document.getElementById("goalCompletedInput").checked = Boolean(goal.completed);
    } else {
      document.getElementById("goalIdInput").value = "";
      document.getElementById("goalModalTitle").textContent = "Add Weekly Goal";
      document.getElementById("goalTargetInput").value = 5;
      document.getElementById("goalProgressInput").value = 0;
      document.getElementById("goalCompletedInput").checked = false;
    }

    WeeklyFlow.UI.openModal("goalModal");
  }

  function openNoteModal(noteId) {
    const form = document.getElementById("noteForm");
    if (!form) return;
    form.reset();
    showFormError("noteFormError", []);

    if (noteId) {
      const note = state.notes.find((n) => n.id === noteId);
      if (!note) return;
      document.getElementById("noteIdInput").value = note.id;
      document.getElementById("noteModalTitle").textContent = "Edit Note";
      document.getElementById("noteTitleInput").value = note.title;
      document.getElementById("noteContentInput").value = note.content;
      document.getElementById("noteColorInput").value = note.color || "lavender";
    } else {
      document.getElementById("noteIdInput").value = "";
      document.getElementById("noteModalTitle").textContent = "Add Note";
      document.getElementById("noteColorInput").value = "lavender";
    }

    WeeklyFlow.UI.openModal("noteModal");
  }

  function requestConfirmation(title, message, onConfirm) {
    document.getElementById("confirmModalTitle").textContent = title;
    document.getElementById("confirmModalMessage").textContent = message;
    state.pendingConfirmCallback = onConfirm;
    WeeklyFlow.UI.openModal("confirmModal");
  }

  function handleDeleteTaskRequest(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    requestConfirmation(
      "Delete Task",
      `Are you sure you want to delete "${task.title}"?`,
      function () {
        state.tasks = WeeklyFlow.Tasks.deleteTask(state.tasks, taskId);
        WeeklyFlow.UI.closeModal("taskDetailModal");
        renderAll();
        WeeklyFlow.UI.showToast("Task deleted.", "success");
      }
    );
  }

  function loadSampleData() {
    const Tasks = WeeklyFlow.Tasks;
    const today = Tasks.getTodayYMD();
    const yesterday = Tasks.addDaysYMD(today, -1);
    const tomorrow = Tasks.addDaysYMD(today, 1);
    const plus2 = Tasks.addDaysYMD(today, 2);
    const plus3 = Tasks.addDaysYMD(today, 3);

    const sampleTasks = [
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Submit Weekly Project Outline",
        description: "Finalize milestones and deliverables before review.",
        date: yesterday,
        startTime: "16:00",
        endTime: "17:00",
        category: "Work",
        priority: "High",
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Morning Focus: Data Structures Review",
        description: "Review trees, graphs, and practice 3 medium exercises.",
        date: today,
        startTime: "09:00",
        endTime: "10:30",
        category: "Study",
        priority: "High",
        completed: true,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Team Weekly Standup",
        description: "Share sprint updates and blockers with product team.",
        date: today,
        startTime: "10:00",
        endTime: "11:00",
        category: "Meetings",
        priority: "Medium",
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Evening 5K Run & Stretching",
        description: "Keep steady pace and 10 min cool down.",
        date: today,
        startTime: "18:00",
        endTime: "19:00",
        category: "Exercise",
        priority: "Medium",
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Prepare Reading Notes — Chapter 4",
        description: "Summarize key takeaways and questions for seminar.",
        date: tomorrow,
        startTime: "14:00",
        endTime: "15:30",
        category: "Study",
        priority: "High",
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Grocery & Meal Prep Planning",
        description: "Restock fresh vegetables, oats, and tea.",
        date: plus2,
        startTime: "17:30",
        endTime: "18:30",
        category: "Personal",
        priority: "Low",
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("task"),
        title: "Annual Wellness Checkup",
        description: "Bring previous lab report.",
        date: plus3,
        startTime: "11:00",
        endTime: "12:00",
        category: "Health",
        priority: "Medium",
        completed: false,
        createdAt: new Date().toISOString()
      }
    ];

    const sampleGoals = [
      {
        id: WeeklyFlow.Storage.generateId("goal"),
        title: "Complete five study sessions",
        description: "45 minutes uninterrupted deep focus each",
        target: 5,
        progress: 3,
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("goal"),
        title: "Exercise three times",
        description: "Run, yoga, or strength training",
        target: 3,
        progress: 1,
        completed: false,
        createdAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("goal"),
        title: "Read two chapters",
        description: "Systems Design & Clean Architecture",
        target: 2,
        progress: 2,
        completed: true,
        createdAt: new Date().toISOString()
      }
    ];

    const sampleNotes = [
      {
        id: WeeklyFlow.Storage.generateId("note"),
        title: "Weekly Focus Priorities",
        content: "1. Keep mornings free for deep study.\n2. Batch emails after 4 PM.\n3. Take screen breaks every 50 minutes.",
        color: "lavender",
        updatedAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("note"),
        title: "Book Recommendations",
        content: "- Make Time (Jake Knapp)\n- Atomic Habits (James Clear)\n- Deep Work (Cal Newport)",
        color: "cream",
        updatedAt: new Date().toISOString()
      },
      {
        id: WeeklyFlow.Storage.generateId("note"),
        title: "Healthy Routine Checklist",
        content: "Hydrate 2L water daily, 20-min afternoon walk, and wind down 30 minutes before sleep.",
        color: "mint",
        updatedAt: new Date().toISOString()
      }
    ];

    state.tasks = sampleTasks;
    state.goals = sampleGoals;
    state.notes = sampleNotes;
    WeeklyFlow.Storage.saveTasks(state.tasks);
    WeeklyFlow.Storage.saveGoals(state.goals);
    WeeklyFlow.Storage.saveNotes(state.notes);

    renderAll();
    WeeklyFlow.UI.showToast("Sample week data loaded!", "success");
  }

  function exportDataAsJSON() {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        app: "WEEKLY FLOW",
        tasks: state.tasks,
        goals: state.goals,
        notes: state.notes,
        theme: state.theme,
        settings: state.settings
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `weekly-flow-backup-${WeeklyFlow.Tasks.getTodayYMD()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      WeeklyFlow.UI.showToast("Backup downloaded as JSON.", "success");
    } catch (err) {
      WeeklyFlow.UI.showToast("Unable to export backup in this browser.", "error");
    }
  }

  function bindEvents() {
    const UI = WeeklyFlow.UI;
    const Tasks = WeeklyFlow.Tasks;
    const Calendar = WeeklyFlow.Calendar;
    const Goals = WeeklyFlow.Goals;
    const Notes = WeeklyFlow.Notes;

    // Sidebar & Mobile navigation (single delegated listener on document)
    document.addEventListener("click", function (e) {
      const target = e.target;

      // Navigation items
      const navBtn = target.closest("[data-section]");
      if (navBtn) {
        navigateTo(navBtn.dataset.section);
        return;
      }

      // Jump section buttons
      const jumpBtn = target.closest("[data-jump-section]");
      if (jumpBtn) {
        navigateTo(jumpBtn.dataset.jumpSection);
        return;
      }

      // Quick filter from reminders banner
      const quickFilterBtn = target.closest("[data-quick-filter]");
      if (quickFilterBtn) {
        state.taskFilter = quickFilterBtn.dataset.quickFilter;
        navigateTo("tasks");
        UI.renderAllTasksSection(state);
        return;
      }

      // Close modal buttons
      const closeModalBtn = target.closest("[data-close-modal]");
      if (closeModalBtn) {
        UI.closeModal(closeModalBtn.dataset.closeModal);
        return;
      }

      // Backdrop click closes modal
      if (target.classList.contains("modal-overlay")) {
        UI.closeModal(target.id);
        return;
      }

      // Add task on specific day column
      const addDayBtn = target.closest("[data-add-date]");
      if (addDayBtn) {
        openTaskModalForCreate(addDayBtn.dataset.addDate, "");
        return;
      }

      // Daily schedule empty hour slot click
      const slotEl = target.closest("[data-slot-hour]");
      if (slotEl) {
        openTaskModalForCreate(slotEl.dataset.slotDate, slotEl.dataset.slotHour);
        return;
      }

      // Toggle task checkbox (prevent opening detail modal)
      const toggleCheckbox = target.closest("[data-toggle-task-id]");
      if (toggleCheckbox) {
        e.stopPropagation();
        const res = Tasks.toggleTaskCompletion(state.tasks, toggleCheckbox.dataset.toggleTaskId);
        state.tasks = res.tasks;
        renderAll();
        if (res.task) {
          UI.showToast(
            res.task.completed ? `"${res.task.title}" completed!` : `"${res.task.title}" marked pending.`,
            "success"
          );
        }
        return;
      }

      // Edit task button
      const editTaskBtn = target.closest("[data-edit-task-id]");
      if (editTaskBtn) {
        e.stopPropagation();
        openTaskModalForEdit(editTaskBtn.dataset.editTaskId);
        return;
      }

      // Delete task button
      const deleteTaskBtn = target.closest("[data-delete-task-id]");
      if (deleteTaskBtn) {
        e.stopPropagation();
        handleDeleteTaskRequest(deleteTaskBtn.dataset.deleteTaskId);
        return;
      }

      // Open task details on card click
      const taskCard = target.closest("[data-task-id]");
      if (taskCard) {
        openTaskDetailModal(taskCard.dataset.taskId);
        return;
      }

      // Goals interactions
      const stepGoalBtn = target.closest("[data-step-goal-id]");
      if (stepGoalBtn) {
        const delta = Number(stepGoalBtn.dataset.stepDelta || 0);
        const res = Goals.stepGoalProgress(state.goals, stepGoalBtn.dataset.stepGoalId, delta);
        state.goals = res.goals;
        renderAll();
        return;
      }

      const toggleGoalBtn = target.closest("[data-toggle-goal-id]");
      if (toggleGoalBtn) {
        const res = Goals.toggleGoalCompletion(state.goals, toggleGoalBtn.dataset.toggleGoalId);
        state.goals = res.goals;
        renderAll();
        return;
      }

      const editGoalBtn = target.closest("[data-edit-goal-id]");
      if (editGoalBtn) {
        openGoalModal(editGoalBtn.dataset.editGoalId);
        return;
      }

      const deleteGoalBtn = target.closest("[data-delete-goal-id]");
      if (deleteGoalBtn) {
        const goalId = deleteGoalBtn.dataset.deleteGoalId;
        const goal = state.goals.find((g) => g.id === goalId);
        requestConfirmation(
          "Delete Weekly Goal",
          `Delete goal "${goal ? goal.title : "this goal"}"?`,
          function () {
            state.goals = Goals.deleteGoal(state.goals, goalId);
            renderAll();
            UI.showToast("Goal deleted.", "success");
          }
        );
        return;
      }

      // Notes interactions
      const editNoteBtn = target.closest("[data-edit-note-id]");
      if (editNoteBtn) {
        openNoteModal(editNoteBtn.dataset.editNoteId);
        return;
      }

      const deleteNoteBtn = target.closest("[data-delete-note-id]");
      if (deleteNoteBtn) {
        const noteId = deleteNoteBtn.dataset.deleteNoteId;
        const note = state.notes.find((n) => n.id === noteId);
        requestConfirmation(
          "Delete Note",
          `Delete note "${note ? note.title : "this note"}"?`,
          function () {
            state.notes = Notes.deleteNote(state.notes, noteId);
            renderAll();
            UI.showToast("Note deleted.", "success");
          }
        );
        return;
      }

      // Dynamic empty-state CTA buttons
      if (target.id === "bannerAddTaskBtn" || target.id === "emptyAddTaskBtn") {
        openTaskModalForCreate(Tasks.getTodayYMD(), "");
        return;
      }
      if (target.id === "emptyClearFiltersBtn") {
        clearTaskFilters();
        return;
      }
      if (target.id === "emptyAddGoalBtn") {
        openGoalModal(null);
        return;
      }
      if (target.id === "emptyAddNoteBtn") {
        openNoteModal(null);
        return;
      }
    });

    // Keyboard activation for clickable task cards & Escape to close modals
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (UI.closeTopModal()) {
          return;
        }
        UI.setMobileSidebarOpen(false);
        return;
      }

      if (e.key === "Enter" || e.key === " ") {
        const card = e.target.closest("[data-task-id]");
        if (card && e.target === card) {
          e.preventDefault();
          openTaskDetailModal(card.dataset.taskId);
        }
      }
    });

    // Mobile sidebar drawer controls
    document.getElementById("sidebarToggleBtn")?.addEventListener("click", function () {
      const sidebar = document.getElementById("sidebar");
      const isOpen = sidebar ? sidebar.classList.contains("open") : false;
      UI.setMobileSidebarOpen(!isOpen);
    });
    document.getElementById("sidebarCloseBtn")?.addEventListener("click", () => UI.setMobileSidebarOpen(false));
    document.getElementById("sidebarBackdrop")?.addEventListener("click", () => UI.setMobileSidebarOpen(false));

    // Header buttons & search
    document.getElementById("headerAddTaskBtn")?.addEventListener("click", () => openTaskModalForCreate(Tasks.getTodayYMD(), ""));
    document.getElementById("weekAddTaskBtn")?.addEventListener("click", () => openTaskModalForCreate(Tasks.getTodayYMD(), ""));
    document.getElementById("tasksAddTaskBtn")?.addEventListener("click", () => openTaskModalForCreate(Tasks.getTodayYMD(), ""));
    document.getElementById("addTodayTaskBtn")?.addEventListener("click", () => openTaskModalForCreate(Tasks.getTodayYMD(), ""));
    document.getElementById("headerSettingsBtn")?.addEventListener("click", () => navigateTo("settings"));
    document.getElementById("dashboardViewWeekBtn")?.addEventListener("click", () => navigateTo("week"));

    const globalSearch = document.getElementById("globalSearchInput");
    const tasksSearch = document.getElementById("tasksSearchInput");
    const globalClear = document.getElementById("globalSearchClear");

    function syncSearchInputs(val, source) {
      state.searchQuery = val;
      if (globalSearch && source !== globalSearch) globalSearch.value = val;
      if (tasksSearch && source !== tasksSearch) tasksSearch.value = val;
      if (globalClear) globalClear.classList.toggle("hidden", val.trim() === "");
      UI.renderAllTasksSection(state);
    }

    globalSearch?.addEventListener("input", function (e) {
      const val = e.target.value;
      syncSearchInputs(val, globalSearch);
      if (val.trim() !== "" && state.activeSection !== "tasks") {
        navigateTo("tasks");
      }
    });

    globalClear?.addEventListener("click", function () {
      syncSearchInputs("", null);
      globalSearch?.focus();
    });

    tasksSearch?.addEventListener("input", function (e) {
      syncSearchInputs(e.target.value, tasksSearch);
    });

    function clearTaskFilters() {
      state.taskFilter = "all";
      state.taskCategoryFilter = "all";
      syncSearchInputs("", null);
    }

    document.getElementById("clearFiltersBtn")?.addEventListener("click", clearTaskFilters);

    document.getElementById("taskFilterPills")?.addEventListener("click", function (e) {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      state.taskFilter = pill.dataset.filter || "all";
      UI.renderAllTasksSection(state);
    });

    document.getElementById("tasksCategoryFilter")?.addEventListener("change", function (e) {
      state.taskCategoryFilter = e.target.value || "all";
      UI.renderAllTasksSection(state);
    });

    // Weekly / Daily Calendar Switch & Nav
    document.getElementById("viewWeeklyBtn")?.addEventListener("click", function () {
      state.calendarView = "weekly";
      UI.renderCalendarViewMode("weekly");
      Calendar.renderCalendar(state);
    });
    document.getElementById("viewDailyBtn")?.addEventListener("click", function () {
      state.calendarView = "daily";
      UI.renderCalendarViewMode("daily");
      Calendar.renderDailySchedule(state);
    });

    document.getElementById("prevWeekBtn")?.addEventListener("click", () => Calendar.changeWeek(state, -1));
    document.getElementById("nextWeekBtn")?.addEventListener("click", () => Calendar.changeWeek(state, 1));
    document.getElementById("todayWeekBtn")?.addEventListener("click", () => Calendar.goToToday(state));

    document.getElementById("prevDayBtn")?.addEventListener("click", () => Calendar.changeDay(state, -1));
    document.getElementById("nextDayBtn")?.addEventListener("click", () => Calendar.changeDay(state, 1));
    document.getElementById("todayDayBtn")?.addEventListener("click", () => Calendar.goToToday(state));

    document.getElementById("dailyDatePicker")?.addEventListener("change", function (e) {
      if (WeeklyFlow.Storage.isValidDateString(e.target.value)) {
        state.dailyDateYMD = e.target.value;
        Calendar.renderDailySchedule(state);
      }
    });

    // Task Form Submit
    document.getElementById("taskForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const taskId = document.getElementById("taskIdInput").value.trim();
      const payload = {
        title: document.getElementById("taskTitleInput").value,
        description: document.getElementById("taskDescInput").value,
        date: document.getElementById("taskDateInput").value,
        startTime: document.getElementById("taskStartTimeInput").value,
        endTime: document.getElementById("taskEndTimeInput").value,
        category: document.getElementById("taskCategoryInput").value,
        priority: document.getElementById("taskPriorityInput").value,
        completed: document.getElementById("taskCompletedInput").checked
      };

      const res = taskId
        ? Tasks.editTask(state.tasks, taskId, payload)
        : Tasks.addTask(state.tasks, payload);

      if (!res.ok) {
        showFormError("taskFormError", res.errors);
        return;
      }

      state.tasks = res.tasks;
      showFormError("taskFormError", []);
      UI.closeModal("taskModal");
      renderAll();
      UI.showToast(taskId ? "Task updated!" : "Task added!", "success");
    });

    // Task Detail Modal Actions
    document.getElementById("detailEditBtn")?.addEventListener("click", function () {
      const id = state.selectedTaskId;
      UI.closeModal("taskDetailModal");
      if (id) openTaskModalForEdit(id);
    });

    document.getElementById("detailDeleteBtn")?.addEventListener("click", function () {
      if (state.selectedTaskId) {
        handleDeleteTaskRequest(state.selectedTaskId);
      }
    });

    document.getElementById("detailToggleCompleteBtn")?.addEventListener("click", function () {
      if (!state.selectedTaskId) return;
      const res = Tasks.toggleTaskCompletion(state.tasks, state.selectedTaskId);
      state.tasks = res.tasks;
      UI.closeModal("taskDetailModal");
      renderAll();
      if (res.task) {
        UI.showToast(
          res.task.completed ? `"${res.task.title}" completed!` : `"${res.task.title}" marked pending.`,
          "success"
        );
      }
    });

    // Goals Buttons & Form
    document.getElementById("addGoalBtn")?.addEventListener("click", () => openGoalModal(null));
    document.getElementById("goalForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const goalId = document.getElementById("goalIdInput").value.trim();
      const payload = {
        title: document.getElementById("goalTitleInput").value,
        description: document.getElementById("goalDescInput").value,
        target: document.getElementById("goalTargetInput").value,
        progress: document.getElementById("goalProgressInput").value,
        completed: document.getElementById("goalCompletedInput").checked
      };

      const res = goalId
        ? Goals.editGoal(state.goals, goalId, payload)
        : Goals.addGoal(state.goals, payload);

      if (!res.ok) {
        showFormError("goalFormError", res.errors);
        return;
      }

      state.goals = res.goals;
      showFormError("goalFormError", []);
      UI.closeModal("goalModal");
      renderAll();
      UI.showToast(goalId ? "Goal updated!" : "Weekly goal added!", "success");
    });

    // Notes Buttons, Search & Form
    document.getElementById("addNoteBtn")?.addEventListener("click", () => openNoteModal(null));
    document.getElementById("notesSearchInput")?.addEventListener("input", function (e) {
      state.notesSearchQuery = e.target.value;
      UI.renderNotesSection(state);
    });

    document.getElementById("noteForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const noteId = document.getElementById("noteIdInput").value.trim();
      const payload = {
        title: document.getElementById("noteTitleInput").value,
        content: document.getElementById("noteContentInput").value,
        color: document.getElementById("noteColorInput").value
      };

      const res = noteId
        ? Notes.editNote(state.notes, noteId, payload)
        : Notes.addNote(state.notes, payload);

      if (!res.ok) {
        showFormError("noteFormError", res.errors);
        return;
      }

      state.notes = res.notes;
      showFormError("noteFormError", []);
      UI.closeModal("noteModal");
      renderAll();
      UI.showToast(noteId ? "Note updated!" : "Note saved!", "success");
    });

    // Confirmation Modal Action
    document.getElementById("confirmActionBtn")?.addEventListener("click", function () {
      const cb = state.pendingConfirmCallback;
      state.pendingConfirmCallback = null;
      UI.closeModal("confirmModal");
      if (typeof cb === "function") {
        cb();
      }
    });

    // Settings Controls
    document.getElementById("themeToggleInput")?.addEventListener("change", function (e) {
      state.theme = e.target.checked ? "dark" : "light";
      WeeklyFlow.Storage.saveTheme(state.theme);
      UI.applyTheme(state.theme);
      UI.renderDashboard(state); // Redraw analytics ring for theme contrast
    });

    document.getElementById("defaultViewSelect")?.addEventListener("change", function (e) {
      const view = e.target.value === "daily" ? "daily" : "weekly";
      state.settings.calendarView = view;
      state.calendarView = view;
      WeeklyFlow.Storage.saveSettings(state.settings);
      UI.renderCalendarViewMode(state.calendarView);
      UI.showToast(`Default calendar view set to ${view}.`, "success");
    });

    document.getElementById("inAppRemindersToggle")?.addEventListener("change", function (e) {
      state.settings.inAppReminders = Boolean(e.target.checked);
      WeeklyFlow.Storage.saveSettings(state.settings);
      UI.renderDashboard(state);
    });

    document.getElementById("enableBrowserNotifBtn")?.addEventListener("click", function () {
      if (!("Notification" in global)) {
        UI.showToast("Browser notifications are unavailable here.", "error");
        return;
      }
      if (global.Notification.permission === "granted") {
        try {
          new global.Notification("WEEKLY FLOW", {
            body: "Notifications are active! Stay focused on your weekly plan."
          });
        } catch (err) {
          UI.showToast("Notification permission is granted.", "success");
        }
        return;
      }
      global.Notification.requestPermission()
        .then((perm) => {
          UI.syncSettingsUI(state);
          if (perm === "granted") {
            UI.showToast("Browser notifications enabled!", "success");
          } else {
            UI.showToast("Notification permission not granted; in-app reminders remain active.");
          }
        })
        .catch(() => {
          UI.showToast("Could not request notification permission.");
        });
    });

    document.getElementById("exportDataBtn")?.addEventListener("click", exportDataAsJSON);

    document.getElementById("loadSampleDataBtn")?.addEventListener("click", function () {
      if (state.tasks.length || state.goals.length || state.notes.length) {
        requestConfirmation(
          "Load Sample Data",
          "Loading sample data will replace your current tasks, goals, and notes. Continue?",
          loadSampleData
        );
      } else {
        loadSampleData();
      }
    });

    document.getElementById("clearAllDataBtn")?.addEventListener("click", function () {
      requestConfirmation(
        "Clear All Data",
        "This will permanently remove all saved tasks, goals, notes, and preferences from localStorage. Continue?",
        function () {
          WeeklyFlow.Storage.clearAllData();
          state.tasks = [];
          state.goals = [];
          state.notes = [];
          state.theme = "light";
          state.settings = { calendarView: "weekly", inAppReminders: true };
          state.calendarView = "weekly";
          clearTaskFilters();
          state.notesSearchQuery = "";
          const notesSearchEl = document.getElementById("notesSearchInput");
          if (notesSearchEl) notesSearchEl.value = "";
          WeeklyFlow.UI.applyTheme(state.theme);
          renderAll();
          WeeklyFlow.UI.showToast("All local data cleared.", "success");
        }
      );
    });
  }

  function init() {
    try {
      const Storage = WeeklyFlow.Storage;
      const Tasks = WeeklyFlow.Tasks;

      state.tasks = Storage.loadTasks();
      state.goals = Storage.loadGoals();
      state.notes = Storage.loadNotes();
      state.theme = Storage.loadTheme();
      state.settings = Storage.loadSettings();
      state.calendarView = state.settings.calendarView;

      const todayYMD = Tasks.getTodayYMD();
      state.weekAnchorYMD = todayYMD;
      state.dailyDateYMD = todayYMD;

      WeeklyFlow.UI.applyTheme(state.theme);
      bindEvents();
      renderAll();

      const storageStatus = Storage.getStorageStatus();
      if (!storageStatus.available && !storageStatus.warningShown) {
        storageStatus.markWarningShown();
        WeeklyFlow.UI.showToast("localStorage is unavailable; running with temporary session storage.");
      }

      // Periodically refresh greeting and daily current-time line every 60s
      global.setInterval(function () {
        WeeklyFlow.UI.updateHeaderGreeting();
        if (state.activeSection === "week" && state.calendarView === "daily") {
          WeeklyFlow.Calendar.renderDailySchedule(state);
        }
      }, 60000);
    } catch (err) {
      // Safe fallback in case of unexpected DOM/runtime issue
      console.error("WEEKLY FLOW initialization error:", err);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
