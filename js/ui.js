/**
 * ui.js — DOM rendering, modals, analytics charts, theme & notifications for WEEKLY FLOW
 */
(function (global) {
  "use strict";

  const WeeklyFlow = (global.WeeklyFlow = global.WeeklyFlow || {});

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function categoryClass(category) {
    const slug = String(category || "Other").toLowerCase();
    const allowed = ["study", "work", "personal", "health", "exercise", "meetings", "other"];
    return `cat-${allowed.includes(slug) ? slug : "other"}`;
  }

  function updateHeaderGreeting() {
    const greetingEl = document.getElementById("welcomeGreeting");
    const dateEl = document.getElementById("currentDateDisplay");
    const now = new Date();
    const hour = now.getHours();

    let greeting = "Good Evening!";
    if (hour < 12) {
      greeting = "Good Morning!";
    } else if (hour < 17) {
      greeting = "Good Afternoon!";
    }

    if (greetingEl) greetingEl.textContent = greeting;
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
      });
    }
  }

  function applyTheme(theme) {
    const safeTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", safeTheme);

    const toggle = document.getElementById("themeToggleInput");
    if (toggle) {
      toggle.checked = safeTheme === "dark";
    }

    const statusText = document.getElementById("themeStatusText");
    if (statusText) {
      statusText.textContent =
        safeTheme === "dark" ? "Currently using Dark Mode" : "Currently using Light Mode";
    }
  }

  function updateNavigation(activeSection) {
    const sections = document.querySelectorAll(".app-section");
    sections.forEach((sec) => {
      const isMatch = sec.id === `section-${activeSection}`;
      sec.hidden = !isMatch;
      sec.classList.toggle("active", isMatch);
    });

    document.querySelectorAll(".nav-item[data-section]").forEach((btn) => {
      const isMatch = btn.dataset.section === activeSection;
      btn.classList.toggle("active", isMatch);
      if (isMatch) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll(".mobile-nav-item[data-section]").forEach((btn) => {
      const isMatch = btn.dataset.section === activeSection;
      btn.classList.toggle("active", isMatch);
    });
  }

  function setMobileSidebarOpen(isOpen) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const toggleBtn = document.getElementById("sidebarToggleBtn");
    if (sidebar) sidebar.classList.toggle("open", isOpen);
    if (backdrop) backdrop.classList.toggle("open", isOpen);
    if (toggleBtn) toggleBtn.setAttribute("aria-expanded", String(Boolean(isOpen)));
  }

  function showToast(message, type) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type ? `toast--${type}` : ""}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 3200);
  }

  // Modal management
  let lastFocusedElement = null;

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    lastFocusedElement = document.activeElement;
    modal.hidden = false;
    const firstInput = modal.querySelector("input:not([type='hidden']), select, textarea, button:not(.modal-close-btn)");
    if (firstInput) {
      setTimeout(() => firstInput.focus(), 20);
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = true;
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      try {
        lastFocusedElement.focus();
      } catch (err) {
        // Ignore if element is no longer focusable
      }
      lastFocusedElement = null;
    }
  }

  function closeTopModal() {
    const openModals = Array.from(document.querySelectorAll(".modal-overlay:not([hidden])"));
    if (openModals.length > 0) {
      const top = openModals[openModals.length - 1];
      closeModal(top.id);
      return true;
    }
    return false;
  }

  function buildDeadlineBadgeHTML(task) {
    const status = WeeklyFlow.Tasks.getDeadlineStatus(task);
    if (status === "completed") {
      return '<span class="pill-badge cat-health">✓ Done</span>';
    }
    if (status === "overdue") {
      return '<span class="deadline-badge deadline-overdue">Overdue</span>';
    }
    if (status === "soon") {
      return '<span class="deadline-badge deadline-soon">Due Soon</span>';
    }
    if (status === "today") {
      return '<span class="deadline-badge deadline-today">Today</span>';
    }
    return "";
  }

  function buildTaskCardHTML(task, compact) {
    const Tasks = WeeklyFlow.Tasks;
    const status = Tasks.getDeadlineStatus(task);
    const overdueClass = status === "overdue" ? "is-overdue" : "";
    const completedClass = task.completed ? "is-completed" : "";
    const priorityCls = `priority-${String(task.priority || "Medium").toLowerCase()}`;
    const timeStr = Tasks.formatTimeRange(task.startTime, task.endTime);
    const dateStr = Tasks.formatReadableDate(task.date);
    const deadlineBadge = buildDeadlineBadgeHTML(task);

    return `
      <article
        class="task-item-card ${completedClass} ${overdueClass}"
        data-task-id="${escapeHTML(task.id)}"
        tabindex="0"
        role="button"
        aria-label="Task ${escapeHTML(task.title)}"
      >
        <input
          type="checkbox"
          class="task-checkbox"
          data-toggle-task-id="${escapeHTML(task.id)}"
          ${task.completed ? "checked" : ""}
          aria-label="Mark ${escapeHTML(task.title)} as ${task.completed ? "pending" : "completed"}"
        />
        <div class="task-item-body">
          <div class="task-item-title-row">
            <span class="task-item-title">${escapeHTML(task.title)}</span>
            <span class="pill-badge ${categoryClass(task.category)}">${escapeHTML(task.category)}</span>
            <span class="priority-badge ${priorityCls}">${escapeHTML(task.priority)}</span>
            ${deadlineBadge}
          </div>
          ${!compact && task.description ? `<p class="task-item-desc">${escapeHTML(task.description)}</p>` : ""}
          <div class="task-item-meta">
            <span>${escapeHTML(dateStr)}</span>
            <span>•</span>
            <span>${escapeHTML(timeStr)}</span>
          </div>
        </div>
        <div class="task-item-actions">
          <button
            type="button"
            class="icon-btn icon-btn--sm"
            data-edit-task-id="${escapeHTML(task.id)}"
            aria-label="Edit task ${escapeHTML(task.title)}"
            title="Edit"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </button>
          <button
            type="button"
            class="icon-btn icon-btn--sm"
            data-delete-task-id="${escapeHTML(task.id)}"
            aria-label="Delete task ${escapeHTML(task.title)}"
            title="Delete"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </article>
    `;
  }

  function renderProductivityRing(percentage, theme) {
    const canvas = document.getElementById("productivityRingCanvas");
    if (!canvas || !canvas.getContext) return;

    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    const center = size / 2;
    const radius = 62;
    const lineWidth = 14;

    ctx.clearRect(0, 0, size, size);

    const trackColor = theme === "dark" ? "#2B3045" : "#EAE6F3";
    const accentStart = theme === "dark" ? "#A78BFA" : "#8B5CF6";
    const accentEnd = "#EC4899";

    // Track circle
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.strokeStyle = trackColor;
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // Progress arc
    const clamped = Math.max(0, Math.min(100, percentage));
    if (clamped > 0) {
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + (Math.PI * 2 * clamped) / 100;
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, accentStart);
      grad.addColorStop(1, accentEnd);

      ctx.beginPath();
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.strokeStyle = grad;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  function renderRemindersBanner(state, stats) {
    const banner = document.getElementById("remindersBanner");
    if (!banner) return;

    if (!state.settings.inAppReminders) {
      banner.hidden = true;
      return;
    }

    banner.hidden = false;
    const Tasks = WeeklyFlow.Tasks;
    const todayYMD = Tasks.getTodayYMD();
    const todayPending = state.tasks.filter((t) => !t.completed && t.date === todayYMD).length;
    const dueSoonCount = state.tasks.filter((t) => Tasks.getDeadlineStatus(t) === "soon").length;

    banner.className = "reminders-banner";
    let message = "";
    let actionHTML = "";

    if (stats.overdue > 0) {
      banner.classList.add("reminders-banner--danger");
      message = `Attention: You have ${stats.overdue} overdue task${stats.overdue > 1 ? "s" : ""}${todayPending ? ` and ${todayPending} scheduled for today` : ""}.`;
      actionHTML = `<button type="button" class="btn btn-sm btn-danger" data-quick-filter="overdue">Review Overdue</button>`;
    } else if (dueSoonCount > 0 || todayPending > 0) {
      banner.classList.add("reminders-banner--warning");
      message = `Friendly Reminder: ${todayPending} task${todayPending === 1 ? "" : "s"} for today${dueSoonCount ? ` · ${dueSoonCount} due soon` : ""}. Keep up the steady momentum!`;
      actionHTML = `<button type="button" class="btn btn-sm btn-outline" data-jump-section="week">View Schedule</button>`;
    } else if (stats.total > 0 && stats.pending === 0) {
      banner.classList.add("reminders-banner--success");
      message = "All scheduled tasks are complete! Great job staying on top of your week.";
      actionHTML = `<button type="button" class="btn btn-sm btn-soft" id="bannerAddTaskBtn">+ Plan Next Task</button>`;
    } else {
      message = "Welcome to WEEKLY FLOW! Add your first task or load sample week data in Settings to explore.";
      actionHTML = `<button type="button" class="btn btn-sm btn-soft" id="bannerAddTaskBtn">+ Add First Task</button>`;
    }

    banner.innerHTML = `
      <div class="reminder-message-group">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        <span>${escapeHTML(message)}</span>
      </div>
      <div>${actionHTML}</div>
    `;
  }

  function renderDashboard(state) {
    const Tasks = WeeklyFlow.Tasks;
    const stats = Tasks.computeDashboardStats(state.tasks);

    // Overview Cards
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setText("statTotalTasks", stats.total);
    setText("statCompletedTasks", stats.completed);
    setText("statPendingTasks", stats.pending);
    setText("statOverdueTasks", stats.overdue);
    setText("statWeeklyRate", `${stats.weeklyCompletionRate}%`);

    const weeklyBar = document.getElementById("statWeeklyProgressBar");
    if (weeklyBar) weeklyBar.style.width = `${stats.weeklyCompletionRate}%`;

    // Sidebar badge & progress
    setText("navPendingBadge", stats.pending);
    setText("sidebarWeekPercent", `${stats.weeklyCompletionRate}%`);
    setText("sidebarProgressCaption", `${stats.weekCompleted} of ${stats.weekTotal} tasks this week`);
    const sbFill = document.getElementById("sidebarProgressFill");
    const sbTrack = document.getElementById("sidebarProgressBarTrack");
    if (sbFill) sbFill.style.width = `${stats.weeklyCompletionRate}%`;
    if (sbTrack) sbTrack.setAttribute("aria-valuenow", String(stats.weeklyCompletionRate));

    renderRemindersBanner(state, stats);

    // Today's Focus
    const todayYMD = Tasks.getTodayYMD();
    const todayTasks = Tasks.sortTasksChronologically(
      state.tasks.filter((t) => t.date === todayYMD)
    );
    const todayContainer = document.getElementById("dashboardTodayTasks");
    if (todayContainer) {
      if (todayTasks.length > 0) {
        todayContainer.innerHTML = todayTasks.map((t) => buildTaskCardHTML(t, true)).join("");
      } else {
        todayContainer.innerHTML = `
          <div class="empty-state">
            <p class="empty-state-title">No tasks scheduled for today</p>
            <p class="empty-state-text">Plan your day by adding a task or opening your weekly calendar.</p>
          </div>
        `;
      }
    }

    // Deadlines & Due Soon
    const deadlineTasks = Tasks.sortTasksChronologically(
      state.tasks.filter((t) => {
        if (t.completed) return false;
        const status = Tasks.getDeadlineStatus(t);
        return status === "overdue" || status === "soon" || status === "today";
      })
    ).slice(0, 6);

    const deadlinesContainer = document.getElementById("dashboardDeadlinesList");
    if (deadlinesContainer) {
      if (deadlineTasks.length > 0) {
        deadlinesContainer.innerHTML = deadlineTasks.map((t) => buildTaskCardHTML(t, true)).join("");
      } else {
        deadlinesContainer.innerHTML = `
          <div class="empty-state">
            <p class="empty-state-title">No urgent deadlines</p>
            <p class="empty-state-text">You have zero overdue or imminent tasks right now.</p>
          </div>
        `;
      }
    }

    // Productivity Analytics
    setText("analyticsCompletionPercent", `${stats.overallCompletionRate}%`);
    setText("analyticsCreatedCount", stats.total);
    setText("analyticsCompletedCount", stats.completed);
    setText("analyticsPendingCount", stats.pending);
    setText("analyticsMostProductiveDay", stats.mostProductiveDay);
    setText("analyticsMostProductiveBadge", `Most productive: ${stats.mostProductiveDay}`);

    renderProductivityRing(stats.overallCompletionRate, state.theme);

    const barsContainer = document.getElementById("analyticsDailyBars");
    if (barsContainer) {
      const maxVal = Math.max(1, ...stats.dailyStats.map((d) => Math.max(d.total, d.completed)));
      barsContainer.innerHTML = stats.dailyStats
        .map((d) => {
          const pct = Math.round((d.completed / maxVal) * 100);
          const isBest = stats.maxCompleted > 0 && d.completed === stats.maxCompleted;
          return `
            <div class="bar-col" title="${escapeHTML(d.dayName)}: ${d.completed} completed of ${d.total}">
              <span class="bar-count-label">${d.completed}/${d.total}</span>
              <div class="bar-track">
                <div class="bar-fill ${isBest ? "bar-fill--best" : ""}" style="height: ${pct}%;"></div>
              </div>
              <span class="bar-day-label">${escapeHTML(d.shortName)}</span>
            </div>
          `;
        })
        .join("");
    }

    // Weekly Goals Snapshot
    const goalStats = WeeklyFlow.Goals.computeGoalStats(state.goals);
    setText("dashboardGoalsSummary", `${goalStats.completed} of ${goalStats.total} goals complete (${goalStats.overallPercent}%)`);
    const snapshotEl = document.getElementById("dashboardGoalsSnapshot");
    if (snapshotEl) {
      if (state.goals.length > 0) {
        snapshotEl.innerHTML = state.goals
          .slice(0, 3)
          .map((g) => {
            const pct = g.completed ? 100 : Math.min(100, Math.round((g.progress / Math.max(1, g.target)) * 100));
            return `
              <div class="goal-card ${g.completed ? "is-completed" : ""}">
                <div class="goal-card-header">
                  <span class="goal-title">${escapeHTML(g.title)}</span>
                  <span class="pill-badge ${g.completed ? "cat-health" : "pill-badge--accent"}">${pct}%</span>
                </div>
                <div class="goal-progress-meta">
                  <span>Progress</span>
                  <span>${g.progress} / ${g.target}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%;"></div>
                </div>
              </div>
            `;
          })
          .join("");
      } else {
        snapshotEl.innerHTML = `
          <div class="empty-state">
            <p class="empty-state-title">No weekly goals set yet</p>
            <p class="empty-state-text">Create weekly targets like reading chapters or completing study sessions.</p>
          </div>
        `;
      }
    }
  }

  function renderAllTasksSection(state) {
    const Tasks = WeeklyFlow.Tasks;
    const filtered = Tasks.filterTasks(state.tasks, {
      filter: state.taskFilter,
      category: state.taskCategoryFilter,
      query: state.searchQuery
    });

    const summaryEl = document.getElementById("tasksFilterSummary");
    if (summaryEl) {
      summaryEl.textContent = `Showing ${filtered.length} of ${state.tasks.length} task${state.tasks.length === 1 ? "" : "s"}`;
    }

    // Sync filter pills active state
    document.querySelectorAll("#taskFilterPills .filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.filter === state.taskFilter);
    });

    const catSelect = document.getElementById("tasksCategoryFilter");
    if (catSelect) catSelect.value = state.taskCategoryFilter;

    const listEl = document.getElementById("allTasksList");
    if (!listEl) return;

    if (filtered.length > 0) {
      listEl.innerHTML = filtered.map((t) => buildTaskCardHTML(t, false)).join("");
    } else {
      const hasActiveSearchOrFilter =
        state.searchQuery.trim() !== "" || state.taskFilter !== "all" || state.taskCategoryFilter !== "all";
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          </div>
          <p class="empty-state-title">${hasActiveSearchOrFilter ? "No matching tasks found" : "Your task list is empty"}</p>
          <p class="empty-state-text">${
            hasActiveSearchOrFilter
              ? "Try adjusting your search keywords or clearing active filters."
              : "Click Add Task to schedule your first activity."
          }</p>
          ${
            hasActiveSearchOrFilter
              ? '<button type="button" class="btn btn-soft btn-sm" id="emptyClearFiltersBtn">Clear Filters</button>'
              : '<button type="button" class="btn btn-primary btn-sm" id="emptyAddTaskBtn">+ Add Task</button>'
          }
        </div>
      `;
    }
  }

  function renderGoalsSection(state) {
    const Goals = WeeklyFlow.Goals;
    const stats = Goals.computeGoalStats(state.goals);

    const summaryEl = document.getElementById("overallGoalSummary");
    const percentEl = document.getElementById("overallGoalPercent");
    const barEl = document.getElementById("overallGoalProgressBar");
    const trackEl = document.getElementById("overallGoalTrack");

    if (summaryEl) summaryEl.textContent = `${stats.completed} of ${stats.total} goals completed`;
    if (percentEl) percentEl.textContent = `${stats.overallPercent}%`;
    if (barEl) barEl.style.width = `${stats.overallPercent}%`;
    if (trackEl) trackEl.setAttribute("aria-valuenow", String(stats.overallPercent));

    const listEl = document.getElementById("goalsList");
    if (!listEl) return;

    if (state.goals.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p class="empty-state-title">No weekly goals yet</p>
          <p class="empty-state-text">Set measurable weekly goals like "Exercise 3 times" or "Read 2 chapters".</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddGoalBtn">+ Add Weekly Goal</button>
        </div>
      `;
      return;
    }

    listEl.innerHTML = state.goals
      .map((goal) => {
        const pct = goal.completed
          ? 100
          : Math.min(100, Math.round((goal.progress / Math.max(1, goal.target)) * 100));
        return `
          <article class="goal-card ${goal.completed ? "is-completed" : ""}">
            <div class="goal-card-header">
              <div>
                <h3 class="goal-title">${escapeHTML(goal.title)}</h3>
                ${goal.description ? `<p class="goal-desc">${escapeHTML(goal.description)}</p>` : ""}
              </div>
              <span class="pill-badge ${goal.completed ? "cat-health" : "pill-badge--accent"}">${
                goal.completed ? "✓ Completed" : `${pct}%`
              }</span>
            </div>

            <div>
              <div class="goal-progress-meta">
                <span>Progress</span>
                <span>${goal.progress} / ${goal.target}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${pct}%;"></div>
              </div>
            </div>

            <div class="goal-card-actions">
              <div class="goal-step-btns">
                <button type="button" class="btn btn-soft btn-sm" data-step-goal-id="${escapeHTML(goal.id)}" data-step-delta="-1" aria-label="Decrease progress for ${escapeHTML(goal.title)}">-1</button>
                <button type="button" class="btn btn-soft btn-sm" data-step-goal-id="${escapeHTML(goal.id)}" data-step-delta="1" aria-label="Increase progress for ${escapeHTML(goal.title)}">+1</button>
              </div>
              <div class="goal-step-btns">
                <button type="button" class="btn btn-outline btn-sm" data-toggle-goal-id="${escapeHTML(goal.id)}">${
                  goal.completed ? "Reopen" : "Complete"
                }</button>
                <button type="button" class="icon-btn icon-btn--sm" data-edit-goal-id="${escapeHTML(goal.id)}" aria-label="Edit goal ${escapeHTML(goal.title)}" title="Edit">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
                <button type="button" class="icon-btn icon-btn--sm" data-delete-goal-id="${escapeHTML(goal.id)}" aria-label="Delete goal ${escapeHTML(goal.title)}" title="Delete">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderNotesSection(state) {
    const Notes = WeeklyFlow.Notes;
    const filtered = Notes.searchNotes(state.notes, state.notesSearchQuery);
    const listEl = document.getElementById("notesList");
    if (!listEl) return;

    if (filtered.length === 0) {
      const searching = state.notesSearchQuery.trim() !== "";
      listEl.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p class="empty-state-title">${searching ? "No matching notes found" : "No notes saved yet"}</p>
          <p class="empty-state-text">${
            searching
              ? "Try a different keyword in the notes search bar."
              : "Keep study summaries, links, or quick reminders right beside your schedule."
          }</p>
          ${searching ? "" : '<button type="button" class="btn btn-primary btn-sm" id="emptyAddNoteBtn">+ Add Note</button>'}
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map((note) => {
        const updatedDate = new Date(note.updatedAt);
        const dateLabel = Number.isNaN(updatedDate.getTime())
          ? ""
          : updatedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        return `
          <article class="note-card note-accent-${escapeHTML(note.color || "lavender")}">
            <div>
              <h3 class="note-title">${escapeHTML(note.title)}</h3>
              <p class="note-content">${escapeHTML(note.content)}</p>
            </div>
            <footer class="note-footer">
              <span>Updated ${escapeHTML(dateLabel)}</span>
              <div class="note-actions">
                <button type="button" class="icon-btn icon-btn--sm" data-edit-note-id="${escapeHTML(note.id)}" aria-label="Edit note ${escapeHTML(note.title)}" title="Edit">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
                <button type="button" class="icon-btn icon-btn--sm" data-delete-note-id="${escapeHTML(note.id)}" aria-label="Delete note ${escapeHTML(note.title)}" title="Delete">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </footer>
          </article>
        `;
      })
      .join("");
  }

  function renderCalendarViewMode(viewMode) {
    const weeklyWrap = document.getElementById("weeklyViewWrapper");
    const dailyWrap = document.getElementById("dailyViewWrapper");
    const weeklyBtn = document.getElementById("viewWeeklyBtn");
    const dailyBtn = document.getElementById("viewDailyBtn");

    const isDaily = viewMode === "daily";
    if (weeklyWrap) weeklyWrap.hidden = isDaily;
    if (dailyWrap) dailyWrap.hidden = !isDaily;

    if (weeklyBtn) {
      weeklyBtn.classList.toggle("active", !isDaily);
      weeklyBtn.setAttribute("aria-selected", String(!isDaily));
    }
    if (dailyBtn) {
      dailyBtn.classList.toggle("active", isDaily);
      dailyBtn.setAttribute("aria-selected", String(isDaily));
    }
  }

  function syncSettingsUI(state) {
    applyTheme(state.theme);
    const defaultSelect = document.getElementById("defaultViewSelect");
    if (defaultSelect) defaultSelect.value = state.settings.calendarView;

    const remindersToggle = document.getElementById("inAppRemindersToggle");
    if (remindersToggle) remindersToggle.checked = Boolean(state.settings.inAppReminders);

    const notifStatus = document.getElementById("browserNotifStatus");
    const notifBtn = document.getElementById("enableBrowserNotifBtn");
    if (notifStatus && notifBtn) {
      if (!("Notification" in global)) {
        notifStatus.textContent = "Browser notifications are not supported in this environment.";
        notifBtn.disabled = true;
      } else if (global.Notification.permission === "granted") {
        notifStatus.textContent = "Browser notifications are enabled.";
        notifBtn.textContent = "Test Alert";
      } else if (global.Notification.permission === "denied") {
        notifStatus.textContent = "Permission blocked in browser settings; in-app reminders remain active.";
      } else {
        notifStatus.textContent = "Optional alerts when supported by your browser.";
      }
    }
  }

  WeeklyFlow.UI = {
    updateHeaderGreeting,
    applyTheme,
    updateNavigation,
    setMobileSidebarOpen,
    showToast,
    openModal,
    closeModal,
    closeTopModal,
    renderDashboard,
    renderAllTasksSection,
    renderGoalsSection,
    renderNotesSection,
    renderCalendarViewMode,
    syncSettingsUI
  };
})(window);
