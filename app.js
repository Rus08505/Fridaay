(function () {
  const LS_KEY = 'friday_state_v1';

  function loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveState() {
    if (!state) return;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Save state failed', err);
    }
  }

  let state = loadState() || { tasks: [], habits: [], habitLogs: [], tx: [], ideas: [], settings: {} };

  state.settings = {
    theme: (state.settings && state.settings.theme) || 'sand',
    fontSize: (state.settings && state.settings.fontSize) || 'normal',
    showIdeaOnHome:
      state.settings && typeof state.settings.showIdeaOnHome === 'boolean'
        ? state.settings.showIdeaOnHome
        : true,
    showFinanceOnHome:
      state.settings && typeof state.settings.showFinanceOnHome === 'boolean'
        ? state.settings.showFinanceOnHome
        : true,
    startScreen: (state.settings && state.settings.startScreen) || 'home'
  };

  const THEMES = ['sand', 'olive', 'slate', 'dark'];
  const FONTS = ['normal', 'large', 'xl'];


const SCREEN_ORDER = ['home', 'tasks', 'habits', 'finance', 'ideas', 'overview', 'settings'];

function setScreen(target) {
  if (!target) return;
  const screens = document.querySelectorAll('.screen');
  let exists = false;
  screens.forEach((s) => {
    const isActive = s.dataset.screen === target;
    if (isActive) exists = true;
    s.classList.toggle('screen-active', isActive);
  });
  if (!exists) return;

  // sync side menu buttons
  const buttons = document.querySelectorAll('.side-menu .nav-btn');
  buttons.forEach((b) => {
    const isActive = b.dataset.screenTarget === target;
    b.classList.toggle('nav-active', isActive);
  });

  renderAll();
}

function getCurrentScreen() {
  const active = document.querySelector('.screen.screen-active');
  return active && active.dataset.screen ? active.dataset.screen : 'home';
}
  function applySettings() {
    const root = document.documentElement;
    THEMES.forEach((t) => root.classList.remove('theme-' + t));
    FONTS.forEach((f) => root.classList.remove('font-' + f));
    root.classList.add('theme-' + (state.settings.theme || 'sand'));
    root.classList.add('font-' + (state.settings.fontSize || 'normal'));

    document.querySelectorAll('input[name="theme"]').forEach((i) => {
      i.checked = i.value === state.settings.theme;
    });
    document.querySelectorAll('input[name="font"]').forEach((i) => {
      i.checked = i.value === state.settings.fontSize;
    });

    const ideaCb = document.getElementById('setting-show-idea');
    if (ideaCb) ideaCb.checked = !!state.settings.showIdeaOnHome;
    const finCb = document.getElementById('setting-show-finance');
    if (finCb) finCb.checked = !!state.settings.showFinanceOnHome;
    const startCb = document.getElementById('setting-start-overview');
    if (startCb) startCb.checked = state.settings.startScreen === 'overview';
  }

  function setStartScreen() {
    const start = state.settings.startScreen || 'home';
    setScreen(start);
  }

  const todayISO = () => new Date().toISOString().slice(0, 10);
  const monthOf = (d) => d.slice(0, 7);
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const setText = (id, txt) => {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (el) el.textContent = txt;
  };


  function canUseNotifications() {
    return 'Notification' in window && 'serviceWorker' in navigator;
  }

  function requestNotificationPermissionOnce() {
    try {
      const key = 'friday_notify_permission_requested';
      if (!canUseNotifications()) return;
      if (localStorage.getItem(key) === '1') return;
      if (Notification.permission === 'default') {
        Notification.requestPermission().finally(() => {
          localStorage.setItem(key, '1');
        });
      } else {
        localStorage.setItem(key, '1');
      }
    } catch (e) {
      console.warn('Notification permission request failed', e);
    }
  }

  function showTaskNotification(task) {
    if (!canUseNotifications()) return;
    const title = 'Напоминание: скоро задача';
    const body = (task.dueTime ? task.dueTime.slice(0,5) + ' · ' : '') + task.title;
    const options = {
      body,
      icon: 'icons/logo-friday.png',
      badge: 'icons/logo-friday.png'
    };

    try {
      navigator.serviceWorker.ready
        .then((reg) => {
          if (reg.showNotification) {
            reg.showNotification(title, options);
          } else if (Notification.permission === 'granted') {
            new Notification(title, options);
          }
        })
        .catch(() => {
          if (Notification.permission === 'granted') {
            new Notification(title, options);
          }
        });
    } catch (e) {
      console.warn('Notification error', e);
    }
  }

  function shouldNotifyTask(task, now) {
    if (!task || task.status !== 'active') return false;
    if (!task.dueDate || !task.dueTime) return false;
    if (task.notified) return false;

    const dueISO = task.dueDate + 'T' + task.dueTime;
    const due = new Date(dueISO);
    if (Number.isNaN(due.getTime())) return false;

    const diff = due.getTime() - now.getTime();
    return diff <= 20 * 60 * 1000 && diff >= 0;
  }

  function initTaskNotifications() {
    if (!canUseNotifications()) return;
    requestNotificationPermissionOnce();

    setInterval(() => {
      if (!state || !Array.isArray(state.tasks) || !state.tasks.length) return;
      const now = new Date();
      let changed = false;

      state.tasks.forEach((t) => {
        if (shouldNotifyTask(t, now)) {
          showTaskNotification(t);
          t.notified = true;
          changed = true;
        }
      });

      if (changed) {
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(state));
        } catch (e) {
          console.warn('Save after notify failed', e);
        }
      }
    }, 30000);
  }

  // NAV (side drawer)
  $$('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.screenTarget;
      setScreen(target);
    });
  });



  // Settings controls
  document.addEventListener('change', function (e) {
    const t = e.target;
    if (t.name === 'theme') {
      state.settings.theme = t.value;
      saveState();
      applySettings();
    }
    if (t.name === 'font') {
      state.settings.fontSize = t.value;
      saveState();
      applySettings();
    }
    if (t.id === 'setting-show-idea') {
      state.settings.showIdeaOnHome = t.checked;
      saveState();
      renderHome();
    }
    if (t.id === 'setting-show-finance') {
      state.settings.showFinanceOnHome = t.checked;
      saveState();
      renderHome();
    }
    if (t.id === 'setting-start-overview') {
      state.settings.startScreen = t.checked ? 'overview' : 'home';
      saveState();
      setStartScreen();
    }
  });

  // Header date
  function renderTopDate() {
    const now = new Date();
    const text = now.toLocaleDateString('ru-RU', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
    setText('top-date', text);
    const h = $('#habits-date-label');
    if (h) h.textContent = `Сегодня · ${text}`;
    const fm = $('#finance-month-label');
    if (fm) fm.textContent = now.toLocaleDateString('ru-RU', {
      month: 'long',
      year: 'numeric'
    });
  }

  // TASKS
  const taskTitle = $('#task-title');
  const taskDue = $('#task-due');
  const taskTime = $('#task-time');
  const taskPriority = $('#task-priority');
  const taskAdd = $('#task-add');
  const tasksList = $('#tasks-list');
  let tasksFilter = 'today';

  $$('.tab[data-tasks-filter]').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('.tab').forEach((t) => t.classList.remove('tab-active'));
      tab.classList.add('tab-active');
      tasksFilter = tab.dataset.tasksFilter || 'today';
      renderTasks();
    });
  });

  if (taskAdd) {
    taskAdd.addEventListener('click', () => {
      const title = (taskTitle.value || '').trim();
      if (!title) return;
      const dueDate = taskDue.value || null;
      const dueTime = taskTime ? (taskTime.value || null) : null;
      const priority = taskPriority.value === 'high' ? 'high' : 'normal';
      state.tasks.push({
        id: crypto.randomUUID(),
        title,
        dueDate,
        dueTime,
        priority,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      taskTitle.value = '';
      taskDue.value = '';
      if (taskTime) taskTime.value = '';
      taskPriority.value = 'normal';
      saveState();
      renderTasks();
      renderHome();
      renderOverview();
    });
  }

  function toggleTask(id) {
    state.tasks = state.tasks.map((t) =>
      t.id === id
        ? {
            ...t,
            status: t.status === 'active' ? 'done' : 'active',
            updatedAt: new Date().toISOString()
          }
        : t
    );
    saveState();
    renderTasks();
    renderHome();
    renderOverview();
  }

  function removeTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveState();
    renderTasks();
    renderHome();
    renderOverview();
  }

  function selectTasks() {
    const today = todayISO();
    if (tasksFilter === 'today') {
      return state.tasks.filter((t) => t.status === 'active' && t.dueDate === today);
    }
    if (tasksFilter === 'active') {
      return state.tasks.filter((t) => t.status === 'active');
    }
    if (tasksFilter === 'overdue') {
      return state.tasks.filter(
        (t) => t.status === 'active' && t.dueDate && t.dueDate < today
      );
    }
    if (tasksFilter === 'done') {
      return state.tasks.filter((t) => t.status === 'done');
    }
    return state.tasks.filter((t) => t.status === 'active');
  }

  function updateTaskTabsCounts() {
    const today = todayISO();
    const activeAll = state.tasks.filter((t) => t.status === 'active');
    const todayCount = activeAll.filter((t) => t.dueDate === today).length;
    const overdueCount = activeAll.filter((t) => t.dueDate && t.dueDate < today).length;
    const doneCount = state.tasks.filter((t) => t.status === 'done').length;

    const tabToday = document.querySelector('.tab[data-tasks-filter="today"]');
    if (tabToday)
      tabToday.textContent = 'Сегодня' + (todayCount ? ' (' + todayCount + ')' : '');

    const tabActive = document.querySelector('.tab[data-tasks-filter="active"]');
    if (tabActive)
      tabActive.textContent =
        'Активные' + (activeAll.length ? ' (' + activeAll.length + ')' : '');

    const tabOverdue = document.querySelector('.tab[data-tasks-filter="overdue"]');
    if (tabOverdue)
      tabOverdue.textContent =
        'Просроченные' + (overdueCount ? ' (' + overdueCount + ')' : '');

    const tabDone = document.querySelector('.tab[data-tasks-filter="done"]');
    if (tabDone)
      tabDone.textContent = 'Выполненные' + (doneCount ? ' (' + doneCount + ')' : '');
  }

  function renderTasks() {
    if (!tasksList) return;
    updateTaskTabsCounts();
    const list = selectTasks();
    tasksList.innerHTML = '';
    if (!list.length) {
      const div = document.createElement('div');
      div.className = 'card';
      div.innerHTML =
        '<div class="muted">Здесь появятся задачи по выбранному фильтру.</div>';
      tasksList.appendChild(div);
      return;
    }
    list.forEach((t) => {
      const card = document.createElement('div');
      card.className = 'card';
      const row = document.createElement('div');
      row.className = 'task-row';
      const dot = document.createElement('div');
      dot.className = 'task-dot';
      if (t.priority === 'high') dot.style.backgroundColor = 'var(--accent-red)';
      const box = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'task-title';
      title.textContent = t.title;
      const meta = document.createElement('div');
      meta.className = 'task-meta';
      const timeText = t.dueTime ? ' ' + t.dueTime.slice(0,5) : '';
      const due = t.dueDate
        ? (t.dueDate < todayISO() ? 'Просрочено · ' : 'До ') + t.dueDate + timeText
        : 'Без срока';
      meta.textContent = due;
      box.appendChild(title);
      box.appendChild(meta);
      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.flexDirection = 'column';
      right.style.alignItems = 'flex-end';
      right.style.gap = '4px';
      if (t.priority === 'high') {
        const tag = document.createElement('div');
        tag.className = 'tag-pill';
        tag.textContent = 'Важно';
        right.appendChild(tag);
      }
      const complete = document.createElement('span');
      complete.className = 'action-icon';
      complete.textContent = '✓';
      complete.onclick = () => toggleTask(t.id);
      const del = document.createElement('span');
      del.className = 'action-icon';
      del.textContent = '✕';
      del.onclick = () => removeTask(t.id);
      right.appendChild(complete);
      right.appendChild(del);
      row.appendChild(dot);
      row.appendChild(box);
      row.appendChild(right);
      card.appendChild(row);
      tasksList.appendChild(card);
    });
  }

  // HABITS
  const habitsGrid = $('#habits-grid');
  const habitsCompletedEl = $('#habits-completed');
  const habitsTotalEl = $('#habits-total');
  const habitsStreakEl = $('#habits-streak');
  const habitName = $('#habit-name');
  const habitTarget = $('#habit-target');
  const habitAdd = $('#habit-add');

  if (habitAdd) {
    habitAdd.addEventListener('click', () => {
      const name = (habitName.value || '').trim();
      if (!name) return;
      const target = parseInt(habitTarget.value || '1', 10) || 1;
      state.habits.push({ id: crypto.randomUUID(), name, target });
      habitName.value = '';
      habitTarget.value = '1';
      saveState();
      renderHabits();
      renderHome();
      renderOverview();
    });
  }

  function addHabitProgress(habitId) {
    const d = todayISO();
    let log = state.habitLogs.find((l) => l.habitId === habitId && l.date === d);
    if (!log) {
      log = { habitId, date: d, value: 0 };
      state.habitLogs.push(log);
    }
    log.value += 1;
    saveState();
    renderHabits();
    renderHome();
    renderOverview();
  }

  function removeHabit(habitId) {
    state.habits = state.habits.filter((h) => h.id !== habitId);
    state.habitLogs = state.habitLogs.filter((l) => l.habitId !== habitId);
    saveState();
    renderHabits();
    renderHome();
    renderOverview();
  }

  function habitPct(h, date) {
    const log = state.habitLogs.find((l) => l.habitId === h.id && l.date === date);
    if (!log) return 0;
    return Math.min(1, log.value / h.target);
  }

  function calcHabitStreak() {
    if (!state.habitLogs.length) return 0;
    let streak = 0;
    let current = new Date(todayISO());
    // streak: подряд дни, где есть хоть один лог
    for (;;) {
      const iso = current.toISOString().slice(0, 10);
      const has = state.habitLogs.some((l) => l.date === iso);
      if (!has) break;
      streak++;
      current.setDate(current.getDate() - 1);
    }
    return streak;
  }

  function renderHabits() {
    if (!habitsGrid) return;
    const today = todayISO();
    habitsGrid.innerHTML = '';
    if (!state.habits.length) {
      const c = document.createElement('div');
      c.className = 'card';
      c.innerHTML =
        '<div class="muted">Добавьте свои ритуалы: вода, спорт, чтение.</div>';
      habitsGrid.appendChild(c);
    } else {
      state.habits.forEach((h) => {
        const pct = habitPct(h, today);
        const card = document.createElement('div');
        card.className = 'habit-card';

        const header = document.createElement('div');
        header.className = 'habit-header';

        const name = document.createElement('div');
        name.className = 'habit-name';
        name.textContent = h.name;

        const del = document.createElement('button');
        del.className = 'habit-delete';
        del.textContent = '✕';
        del.onclick = () => removeHabit(h.id);

        header.appendChild(name);
        header.appendChild(del);

        const lbl = document.createElement('div');
        lbl.className = 'habit-progress-label';
        lbl.textContent = `${Math.round(pct * 100)}% из ${h.target}`;

        const bar = document.createElement('div');
        bar.className = 'progress-bar';
        const fill = document.createElement('div');
        fill.className = 'progress-fill';
        fill.style.width = `${pct * 100}%`;
        bar.appendChild(fill);

        const btn = document.createElement('button');
        btn.className = 'habit-add-btn';
        btn.textContent = '+ шаг';
        btn.onclick = () => addHabitProgress(h.id);

        card.append(header, lbl, bar, btn);
        habitsGrid.appendChild(card);
      });
    }

    const completed = state.habits.filter((h) => habitPct(h, today) >= 1).length;
    const total = state.habits.length;
    if (habitsCompletedEl) habitsCompletedEl.textContent = `${completed}-${total || 0}`;
    if (habitsTotalEl) habitsTotalEl.textContent = total;
    if (habitsStreakEl) habitsStreakEl.textContent = calcHabitStreak();
  }

  // FINANCE
  const financeType = $('#finance-type');
  const financeAmount = $('#finance-amount');
  const financeDate = $('#finance-date');
  const financeCategory = $('#finance-category');
  const financeNote = $('#finance-note');
  const financeAdd = $('#finance-add');
  const financeList = $('#finance-list');

  if (financeDate) financeDate.value = todayISO();

  if (financeAdd) {
    financeAdd.addEventListener('click', () => {
      const type = financeType.value === 'income' ? 'income' : 'expense';
      const amount = parseFloat((financeAmount.value || '0').replace(',', '.'));
      if (!amount || amount <= 0) return;
      const date = financeDate.value || todayISO();
      const category = (financeCategory.value || 'Общее').trim();
      const note = (financeNote.value || '').trim();
      state.tx.push({
        id: crypto.randomUUID(),
        type,
        amount,
        category,
        note,
        date
      });
      financeAmount.value = '';
      financeNote.value = '';
      saveState();
      renderFinance();
      renderHome();
      renderOverview();
    });
  }

  function renderFinance() {
    if (!financeList) return;
    const month = monthOf(todayISO());
    const monthTx = state.tx.filter((t) => monthOf(t.date) === month);
    const income = monthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expense = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    setText('finance-income', `${income} ₽`);
    setText('finance-expense', `${expense} ₽`);
    setText('finance-balance', `${income - expense} ₽`);
    financeList.innerHTML = '';
    state.tx
      .slice()
      .reverse()
      .forEach((t) => {
        const card = document.createElement('div');
        card.className = 'card';
        const row = document.createElement('div');
        row.className = 'task-row';
        const dot = document.createElement('div');
        dot.className = 'task-dot';
        dot.style.backgroundColor =
          t.type === 'income'
            ? 'var(--accent-green)'
            : 'var(--accent-orange)';
        const box = document.createElement('div');
        const title = document.createElement('div');
        title.className = 'task-title';
        title.textContent =
          (t.type === 'income' ? '+' : '-') + t.amount + ' · ' + t.category;
        const meta = document.createElement('div');
        meta.className = 'task-meta';
        meta.textContent = t.date + (t.note ? ' · ' + t.note : '');
        box.appendChild(title);
        box.appendChild(meta);
        row.appendChild(dot);
        row.appendChild(box);
        card.appendChild(row);
        financeList.appendChild(card);
      });
  }

  // IDEAS + MODAL
  const ideaTitle = $('#idea-title');
  const ideaDesc = $('#idea-desc');
  const ideaAdd = $('#idea-add');
  const ideasList = $('#ideas-list');

  const ideaModal = $('#idea-modal');
  const ideaModalTitle = $('#idea-modal-title');
  const ideaModalBody = $('#idea-modal-body');
  const ideaModalDate = $('#idea-modal-date');
  const ideaModalClose = $('#idea-modal-close');
  const ideaModalCancel = $('#idea-modal-cancel');
  const ideaModalDelete = $('#idea-modal-delete');

  let currentIdeaId = null;

  if (ideaAdd) {
    ideaAdd.addEventListener('click', () => {
      const title = (ideaTitle.value || '').trim();
      if (!title) return;
      const desc = (ideaDesc.value || '').trim();
      state.ideas.push({
        id: crypto.randomUUID(),
        title,
        description: desc || null,
        createdAt: new Date().toISOString()
      });
      ideaTitle.value = '';
      ideaDesc.value = '';
      saveState();
      renderIdeas();
      renderHome();
      renderOverview();
    });
  }

  function openIdeaModal(idea) {
    if (!ideaModal) return;
    currentIdeaId = idea.id;
    ideaModalTitle.textContent = idea.title;
    ideaModalBody.textContent = idea.description || 'Без описания';
    ideaModalDate.textContent = new Date(idea.createdAt).toLocaleDateString('ru-RU');
    ideaModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeIdeaModal() {
    if (!ideaModal) return;
    ideaModal.classList.remove('active');
    document.body.style.overflow = '';
    currentIdeaId = null;
  }

  function deleteCurrentIdea() {
    if (!currentIdeaId) return;
    state.ideas = state.ideas.filter((i) => i.id !== currentIdeaId);
    saveState();
    renderIdeas();
    renderHome();
    renderOverview();
    closeIdeaModal();
  }

  function renderIdeas() {
    if (!ideasList) return;
    ideasList.innerHTML = '';
    if (!state.ideas.length) {
      const c = document.createElement('div');
      c.className = 'card';
      c.innerHTML =
        '<div class="muted">Фиксируй идеи — Friday сложит их аккуратно.</div>';
      ideasList.appendChild(c);
      return;
    }

    state.ideas
      .slice()
      .reverse()
      .forEach((i) => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.cursor = 'pointer';

        const t = document.createElement('div');
        t.className = 'task-title';
        t.textContent = i.title;
        card.appendChild(t);

        const meta = document.createElement('div');
        meta.className = 'task-meta';
        meta.textContent = new Date(i.createdAt).toLocaleDateString('ru-RU');
        card.appendChild(meta);

        card.addEventListener('click', () => openIdeaModal(i));
        ideasList.appendChild(card);
      });
  }

  if (ideaModal) {
    ideaModal.addEventListener('click', (e) => {
      if (e.target === ideaModal) {
        closeIdeaModal();
      }
    });
  }
  if (ideaModalClose) ideaModalClose.addEventListener('click', closeIdeaModal);
  if (ideaModalCancel) ideaModalCancel.addEventListener('click', closeIdeaModal);
  if (ideaModalDelete) ideaModalDelete.addEventListener('click', deleteCurrentIdea);

  // OVERVIEW & HOME
  function renderOverview() {
    const done = state.tasks.filter((t) => t.status === 'done').length;
    const total = state.tasks.length;
    setText('ov-tasks', `${done} из ${total} задач выполнено`);

    const uniqueDays = new Set(state.habitLogs.map((l) => l.date)).size;
    setText('ov-habits', `Привычек: ${state.habits.length}, активные дни: ${uniqueDays}`);

    const totalIncome = state.tx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpense = state.tx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    setText(
      'ov-finance',
      `Доход: ${totalIncome} ₽, расход: ${totalExpense} ₽, баланс: ${
        totalIncome - totalExpense
      } ₽`
    );

    setText('ov-ideas', `Всего идей: ${state.ideas.length}`);
  }

  function renderHome() {
    const today = todayISO();
    const tasksToday = state.tasks.filter(
      (t) => t.status === 'active' && t.dueDate === today
    ).length;
    const overdue = state.tasks.filter(
      (t) => t.status === 'active' && t.dueDate && t.dueDate < today
    ).length;
    const doneToday = state.tasks.filter(
      (t) => t.status === 'done' && (t.updatedAt || '').slice(0, 10) === today
    ).length;
    const incomeToday = state.tx
      .filter((t) => t.type === 'income' && t.date === today)
      .reduce((s, t) => s + t.amount, 0);
    const expenseToday = state.tx
      .filter((t) => t.type === 'expense' && t.date === today)
      .reduce((s, t) => s + t.amount, 0);
    const habitsTotal = state.habits.length;
    const habitsDone = state.habits.filter((h) => habitPct(h, today) >= 1).length;
    const habitsPct = habitsTotal
      ? Math.round((habitsDone / habitsTotal) * 100)
      : 0;

    setText('home-tasks-today', `${tasksToday} / ${doneToday} (${overdue} проср.)`);
    setText('home-habits-progress', `${habitsPct}%`);
    setText('home-balance-day', `${incomeToday - expenseToday} ₽`);

    const homeImportant = document.getElementById('home-important');
    if (homeImportant) {
      const pinned = state.tasks.filter(
        (t) => t.priority === 'high' && t.status === 'active'
      );
      if (!pinned.length) {
        homeImportant.innerHTML =
          '<div class="muted">Отметьте важные задачи — они будут тут.</div>';
      } else {
        homeImportant.innerHTML = '';
        pinned.slice(0, 3).forEach((t) => {
          const row = document.createElement('div');
          row.className = 'task-row';
          const dot = document.createElement('div');
          dot.className = 'task-dot';
          dot.style.backgroundColor = 'var(--accent-red)';
          const box = document.createElement('div');
          box.className = 'task-title';
          box.textContent = t.title;
          row.appendChild(dot);
          row.appendChild(box);
          homeImportant.appendChild(row);
        });
      }
    }

    const homeIdea = document.getElementById('home-idea');
    if (homeIdea) {
      const label =
        homeIdea.previousElementSibling &&
        homeIdea.previousElementSibling.classList.contains('section-label')
          ? homeIdea.previousElementSibling
          : null;

      if (!state.settings.showIdeaOnHome) {
        homeIdea.style.display = 'none';
        if (label) label.style.display = 'none';
      } else {
        homeIdea.style.display = '';
        if (label) label.style.display = '';
        if (!state.ideas.length) {
          homeIdea.innerHTML =
            '<div class="muted">Запишите идею — Friday подкинет её первой.</div>';
        } else {
          const last = state.ideas[state.ideas.length - 1];
          homeIdea.innerHTML = `<div class="task-title">${last.title}</div>`;
        }
      }
    }

    const balanceEl = document.getElementById('home-balance-day');
    if (balanceEl) {
      const metric = balanceEl.closest('.hero-metric');
      if (metric) {
        metric.style.display = state.settings.showFinanceOnHome ? '' : 'none';
      }
    }
  }

  function renderAll() {
    applySettings();
    renderTopDate();
    renderTasks();
    renderHabits();
    renderFinance();
    renderIdeas();
    renderOverview();
    renderHome();
  }

  renderAll();
  setStartScreen();
  initTaskNotifications();

// Swipe: from left edge to right opens menu; horizontal swipe switches screens when menu is open

(function initSideMenuSwipe() {
  const menu = document.getElementById('side-menu');
  const backdrop = document.getElementById('side-menu-backdrop');
  const content = document.querySelector('.content');
  if (!menu || !backdrop || !content) return;

  function openMenu() {
    menu.style.transform = 'translateX(0)';
    backdrop.style.opacity = '1';
    backdrop.style.pointerEvents = 'auto';
  }

  function closeMenu() {
    menu.style.transform = 'translateX(-110%)';
    backdrop.style.opacity = '0';
    backdrop.style.pointerEvents = 'none';
  }

  // close on backdrop tap
  backdrop.addEventListener('click', closeMenu);

  // close on nav click
  menu.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenu();
    });
  });

  let startX = null;
  let startY = null;
  let startTime = 0;

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    // only from left edge
    if (t.clientX > 24) return;
    startX = t.clientX;
    startY = t.clientY;
    startTime = Date.now();
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (startX === null || e.changedTouches.length !== 1) {
      startX = null;
      return;
    }

    const t = e.changedTouches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    const dt = Date.now() - startTime;

    startX = null;

    if (dt > 400) return;
    if (Math.abs(dx) < 50) return;
    if (Math.abs(dx) <= Math.abs(dy)) return;

    if (dx > 0) {
      openMenu();
    }
  }, { passive: true });
})();

})();