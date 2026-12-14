/**
 * calendar.js — Weekly Calendar & Daily Schedule Timeline for WEEKLY FLOW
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

  function formatHourLabel(hour24) {
    const period = hour24 >= 12 ? "PM" : "AM";
    const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return `${h12}:00 ${period}`;
  }

  function layoutOverlappingEvents(events) {
    if (!events.length) return [];

    const sorted = [...events].sort((a, b) => {
      if (a.startMins !== b.startMins) return a.startMins - b.startMins;
      return a.endMins - b.endMins;
    });

    const positioned = [];
    let cluster = [];
    let clusterEnd = -1;

    function flushCluster(items) {
      if (!items.length) return;
      const colEndTimes = [];
      items.forEach((ev) => {
        let placedCol = -1;
        for (let c = 0; c < colEndTimes.length; c += 1) {
          if (colEndTimes[c] <= ev.startMins) {
            placedCol = c;
            colEndTimes[c] = ev.endMins;
            break;
          }
        }
        if (placedCol === -1) {
          placedCol = colEndTimes.length;
          colEndTimes.push(ev.endMins);
        }
        ev.colIndex = placedCol;
      });
      const totalCols = Math.max(1, colEndTimes.length);
      items.forEach((ev) => {
        ev.totalCols = totalCols;
        positioned.push(ev);
      });
    }

    sorted.forEach((ev) => {
      if (!cluster.length || ev.startMins < clusterEnd) {
        cluster.push(ev);
        clusterEnd = Math.max(clusterEnd, ev.endMins);
      } else {
        flushCluster(cluster);
        cluster = [ev];
        clusterEnd = ev.endMins;
      }
    });
    flushCluster(cluster);

    return positioned;
  }

  function renderCalendar(state) {
    const Tasks = WeeklyFlow.Tasks;
    const grid = document.getElementById("weeklyCalendarGrid");
    const rangeLabel = document.getElementById("weekRangeLabel");
    if (!grid || !rangeLabel) return;

    const anchorDate = Tasks.parseLocalDate(state.weekAnchorYMD) || new Date();
    const week = Tasks.getWeekBounds(anchorDate);
    const todayYMD = Tasks.getTodayYMD();

    const startMonth = week.days[0].dateObj.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const endMonth = week.days[6].dateObj.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    rangeLabel.textContent = `${startMonth} – ${endMonth}`;

    const htmlParts = week.days.map((day) => {
      const isToday = day.ymd === todayYMD;
      const dayTasks = Tasks.sortTasksChronologically(
        state.tasks.filter((t) => t.date === day.ymd)
      );

      const tasksHTML = dayTasks.length
        ? dayTasks
            .map((task) => {
              const status = Tasks.getDeadlineStatus(task);
              const overdueClass = status === "overdue" ? "is-overdue" : "";
              const completedClass = task.completed ? "is-completed" : "";
              const timeStr = Tasks.formatTimeRange(task.startTime, task.endTime);
              const priorityCls = `priority-${String(task.priority || "Medium").toLowerCase()}`;

              return `
                <article
                  class="cal-task-card ${categoryClass(task.category)} ${completedClass} ${overdueClass}"
                  data-task-id="${escapeHTML(task.id)}"
                  tabindex="0"
                  role="button"
                  aria-label="Open task ${escapeHTML(task.title)}"
                >
                  <div class="cal-task-top">
                    <input
                      type="checkbox"
                      class="cal-task-checkbox"
                      data-toggle-task-id="${escapeHTML(task.id)}"
                      ${task.completed ? "checked" : ""}
                      aria-label="Mark ${escapeHTML(task.title)} as ${task.completed ? "pending" : "completed"}"
                    />
                    <span class="cal-task-title">${escapeHTML(task.title)}</span>
                  </div>
                  <div class="cal-task-footer">
                    <span>${escapeHTML(timeStr)}</span>
                    <span class="priority-badge ${priorityCls}">${escapeHTML(task.priority)}</span>
                  </div>
                </article>
              `;
            })
            .join("")
        : `<p class="day-empty-msg">No tasks scheduled</p>`;

      return `
        <section class="day-column ${isToday ? "is-today" : ""}" aria-label="${escapeHTML(day.dayName)} ${escapeHTML(day.label)}">
          <header class="day-col-header">
            <div>
              <span class="day-col-name">${escapeHTML(day.dayName)}</span>
              <div class="day-col-date">
                <span>${escapeHTML(day.label)}</span>
                ${isToday ? '<span class="today-pill">Today</span>' : ""}
              </div>
            </div>
            <button
              type="button"
              class="day-col-add-btn"
              data-add-date="${escapeHTML(day.ymd)}"
              aria-label="Add task on ${escapeHTML(day.dayName)}, ${escapeHTML(day.label)}"
              title="Add task to ${escapeHTML(day.dayName)}"
            >+</button>
          </header>
          <div class="day-col-body">
            ${tasksHTML}
          </div>
        </section>
      `;
    });

    grid.innerHTML = htmlParts.join("");
  }

  function renderDailySchedule(state) {
    const Tasks = WeeklyFlow.Tasks;
    const grid = document.getElementById("dailyTimelineGrid");
    const labelEl = document.getElementById("dailyDateLabel");
    const pickerEl = document.getElementById("dailyDatePicker");
    const unscheduledBar = document.getElementById("dailyUnscheduledBar");
    const unscheduledList = document.getElementById("dailyUnscheduledList");
    const scrollEl = document.getElementById("dailyTimelineScroll");

    if (!grid || !labelEl || !pickerEl) return;

    const selectedYMD = Tasks.parseLocalDate(state.dailyDateYMD) ? state.dailyDateYMD : Tasks.getTodayYMD();
    const todayYMD = Tasks.getTodayYMD();
    const isToday = selectedYMD === todayYMD;

    pickerEl.value = selectedYMD;
    labelEl.textContent = isToday
      ? `Today — ${Tasks.formatReadableDate(selectedYMD)}`
      : Tasks.formatReadableDate(selectedYMD);

    const dayTasks = Tasks.sortTasksChronologically(
      state.tasks.filter((t) => t.date === selectedYMD)
    );

    const unscheduled = dayTasks.filter((t) => !t.startTime);
    const timedRaw = dayTasks.filter((t) => Boolean(t.startTime));

    if (unscheduledBar && unscheduledList) {
      if (unscheduled.length > 0) {
        unscheduledBar.hidden = false;
        unscheduledList.innerHTML = unscheduled
          .map((t) => `
            <button
              type="button"
              class="pill-badge ${categoryClass(t.category)} ${t.completed ? "is-completed" : ""}"
              data-task-id="${escapeHTML(t.id)}"
            >
              ${t.completed ? "✓ " : ""}${escapeHTML(t.title)}
            </button>
          `)
          .join("");
      } else {
        unscheduledBar.hidden = true;
        unscheduledList.innerHTML = "";
      }
    }

    const timedEvents = timedRaw
      .map((t) => {
        const startMins = Tasks.timeToMinutes(t.startTime);
        if (startMins === null) return null;
        let endMins = t.endTime ? Tasks.timeToMinutes(t.endTime) : startMins + 60;
        if (endMins === null || endMins <= startMins) {
          endMins = startMins + 60;
        }
        endMins = Math.min(24 * 60, endMins);
        const visualDuration = Math.max(30, endMins - startMins);
        return {
          task: t,
          startMins,
          endMins: Math.min(24 * 60, startMins + visualDuration)
        };
      })
      .filter(Boolean);

    const laidOut = layoutOverlappingEvents(timedEvents);

    let hoursHTML = "";
    let slotsHTML = "";
    for (let h = 0; h < 24; h += 1) {
      const hh = Tasks.pad2(h);
      hoursHTML += `<div class="timeline-hour-label">${escapeHTML(formatHourLabel(h))}</div>`;
      slotsHTML += `<div class="timeline-hour-slot" data-slot-date="${escapeHTML(selectedYMD)}" data-slot-hour="${hh}:00" title="Click to add task at ${escapeHTML(formatHourLabel(h))}"></div>`;
    }

    const eventsHTML = laidOut
      .map((ev) => {
        const t = ev.task;
        const topPx = ev.startMins; // 1 minute = 1px (60px per hour)
        const heightPx = Math.max(28, ev.endMins - ev.startMins - 2);
        const colWidth = 100 / ev.totalCols;
        const leftPct = ev.colIndex * colWidth;
        const timeRange = Tasks.formatTimeRange(t.startTime, t.endTime);

        return `
          <div
            class="timeline-event-block ${categoryClass(t.category)} ${t.completed ? "is-completed" : ""}"
            data-task-id="${escapeHTML(t.id)}"
            style="top:${topPx}px; height:${heightPx}px; left:calc(${leftPct}% + 4px); width:calc(${colWidth}% - 8px);"
            tabindex="0"
            role="button"
            aria-label="${escapeHTML(t.title)} (${escapeHTML(timeRange)})"
          >
            <span class="timeline-event-title">${t.completed ? "✓ " : ""}${escapeHTML(t.title)}</span>
            <span class="timeline-event-time">${escapeHTML(timeRange)} · ${escapeHTML(t.priority)}</span>
          </div>
        `;
      })
      .join("");

    let currentTimeHTML = "";
    if (isToday) {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const nowStr = Tasks.formatTimeDisplay(`${Tasks.pad2(now.getHours())}:${Tasks.pad2(now.getMinutes())}`);
      currentTimeHTML = `
        <div class="timeline-current-time" id="currentTimeLine" style="top:${nowMins}px;">
          <span class="timeline-current-time-tag">Now · ${escapeHTML(nowStr)}</span>
        </div>
      `;
    }

    grid.innerHTML = `
      <div class="timeline-hours-col">${hoursHTML}</div>
      <div class="timeline-events-col">
        ${slotsHTML}
        ${eventsHTML}
        ${currentTimeHTML}
      </div>
    `;

    // Scroll nicely to current hour or 7:00 AM on first render of daily view
    if (scrollEl && !scrollEl.dataset.scrolledOnce) {
      const nowHour = isToday ? Math.max(0, new Date().getHours() - 2) : 7;
      scrollEl.scrollTop = nowHour * 60;
      scrollEl.dataset.scrolledOnce = "true";
    }
  }

  function changeWeek(state, deltaWeeks) {
    const base = state.weekAnchorYMD || WeeklyFlow.Tasks.getTodayYMD();
    state.weekAnchorYMD = WeeklyFlow.Tasks.addDaysYMD(base, deltaWeeks * 7);
    renderCalendar(state);
  }

  function changeDay(state, deltaDays) {
    const base = state.dailyDateYMD || WeeklyFlow.Tasks.getTodayYMD();
    state.dailyDateYMD = WeeklyFlow.Tasks.addDaysYMD(base, deltaDays);
    renderDailySchedule(state);
  }

  function goToToday(state) {
    const today = WeeklyFlow.Tasks.getTodayYMD();
    state.weekAnchorYMD = today;
    state.dailyDateYMD = today;
    renderCalendar(state);
    renderDailySchedule(state);
  }

  WeeklyFlow.Calendar = {
    renderCalendar,
    renderDailySchedule,
    changeWeek,
    changeDay,
    goToToday
  };
})(window);
