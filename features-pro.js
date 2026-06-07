// ── Curated Workspace Pro v11.0 — New Features ──────────────
// Habit Tracker, Code Snippets, Password Vault, Focus Mode,
// Data Export/Import, Pomodoro Analytics, Theme Builder,
// Command Palette Enhancements, Notification Center, Onboarding

// script.js already runs under 'use strict', so we inherit that.
// Helpers are exposed on window by script.js.

// ── 1. NOTES VAULT WITH MARKDOWN ──────────────────────────
const NOTES_KEY = 'cw-pro-notes';
let currentNoteId = null;

function getNotes() { try { return JSON.parse(localStorage.getItem(NOTES_KEY)) || []; } catch { return []; } }
function saveNotes(n) { localStorage.setItem(NOTES_KEY, JSON.stringify(n)); }

let _notesProInit = false;
function initNotesPro() {
  if (!$('notes-list')) return;
  renderNotesList();
  setDefaultExpenseDate();
  setMeetingDefaults();
  if (_notesProInit) return;
  _notesProInit = true;

  $('btn-note-new')?.addEventListener('click', () => createNewNote());
  $('btn-note-save')?.addEventListener('click', () => saveCurrentNote());
  $('btn-note-preview')?.addEventListener('click', () => previewNote());
  $('notes-search')?.addEventListener('input', (e) => renderNotesList(e.target.value));
}

function createNewNote() {
  currentNoteId = null;
  $('note-title').value = '';
  $('note-content').value = '';
  $('note-status').textContent = 'Unsaved';
  $('note-title').focus();
}

function saveCurrentNote() {
  const title = $('note-title')?.value.trim();
  const content = $('note-content')?.value.trim();
  if (!title && !content) return;

  const notes = getNotes();
  if (currentNoteId) {
    const note = notes.find(n => n.id === currentNoteId);
    if (note) {
      note.title = title;
      note.content = content;
      note.updated = Date.now();
    }
  } else {
    const newNote = {
      id: Date.now().toString(),
      title: title || 'Untitled',
      content,
      created: Date.now(),
      updated: Date.now()
    };
    notes.unshift(newNote);
    currentNoteId = newNote.id;
  }
  saveNotes(notes);
  $('note-status').textContent = `Saved ${new Date().toLocaleTimeString()}`;
  renderNotesList();
}

function renderNotesList(search = '') {
  const list = $('notes-list');
  if (!list) return;
  let notes = getNotes();

  if (search) {
    const ls = search.toLowerCase();
    notes = notes.filter(n =>
      n.title.toLowerCase().includes(ls) ||
      n.content.toLowerCase().includes(ls)
    );
  }

  if (!notes.length) {
    list.innerHTML = `<p style="font-size:12px;color:#52525b">${search ? 'No notes match search.' : 'No notes yet. Create your first note!'}</p>`;
    return;
  }

  list.innerHTML = notes.map(n => {
    const excerpt = n.content.slice(0, 80).replace(/[#*`_\[\]]/g, '');
    return `<div style="padding:10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:pointer;transition:all .15s" 
      onmouseenter="this.style.borderColor='rgba(167,139,250,.4)'" 
      onmouseleave="this.style.borderColor='rgba(255,255,255,.07)'"
      onclick="loadNote('${n.id}')">
      <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0 0 4px">${esc(n.title)}</p>
      <p style="font-size:11px;color:#52525b;margin:0 0 4px;line-height:1.4">${esc(excerpt)}${n.content.length > 80 ? '…' : ''}</p>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:10px;color:#3a3840">${ago(n.updated)}</span>
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px;padding:2px" 
          onclick="event.stopPropagation();deleteNote('${n.id}')" title="Delete">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

function loadNote(id) {
  const notes = getNotes();
  const note = notes.find(n => n.id === id);
  if (!note) return;
  currentNoteId = id;
  $('note-title').value = note.title;
  $('note-content').value = note.content;
  $('note-status').textContent = `Loaded · Last updated ${ago(note.updated)}`;
}

function deleteNote(id) {
  if (!confirm('Delete this note?')) return;
  const notes = getNotes().filter(n => n.id !== id);
  saveNotes(notes);
  if (currentNoteId === id) createNewNote();
  renderNotesList();
}

function previewNote() {
  const content = $('note-content')?.value || '';
  const preview = $('note-preview');
  const contentEl = $('note-preview-content');
  if (!preview || !contentEl) return;

  // Simple markdown renderer — escape first, then apply inline patterns
  let html = esc(content)
    .replace(/^### (.+)$/gm, '<h3 style="color:#c4b5fd;margin:12px 0 6px;font-size:14px">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 style="color:#a78bfa;margin:14px 0 8px;font-size:16px">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 style="color:#8b5cf6;margin:16px 0 10px;font-size:18px">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#f4f4f5">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code style="background:rgba(124,58,237,.1);padding:2px 6px;border-radius:4px;font-size:11px">$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#7c3aed;text-decoration:underline">$1</a>')
    .replace(/^- (.+)$/gm, '<div style="padding:2px 0 2px 16px">• $1</div>')
    .replace(/^&gt; (.+)$/gm, '<blockquote style="border-left:3px solid #7c3aed;padding-left:10px;margin:6px 0;color:#71717a;font-style:italic">$1</blockquote>')
    .replace(/\n/g, '<br>');

  contentEl.innerHTML = html;
  preview.style.display = 'block';
}

function insertMarkdown(before, after) {
  const ta = $('note-content');
  if (!ta) return;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const text = ta.value;
  const selected = text.slice(start, end);
  ta.value = text.slice(0, start) + before + selected + after + text.slice(end);
  ta.focus();
  ta.selectionStart = start + before.length;
  ta.selectionEnd = start + before.length + selected.length;
}

// Make insertMarkdown globally accessible
window.insertMarkdown = insertMarkdown;

// ── 2. EXPENSE TRACKER ──────────────────────────────────
const EXPENSES_KEY = 'cw-pro-expenses';

function getExpenses() { try { return JSON.parse(localStorage.getItem(EXPENSES_KEY)) || []; } catch { return []; } }
function saveExpenses(e) { localStorage.setItem(EXPENSES_KEY, JSON.stringify(e)); }

const CATEGORY_ICONS = { food: '🍔', transport: '🚗', shopping: '🛍️', bills: '📄', entertainment: '🎬', health: '💊', other: '📦' };
const CATEGORY_COLORS = { food: '#f59e0b', transport: '#3b82f6', shopping: '#ec4899', bills: '#ef4444', entertainment: '#8b5cf6', health: '#10b981', other: '#6b7280' };

let _expensesInit = false;
function initExpenses() {
  if (!$('expenses-list')) return;
  renderExpenses();
  if (_expensesInit) return;
  _expensesInit = true;
  $('btn-expense-add')?.addEventListener('click', addExpense);
  $('expense-filter')?.addEventListener('change', (e) => renderExpenses(e.target.value));
  $('btn-expenses-clear')?.addEventListener('click', clearPastExpenses);
}

function addExpense() {
  const desc = $('expense-desc')?.value.trim();
  const amount = parseFloat($('expense-amount')?.value);
  const category = $('expense-category')?.value;
  const date = $('expense-date')?.value;

  if (!desc || !amount || amount <= 0 || amount > 1e7) {
    alert('Please enter a description and a valid positive amount.');
    return;
  }

  const expenses = getExpenses();
  expenses.unshift({
    id: Date.now().toString(),
    desc,
    amount,
    category,
    date: date || new Date().toISOString().split('T')[0],
    created: Date.now()
  });
  saveExpenses(expenses);

  // Clear form fully
  const descEl = $('expense-desc'), amtEl = $('expense-amount'),
        catEl = $('expense-category'), dateEl = $('expense-date');
  if (descEl) descEl.value = '';
  if (amtEl) amtEl.value = '';
  if (catEl) catEl.value = 'food';
  if (dateEl) dateEl.value = new Date().toISOString().split('T')[0];

  renderExpenses();
}

function renderExpenses(filter = 'all') {
  const list = $('expenses-list');
  if (!list) return;

  let expenses = getExpenses();
  if (filter !== 'all') {
    expenses = expenses.filter(e => e.category === filter);
  }

  // Update total
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  $('expenses-total').textContent = `$${total.toFixed(2)}`;

  if (!expenses.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No expenses recorded.</p>';
    renderExpenseCategories([]);
    renderExpenseChart([]);
    return;
  }

  list.innerHTML = expenses.slice(0, 50).map(e => `
    <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05)">
      <span style="font-size:16px">${CATEGORY_ICONS[e.category] || '📦'}</span>
      <div style="flex:1">
        <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0">${esc(e.desc)}</p>
        <p style="font-size:10px;color:#52525b;margin:2px 0 0">${e.date}</p>
      </div>
      <span style="font-size:13px;font-weight:700;color:#f4f4f5">$${e.amount.toFixed(2)}</span>
      <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteExpense('${e.id}')">✕</button>
    </div>
  `).join('');

  renderExpenseCategories(expenses);
  renderExpenseChart(expenses);
}

function renderExpenseCategories(expenses) {
  const container = $('expense-categories');
  if (!container) return;

  if (!expenses.length) {
    container.innerHTML = '<p style="font-size:12px;color:#52525b">No expenses yet.</p>';
    return;
  }

  const byCategory = {};
  expenses.forEach(e => {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  });

  const total = Object.values(byCategory).reduce((a, b) => a + b, 0);

  container.innerHTML = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, amount]) => {
      const pct = ((amount / total) * 100).toFixed(1);
      const color = CATEGORY_COLORS[cat] || '#6b7280';
      return `<div style="display:flex;flex-direction:column;gap:4px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:12px;color:#d4d4d8">${CATEGORY_ICONS[cat] || '📦'} ${cat.charAt(0).toUpperCase() + cat.slice(1)}</span>
          <span style="font-size:12px;font-weight:600;color:#f4f4f5">$${amount.toFixed(2)} (${pct}%)</span>
        </div>
        <div style="height:6px;border-radius:9999px;background:rgba(255,255,255,.05);overflow:hidden">
          <div style="height:100%;width:${pct}%;background:${color};border-radius:9999px;transition:width .5s ease"></div>
        </div>
      </div>`;
    }).join('');
}

function renderExpenseChart(expenses) {
  const canvas = $('expense-chart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;

  // Clear canvas
  ctx.clearRect(0, 0, width, height);

  if (!expenses.length) {
    ctx.fillStyle = '#52525b';
    ctx.font = '12px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('No data to display', width / 2, height / 2);
    return;
  }

  // Get last 7 days
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }

  const dailyTotals = days.map(day => {
    return expenses
      .filter(e => e.date === day)
      .reduce((sum, e) => sum + e.amount, 0);
  });

  const max = Math.max(...dailyTotals, 1);
  const barWidth = (width - 60) / 7;
  const chartHeight = height - 40;

  // Draw bars
  dailyTotals.forEach((amount, i) => {
    const barHeight = (amount / max) * chartHeight;
    const x = 30 + i * barWidth;
    const y = height - 20 - barHeight;

    // Bar gradient
    const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
    gradient.addColorStop(0, '#7c3aed');
    gradient.addColorStop(1, '#4f46e5');

    ctx.fillStyle = gradient;
    ctx.fillRect(x + 4, y, barWidth - 8, barHeight);

    // Day label
    ctx.fillStyle = '#52525b';
    ctx.font = '9px Inter';
    ctx.textAlign = 'center';
    const dayLabel = new Date(days[i] + 'T00:00:00').toLocaleDateString('en', { weekday: 'short' });
    ctx.fillText(dayLabel, x + barWidth / 2, height - 8);

    // Amount label
    if (amount > 0) {
      ctx.fillStyle = '#a78bfa';
      ctx.font = '9px Inter';
      ctx.fillText(`$${amount.toFixed(0)}`, x + barWidth / 2, y - 4);
    }
  });
}

function deleteExpense(id) {
  if (!confirm('Delete this expense?')) return;
  saveExpenses(getExpenses().filter(e => e.id !== id));
  renderExpenses($('expense-filter')?.value || 'all');
}

function clearPastExpenses() {
  if (!confirm('Delete all expenses from more than 30 days ago?')) return;
  const cutoff = Date.now() - (30 * 24 * 60 * 60 * 1000);
  saveExpenses(getExpenses().filter(e => e.created > cutoff));
  renderExpenses();
}

function setDefaultExpenseDate() {
  const dateInput = $('expense-date');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
}

// ── 3. MEETING SCHEDULER ────────────────────────────────
const MEETINGS_KEY = 'cw-pro-meetings';

function getMeetings() { try { return JSON.parse(localStorage.getItem(MEETINGS_KEY)) || []; } catch { return []; } }
function saveMeetings(m) { localStorage.setItem(MEETINGS_KEY, JSON.stringify(m)); }

let _meetingsInit = false;
function initMeetings() {
  if (!$('meetings-list')) return;
  renderMeetings();
  if (_meetingsInit) return;
  _meetingsInit = true;

  $('btn-meeting-new')?.addEventListener('click', openMeetingModal);
  $('meeting-modal-close')?.addEventListener('click', closeMeetingModal);
  $('meeting-modal-cancel')?.addEventListener('click', closeMeetingModal);
  $('meeting-modal-save')?.addEventListener('click', saveMeeting);
  $('meetings-search')?.addEventListener('input', (e) => renderMeetings(e.target.value));
  $('btn-meetings-clear')?.addEventListener('click', clearPastMeetings);
}

function openMeetingModal() {
  $('meeting-modal').style.display = 'flex';
  $('meeting-title').value = '';
  $('meeting-date').value = new Date().toISOString().split('T')[0];
  $('meeting-time').value = '09:00';
  $('meeting-attendees').value = '';
  $('meeting-link').value = '';
  $('meeting-notes').value = '';
  $('meeting-title').focus();
}

function closeMeetingModal() {
  $('meeting-modal').style.display = 'none';
}

function saveMeeting() {
  const title = $('meeting-title')?.value.trim();
  const date = $('meeting-date')?.value;
  const time = $('meeting-time')?.value;
  const attendees = $('meeting-attendees')?.value.trim();
  const link = $('meeting-link')?.value.trim();
  const notes = $('meeting-notes')?.value.trim();

  if (!title || !date || !time) {
    alert('Please fill in title, date, and time.');
    return;
  }

  const meetings = getMeetings();
  meetings.push({
    id: Date.now().toString(),
    title,
    date,
    time,
    attendees: attendees ? attendees.split(',').map(a => a.trim()).filter(Boolean) : [],
    link,
    notes,
    created: Date.now()
  });

  // Sort by date/time
  meetings.sort((a, b) => {
    const da = new Date(a.date + 'T' + a.time);
    const db = new Date(b.date + 'T' + b.time);
    return da - db;
  });

  saveMeetings(meetings);
  closeMeetingModal();
  renderMeetings();
}

function renderMeetings(search = '') {
  const list = $('meetings-list');
  const today = $('meetings-today');
  const week = $('meetings-week');

  if (!list) return;

  let meetings = getMeetings();
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  if (search) {
    const ls = search.toLowerCase();
    meetings = meetings.filter(m =>
      m.title.toLowerCase().includes(ls) ||
      m.attendees.some(a => a.toLowerCase().includes(ls))
    );
  }

  // Today's meetings
  const todayMeetings = meetings.filter(m => m.date === todayStr);
  if (today) {
    if (!todayMeetings.length) {
      today.innerHTML = '<p style="font-size:12px;color:#52525b">No meetings scheduled for today.</p>';
    } else {
      today.innerHTML = todayMeetings.map(m => renderMeetingCard(m, true)).join('');
    }
  }

  // This week's meetings
  const weekMeetings = meetings.filter(m => {
    const md = new Date(m.date + 'T' + m.time);
    return md > now && md <= weekFromNow;
  });
  if (week) {
    if (!weekMeetings.length) {
      week.innerHTML = '<p style="font-size:12px;color:#52525b">No upcoming meetings this week.</p>';
    } else {
      week.innerHTML = weekMeetings.map(m => renderMeetingCard(m, false)).join('');
    }
  }

  // All meetings
  if (!meetings.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No meetings scheduled.</p>';
  } else {
    list.innerHTML = meetings.map(m => renderMeetingCard(m, false, true)).join('');
  }
}

function safeMeetingLink(link) {
  if (!link) return '';
  try { const u = new URL(link); return (u.protocol === 'http:' || u.protocol === 'https:') ? link : ''; } catch { return ''; }
}

function renderMeetingCard(meeting, showTimeOnly = false, showDelete = false) {
  const md = new Date(meeting.date + 'T' + meeting.time);
  const isPast = md < new Date();
  const isToday = meeting.date === new Date().toISOString().split('T')[0];

  const timeDisplay = showTimeOnly ? md.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }) :
    isToday ? `Today at ${md.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}` :
    md.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' }) + ' at ' + md.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });

  const safeLink = safeMeetingLink(meeting.link);
  return `<div style="padding:10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid ${isPast ? 'rgba(255,255,255,.05)' : 'rgba(167,139,250,.2)'};opacity:${isPast ? '0.6' : '1'}">
    <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:6px">
      <div style="flex:1">
        <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0">${esc(meeting.title)}</p>
        <p style="font-size:11px;color:#7c3aed;margin:2px 0 0">${timeDisplay}</p>
      </div>
      ${showDelete ? `<button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteMeeting('${meeting.id}')">✕</button>` : ''}
    </div>
    ${meeting.attendees.length ? `<p style="font-size:10px;color:#52525b;margin:4px 0 0">👥 ${esc(meeting.attendees.join(', '))}</p>` : ''}
    ${safeLink ? `<a href="${esc(safeLink)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#7c3aed;text-decoration:none">🔗 Join meeting</a>` : ''}
  </div>`;
}

function deleteMeeting(id) {
  if (!confirm('Delete this meeting?')) return;
  saveMeetings(getMeetings().filter(m => m.id !== id));
  renderMeetings($('meetings-search')?.value || '');
}

function clearPastMeetings() {
  if (!confirm('Delete all meetings that have already ended?')) return;
  const now = new Date();
  saveMeetings(getMeetings().filter(m => new Date(m.date + 'T' + m.time) >= now));
  renderMeetings();
}

function setMeetingDefaults() {
  const dateInput = $('meeting-date');
  const timeInput = $('meeting-time');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  if (timeInput) timeInput.value = '09:00';
}

// ── 6. HABIT TRACKER ──────────────────────────────────
const HABITS_KEY = 'cw-pro-habits';

function getHabits() { try { return JSON.parse(localStorage.getItem(HABITS_KEY)) || []; } catch { return []; } }
function saveHabits(h) { localStorage.setItem(HABITS_KEY, JSON.stringify(h)); }

const HABIT_ICONS = { exercise: '🏋️', reading: '📚', meditation: '🧘', coding: '💻', writing: '✍️', hydration: '💧', sleep: '😴', learning: '🎓', other: '🎯' };
const HABIT_COLORS = { exercise: '#ef4444', reading: '#3b82f6', meditation: '#8b5cf6', coding: '#10b981', writing: '#f59e0b', hydration: '#06b6d4', sleep: '#6366f1', learning: '#ec4899', other: '#6b7280' };

let _habitsInit = false;
function initHabits() {
  if (!$('habits-list')) return;
  renderHabits();
  if (_habitsInit) return;
  _habitsInit = true;
  $('btn-habit-add')?.addEventListener('click', addHabit);
  $('btn-add-habit')?.addEventListener('click', addHabit);
  $('habit-modal-close')?.addEventListener('click', closeHabitModal);
  $('habit-modal-cancel')?.addEventListener('click', closeHabitModal);
  $('habit-modal-save')?.addEventListener('click', saveHabit);
  $('btn-habits-clear')?.addEventListener('click', clearHabitHistory);
}

function openHabitModal() {
  $('habit-modal').style.display = 'flex';
  $('habit-name').value = '';
  $('habit-category').value = 'other';
  $('habit-goal').value = '30';
  $('habit-name').focus();
}

function closeHabitModal() {
  $('habit-modal').style.display = 'none';
}

function addHabit() {
  openHabitModal();
}

function saveHabit() {
  const name = $('habit-name')?.value.trim();
  const category = $('habit-category')?.value;
  const goal = parseInt($('habit-goal')?.value) || 30;

  if (!name) {
    alert('Please enter a habit name.');
    return;
  }

  const habits = getHabits();
  habits.push({
    id: Date.now().toString(),
    name,
    category,
    goal,
    completions: {}, // { '2024-01-15': true }
    created: Date.now(),
    streak: 0,
    bestStreak: 0
  });

  saveHabits(habits);
  closeHabitModal();
  renderHabits();
}

function renderHabits() {
  const list = $('habits-list');
  const summary = $('habits-summary');
  if (!list) return;

  const habits = getHabits();
  const today = new Date().toISOString().split('T')[0];

  if (!habits.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No habits tracked yet. Start building better habits!</p>';
    if (summary) summary.innerHTML = '';
    return;
  }

  // Calculate stats
  let totalStreaks = 0;
  let totalBestStreaks = 0;
  let todayCompleted = 0;

  list.innerHTML = habits.map(h => {
    // Update streak
    updateHabitStreak(h);
    totalStreaks += h.streak;
    totalBestStreaks += h.bestStreak;
    if (h.completions[today]) todayCompleted++;

    const color = HABIT_COLORS[h.category] || '#6b7280';
    const icon = HABIT_ICONS[h.category] || '🎯';
    const progress = Object.keys(h.completions).length;
    const progressPct = Math.min((progress / h.goal) * 100, 100);
    const isCompletedToday = h.completions[today];

    return `<div style="padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid ${isCompletedToday ? 'rgba(16,185,129,.3)' : 'rgba(255,255,255,.07)'};margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <span style="font-size:18px">${icon}</span>
        <div style="flex:1">
          <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0">${esc(h.name)}</p>
          <p style="font-size:10px;color:#52525b;margin:2px 0 0">Goal: ${h.goal} days · ${progress} completed</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div style="text-align:center">
            <p style="font-family:Manrope;font-size:16px;font-weight:800;color:${color};margin:0;line-height:1">${h.streak}</p>
            <p style="font-size:9px;color:#52525b;margin:2px 0 0">streak</p>
          </div>
          <button class="btn ${isCompletedToday ? 'btn-s' : 'btn-p'}" style="padding:4px 10px;font-size:11px" onclick="toggleHabit('${h.id}')">${isCompletedToday ? '✓ Done' : 'Complete'}</button>
          <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteHabit('${h.id}')">✕</button>
        </div>
      </div>
      <div style="height:4px;border-radius:9999px;background:rgba(255,255,255,.05);overflow:hidden">
        <div style="height:100%;width:${progressPct}%;background:${color};border-radius:9999px;transition:width .5s ease"></div>
      </div>
    </div>`;
  }).join('');

  if (summary) {
    const avgStreak = habits.length ? (totalStreaks / habits.length).toFixed(1) : 0;
    const avgBestStreak = habits.length ? (totalBestStreaks / habits.length).toFixed(1) : 0;
    summary.innerHTML = `
      <div class="g4" style="margin-bottom:16px">
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#a78bfa;margin:0">${habits.length}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Habits</p>
        </div>
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#10b981;margin:0">${todayCompleted}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Done Today</p>
        </div>
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#f59e0b;margin:0">${avgStreak}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Avg Streak</p>
        </div>
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#ec4899;margin:0">${avgBestStreak}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Best Streak</p>
        </div>
      </div>`;
  }
}

function updateHabitStreak(habit) {
  const today = new Date();
  let streak = 0;
  const completions = habit.completions;

  // Count backward from today
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    if (completions[dateStr]) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  habit.streak = streak;
  if (streak > habit.bestStreak) habit.bestStreak = streak;
}

function toggleHabit(id) {
  const habits = getHabits();
  const habit = habits.find(h => h.id === id);
  if (!habit) return;

  const today = new Date().toISOString().split('T')[0];
  if (habit.completions[today]) {
    delete habit.completions[today];
  } else {
    habit.completions[today] = true;
  }

  saveHabits(habits);
  renderHabits();
}

function deleteHabit(id) {
  if (!confirm('Delete this habit?')) return;
  saveHabits(getHabits().filter(h => h.id !== id));
  renderHabits();
}

function clearHabitHistory() {
  if (!confirm('Clear all habit completion history? This cannot be undone.')) return;
  const habits = getHabits().map(h => ({ ...h, completions: {}, streak: 0 }));
  saveHabits(habits);
  renderHabits();
}

// ── 7. CODE SNIPPETS ──────────────────────────────────
const SNIPPETS_KEY = 'cw-pro-snippets';
let _editingSnippetId = null; // tracks which snippet is being edited (null = new)

function getSnippets() { try { return JSON.parse(localStorage.getItem(SNIPPETS_KEY)) || []; } catch { return []; } }
function saveSnippets(s) { localStorage.setItem(SNIPPETS_KEY, JSON.stringify(s)); }

const LANG_ICONS = { javascript: '🟨', python: '🐍', css: '🎨', html: '🌐', sql: '🗃️', bash: '💻', json: '📋', other: '📝' };
const LANG_COLORS = { javascript: '#f59e0b', python: '#3b82f6', css: '#ec4899', html: '#ef4444', sql: '#8b5cf6', bash: '#10b981', json: '#6b7280', other: '#6b7280' };

let _snippetsInit = false;
function initSnippets() {
  if (!$('snippets-list')) return;
  renderSnippets();
  if (_snippetsInit) return;
  _snippetsInit = true;
  $('btn-snippet-add')?.addEventListener('click', openSnippetModal);
  $('snippet-modal-close')?.addEventListener('click', closeSnippetModal);
  $('snippet-modal-cancel')?.addEventListener('click', closeSnippetModal);
  $('snippet-modal-save')?.addEventListener('click', saveSnippet);
  $('snippets-search')?.addEventListener('input', (e) => renderSnippets(e.target.value));
  $('snippet-filter')?.addEventListener('change', (e) => renderSnippets($('snippets-search')?.value || '', e.target.value));
}

function openSnippetModal(id = null) {
  const snippet = id ? getSnippets().find(s => s.id === id) : null;
  _editingSnippetId = id || null;
  $('snippet-modal').style.display = 'flex';
  $('snippet-title').value = snippet?.title || '';
  $('snippet-language').value = snippet?.language || 'javascript';
  $('snippet-code').value = snippet?.code || '';
  $('snippet-tags').value = snippet?.tags?.join(', ') || '';
  $('snippet-title').focus();
}

function closeSnippetModal() {
  $('snippet-modal').style.display = 'none';
  _editingSnippetId = null;
}

function saveSnippet() {
  const title = $('snippet-title')?.value.trim();
  const language = $('snippet-language')?.value;
  const code = $('snippet-code')?.value;
  const tags = $('snippet-tags')?.value.split(',').map(t => t.trim()).filter(Boolean);

  if (!title || !code) {
    alert('Please enter a title and code.');
    return;
  }

  const snippets = getSnippets();
  const existingIdx = _editingSnippetId ? snippets.findIndex(s => s.id === _editingSnippetId) : -1;

  const snippetData = {
    id: _editingSnippetId || Date.now().toString(),
    title,
    language,
    code,
    tags,
    updated: Date.now()
  };

  if (existingIdx >= 0) {
    snippetData.created = snippets[existingIdx].created;
    snippets[existingIdx] = snippetData;
  } else {
    snippetData.created = Date.now();
    snippets.unshift(snippetData);
  }
  _editingSnippetId = null;

  saveSnippets(snippets);
  closeSnippetModal();
  renderSnippets();
}

function renderSnippets(search = '', filter = 'all') {
  const list = $('snippets-list');
  if (!list) return;

  let snippets = getSnippets();

  if (filter !== 'all') {
    snippets = snippets.filter(s => s.language === filter);
  }

  if (search) {
    const ls = search.toLowerCase();
    snippets = snippets.filter(s =>
      s.title.toLowerCase().includes(ls) ||
      s.code.toLowerCase().includes(ls) ||
      s.tags.some(t => t.toLowerCase().includes(ls))
    );
  }

  if (!snippets.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No snippets saved yet. Save your first code snippet!</p>';
    return;
  }

  list.innerHTML = snippets.map(s => {
    const icon = LANG_ICONS[s.language] || '📝';
    const color = LANG_COLORS[s.language] || '#6b7280';
    const preview = s.code.slice(0, 100).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const tags = s.tags.map(t => `<span class="tag" style="background:rgba(124,58,237,.1);color:#a78bfa;margin-right:4px">${esc(t)}</span>`).join('');

    return `<div style="padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);margin-bottom:8px;cursor:pointer;transition:all .15s"
      onmouseenter="this.style.borderColor='${color}40'"
      onmouseleave="this.style.borderColor='rgba(255,255,255,.07)'"
      onclick="openSnippetModal('${s.id}')">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
        <span style="font-size:16px">${icon}</span>
        <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0;flex:1">${esc(s.title)}</p>
        <span style="font-size:10px;padding:2px 8px;border-radius:4px;background:${color}20;color:${color};font-weight:600">${s.language}</span>
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="event.stopPropagation();copySnippet('${s.id}')">📋</button>
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="event.stopPropagation();deleteSnippet('${s.id}')">✕</button>
      </div>
      <pre style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#71717a;margin:0 0 6px;background:rgba(0,0,0,.3);padding:8px;border-radius:6px;overflow-x:auto;max-height:80px;overflow-y:auto">${preview}${s.code.length > 100 ? '...' : ''}</pre>
      <div style="display:flex;gap:4px;flex-wrap:wrap">${tags}</div>
    </div>`;
  }).join('');
}

function copySnippet(id) {
  const snippet = getSnippets().find(s => s.id === id);
  if (!snippet) return;
  navigator.clipboard.writeText(snippet.code).then(() => {
    addNotification('Snippet Copied!', `"${snippet.title}" copied to clipboard`, 'success');
  });
}

function deleteSnippet(id) {
  if (!confirm('Delete this snippet?')) return;
  saveSnippets(getSnippets().filter(s => s.id !== id));
  renderSnippets();
}

// ── 8. PASSWORD VAULT ─────────────────────────────────
const VAULT_KEY = 'cw-pro-vault';

async function encryptData(data, password) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derivedKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, derivedKey, encoder.encode(JSON.stringify(data)));
  return { salt: Array.from(salt), iv: Array.from(iv), data: Array.from(new Uint8Array(encrypted)) };
}

async function decryptData(encrypted, password) {
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    const derivedKey = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: new Uint8Array(encrypted.salt), iterations: 100000, hash: 'SHA-256' },
      key,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(encrypted.iv) }, derivedKey, new Uint8Array(encrypted.data));
    return JSON.parse(new TextDecoder().decode(decrypted));
  } catch {
    return null;
  }
}

function getVault() { try { return JSON.parse(localStorage.getItem(VAULT_KEY)); } catch { return null; } }
async function saveVault(data, password) {
  const encrypted = await encryptData(data, password);
  localStorage.setItem(VAULT_KEY, JSON.stringify(encrypted));
}

let vaultUnlocked = false;
let vaultPassword = '';

let _vaultInit = false;
function initVault() {
  if (!$('vault-container')) return;
  renderVault();
  if (_vaultInit) return;
  _vaultInit = true;
  $('btn-vault-lock')?.addEventListener('click', lockVault);
  $('btn-vault-add')?.addEventListener('click', openVaultEntryModal);
  $('vault-entry-modal-close')?.addEventListener('click', closeVaultEntryModal);
  $('vault-entry-modal-cancel')?.addEventListener('click', closeVaultEntryModal);
  $('vault-entry-modal-save')?.addEventListener('click', saveVaultEntry);
}

async function renderVault() {
  const container = $('vault-container');
  const unlockForm = $('vault-unlock-form');
  const content = $('vault-content');

  if (!container) return;

  const vault = getVault();

  if (!vault) {
    // No vault exists, show create form
    if (unlockForm) {
      unlockForm.innerHTML = `
        <div style="text-align:center;padding:40px">
          <p style="font-size:32px;margin-bottom:16px">🔐</p>
          <p style="font-size:14px;color:#d4d4d8;margin-bottom:8px">Create Password Vault</p>
          <p style="font-size:12px;color:#52525b;margin-bottom:20px">Set a master password to encrypt your data</p>
          <div style="max-width:300px;margin:0 auto;display:flex;flex-direction:column;gap:12px">
            <input type="password" id="vault-new-password" placeholder="Master password" style="width:100%"/>
            <input type="password" id="vault-confirm-password" placeholder="Confirm password" style="width:100%"/>
            <button class="btn btn-p" onclick="createVault()" style="width:100%;justify-content:center">Create Vault</button>
          </div>
        </div>`;
    }
    return;
  }

  if (!vaultUnlocked) {
    // Show unlock form
    if (unlockForm) {
      unlockForm.innerHTML = `
        <div style="text-align:center;padding:40px">
          <p style="font-size:32px;margin-bottom:16px">🔒</p>
          <p style="font-size:14px;color:#d4d4d8;margin-bottom:8px">Unlock Vault</p>
          <p style="font-size:12px;color:#52525b;margin-bottom:20px">Enter your master password</p>
          <div style="max-width:300px;margin:0 auto;display:flex;flex-direction:column;gap:12px">
            <input type="password" id="vault-password-input" placeholder="Master password" style="width:100%" onkeydown="if(event.key==='Enter')unlockVault()"/>
            <button class="btn btn-p" onclick="unlockVault()" style="width:100%;justify-content:center">Unlock</button>
          </div>
        </div>`;
    }
    if (content) content.style.display = 'none';
    return;
  }

  // Vault unlocked, show content — must decrypt to access entries
  if (unlockForm) unlockForm.style.display = 'none';
  if (content) content.style.display = 'block';

  const vaultData = await decryptData(vault, vaultPassword);
  const entries = vaultData?.entries || [];
  const list = $('vault-entries-list');

  if (!list) return;

  if (!entries.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No passwords saved yet.</p>';
    return;
  }

  list.innerHTML = entries.map(e => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);margin-bottom:8px">
      <div style="width:36px;height:36px;border-radius:8px;background:rgba(124,58,237,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0">
        <span class="material-symbols-outlined mi" style="color:#a78bfa;font-size:18px">lock</span>
      </div>
      <div style="flex:1;min-width:0">
        <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0">${esc(e.title)}</p>
        <p style="font-size:11px;color:#52525b;margin:2px 0 0">${esc(e.username)}</p>
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        <button class="btn btn-g" style="padding:4px 8px;font-size:11px" onclick="copyVaultField('${e.id}','password')">🔑 Copy</button>
        <button class="btn btn-g" style="padding:4px 8px;font-size:11px" onclick="copyVaultField('${e.id}','url')">🔗 URL</button>
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteVaultEntry('${e.id}')">✕</button>
      </div>
    </div>
  `).join('');
}

async function createVault() {
  const password = $('vault-new-password')?.value;
  const confirm = $('vault-confirm-password')?.value;

  if (!password || password.length < 8) {
    alert('Password must be at least 8 characters.');
    return;
  }
  if (password !== confirm) {
    alert('Passwords do not match.');
    return;
  }

  await saveVault({ entries: [], created: Date.now() }, password);
  vaultUnlocked = true;
  vaultPassword = password;
  renderVault();
  addNotification('Vault Created', 'Your password vault is ready!', 'success');
}

async function unlockVault() {
  const password = $('vault-password-input')?.value;
  if (!password) return;

  const vault = await decryptData(getVault(), password);
  if (vault) {
    vaultUnlocked = true;
    vaultPassword = password;
    renderVault();
  } else {
    alert('Incorrect password.');
  }
}

function lockVault() {
  vaultUnlocked = false;
  vaultPassword = '';
  renderVault();
}

function openVaultEntryModal() {
  $('vault-entry-modal').style.display = 'flex';
  $('vault-entry-title').value = '';
  $('vault-entry-username').value = '';
  $('vault-entry-password').value = '';
  $('vault-entry-url').value = '';
  $('vault-entry-notes').value = '';
  $('vault-entry-title').focus();
}

function closeVaultEntryModal() {
  $('vault-entry-modal').style.display = 'none';
}

async function saveVaultEntry() {
  const title = $('vault-entry-title')?.value.trim();
  const username = $('vault-entry-username')?.value.trim();
  const password = $('vault-entry-password')?.value;
  const url = $('vault-entry-url')?.value.trim();
  const notes = $('vault-entry-notes')?.value.trim();

  if (!title) {
    alert('Please enter a title.');
    return;
  }

  const vault = await decryptData(getVault(), vaultPassword);
  if (!vault) return;

  vault.entries = vault.entries || [];
  vault.entries.push({
    id: Date.now().toString(),
    title,
    username,
    password,
    url,
    notes,
    created: Date.now()
  });

  await saveVault(vault, vaultPassword);
  closeVaultEntryModal();
  renderVault();
}

function copyVaultField(id, field) {
  const vault = getVault();
  if (!vault) return;
  decryptData(vault, vaultPassword).then(data => {
    const entry = data.entries.find(e => e.id === id);
    if (entry && entry[field]) {
      navigator.clipboard.writeText(entry[field]);
      addNotification('Copied!', `${field} copied to clipboard`, 'success');
    }
  });
}

async function deleteVaultEntry(id) {
  if (!confirm('Delete this entry?')) return;
  const vault = await decryptData(getVault(), vaultPassword);
  if (!vault) return;
  vault.entries = vault.entries.filter(e => e.id !== id);
  await saveVault(vault, vaultPassword);
  renderVault();
}

// ── 9. FOCUS MODE ─────────────────────────────────────
let focusModeActive = false;

function initFocusMode() {
  if (!$('btn-focus-mode')) return;
  $('btn-focus-mode').addEventListener('click', toggleFocusMode);
}

function toggleFocusMode() {
  focusModeActive = !focusModeActive;
  const body = document.body;
  const btn = $('btn-focus-mode');

  if (focusModeActive) {
    body.style.setProperty('--focus-mode', '1');
    body.classList.add('focus-mode');
    if (btn) {
      btn.classList.add('btn-p');
      btn.classList.remove('btn-g');
      btn.innerHTML = '<span class="material-symbols-outlined mi" style="font-size:14px">fullscreen_exit</span>Exit Focus';
    }
    // Hide non-essential elements
    qsa('#topbar-nav, #sidebar, .panel').forEach(el => el.style.display = 'none');
    $('panel-home')?.classList.add('active');
    $('panel-home')?.style.setProperty('display', 'block');
  } else {
    body.style.setProperty('--focus-mode', '0');
    body.classList.remove('focus-mode');
    if (btn) {
      btn.classList.remove('btn-p');
      btn.classList.add('btn-g');
      btn.innerHTML = '<span class="material-symbols-outlined mi" style="font-size:14px">fullscreen</span>Focus';
    }
    // Restore elements
    qsa('#topbar-nav, #sidebar').forEach(el => el.style.display = '');
    qsa('.panel').forEach(el => el.style.display = '');
    // Re-activate current panel
    const activePanel = qs('.panel.active');
    if (activePanel) activePanel.style.display = 'block';
  }
}

// ── 10. POMODORO ANALYTICS ────────────────────────────
const POMO_ANALYTICS_KEY = 'cw-pro-pomo-analytics';

function getPomoAnalytics() { try { return JSON.parse(localStorage.getItem(POMO_ANALYTICS_KEY)) || { sessions: [], totalMinutes: 0 }; } catch { return { sessions: [], totalMinutes: 0 }; } }
function savePomoAnalytics(d) { localStorage.setItem(POMO_ANALYTICS_KEY, JSON.stringify(d)); }

function initPomodoroAnalytics() {
  if (!$('pomo-analytics-list')) return;
  renderPomodoroAnalytics();

  // Hook into existing pomodoro completion
  const originalComplete = window.onPomodoroComplete;
  if (typeof originalComplete === 'function') {
    window.onPomodoroComplete = function(minutes) {
      recordPomodoroSession(minutes);
      if (typeof originalComplete === 'function') originalComplete(minutes);
    };
  }
}

function recordPomodoroSession(minutes) {
  const data = getPomoAnalytics();
  data.sessions.unshift({
    id: Date.now().toString(),
    minutes,
    date: new Date().toISOString(),
    created: Date.now()
  });
  data.totalMinutes += minutes;
  // Keep last 100 sessions
  data.sessions = data.sessions.slice(0, 100);
  savePomoAnalytics(data);
  renderPomodoroAnalytics();
}

function renderPomodoroAnalytics() {
  const list = $('pomo-analytics-list');
  const summary = $('pomo-analytics-summary');
  if (!list) return;

  const data = getPomoAnalytics();
  const sessions = data.sessions;

  if (!sessions.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No pomodoro sessions recorded yet.</p>';
    if (summary) summary.innerHTML = '';
    return;
  }

  // Calculate stats
  const thisWeek = sessions.filter(s => {
    const d = new Date(s.date);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return d >= weekAgo;
  });
  const today = sessions.filter(s => s.date.split('T')[0] === new Date().toISOString().split('T')[0]);
  const todayMinutes = today.reduce((sum, s) => sum + s.minutes, 0);
  const weekMinutes = thisWeek.reduce((sum, s) => sum + s.minutes, 0);

  if (summary) {
    summary.innerHTML = `
      <div class="g4" style="margin-bottom:16px">
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#a78bfa;margin:0">${data.totalMinutes}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Total Min</p>
        </div>
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#10b981;margin:0">${todayMinutes}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Today Min</p>
        </div>
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#f59e0b;margin:0">${weekMinutes}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Week Min</p>
        </div>
        <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#ec4899;margin:0">${sessions.length}</p>
          <p style="font-size:10px;color:#52525b;margin:4px 0 0">Sessions</p>
        </div>
      </div>`;
  }

  list.innerHTML = sessions.slice(0, 20).map(s => {
    const d = new Date(s.date);
    const dateStr = d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
    const timeStr = d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });

    return `<div style="display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);margin-bottom:6px">
      <div style="width:32px;height:32px;border-radius:8px;background:rgba(124,58,237,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0">
        <span class="material-symbols-outlined mi" style="color:#a78bfa;font-size:16px">timer</span>
      </div>
      <div style="flex:1">
        <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0">${s.minutes} min session</p>
        <p style="font-size:10px;color:#52525b;margin:2px 0 0">${dateStr} at ${timeStr}</p>
      </div>
    </div>`;
  }).join('');
}

// ── 11. DATA EXPORT/IMPORT ───────────────────────────
function initDataExport() {
  if (!$('btn-export-data')) return;
  $('btn-export-data').addEventListener('click', exportData);
  $('btn-import-data')?.addEventListener('click', () => $('import-file-input')?.click());
  $('import-file-input')?.addEventListener('change', importData);
}

function exportData() {
  const data = {
    version: '12.0',
    exported: Date.now(),
    notes: getNotes(),
    expenses: getExpenses(),
    meetings: getMeetings(),
    habits: getHabits(),
    snippets: getSnippets(),
    pomodoroAnalytics: getPomoAnalytics(),
    journal: getJournal(),
    readingList: getReadingList(),
    worldClocks: getWorldClocks(),
    projects: getProjects(),
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `curated-workspace-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  addNotification('Data Exported', 'Your backup has been downloaded', 'success');
}

async function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!data.version) {
      alert('Invalid backup file.');
      return;
    }

    if (!confirm(`Import backup from ${new Date(data.exported).toLocaleDateString()}? This will overwrite current data.`)) {
      return;
    }

    if (data.notes) { localStorage.setItem(NOTES_KEY, JSON.stringify(data.notes)); }
    if (data.expenses) { localStorage.setItem(EXPENSES_KEY, JSON.stringify(data.expenses)); }
    if (data.meetings) { localStorage.setItem(MEETINGS_KEY, JSON.stringify(data.meetings)); }
    if (data.habits) { localStorage.setItem(HABITS_KEY, JSON.stringify(data.habits)); }
    if (data.snippets) { localStorage.setItem(SNIPPETS_KEY, JSON.stringify(data.snippets)); }
    if (data.pomodoroAnalytics) { localStorage.setItem(POMO_ANALYTICS_KEY, JSON.stringify(data.pomodoroAnalytics)); }
    if (data.journal) { localStorage.setItem(JOURNAL_KEY, JSON.stringify(data.journal)); }
    if (data.readingList) { localStorage.setItem(READING_KEY, JSON.stringify(data.readingList)); }
    if (data.worldClocks) { localStorage.setItem(CLOCK_KEY, JSON.stringify(data.worldClocks)); }
    if (data.projects) { localStorage.setItem(PROJECTS_KEY, JSON.stringify(data.projects)); }

    // Re-render all panels
    renderNotesList();
    renderExpenses();
    renderMeetings();
    renderHabits();
    renderSnippets();
    renderPomodoroAnalytics();
    renderJournalEntries();
    renderReadingList();
    renderWorldClocks();
    renderProjects();

    addNotification('Data Imported', 'Your backup has been restored', 'success');
  } catch (e) {
    alert('Error importing data: ' + e.message);
  }

  // Reset file input
  event.target.value = '';
}

// ── 12. THEME BUILDER ────────────────────────────────
const THEME_KEY = 'cw-pro-theme';

function getTheme() { try { return JSON.parse(localStorage.getItem(THEME_KEY)) || {}; } catch { return {}; } }
function saveTheme(t) { localStorage.setItem(THEME_KEY, JSON.stringify(t)); }

function initThemeBuilder() {
  if (!$('theme-builder')) return;
  loadTheme();
  $('theme-accent')?.addEventListener('input', updateThemeAccent);
  $('theme-bg')?.addEventListener('input', updateThemeBg);
  $('theme-reset')?.addEventListener('click', resetTheme);
  $('btn-theme-save')?.addEventListener('click', saveThemePreset);
  $('btn-theme-load')?.addEventListener('click', loadThemePreset);
}

function loadTheme() {
  const theme = getTheme();
  if (theme.accent) {
    document.documentElement.style.setProperty('--accent', theme.accent);
    $('theme-accent').value = theme.accent;
  }
  if (theme.bg) {
    document.body.style.background = theme.bg;
    $('theme-bg').value = theme.bg;
  }
}

function updateThemeAccent(e) {
  document.documentElement.style.setProperty('--accent', e.target.value);
  saveTheme({ ...getTheme(), accent: e.target.value });
}

function updateThemeBg(e) {
  document.body.style.background = e.target.value;
  saveTheme({ ...getTheme(), bg: e.target.value });
}

function resetTheme() {
  document.documentElement.style.setProperty('--accent', '#7c3aed');
  document.body.style.background = '';
  localStorage.removeItem(THEME_KEY);
  $('theme-accent').value = '#7c3aed';
  $('theme-bg').value = '';
}

function saveThemePreset() {
  const name = prompt('Theme preset name:');
  if (!name) return;
  const theme = getTheme();
  const presets = theme.presets || {};
  presets[name] = { accent: theme.accent, bg: theme.bg };
  saveTheme({ ...theme, presets });
  addNotification('Theme Saved', `"${name}" theme preset saved`, 'success');
}

function loadThemePreset() {
  const theme = getTheme();
  const presets = theme.presets || {};
  const names = Object.keys(presets);
  if (!names.length) {
    alert('No theme presets saved.');
    return;
  }
  const name = prompt('Load preset:\n' + names.join('\n'));
  if (name && presets[name]) {
    const preset = presets[name];
    if (preset.accent) {
      document.documentElement.style.setProperty('--accent', preset.accent);
      $('theme-accent').value = preset.accent;
    }
    if (preset.bg) {
      document.body.style.background = preset.bg;
      $('theme-bg').value = preset.bg;
    }
    saveTheme({ ...theme, accent: preset.accent, bg: preset.bg });
  }
}

// ── 13. ENHANCED COMMAND PALETTE ─────────────────────
function initCommandPalettePro() {
  // Add calculator and converter commands to the palette
  if (typeof window._cmdAddCommands === 'function') {
    window._cmdAddCommands([
      {
        title: 'Calculator',
        sub: 'Perform quick calculations',
        icon: '🧮',
        group: 'Tools',
        action: () => openCalculator()
      },
      {
        title: 'Unit Converter',
        sub: 'Convert between units',
        icon: '🔄',
        group: 'Tools',
        action: () => openConverter()
      },
      {
        title: 'New Habit',
        sub: 'Track a new habit',
        icon: '✅',
        group: 'Productivity',
        action: () => { switchPanel('habits'); setTimeout(openHabitModal, 100); }
      },
      {
        title: 'New Snippet',
        sub: 'Save a code snippet',
        icon: '📝',
        group: 'Dev',
        action: () => { switchPanel('snippets'); setTimeout(openSnippetModal, 100); }
      },
      {
        title: 'Export Data',
        sub: 'Backup all your data',
        icon: '💾',
        group: 'Settings',
        action: () => exportData()
      },
      {
        title: 'Focus Mode',
        sub: 'Toggle distraction-free mode',
        icon: '🎯',
        group: 'Tools',
        action: () => toggleFocusMode()
      }
    ]);
  }
}

function openCalculator() {
  // Simple inline calculator in command palette
  const input = $('cmd-input');
  if (!input) return;
  input.placeholder = 'Enter expression (e.g., 2 + 2 * 10)…';
  input.addEventListener('input', function calcHandler() {
    try {
      // Safe eval alternative for basic math
      const expr = input.value.replace(/[^0-9+\-*/().%\s]/g, '');
      if (expr && expr !== input.value) {
        input.value = expr; // Sanitize input
      }
      const result = Function('"use strict"; return (' + expr + ')')();
      if (!isNaN(result) && isFinite(result)) {
        $('cmd-results').innerHTML = `<div style="padding:16px;text-align:center"><p style="font-size:11px;color:#52525b;margin:0 0 4px">Result</p><p style="font-size:24px;font-weight:700;color:#a78bfa;font-family:\'JetBrains Mono\',monospace">${result}</p></div>`;
      }
    } catch (e) {
      // Invalid expression, ignore
    }
  });
}

function openConverter() {
  const input = $('cmd-input');
  if (!input) return;
  input.placeholder = 'Convert (e.g., 100 USD to EUR, 5 km to miles)…';
}

// ── 5. NOTIFICATION CENTER ──────────────────────────────
const NOTIFICATIONS_KEY = 'cw-pro-notifications';

function getNotifications() { try { return JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY)) || []; } catch { return []; } }
function saveNotifications(n) { localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(n)); }

function addNotification(title, message, type = 'info') {
  const notifications = getNotifications();
  notifications.unshift({
    id: Date.now().toString(),
    title,
    message,
    type, // info, success, warning, error
    read: false,
    created: Date.now()
  });
  // Keep last 50
  saveNotifications(notifications.slice(0, 50));
  updateNotificationBadge();
}

function updateNotificationBadge() {
  const notifications = getNotifications();
  const unread = notifications.filter(n => !n.read).length;
  // Could update a badge icon in the UI
  if (unread > 0) {
    console.log(`[CW] ${unread} unread notification(s)`);
  }
}

function initNotificationCenter() {
  // Example: Notify when pomodoro completes
  const originalBgMsg = window.bgMsg;
  if (originalBgMsg) {
    window.bgMsg = function(data, cb) {
      if (data.type === 'START_POMODORO') {
        setTimeout(() => {
          addNotification('Pomodoro Complete!', 'Time for a break ☕', 'success');
        }, data.minutes * 60 * 1000);
      }
      return originalBgMsg(data, cb);
    };
  }
}

// ═══════════════════════════════════════════════════════
//  V12 FEATURES
// ═══════════════════════════════════════════════════════

// ── 1. AI CHAT ────────────────────────────────────────
const AICHAT_KEY = 'cw-v12-aichat';
let aiChatInited = false;

function getAIChatHistory() { try { return JSON.parse(localStorage.getItem(AICHAT_KEY)) || []; } catch { return []; } }
function saveAIChatHistory(h) { localStorage.setItem(AICHAT_KEY, JSON.stringify(h)); }

function initAIChat() {
  if (!$('aichat-messages')) return;
  window.loadAIProviderControls?.();
  renderAIChat();
  if (aiChatInited) return;
  aiChatInited = true;

  $('btn-aichat-send')?.addEventListener('click', sendAIMessage);
  $('btn-aichat-clear')?.addEventListener('click', clearAIChat);
  $('btn-aichat-sidebar')?.addEventListener('click', () => {
    const command = $('aichat-input')?.value.trim() || '';
    window.openAISidebarOnWebTab?.(command, $('aichat-provider')?.value || '');
  });
  $('aichat-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAIMessage(); }
  });
  // Auto-resize textarea
  $('aichat-input')?.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
  });
}

function renderAIChat() {
  const el = $('aichat-messages');
  if (!el) return;
  const messages = getAIChatHistory();

  if (!messages.length) {
    el.innerHTML = `<div style="text-align:center;padding:40px 20px">
      <span style="font-size:32px;display:block;margin-bottom:10px">🤖</span>
      <p style="font-size:14px;color:#a1a1aa;margin:0 0 4px">Chat with your AI provider</p>
      <p style="font-size:11px;color:#52525b;margin:0">Ask anything or open the web sidebar to control a page.</p>
    </div>`;
    return;
  }

  el.innerHTML = messages.map(m => `
    <div style="display:flex;gap:10px;${m.role === 'user' ? 'flex-direction:row-reverse' : ''}">
      <div style="width:32px;height:32px;border-radius:50%;background:${m.role === 'user' ? 'rgba(124,58,237,.2)' : 'rgba(16,185,129,.2)'};display:flex;align-items:center;justify-content:center;flex-shrink:0">
        <span style="font-size:16px">${m.role === 'user' ? '👤' : '🤖'}</span>
      </div>
      <div style="max-width:75%;padding:10px 14px;border-radius:12px;background:${m.role === 'user' ? 'rgba(124,58,237,.15)' : 'rgba(255,255,255,.05)'};border:1px solid ${m.role === 'user' ? 'rgba(124,58,237,.2)' : 'rgba(255,255,255,.07)'}">
        <p style="font-size:13px;color:#d4d4d8;margin:0;white-space:pre-wrap;word-break:break-word;line-height:1.5">${esc(m.content)}</p>
        <p style="font-size:9px;color:#52525b;margin-top:6px">${new Date(m.ts).toLocaleTimeString()}${m.providerLabel ? ' · ' + esc(m.providerLabel) : ''}</p>
      </div>
    </div>`).join('');

  el.scrollTop = el.scrollHeight;
}

async function sendAIMessage() {
  const input = $('aichat-input');
  const msg = input?.value.trim();
  if (!msg) return;

  const messages = getAIChatHistory();
  messages.push({ role: 'user', content: msg, ts: Date.now() });
  saveAIChatHistory(messages);
  input.value = '';
  input.style.height = 'auto';
  renderAIChat();

  // Show loading
  const el = $('aichat-messages');
  const loadingId = 'loading-' + Date.now();
  el.innerHTML += `<div id="${loadingId}" style="display:flex;gap:10px">
    <div style="width:32px;height:32px;border-radius:50%;background:rgba(16,185,129,.2);display:flex;align-items:center;justify-content:center;flex-shrink:0">
      <span style="font-size:16px">🤖</span>
    </div>
    <div style="padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07)">
      <p style="font-size:13px;color:#52525b;margin:0">Thinking…</p>
    </div>
  </div>`;
  el.scrollTop = el.scrollHeight;

  // Format history for the API (exclude timestamps, alternating user/assistant)
  const apiMessages = messages
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .map(m => ({ role: m.role, content: m.content }));

  try {
    const res = await new Promise(resolve => bgMsg({
      type: 'AI_CALL',
      provider: $('aichat-provider')?.value || undefined,
      messages: apiMessages,
      maxTokens: 1024
    }, resolve));
    if (!res?.ok) throw new Error(res?.error || 'AI request failed.');
    const reply = res.text || 'Sorry, I couldn\'t process that.';

    const loading = document.getElementById(loadingId);
    if (loading) loading.remove();

    messages.push({ role: 'assistant', content: reply, provider: res.provider, providerLabel: res.providerLabel, ts: Date.now() });
    saveAIChatHistory(messages);
    renderAIChat();
  } catch (e) {
    const loading = document.getElementById(loadingId);
    if (loading) loading.remove();
    messages.push({ role: 'assistant', content: 'Error: ' + e.message, ts: Date.now() });
    saveAIChatHistory(messages);
    renderAIChat();
  }
}

function clearAIChat() {
  if (!confirm('Clear all chat history?')) return;
  localStorage.removeItem(AICHAT_KEY);
  renderAIChat();
}

// ── 2. READING LIST ───────────────────────────────────
const READING_KEY = 'cw-v12-reading';

function getReadingList() { try { return JSON.parse(localStorage.getItem(READING_KEY)) || []; } catch { return []; } }
function saveReadingList(r) { localStorage.setItem(READING_KEY, JSON.stringify(r)); }

function initReadingList() {
  if (!$('reading-list')) return;
  renderReadingList();

  $('btn-reading-add')?.addEventListener('click', addReadingItem);
  $('reading-search')?.addEventListener('input', (e) => renderReadingList(e.target.value));
}

function addReadingItem() {
  const urlInput = $('reading-url');
  const titleInput = $('reading-title');
  const tagsInput = $('reading-tags');
  const url = urlInput?.value.trim();
  if (!url) { urlInput?.focus(); return; }
  const title = titleInput?.value.trim() || url;
  const tags = (tagsInput?.value || '').split(',').map(t => t.trim()).filter(Boolean);
  const items = getReadingList();
  items.unshift({
    id: Date.now().toString(),
    url: url.startsWith('http') ? url : 'https://' + url,
    title,
    tags,
    added: Date.now(),
    read: false
  });
  saveReadingList(items);
  if (urlInput) urlInput.value = '';
  if (titleInput) titleInput.value = '';
  if (tagsInput) tagsInput.value = '';
  renderReadingList();
}

function renderReadingList(search = '') {
  const el = $('reading-list');
  if (!el) return;
  let items = getReadingList();

  if (search) {
    const ls = search.toLowerCase();
    items = items.filter(i => i.title.toLowerCase().includes(ls) || i.tags.some(t => t.toLowerCase().includes(ls)));
  }

  if (!items.length) {
    el.innerHTML = `<p style="font-size:12px;color:#52525b">${search ? 'No matches.' : 'No articles saved. Add links to read later!'}</p>`;
    return;
  }

  el.innerHTML = items.map(i => `
    <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid ${i.read ? 'rgba(255,255,255,.05)' : 'rgba(124,58,237,.15)'};opacity:${i.read ? '0.6' : '1'}">
      <div style="flex:1;min-width:0">
        <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(i.title)}</p>
        <a href="${esc(i.url)}" target="_blank" style="font-size:11px;color:#7c3aed;text-decoration:none;display:block;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(i.url)}</a>
        ${i.tags.length ? `<div style="display:flex;gap:4px;margin-top:4px">${i.tags.map(t => `<span class="tag tag-b" style="font-size:9px">${esc(t)}</span>`).join('')}</div>` : ''}
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button class="btn ${i.read ? 'btn-g' : 'btn-p'}" style="font-size:10px;padding:4px 8px" onclick="toggleRead('${i.id}')">${i.read ? '✓ Read' : 'Mark Read'}</button>
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteReadingItem('${i.id}')">✕</button>
      </div>
    </div>`).join('');
}

function toggleRead(id) {
  const items = getReadingList();
  const item = items.find(i => i.id === id);
  if (item) { item.read = !item.read; saveReadingList(items); renderReadingList(); }
}

function deleteReadingItem(id) {
  saveReadingList(getReadingList().filter(i => i.id !== id));
  renderReadingList();
}

// ── 3. WORLD CLOCK ────────────────────────────────────
const CLOCK_KEY = 'cw-v12-worldclock';

const TIMEZONES = [
  { name: 'New York', tz: 'America/New_York', flag: '🇺🇸' },
  { name: 'London', tz: 'Europe/London', flag: '🇬🇧' },
  { name: 'Paris', tz: 'Europe/Paris', flag: '🇫🇷' },
  { name: 'Dubai', tz: 'Asia/Dubai', flag: '🇦🇪' },
  { name: 'Mumbai', tz: 'Asia/Kolkata', flag: '🇮🇳' },
  { name: 'Tokyo', tz: 'Asia/Tokyo', flag: '🇯🇵' },
  { name: 'Sydney', tz: 'Australia/Sydney', flag: '🇦🇺' },
  { name: 'Los Angeles', tz: 'America/Los_Angeles', flag: '🇺🇸' },
  { name: 'Singapore', tz: 'Asia/Singapore', flag: '🇸🇬' },
  { name: 'Berlin', tz: 'Europe/Berlin', flag: '🇩🇪' },
  { name: 'São Paulo', tz: 'America/Sao_Paulo', flag: '🇧🇷' },
  { name: 'Lagos', tz: 'Africa/Lagos', flag: '🇳🇬' }
];

function getWorldClocks() { try { return JSON.parse(localStorage.getItem(CLOCK_KEY)) || []; } catch { return []; } }
function saveWorldClocks(c) { localStorage.setItem(CLOCK_KEY, JSON.stringify(c)); }

let clockInterval = null;

function initWorldClock() {
  if (!$('worldclock-list')) return;
  renderWorldClocks();
  updateCitySelect();
  $('btn-clock-add')?.addEventListener('click', addWorldClock);

  // Update every second
  if (clockInterval) clearInterval(clockInterval);
  clockInterval = setInterval(renderWorldClocks, 1000);
}

function updateCitySelect() {
  const sel = $('clock-city-select');
  if (!sel) return;
  const available = TIMEZONES.filter(tz => !getWorldClocks().find(c => c.tz === tz.tz));
  sel.innerHTML = available.length
    ? available.map((t, i) => `<option value="${i}">${t.flag} ${t.name}</option>`).join('')
    : '<option value="">All cities added</option>';
}

function addWorldClock() {
  const sel = $('clock-city-select');
  if (!sel) return;
  const available = TIMEZONES.filter(tz => !getWorldClocks().find(c => c.tz === tz.tz));
  if (!available.length) { sel.innerHTML = '<option>All cities added</option>'; return; }
  const idx = parseInt(sel.value);
  if (isNaN(idx) || !available[idx]) return;
  const clocks = getWorldClocks();
  clocks.push(available[idx]);
  saveWorldClocks(clocks);
  updateCitySelect();
  renderWorldClocks();
}

function renderWorldClocks() {
  const el = $('worldclock-list');
  if (!el) return;
  const clocks = getWorldClocks();

  if (!clocks.length) {
    el.innerHTML = '<p style="font-size:12px;color:#52525b;grid-column:1/-1">No cities added. Add timezones to track!</p>';
    return;
  }

  const now = new Date();
  el.innerHTML = clocks.map(c => {
    const timeStr = now.toLocaleTimeString('en-US', { timeZone: c.tz, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = now.toLocaleDateString('en-US', { timeZone: c.tz, weekday: 'short', month: 'short', day: 'numeric' });
    const offset = now.toLocaleTimeString('en-US', { timeZone: c.tz, hour12: false }).slice(0, 5);
    const localHour = parseInt(now.toLocaleTimeString('en-US', { timeZone: c.tz, hour: 'numeric', hour12: false }));
    const isNight = localHour < 6 || localHour >= 20;

    return `<div style="padding:14px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);text-align:center;position:relative">
      <button style="position:absolute;top:6px;right:6px;background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px" onclick="removeWorldClock('${c.tz}')">✕</button>
      <span style="font-size:20px;display:block;margin-bottom:4px">${c.flag}</span>
      <p style="font-size:12px;color:#a1a1aa;margin:0 0 4px">${c.name}</p>
      <p style="font-family:'JetBrains Mono',monospace;font-size:18px;font-weight:700;color:#d4d4d8;margin:0">${timeStr}</p>
      <p style="font-size:10px;color:#52525b;margin-top:4px">${dateStr} ${isNight ? '🌙' : '☀️'}</p>
    </div>`;
  }).join('');
}

function removeWorldClock(tz) {
  saveWorldClocks(getWorldClocks().filter(c => c.tz !== tz));
  updateCitySelect();
  renderWorldClocks();
}

// ── 4. DAILY JOURNAL ─────────────────────────────────
const JOURNAL_KEY = 'cw-v12-journal';

function getJournal() { try { return JSON.parse(localStorage.getItem(JOURNAL_KEY)) || {}; } catch { return {}; } }
function saveJournal(j) { localStorage.setItem(JOURNAL_KEY, JSON.stringify(j)); }

const MOODS = { great: '😊', good: '🙂', okay: '😐', bad: '😔', awful: '😞' };

function initJournal() {
  if (!$('journal-content')) return;

  const dateInput = $('journal-date');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

  loadJournalEntry();
  renderJournalEntries();

  $('btn-journal-save')?.addEventListener('click', saveJournalEntry);

  // Mood buttons
  qsa('.mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('.mood-btn').forEach(b => b.style.outline = 'none');
      btn.style.outline = '2px solid #7c3aed';
      btn.style.outlineOffset = '2px';
    });
  });
}

function loadJournalEntry() {
  const date = $('journal-date')?.value;
  if (!date) return;
  const journal = getJournal();
  const entry = journal[date];
  $('journal-content').value = entry?.content || '';
  $('journal-content').style.borderColor = 'rgba(255,255,255,.07)';

  // Set mood
  qsa('.mood-btn').forEach(btn => {
    btn.style.outline = entry?.mood === btn.dataset.mood ? '2px solid #7c3aed' : 'none';
    btn.style.outlineOffset = entry?.mood === btn.dataset.mood ? '2px' : '0';
  });
}

function saveJournalEntry() {
  const date = $('journal-date')?.value;
  const content = $('journal-content')?.value.trim();
  if (!date || !content) { alert('Please write something and select a date.'); return; }

  const selectedMood = document.querySelector('.mood-btn[style*="outline: 2px"]')?.dataset.mood || '';

  const journal = getJournal();
  journal[date] = { content, mood: selectedMood, updated: Date.now() };
  saveJournal(journal);

  $('journal-content').style.borderColor = 'rgba(16,185,129,.4)';
  setTimeout(() => { $('journal-content').style.borderColor = 'rgba(255,255,255,.07)'; }, 1000);
  renderJournalEntries();
}

function renderJournalEntries() {
  const el = $('journal-entries');
  if (!el) return;
  const journal = getJournal();
  const entries = Object.entries(journal).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);

  if (!entries.length) {
    el.innerHTML = '<p style="font-size:11px;color:#52525b">No entries yet.</p>';
    return;
  }

  el.innerHTML = entries.map(([date, entry]) => {
    const d = new Date(date + 'T00:00:00');
    const dayName = d.toLocaleDateString('en', { weekday: 'short' });
    const mood = MOODS[entry.mood] || '';
    const preview = entry.content.slice(0, 60);
    return `<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.03);cursor:pointer" onclick="loadJournalByDate('${date}')">
      <span style="font-size:11px;color:#52525b;width:36px">${dayName}</span>
      <span style="font-size:14px">${mood}</span>
      <span style="font-size:12px;color:#a1a1aa;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(preview)}${entry.content.length > 60 ? '…' : ''}</span>
    </div>`;
  }).join('');
}

function loadJournalByDate(date) {
  $('journal-date').value = date;
  loadJournalEntry();
}

// Date input change
$('journal-date')?.addEventListener('change', loadJournalEntry);

// ── 5. PASSWORD GENERATOR ────────────────────────────
function initPassGen() {
  if (!$('passgen-output')) return;

  $('btn-passgen-generate')?.addEventListener('click', generatePasswords);
  $('btn-passgen-copy')?.addEventListener('click', () => {
    const val = $('passgen-output').value;
    if (val) { navigator.clipboard.writeText(val); addNotification('Copied!', 'Password copied to clipboard', 'success'); }
  });

  $('passgen-length')?.addEventListener('input', (e) => {
    $('passgen-len-val').textContent = e.target.value;
  });

  // Generate on load
  generatePasswords();
}

function generatePasswords() {
  const length = parseInt($('passgen-length')?.value || 16);
  const count = parseInt($('passgen-count')?.value || 1);
  const useUpper = $('passgen-upper')?.checked;
  const useLower = $('passgen-lower')?.checked;
  const useDigits = $('passgen-digits')?.checked;
  const useSymbols = $('passgen-symbols')?.checked;

  let chars = '';
  if (useUpper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (useLower) chars += 'abcdefghijklmnopqrstuvwxyz';
  if (useDigits) chars += '0123456789';
  if (useSymbols) chars += '!@#$%^&*()_+-=[]{}|;:,.<>?';

  if (!chars) { alert('Select at least one character type.'); return; }

  const passwords = [];
  for (let i = 0; i < count; i++) {
    let pwd = '';
    const array = new Uint32Array(length);
    crypto.getRandomValues(array);
    for (let j = 0; j < length; j++) {
      pwd += chars[array[j] % chars.length];
    }
    passwords.push(pwd);
  }

  $('passgen-output').value = passwords[0];
  updateStrength(passwords[0]);

  const multiEl = $('passgen-multiple');
  if (count > 1 && multiEl) {
    multiEl.style.display = 'flex';
    multiEl.innerHTML = passwords.slice(1).map(p => `
      <div style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:6px;background:rgba(255,255,255,.03);font-family:'JetBrains Mono',monospace;font-size:12px;color:#71717a">
        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p)}</span>
        <button class="btn btn-g" style="font-size:10px;padding:2px 8px" onclick="navigator.clipboard.writeText('${esc(p)}')">Copy</button>
      </div>`).join('');
  } else if (multiEl) {
    multiEl.style.display = 'none';
  }
}

function updateStrength(pwd) {
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (pwd.length >= 16) score++;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
  if (/\d/.test(pwd)) score++;
  if (/[^a-zA-Z0-9]/.test(pwd)) score++;
  if (pwd.length >= 20) score++;

  const labels = ['', 'Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong', 'Excellent'];
  const colors = ['', '#ef4444', '#ef4444', '#f59e0b', '#f59e0b', '#22c55e', '#22c55e', '#10b981'];
  const pct = Math.round((score / 7) * 100);

  $('passgen-strength').textContent = labels[score] || '';
  $('passgen-strength').style.color = colors[score] || '#52525b';
  $('passgen-strength-bar').style.width = pct + '%';
  $('passgen-strength-bar').style.background = colors[score] || '#52525b';
}

// ── 6. PROJECTS ───────────────────────────────────────
const PROJECTS_KEY = 'cw-v12-projects';

function getProjects() { try { return JSON.parse(localStorage.getItem(PROJECTS_KEY)) || []; } catch { return []; } }
function saveProjects(p) { localStorage.setItem(PROJECTS_KEY, JSON.stringify(p)); }

function initProjects() {
  if (!$('projects-list')) return;
  renderProjects();
  $('btn-project-add')?.addEventListener('click', addProject);
}

function addProject() {
  const name = prompt('Project name:');
  if (!name) return;
  const desc = prompt('Description (optional):') || '';
  const color = prompt('Color (hex, e.g. #7c3aed):') || '#7c3aed';

  const projects = getProjects();
  projects.unshift({
    id: Date.now().toString(),
    name,
    desc,
    color,
    tasks: [],
    created: Date.now()
  });
  saveProjects(projects);
  renderProjects();
}

function renderProjects() {
  const el = $('projects-list');
  if (!el) return;
  const projects = getProjects();

  if (!projects.length) {
    el.innerHTML = '<p style="font-size:12px;color:#52525b;text-align:center;padding:20px">No projects yet. Create one to get started!</p>';
    return;
  }

  el.innerHTML = projects.map(p => {
    const totalTasks = p.tasks.length;
    const doneTasks = p.tasks.filter(t => t.done).length;
    const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

    return `<div style="padding:16px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-left:3px solid ${p.color}">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div>
          <p style="font-size:14px;font-weight:700;color:#d4d4d8;margin:0">${esc(p.name)}</p>
          ${p.desc ? `<p style="font-size:11px;color:#52525b;margin:2px 0 0">${esc(p.desc)}</p>` : ''}
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn btn-g" style="font-size:10px;padding:4px 8px" onclick="addProjectTask('${p.id}')">+ Task</button>
          <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteProject('${p.id}')">✕</button>
        </div>
      </div>
      ${totalTasks ? `
      <div style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span style="font-size:10px;color:#52525b">${doneTasks}/${totalTasks} tasks</span>
          <span style="font-size:10px;color:#52525b">${pct}%</span>
        </div>
        <div style="height:4px;border-radius:9999px;background:rgba(255,255,255,.05);overflow:hidden">
          <div style="height:100%;width:${pct}%;background:${p.color};border-radius:9999px;transition:width .3s"></div>
        </div>
      </div>` : ''}
      <div style="display:flex;flex-direction:column;gap:4px">
        ${p.tasks.slice(0, 5).map(t => `
          <div style="display:flex;align-items:center;gap:6px;padding:4px 0">
            <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleProjectTask('${p.id}','${t.id}')" style="accent-color:${p.color}"/>
            <span style="font-size:12px;color:${t.done ? '#52525b' : '#d4d4d8'};${t.done ? 'text-decoration:line-through' : ''};flex:1">${esc(t.title)}</span>
            <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px" onclick="deleteProjectTask('${p.id}','${t.id}')">✕</button>
          </div>`).join('')}
        ${p.tasks.length > 5 ? `<p style="font-size:10px;color:#52525b">+${p.tasks.length - 5} more tasks</p>` : ''}
      </div>
    </div>`;
  }).join('');
}

function addProjectTask(projectId) {
  const title = prompt('Task:');
  if (!title) return;
  const projects = getProjects();
  const project = projects.find(p => p.id === projectId);
  if (!project) return;
  project.tasks.push({ id: Date.now().toString(), title, done: false });
  saveProjects(projects);
  renderProjects();
}

function toggleProjectTask(projectId, taskId) {
  const projects = getProjects();
  const project = projects.find(p => p.id === projectId);
  if (!project) return;
  const task = project.tasks.find(t => t.id === taskId);
  if (task) { task.done = !task.done; saveProjects(projects); renderProjects(); }
}

function deleteProjectTask(projectId, taskId) {
  const projects = getProjects();
  const project = projects.find(p => p.id === projectId);
  if (!project) return;
  project.tasks = project.tasks.filter(t => t.id !== taskId);
  saveProjects(projects);
  renderProjects();
}

function deleteProject(id) {
  if (!confirm('Delete this project and all its tasks?')) return;
  saveProjects(getProjects().filter(p => p.id !== id));
  renderProjects();
}

// ══════════════════════════════════════════════════════
// ── v15 FEATURES — 40+ NEW FEATURES ──────────────────
// ══════════════════════════════════════════════════════

// ── F1: COLOR PICKER (HEX / RGB / HSL) ───────────────
let _colorPickerInit = false;
function initColorPicker() {
  if (_colorPickerInit) return;
  _colorPickerInit = true;
  const swatch = $('color-swatch'), textIn = $('color-input'), out = $('color-output');
  if (!out) return;

  function hexToRgb(h) {
    const r = parseInt(h.slice(1,3),16), g = parseInt(h.slice(3,5),16), b = parseInt(h.slice(5,7),16);
    return {r,g,b};
  }
  function rgbToHsl(r,g,b) {
    const rn=r/255,gn=g/255,bn=b/255;
    const max=Math.max(rn,gn,bn), min=Math.min(rn,gn,bn), d=max-min;
    let hh=0, s=0, l=(max+min)/2;
    if(d){s=d/(1-Math.abs(2*l-1));if(max===rn)hh=((gn-bn)/d)%6;else if(max===gn)hh=(bn-rn)/d+2;else hh=(rn-gn)/d+4;hh=Math.round(hh*60);if(hh<0)hh+=360;}
    return {h:hh,s:Math.round(s*100),l:Math.round(l*100)};
  }

  function update(hexVal) {
    const {r,g,b} = hexToRgb(hexVal);
    const {h,s,l} = rgbToHsl(r,g,b);
    const hexStr = hexVal.toUpperCase();
    const rgbStr = `rgb(${r}, ${g}, ${b})`;
    const hslStr = `hsl(${h}, ${s}%, ${l}%)`;
    if (swatch) swatch.value = hexVal;
    if (textIn) textIn.value = hexStr;
    out.innerHTML = [
      ['HEX', hexStr],
      ['RGB', rgbStr],
      ['HSL', hslStr],
    ].map(([label, val]) => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05)">
        <span style="font-size:10px;color:#52525b;width:32px">${label}</span>
        <code style="font-size:11px;flex:1;margin:0 8px">${esc(val)}</code>
        <button class="btn btn-g" style="font-size:10px;padding:2px 8px" onclick="navigator.clipboard.writeText('${val.replace(/'/g,'')}');window.addNotification&&addNotification('Copied','${label} copied','success')">Copy</button>
      </div>`).join('');
  }

  swatch?.addEventListener('input', e => update(e.target.value));
  $('btn-color-parse')?.addEventListener('click', () => {
    const val = (textIn?.value || '').trim();
    const match = val.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
    if (!match) { addNotification('Error', 'Enter a valid hex color', 'error'); return; }
    const full = match[1].length === 3 ? match[1].split('').map(c=>c+c).join('') : match[1];
    update('#' + full);
  });
  textIn?.addEventListener('change', () => $('btn-color-parse')?.click());
  update(swatch?.value || '#7c3aed');
}
window.initColorPicker = initColorPicker;

// ── F2: UUID GENERATOR ────────────────────────────────
let _uuidInit = false;
function initUUIDGen() {
  if (_uuidInit) return; _uuidInit = true;
  const out = $('uuid-output');
  if (!out) return;
  function gen() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    arr[6] = (arr[6] & 0x0f) | 0x40;
    arr[8] = (arr[8] & 0x3f) | 0x80;
    const hex = Array.from(arr, b => b.toString(16).padStart(2,'0')).join('');
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  }
  const render = () => {
    const count = parseInt($('uuid-count')?.value || 1);
    const uuids = Array.from({length: Math.min(count, 10)}, gen);
    const text = uuids.join('\n');
    // out may be a div or textarea
    if (out.tagName === 'TEXTAREA' || out.tagName === 'INPUT') out.value = text;
    else out.textContent = text;
    out._uuidText = text;
  };
  render();
  $('btn-uuid-gen')?.addEventListener('click', render);
  out.addEventListener('click', () => {
    const text = out._uuidText || out.textContent;
    if (text) navigator.clipboard.writeText(text).then(() => addNotification('Copied', 'UUID copied', 'success'));
  });
  $('btn-uuid-copy')?.addEventListener('click', () => {
    const text = out._uuidText || (out.value || out.textContent);
    navigator.clipboard.writeText(text).then(() => addNotification('Copied', 'UUIDs copied', 'success'));
  });
}
window.initUUIDGen = initUUIDGen;

// ── F3: UNIX TIMESTAMP CONVERTER ─────────────────────
let _tsInit = false;
function initTimestampConverter() {
  if (_tsInit) return; _tsInit = true;
  if (!$('ts-unix')) return;
  const tsUnix = $('ts-unix'), tsDate = $('ts-date');
  function showResult(msg) {
    const el = $('ts-result');
    if (el) el.textContent = msg;
  }
  ($('btn-ts-now') || $('ts-now'))?.addEventListener('click', () => {
    const now = Math.floor(Date.now()/1000);
    if (tsUnix) tsUnix.value = now;
    if (tsDate) tsDate.value = new Date().toISOString().slice(0,16);
    showResult(new Date().toLocaleString());
  });
  $('btn-ts-to-date')?.addEventListener('click', () => {
    const ts = parseInt(tsUnix?.value);
    if (!ts) { showResult('Enter a valid timestamp'); return; }
    const d = new Date(ts * 1000);
    if (tsDate) tsDate.value = d.toISOString().slice(0,16);
    showResult(d.toLocaleString());
  });
  ($('btn-date-to-ts') || $('btn-ts-to-unix'))?.addEventListener('click', () => {
    const val = tsDate?.value;
    if (!val) { showResult('Select a date/time first'); return; }
    const ts = Math.floor(new Date(val).getTime()/1000);
    if (tsUnix) tsUnix.value = ts;
    showResult(`${ts} (${new Date(ts*1000).toLocaleString()})`);
  });
}
window.initTimestampConverter = initTimestampConverter;

// ── F4: LOREM IPSUM GENERATOR ─────────────────────────
const LOREM_WORDS = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip commodo consequat duis aute irure dolor in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');

let _loremInit = false;
function initLoremIpsum() {
  if (_loremInit) return; _loremInit = true;
  const out = $('lorem-output');
  if (!out) return;
  function genWords(n) {
    return Array.from({length: n}, (_,i) => {
      const w = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
      return i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    }).join(' ');
  }
  function genSentence() { return genWords(Math.floor(Math.random()*10)+5) + '.'; }
  function genParagraph() { return Array.from({length: Math.floor(Math.random()*4)+3}, genSentence).join(' '); }
  function render() {
    const type = $('lorem-type')?.value || 'paragraphs';
    const count = parseInt($('lorem-count')?.value || 3);
    let result = '';
    if (type === 'words') result = genWords(count);
    else if (type === 'sentences') result = Array.from({length: count}, genSentence).join(' ');
    else result = Array.from({length: count}, genParagraph).join('\n\n');
    out.value = result;
  }
  render();
  $('btn-lorem-gen')?.addEventListener('click', render);
  $('btn-lorem-copy')?.addEventListener('click', () => { navigator.clipboard.writeText(out.value); addNotification('Copied', 'Lorem ipsum copied', 'success'); });
}
window.initLoremIpsum = initLoremIpsum;

// ── F5: QR CODE GENERATOR ─────────────────────────────
// Uses qrcode-generator-compatible approach via canvas + Reed-Solomon
// (Self-contained tiny implementation for ASCII/numeric QR barcodes via URL API)
let _qrInit = false;
function initQRCode() {
  if (_qrInit) return; _qrInit = true;
  const inp = $('qr-input'), canvas = $('qr-canvas');
  if (!inp || !canvas) return;
  $('btn-qr-gen')?.addEventListener('click', () => generateQR(inp.value.trim()));
  $('btn-qr-copy')?.addEventListener('click', () => {
    canvas.toBlob(blob => {
      if (!blob) return;
      const item = new ClipboardItem({ 'image/png': blob });
      navigator.clipboard.write([item]).then(() => addNotification('Copied', 'QR image copied', 'success'));
    });
  });
  $('btn-qr-download')?.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'qrcode.png';
    a.click();
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') generateQR(inp.value.trim()); });
}

function generateQR(text) {
  if (!text) { addNotification('Error', 'Enter text or URL first', 'error'); return; }
  const canvas = $('qr-canvas');
  if (!canvas) return;
  const img = new Image();
  const size = 200;
  const url = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`;
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    canvas.width = size; canvas.height = size;
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    const actions = $('qr-actions');
    if (actions) { actions.style.display = 'flex'; }
    const copy = $('btn-qr-copy'), dl = $('btn-qr-download');
    if (copy) copy.style.display = '';
    if (dl) dl.style.display = '';
  };
  img.onerror = () => {
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    canvas.width = 240; canvas.height = 44;
    ctx.fillStyle = '#1a1820'; ctx.fillRect(0,0,240,44);
    ctx.fillStyle = '#f87171'; ctx.font = '12px Inter';
    ctx.fillText('Failed to load QR (check connection)', 8, 26);
  };
  img.src = url;
}
window.initQRCode = initQRCode;
window.generateQR = generateQR;

// ── F6: TEXT DIFF VIEWER ──────────────────────────────
let _diffInit = false;
function initDiffViewer() {
  if (_diffInit) return; _diffInit = true;
  const out = $('diff-output');
  if (!out) return;
  ($('btn-diff') || $('btn-diff-compare'))?.addEventListener('click', () => {
    const a = ($('diff-a')?.value || '').split('\n');
    const b = ($('diff-b')?.value || '').split('\n');
    out.innerHTML = computeDiff(a, b);
    out.style.display = 'block';
  });
  $('btn-diff-clear')?.addEventListener('click', () => {
    if ($('diff-a')) $('diff-a').value = '';
    if ($('diff-b')) $('diff-b').value = '';
    out.innerHTML = ''; out.style.display = 'none';
  });
}

function computeDiff(a, b) {
  const rows = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      rows.push(`<div style="padding:2px 8px;font-size:11px;color:#71717a">${esc(a[i])}</div>`);
      i++; j++;
    } else if (j < b.length && (i >= a.length || a[i] !== b[j])) {
      rows.push(`<div style="padding:2px 8px;font-size:11px;background:rgba(16,185,129,.12);color:#86efac">+ ${esc(b[j])}</div>`);
      j++;
    } else {
      rows.push(`<div style="padding:2px 8px;font-size:11px;background:rgba(239,68,68,.1);color:#f87171">- ${esc(a[i])}</div>`);
      i++;
    }
  }
  return rows.join('') || '<p style="font-size:12px;color:#52525b;padding:8px">No differences found.</p>';
}
window.initDiffViewer = initDiffViewer;

// ── F7: UNIT CONVERTER ────────────────────────────────
const UNIT_CATEGORIES = {
  length: {
    label: '📏 Length',
    units: { m:1, km:1000, cm:0.01, mm:0.001, mi:1609.344, yd:0.9144, ft:0.3048, in:0.0254 }
  },
  weight: {
    label: '⚖️ Weight',
    units: { kg:1, g:0.001, lb:0.453592, oz:0.0283495, t:1000 }
  },
  temperature: { label: '🌡 Temperature', units: null },
  speed: {
    label: '💨 Speed',
    units: { mps:1, kph:0.277778, mph:0.44704, knot:0.514444 }
  },
  data: {
    label: '💾 Data',
    units: { B:1, KB:1024, MB:1048576, GB:1073741824, TB:1099511627776 }
  }
};

let _unitInit = false;
function initUnitConverter() {
  if (_unitInit) return; _unitInit = true;
  if (!$('unit-cat')) return;
  const catEl = $('unit-cat'), fromEl = $('unit-from'), toEl = $('unit-to');
  const valEl = $('unit-input'), resEl = $('unit-output');

  function populateUnits(cat) {
    if (cat === 'temperature') {
      const opts = ['°C','°F','K'].map(u => `<option>${u}</option>`).join('');
      if (fromEl) fromEl.innerHTML = opts;
      if (toEl) toEl.innerHTML = opts;
    } else {
      const unitMap = UNIT_CATEGORIES[cat]?.units || {};
      const opts = Object.keys(unitMap).map(u => `<option value="${u}">${u}</option>`).join('');
      if (fromEl) fromEl.innerHTML = opts;
      if (toEl) { toEl.innerHTML = opts; if (toEl.options.length > 1) toEl.selectedIndex = 1; }
    }
    renderQuickRef(cat);
  }

  function convert() {
    if (!valEl || !resEl) return;
    const cat = catEl.value, val = parseFloat(valEl.value);
    if (isNaN(val)) { resEl.value = '—'; return; }
    const from = fromEl?.value, to = toEl?.value;
    let result;
    if (cat === 'temperature') {
      const c = from==='°F'?(val-32)/1.8:from==='K'?val-273.15:val;
      result = to==='°F'?c*1.8+32:to==='K'?c+273.15:c;
    } else {
      const unitMap = UNIT_CATEGORIES[cat]?.units || {};
      result = (val * (unitMap[from]||1)) / (unitMap[to]||1);
    }
    resEl.value = Number(result.toPrecision(7));
  }

  function renderQuickRef(cat) {
    const ref = $('unit-quick-ref');
    if (!ref) return;
    const quickMap = {
      length: ['1 mi = 1.609 km','1 ft = 30.48 cm','1 in = 2.54 cm'],
      weight: ['1 lb = 0.454 kg','1 oz = 28.35 g','1 t = 1000 kg'],
      temperature: ['0°C = 32°F','100°C = 212°F','−40°C = −40°F'],
      speed: ['1 mph = 1.609 kph','1 knot = 1.852 kph'],
      data: ['1 KB = 1024 B','1 MB = 1024 KB','1 GB = 1024 MB'],
    };
    const items = quickMap[cat] || [];
    ref.innerHTML = items.map(t => `<div style="background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:6px;padding:5px 8px;text-align:center">${esc(t)}</div>`).join('');
  }

  populateUnits(catEl.value);
  catEl.addEventListener('change', () => { populateUnits(catEl.value); convert(); });
  $('btn-unit-convert')?.addEventListener('click', convert);
  $('btn-unit-swap')?.addEventListener('click', () => {
    if (!fromEl || !toEl) return;
    const tmp = fromEl.value; fromEl.value = toEl.value; toEl.value = tmp;
    convert();
  });
  valEl?.addEventListener('input', convert);
  convert();
}
window.initUnitConverter = initUnitConverter;

// ── F8: CALCULATOR ────────────────────────────────────
let _calcInit = false;
function initCalculator() {
  if (_calcInit) return; _calcInit = true;
  const disp = $('calc-display'), expr = $('calc-expr');
  if (!disp) return;
  let current = '0', expression = '';

  function update() {
    if (disp) disp.textContent = current;
    if (expr) expr.textContent = expression;
  }

  function calcInput(val) {
    if (val === 'C' || val === 'AC') { current = '0'; expression = ''; }
    else if (val === '⌫') { current = current.length > 1 ? current.slice(0,-1) : '0'; }
    else if (val === '=') {
      try {
        expression = current;
        // Safe eval: only allow numbers and operators
        const safe = current.replace(/[^0-9+\-*/().%]/g,'');
        // eslint-disable-next-line no-new-func
        const result = Function('"use strict"; return (' + safe + ')')();
        current = Number.isFinite(result) ? String(+result.toPrecision(12)) : 'Error';
        expression = expression + ' =';
      } catch { current = 'Error'; expression = ''; }
    } else if (['+','-','*','/','%'].includes(val)) {
      if (current !== 'Error') current += val;
    } else if (val === '.') {
      const lastNum = current.split(/[+\-*/]/).pop();
      if (!lastNum.includes('.')) current += '.';
    } else if (val === '±') {
      if (current !== '0' && current !== 'Error') {
        current = current.startsWith('-') ? current.slice(1) : '-' + current;
      }
    } else if (val === '√') {
      try { const n = parseFloat(current); current = String(Math.sqrt(n)); } catch { current = 'Error'; }
    } else {
      if (current === '0' || current === 'Error') current = val;
      else current += val;
    }
    update();
  }
  window.calcInput = calcInput;
  update();

  // Wire button clicks
  qsa('.calc-key').forEach(btn => {
    btn.addEventListener('click', () => calcInput(btn.dataset.val));
  });

  // Calc history
  const _origCalcEq = calcInput;
  function calcInputWithHistory(val) {
    if (val === '=') {
      const prev = current;
      calcInput(val);
      if (current !== 'Error' && current !== prev) {
        const hist = $('calc-history');
        if (hist) {
          const div = document.createElement('div');
          div.style.cssText = 'padding:2px 0;color:#71717a;cursor:pointer';
          div.textContent = `${prev} = ${current}`;
          div.addEventListener('click', () => { expression = ''; calcInput = calcInputOrig; calcInput(current); update(); calcInput = calcInputWithHistory; });
          hist.prepend(div);
          while (hist.children.length > 20) hist.removeChild(hist.lastChild);
        }
      }
    } else {
      calcInput(val);
    }
  }
  const calcInputOrig = calcInput;

  // Keyboard support
  document.addEventListener('keydown', e => {
    if (!$('panel-calc')?.classList.contains('active')) return;
    const map = {'0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9','+':'+','-':'-','*':'*','/':'/','%':'%','.':'.','Enter':'=','Backspace':'⌫','Escape':'C'};
    if (map[e.key]) { e.preventDefault(); calcInput(map[e.key]); }
  });
}
window.initCalculator = initCalculator;

// ── F9: NOTE ENHANCEMENTS (pin, word count, export) ───
function toggleNotePin(id) {
  const notes = getNotes();
  const note = notes.find(n => n.id === id);
  if (!note) return;
  note.pinned = !note.pinned;
  saveNotes(notes);
  renderNotesList($('notes-search')?.value || '');
}
window.toggleNotePin = toggleNotePin;

function exportNote() {
  const title = $('note-title')?.value || 'note';
  const content = $('note-content')?.value || '';
  if (!content) { addNotification('Error', 'Nothing to export', 'error'); return; }
  const blob = new Blob([`# ${title}\n\n${content}`], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${title.replace(/[^a-z0-9]/gi,'_')}.md`; a.click();
  URL.revokeObjectURL(url);
  addNotification('Exported', 'Note downloaded as .md', 'success');
}
window.exportNote = exportNote;

function updateNoteWordCount() {
  const content = $('note-content')?.value || '';
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const chars = content.length;
  const el = $('note-word-count');
  if (el) el.textContent = `${words} words · ${chars} chars`;
}
window.updateNoteWordCount = updateNoteWordCount;

// Override renderNotesList to support pinned notes
const _origRenderNotesList = renderNotesList;
function renderNotesList(search = '') {
  const list = $('notes-list');
  if (!list) return;
  let notes = getNotes();
  if (search) {
    const ls = search.toLowerCase();
    notes = notes.filter(n => n.title.toLowerCase().includes(ls) || n.content.toLowerCase().includes(ls));
  }
  // Pinned first
  notes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  if (!notes.length) {
    list.innerHTML = `<p style="font-size:12px;color:#52525b">${search ? 'No notes match search.' : 'No notes yet. Create your first note!'}</p>`;
    return;
  }
  list.innerHTML = notes.map(n => {
    const excerpt = n.content.slice(0, 80).replace(/[#*`_\[\]]/g, '');
    const pinIcon = n.pinned ? '📌' : '';
    return `<div style="padding:10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid ${n.pinned ? 'rgba(167,139,250,.3)' : 'rgba(255,255,255,.07)'};cursor:pointer;transition:all .15s"
      onmouseenter="this.style.borderColor='rgba(167,139,250,.4)'"
      onmouseleave="this.style.borderColor='${n.pinned ? 'rgba(167,139,250,.3)' : 'rgba(255,255,255,.07)'}'"
      onclick="loadNote('${n.id}')">
      <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0 0 4px">${pinIcon}${esc(n.title)}</p>
      <p style="font-size:11px;color:#52525b;margin:0 0 4px;line-height:1.4">${esc(excerpt)}${n.content.length > 80 ? '…' : ''}</p>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:10px;color:#3a3840">${ago(n.updated)}</span>
        <div style="display:flex;gap:4px">
          <button style="background:transparent;border:none;color:${n.pinned ? '#a78bfa' : '#52525b'};cursor:pointer;font-size:12px;padding:2px" onclick="event.stopPropagation();toggleNotePin('${n.id}')" title="Pin">📌</button>
          <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px;padding:2px" onclick="event.stopPropagation();deleteNote('${n.id}')" title="Delete">🗑️</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ── F10: EXPENSE CSV EXPORT ───────────────────────────
function exportExpensesCSV() {
  const expenses = getExpenses();
  if (!expenses.length) { addNotification('Error', 'No expenses to export', 'error'); return; }
  const rows = [['Date','Description','Category','Amount']];
  expenses.forEach(e => rows.push([e.date, e.desc, e.category, e.amount.toFixed(2)]));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `expenses-${new Date().toISOString().split('T')[0]}.csv`; a.click();
  URL.revokeObjectURL(url);
  addNotification('Exported', 'Expenses exported as CSV', 'success');
}
window.exportExpensesCSV = exportExpensesCSV;

// ── F11: BUDGET LIMITS PER CATEGORY ──────────────────
const BUDGET_KEY = 'cw-v15-budgets';
function getBudgets() { try { return JSON.parse(localStorage.getItem(BUDGET_KEY)) || {}; } catch { return {}; } }
function saveBudgets(b) { localStorage.setItem(BUDGET_KEY, JSON.stringify(b)); }

function initBudgetLimits() {
  const list = $('budget-limits-list');
  if (!list) return;
  renderBudgetLimits();
  $('btn-budget-save')?.addEventListener('click', saveBudgetLimit);
}
window.initBudgetLimits = initBudgetLimits;

function renderBudgetLimits() {
  const list = $('budget-limits-list');
  if (!list) return;
  const budgets = getBudgets();
  const expenses = getExpenses();
  const now = new Date();
  const month = now.toISOString().slice(0, 7);
  const monthExpenses = expenses.filter(e => e.date.startsWith(month));

  list.innerHTML = Object.entries(CATEGORY_ICONS).map(([cat, icon]) => {
    const limit = budgets[cat] || 0;
    const spent = monthExpenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
    const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
    const over = limit > 0 && spent > limit;
    return `<div style="padding:10px;border-radius:8px;background:rgba(255,255,255,.03);margin-bottom:6px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:12px;color:#d4d4d8">${icon} ${cat.charAt(0).toUpperCase()+cat.slice(1)}</span>
        <span style="font-size:12px;font-weight:700;color:${over?'#f87171':'#d4d4d8'}">$${spent.toFixed(0)} / ${limit > 0 ? '$'+limit : '—'}</span>
      </div>
      ${limit > 0 ? `<div style="height:4px;border-radius:9999px;background:rgba(255,255,255,.05)"><div style="height:100%;width:${pct}%;background:${over?'#ef4444':CATEGORY_COLORS[cat]};border-radius:9999px;transition:width .5s"></div></div>` : ''}
    </div>`;
  }).join('');
}

function saveBudgetLimit(cat, limit) {
  if (typeof cat !== 'string') {
    cat = $('budget-category')?.value || $('budget-cat')?.value;
    limit = parseFloat($('budget-limit-amount')?.value || $('budget-amount')?.value);
  }
  if (!cat || !limit || limit <= 0) { addNotification('Error', 'Enter category and valid amount', 'error'); return; }
  const budgets = getBudgets();
  budgets[cat] = limit;
  saveBudgets(budgets);
  renderBudgetLimits();
  addNotification('Saved', `Budget set for ${cat}`, 'success');
}

// ── F12: PASSPHRASE MODE ──────────────────────────────
const PASSPHRASE_WORDS = ['alpha','brave','cloud','delta','echo','fox','green','harbor','indigo','jungle','kite','lemon','maple','night','ocean','pulse','quest','river','silver','tango','ultra','violet','wave','xenon','yellow','zeal','amber','blade','coral','drift','ember','flash','glow','hawk','ivory','jade','karma','lunar','mystic','nova','orbit','pine','quartz','rose','storm','titan','umbra','vapor','whisper'];

function generatePassphrase() {
  const count = parseInt($('pp-word-count')?.value || $('passphrase-words')?.value || 4);
  const arr = new Uint32Array(count);
  crypto.getRandomValues(arr);
  const words = Array.from(arr, n => PASSPHRASE_WORDS[n % PASSPHRASE_WORDS.length]);
  const sep = $('pp-separator')?.value ?? $('passphrase-sep')?.value ?? '-';
  const phrase = words.join(sep);
  const ppOut = $('passphrase-output');
  if (ppOut) ppOut.value = phrase;
}
window.generatePassphrase = generatePassphrase;

// ── F13: AI QUICK PROMPTS ─────────────────────────────
const AI_QUICK_PROMPTS = [
  { label: '✍️ Write', text: 'Write a short blog post about: ' },
  { label: '🐛 Debug', text: 'Debug this code and explain the issue:\n```\n\n```' },
  { label: '📖 Explain', text: 'Explain this concept in simple terms: ' },
  { label: '📝 Summarize', text: 'Summarize the following text:\n\n' },
  { label: '🔧 Refactor', text: 'Refactor and improve this code:\n```\n\n```' },
  { label: '🌐 Translate', text: 'Translate the following to English: ' },
  { label: '📋 List', text: 'Give me a bullet-point list of the top 10 ' },
  { label: '⚡ Shorter', text: 'Make this more concise: ' }
];

let _aiPromptsRendered = false;
function initAIQuickPrompts() {
  const bar = $('ai-quick-prompts');
  if (!bar || _aiPromptsRendered) return;
  _aiPromptsRendered = true;
  bar.innerHTML = AI_QUICK_PROMPTS.map(p =>
    `<button class="btn btn-g" style="font-size:10px;padding:3px 8px;white-space:nowrap" data-prompt="${escLong(p.text)}">${esc(p.label)}</button>`
  ).join('');
  bar.querySelectorAll('[data-prompt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $('aichat-input');
      if (inp) { inp.value = btn.dataset.prompt; inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
  });
}
window.initAIQuickPrompts = initAIQuickPrompts;

// ── F14: READING LIST ENHANCEMENTS ───────────────────
function getReadTime(url) {
  // avg 200wpm, estimate from URL length heuristic (placeholder)
  return Math.max(1, Math.ceil(Math.random() * 8 + 2));
}

function exportReadingList() {
  const items = getReadingList();
  if (!items.length) { addNotification('Error', 'Reading list is empty', 'error'); return; }
  const md = items.map(i => `- [${i.title || i.url}](${i.url})${i.tags?.length ? ' ' + i.tags.map(t=>'#'+t).join(' ') : ''}`).join('\n');
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'reading-list.md'; a.click();
  URL.revokeObjectURL(url);
  addNotification('Exported', 'Reading list exported', 'success');
}
window.exportReadingList = exportReadingList;

// ── F15: JOURNAL ENHANCEMENTS ─────────────────────────
function getJournalStreak() {
  const journal = getJournal();
  const today = new Date();
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    if (journal[key]) streak++;
    else if (i > 0) break;
  }
  return streak;
}

function renderJournalStreak() {
  const el = $('journal-streak');
  if (!el) return;
  const streak = getJournalStreak();
  el.innerHTML = `<span style="font-family:Manrope;font-size:24px;font-weight:800;color:#a78bfa">${streak}</span> <span style="font-size:11px;color:#52525b">day streak</span>`;
}
window.renderJournalStreak = renderJournalStreak;

function exportJournal() {
  const journal = getJournal();
  const entries = Object.entries(journal).sort((a,b) => a[0].localeCompare(b[0]));
  if (!entries.length) { addNotification('Error', 'No journal entries', 'error'); return; }
  const md = entries.map(([date, e]) => `## ${date} ${MOODS[e.mood]||''}\n\n${e.content}`).join('\n\n---\n\n');
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'journal.md'; a.click();
  URL.revokeObjectURL(url);
  addNotification('Exported', 'Journal exported as .md', 'success');
}
window.exportJournal = exportJournal;

function renderMoodChart() {
  const canvas = $('mood-chart-canvas');
  if (!canvas) return;
  const journal = getJournal();
  const moodValues = { great: 5, good: 4, okay: 3, bad: 2, awful: 1 };
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    const entry = journal[key];
    days.push({ label: d.toLocaleDateString('en', { weekday: 'short' }), val: entry ? (moodValues[entry.mood] || 0) : 0, mood: entry?.mood || '' });
  }
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth || 300; canvas.height = 100;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const W = canvas.width, H = canvas.height, barW = (W - 40) / 7;
  days.forEach((d, i) => {
    const barH = d.val > 0 ? (d.val / 5) * (H - 30) : 0;
    const x = 20 + i * barW;
    if (barH > 0) {
      ctx.fillStyle = 'rgba(124,58,237,.6)';
      ctx.fillRect(x + 4, H - 20 - barH, barW - 8, barH);
    }
    ctx.fillStyle = '#52525b'; ctx.font = '9px Inter'; ctx.textAlign = 'center';
    ctx.fillText(d.label, x + barW/2, H - 6);
    if (d.mood) { ctx.font = '12px serif'; ctx.fillText(MOODS[d.mood] || '', x + barW/2, H - 22 - barH); }
  });
}
window.renderMoodChart = renderMoodChart;

// ── F16: TOPBAR MEETING COUNTDOWN ─────────────────────
function initMeetingCountdown() {
  const el = $('next-meeting-badge');
  if (!el) return;
  function update() {
    const meetings = getMeetings();
    const now = new Date();
    const next = meetings.filter(m => new Date(m.date + 'T' + m.time) > now)
      .sort((a, b) => new Date(a.date+'T'+a.time) - new Date(b.date+'T'+b.time))[0];
    if (!next) { el.style.display = 'none'; return; }
    const diff = new Date(next.date+'T'+next.time) - now;
    const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000);
    el.style.display = 'flex';
    el.title = `Next: ${next.title}`;
    if (h > 24) el.textContent = `📅 ${Math.floor(h/24)}d`;
    else if (h > 0) el.textContent = `📅 ${h}h ${m}m`;
    else el.textContent = `📅 ${m}m`;
  }
  update(); setInterval(update, 60000);
}
window.initMeetingCountdown = initMeetingCountdown;

// ── F17: TOPBAR TAB COUNTER ───────────────────────────
function initTabCounter() {
  const el = $('tab-count-badge');
  if (!el) return;
  function update() {
    chrome.tabs.query({}, tabs => {
      if (chrome.runtime.lastError) return;
      el.textContent = tabs.length;
      el.title = `${tabs.length} open tabs`;
    });
  }
  update();
  chrome.tabs.onCreated.addListener(update);
  chrome.tabs.onRemoved.addListener(update);
}
window.initTabCounter = initTabCounter;

// ── F18: FONT SIZE / COMPACT MODE ─────────────────────
function applyFontSize(size) {
  const map = { small: '11px', normal: '13px', large: '15px' };
  document.documentElement.style.fontSize = map[size] || '13px';
  document.documentElement.dataset.fontSize = size;
}

function applyCompactMode(on) {
  document.body.classList.toggle('compact-mode', !!on);
  if (on) {
    const style = document.getElementById('compact-style') || document.createElement('style');
    style.id = 'compact-style';
    style.textContent = '.panel{padding:12px 16px 100px!important}.card{padding:10px!important}.set-row{padding:8px 0!important}.sec{margin-bottom:8px!important}';
    document.head.appendChild(style);
  } else {
    document.getElementById('compact-style')?.remove();
  }
}
window.applyFontSize = applyFontSize;
window.applyCompactMode = applyCompactMode;

function initDisplaySettings() {
  const fsEl = $('setting-font-size'), cmEl = $('setting-compact');
  if (!fsEl && !cmEl) return;
  store.get(['fontSize','compactMode'], d => {
    const fs = d.fontSize || 'normal';
    if (fsEl) fsEl.value = fs;
    applyFontSize(fs);
    if (cmEl) cmEl.checked = !!d.compactMode;
    applyCompactMode(!!d.compactMode);
  });
  fsEl?.addEventListener('change', () => {
    store.set({ fontSize: fsEl.value });
    applyFontSize(fsEl.value);
  });
  cmEl?.addEventListener('change', () => {
    store.set({ compactMode: cmEl.checked });
    applyCompactMode(cmEl.checked);
  });
}
window.initDisplaySettings = initDisplaySettings;

// ── F19: CUSTOM GREETING MESSAGE ──────────────────────
function initCustomGreeting() {
  const inp = $('setting-greeting');
  if (!inp) return;
  store.get(['customGreeting'], d => { if (inp) inp.value = d.customGreeting || ''; });
  $('btn-save-greeting')?.addEventListener('click', () => {
    store.set({ customGreeting: inp.value.trim() });
    addNotification('Saved', 'Greeting updated', 'success');
  });
}
window.initCustomGreeting = initCustomGreeting;

// ── F20: POMODORO AUTO-BREAK TIMER ───────────────────
let breakTimerInterval = null;
let breakSeconds = 0;

function startBreakTimer(minutes) {
  clearInterval(breakTimerInterval);
  breakSeconds = minutes * 60;
  const el = $('break-timer-display');
  if (el) el.style.display = 'flex';
  breakTimerInterval = setInterval(() => {
    breakSeconds--;
    const m = Math.floor(breakSeconds / 60), s = breakSeconds % 60;
    const label = $('break-timer-label');
    if (label) label.textContent = `Break: ${m}:${String(s).padStart(2,'0')}`;
    if (breakSeconds <= 0) {
      clearInterval(breakTimerInterval);
      if (el) el.style.display = 'none';
      addNotification('Break Over!', 'Time to get back to work 💪', 'success');
    }
  }, 1000);
}
window.startBreakTimer = startBreakTimer;

function stopBreakTimer() {
  clearInterval(breakTimerInterval);
  const el = $('break-timer-display');
  if (el) el.style.display = 'none';
}
window.stopBreakTimer = stopBreakTimer;

// ── F21: TASK TEXT SEARCH ─────────────────────────────
function initTaskSearch() {
  const inp = $('task-search-input');
  if (!inp) return;
  inp.addEventListener('input', () => {
    const q = inp.value.toLowerCase();
    qsa('.task-item').forEach(el => {
      const title = el.querySelector('.task-title')?.textContent.toLowerCase() || '';
      el.style.display = title.includes(q) ? '' : 'none';
    });
  });
}
window.initTaskSearch = initTaskSearch;

// ── F22: VAULT ENTRY SEARCH ───────────────────────────
function initVaultSearch() {
  const inp = $('vault-search');
  if (!inp) return;
  inp.addEventListener('input', () => {
    const q = inp.value.toLowerCase();
    qsa('#vault-entries-list > div').forEach(el => {
      const t = el.textContent.toLowerCase();
      el.style.display = t.includes(q) ? '' : 'none';
    });
  });
}
window.initVaultSearch = initVaultSearch;

// ── F23: VAULT GENERATE PASSWORD ─────────────────────
function generateVaultPassword() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  const arr = new Uint32Array(20);
  crypto.getRandomValues(arr);
  const pwd = Array.from(arr, n => chars[n % chars.length]).join('');
  const el = $('vault-entry-password');
  if (el) { el.value = pwd; el.type = 'text'; setTimeout(() => el.type = 'password', 3000); }
  navigator.clipboard.writeText(pwd).then(() => addNotification('Generated', 'Password generated and copied', 'success'));
}
window.generateVaultPassword = generateVaultPassword;

// ── F24: WORLD CLOCK DST INDICATOR ───────────────────
function hasDST(tz) {
  const jan = new Date(new Date().getFullYear(), 0, 1);
  const jul = new Date(new Date().getFullYear(), 6, 1);
  const janOffset = new Date(jan.toLocaleString('en', { timeZone: tz })) - jan;
  const julOffset = new Date(jul.toLocaleString('en', { timeZone: tz })) - jul;
  return janOffset !== julOffset;
}

// Extend renderWorldClocks to add DST badge
const _origRenderWorldClocks = renderWorldClocks;
function renderWorldClocks() {
  const el = $('worldclock-list');
  if (!el) return;
  const clocks = getWorldClocks();
  if (!clocks.length) {
    el.innerHTML = '<p style="font-size:12px;color:#52525b;grid-column:1/-1">No cities added. Add timezones to track!</p>';
    return;
  }
  const now = new Date();
  el.innerHTML = clocks.map(c => {
    const timeStr = now.toLocaleTimeString('en-US', { timeZone: c.tz, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = now.toLocaleDateString('en-US', { timeZone: c.tz, weekday: 'short', month: 'short', day: 'numeric' });
    const localHour = parseInt(now.toLocaleTimeString('en-US', { timeZone: c.tz, hour: 'numeric', hour12: false }));
    const isNight = localHour < 6 || localHour >= 20;
    const dst = hasDST(c.tz) ? '<span style="font-size:9px;background:rgba(234,179,8,.15);color:#fde047;padding:1px 4px;border-radius:3px;margin-left:4px">DST</span>' : '';
    return `<div style="padding:14px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);text-align:center;position:relative">
      <button style="position:absolute;top:6px;right:6px;background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px" onclick="removeWorldClock('${c.tz}')">✕</button>
      <span style="font-size:20px;display:block;margin-bottom:4px">${c.flag}</span>
      <p style="font-size:12px;color:#a1a1aa;margin:0 0 4px">${c.name}${dst}</p>
      <p style="font-family:'JetBrains Mono',monospace;font-size:18px;font-weight:700;color:#d4d4d8;margin:0">${timeStr}</p>
      <p style="font-size:10px;color:#52525b;margin-top:4px">${dateStr} ${isNight ? '🌙' : '☀️'}</p>
    </div>`;
  }).join('');
}

// ── F25: PROJECTS DEADLINE + PROGRESS ────────────────
function addProjectWithDetails() {
  const name = prompt('Project name:');
  if (!name) return;
  const desc = prompt('Description (optional):') || '';
  const color = prompt('Accent color (hex, e.g. #7c3aed):') || '#7c3aed';
  const deadline = prompt('Deadline date (YYYY-MM-DD, optional):') || '';
  const projects = getProjects();
  projects.unshift({ id: Date.now().toString(), name, desc, color, deadline, tasks: [], created: Date.now() });
  saveProjects(projects);
  renderProjects();
}

// ── F26: AI CONVERSATION SAVE ─────────────────────────
const AI_CONVOS_KEY = 'cw-v15-ai-conversations';
function getAIConvos() { try { return JSON.parse(localStorage.getItem(AI_CONVOS_KEY)) || []; } catch { return []; } }
function saveAIConvos(c) { localStorage.setItem(AI_CONVOS_KEY, JSON.stringify(c)); }

function saveAIConversation(messages) {
  if (!messages || !messages.length) return;
  const convos = getAIConvos();
  convos.unshift({ id: Date.now().toString(), messages, saved: Date.now(), preview: messages[0]?.content?.slice(0, 60) || '' });
  saveAIConvos(convos.slice(0, 20));
  addNotification('Saved', 'Conversation saved', 'success');
}
window.saveAIConversation = saveAIConversation;

// ── F27: SMART PASTE FOR READING LIST ────────────────
function initSmartPasteReading() {
  const urlEl = $('reading-url');
  if (!urlEl) return;
  urlEl.addEventListener('paste', async (e) => {
    const text = e.clipboardData.getData('text').trim();
    const titleEl = $('reading-title');
    if (/^https?:\/\//.test(text) && titleEl && !titleEl.value) {
      try {
        const urlObj = new URL(text);
        titleEl.value = urlObj.hostname.replace('www.','');
      } catch {}
    }
  });
}
window.initSmartPasteReading = initSmartPasteReading;

// ── F28: HABIT NOTES / DESCRIPTION ───────────────────
function saveHabitWithNotes() {
  const name = $('habit-name')?.value.trim();
  const category = $('habit-category')?.value;
  const goal = parseInt($('habit-goal')?.value) || 30;
  const notes = $('habit-notes')?.value?.trim() || '';
  if (!name) { alert('Please enter a habit name.'); return; }
  const habits = getHabits();
  habits.push({ id: Date.now().toString(), name, category, goal, notes, completions: {}, created: Date.now(), streak: 0, bestStreak: 0 });
  saveHabits(habits);
  closeHabitModal();
  renderHabits();
}

// Override saveHabit to include notes
window.saveHabit = saveHabitWithNotes;

// ── F29: HABIT 7-DAY MINI CALENDAR ───────────────────
function renderHabitCalendar(habit) {
  const today = new Date();
  return Array.from({length: 7}, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split('T')[0];
    const done = habit.completions[key];
    const color = HABIT_COLORS[habit.category] || '#7c3aed';
    const dayLetter = d.toLocaleDateString('en', { weekday: 'narrow' });
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:2px">
      <span style="font-size:9px;color:#52525b">${dayLetter}</span>
      <div style="width:16px;height:16px;border-radius:4px;background:${done ? color : 'rgba(255,255,255,.06)'}"></div>
    </div>`;
  }).join('');
}

// Extend renderHabits to include 7-day calendar
const _origRenderHabits = renderHabits;
function renderHabits() {
  const list = $('habits-list');
  const summary = $('habits-summary');
  if (!list) return;
  const habits = getHabits();
  const today = new Date().toISOString().split('T')[0];
  if (!habits.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No habits tracked yet. Start building better habits!</p>';
    if (summary) summary.innerHTML = '';
    return;
  }
  let totalStreaks=0, totalBestStreaks=0, todayCompleted=0;
  list.innerHTML = habits.map(h => {
    updateHabitStreak(h);
    totalStreaks += h.streak; totalBestStreaks += h.bestStreak;
    if (h.completions[today]) todayCompleted++;
    const color = HABIT_COLORS[h.category] || '#6b7280';
    const icon = HABIT_ICONS[h.category] || '🎯';
    const progress = Object.keys(h.completions).length;
    const progressPct = Math.min((progress / h.goal) * 100, 100);
    const isCompletedToday = h.completions[today];
    return `<div style="padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid ${isCompletedToday ? 'rgba(16,185,129,.3)' : 'rgba(255,255,255,.07)'};margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <span style="font-size:18px">${icon}</span>
        <div style="flex:1">
          <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0">${esc(h.name)}</p>
          <p style="font-size:10px;color:#52525b;margin:2px 0 0">Goal: ${h.goal} days · ${progress} completed${h.notes ? ' · ' + esc(h.notes.slice(0,40)) : ''}</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div style="text-align:center"><p style="font-family:Manrope;font-size:16px;font-weight:800;color:${color};margin:0;line-height:1">${h.streak}</p><p style="font-size:9px;color:#52525b;margin:2px 0 0">streak</p></div>
          <button class="btn ${isCompletedToday ? 'btn-s' : 'btn-p'}" style="padding:4px 10px;font-size:11px" onclick="toggleHabit('${h.id}')">${isCompletedToday ? '✓ Done' : 'Complete'}</button>
          <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteHabit('${h.id}')">✕</button>
        </div>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:8px">${renderHabitCalendar(h)}</div>
      <div style="height:4px;border-radius:9999px;background:rgba(255,255,255,.05);overflow:hidden"><div style="height:100%;width:${progressPct}%;background:${color};border-radius:9999px;transition:width .5s ease"></div></div>
    </div>`;
  }).join('');
  if (summary) {
    const avgStreak = habits.length ? (totalStreaks/habits.length).toFixed(1) : 0;
    const avgBest = habits.length ? (totalBestStreaks/habits.length).toFixed(1) : 0;
    summary.innerHTML = `<div class="g4" style="margin-bottom:16px">
      <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px"><p style="font-family:Manrope;font-size:20px;font-weight:800;color:#a78bfa;margin:0">${habits.length}</p><p style="font-size:10px;color:#52525b;margin:4px 0 0">Habits</p></div>
      <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px"><p style="font-family:Manrope;font-size:20px;font-weight:800;color:#10b981;margin:0">${todayCompleted}</p><p style="font-size:10px;color:#52525b;margin:4px 0 0">Done Today</p></div>
      <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px"><p style="font-family:Manrope;font-size:20px;font-weight:800;color:#f59e0b;margin:0">${avgStreak}</p><p style="font-size:10px;color:#52525b;margin:4px 0 0">Avg Streak</p></div>
      <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px"><p style="font-family:Manrope;font-size:20px;font-weight:800;color:#ec4899;margin:0">${avgBest}</p><p style="font-size:10px;color:#52525b;margin:4px 0 0">Best Streak</p></div>
    </div>`;
  }
}

// ── F30: PRODUCTIVITY SCORE ───────────────────────────
function calcProductivityScore() {
  const today = new Date().toISOString().split('T')[0];
  const habits = getHabits();
  const journal = getJournal();
  const pomoData = getPomoAnalytics();

  let score = 0, maxScore = 0;

  // Habits done today (40 pts)
  if (habits.length) {
    maxScore += 40;
    const done = habits.filter(h => h.completions[today]).length;
    score += Math.round((done / habits.length) * 40);
  }
  // Journal written today (20 pts)
  maxScore += 20;
  if (journal[today]) score += 20;
  // Pomodoro sessions today (40 pts, 10 per session up to 4)
  maxScore += 40;
  const todaySessions = pomoData.sessions.filter(s => s.date.split('T')[0] === today).length;
  score += Math.min(todaySessions * 10, 40);

  const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  return { score, maxScore, pct };
}

function renderProductivityScore() {
  const el = $('productivity-score');
  if (!el) return;
  const { pct } = calcProductivityScore();
  const color = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';
  el.innerHTML = `<div style="display:flex;align-items:center;gap:12px">
    <div style="position:relative;width:56px;height:56px">
      <svg width="56" height="56" viewBox="0 0 56 56" style="transform:rotate(-90deg)">
        <circle cx="28" cy="28" r="24" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5"/>
        <circle cx="28" cy="28" r="24" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${2*Math.PI*24}" stroke-dashoffset="${2*Math.PI*24*(1-pct/100)}" style="transition:stroke-dashoffset .5s"/>
      </svg>
      <span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:Manrope;font-size:13px;font-weight:800;color:${color}">${pct}%</span>
    </div>
    <div><p style="font-size:13px;font-weight:700;color:#d4d4d8;margin:0">Today's Score</p><p style="font-size:11px;color:#52525b;margin:2px 0 0">${pct >= 80 ? '🔥 Crushing it!' : pct >= 50 ? '💪 Good progress' : '⚡ Get started!'}</p></div>
  </div>`;
}
window.renderProductivityScore = renderProductivityScore;

// ── F31: READING LIST ESTIMATED TIME ─────────────────
function estimateReadTime(item) {
  const wordCount = item.title ? item.title.split(' ').length * 8 : 200;
  return Math.max(1, Math.ceil(wordCount / 200));
}

// Override renderReadingList to add estimated times
const _origRenderReadingList = renderReadingList;
function renderReadingList(search = '') {
  const list = $('reading-list');
  if (!list) return;
  let items = getReadingList();
  if (search) {
    const ls = search.toLowerCase();
    items = items.filter(i => (i.title||i.url).toLowerCase().includes(ls) || (i.tags||[]).some(t=>t.toLowerCase().includes(ls)));
  }
  if (!items.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No articles saved. Add links to read later!</p>';
    return;
  }
  const total = items.length, done = items.filter(i => i.read).length;
  const progressEl = $('reading-progress');
  if (progressEl) progressEl.textContent = `${done}/${total} read`;

  list.innerHTML = items.map(i => {
    let domain = ''; try { domain = new URL(i.url).hostname.replace('www.',''); } catch {}
    const readTime = estimateReadTime(i);
    const tags = (i.tags||[]).map(t => `<span class="tag tag-p" style="font-size:9px">#${esc(t)}</span>`).join(' ');
    return `<div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);${i.read ? 'opacity:.55' : ''}">
      <img src="https://www.google.com/s2/favicons?domain=${esc(domain)}&sz=20" width="16" height="16" style="border-radius:3px;flex-shrink:0" onerror="this.style.display='none'"/>
      <div style="flex:1;min-width:0">
        <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0;${i.read?'text-decoration:line-through':''};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(i.title || domain)}</p>
        <p style="font-size:10px;color:#52525b;margin:2px 0 0">${esc(domain)} · ~${readTime} min read · ${ago(i.added)} ${tags}</p>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button class="btn btn-g" style="font-size:10px;padding:3px 8px" onclick="toggleRead('${i.id}')">${i.read ? '↩ Unread' : '✓ Read'}</button>
        <a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-p" style="font-size:10px;padding:3px 8px;text-decoration:none">Open</a>
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteReadingItem('${i.id}')">✕</button>
      </div>
    </div>`;
  }).join('');
}

// ── F32: NOTES AUTO-SAVE ──────────────────────────────
let _noteAutoSaveTimer = null;
function initNoteAutoSave() {
  const content = $('note-content'), title = $('note-title');
  if (!content) return;
  const handler = () => {
    clearTimeout(_noteAutoSaveTimer);
    updateNoteWordCount();
    _noteAutoSaveTimer = setTimeout(() => {
      if (!$('note-title')?.value && !content.value) return;
      saveCurrentNote();
      const st = $('note-status');
      if (st) st.textContent = `Auto-saved ${new Date().toLocaleTimeString()}`;
    }, 2000);
  };
  content.addEventListener('input', handler);
  if (title) title.addEventListener('input', handler);
}
window.initNoteAutoSave = initNoteAutoSave;

// ── F33: HTTP STATUS CODE REFERENCE ──────────────────
const HTTP_CODES = {
  '1xx Informational': [{code:100,name:'Continue'},{code:101,name:'Switching Protocols'},{code:102,name:'Processing'}],
  '2xx Success': [{code:200,name:'OK'},{code:201,name:'Created'},{code:204,name:'No Content'},{code:206,name:'Partial Content'}],
  '3xx Redirection': [{code:301,name:'Moved Permanently'},{code:302,name:'Found'},{code:304,name:'Not Modified'},{code:307,name:'Temporary Redirect'},{code:308,name:'Permanent Redirect'}],
  '4xx Client Error': [{code:400,name:'Bad Request'},{code:401,name:'Unauthorized'},{code:403,name:'Forbidden'},{code:404,name:'Not Found'},{code:405,name:'Method Not Allowed'},{code:409,name:'Conflict'},{code:410,name:'Gone'},{code:422,name:'Unprocessable Entity'},{code:429,name:'Too Many Requests'}],
  '5xx Server Error': [{code:500,name:'Internal Server Error'},{code:502,name:'Bad Gateway'},{code:503,name:'Service Unavailable'},{code:504,name:'Gateway Timeout'}]
};

function renderHTTPCodes(query = '') {
  const el = $('http-codes-list');
  if (!el) return;
  const q = query.toLowerCase();
  el.innerHTML = Object.entries(HTTP_CODES).map(([group, codes]) => {
    const filtered = codes.filter(c => !q || String(c.code).includes(q) || c.name.toLowerCase().includes(q));
    if (!filtered.length) return '';
    const colorMap = {'1':'#93c5fd','2':'#86efac','3':'#fde047','4':'#f87171','5':'#fb923c'};
    const col = colorMap[String(filtered[0].code)[0]] || '#d4d4d8';
    return `<div style="margin-bottom:10px">
      <p style="font-size:10px;color:#52525b;text-transform:uppercase;letter-spacing:.08em;margin:0 0 6px">${group}</p>
      <div style="display:flex;flex-wrap:wrap;gap:4px">
        ${filtered.map(c => `<div style="display:flex;align-items:center;gap:5px;padding:4px 8px;border-radius:6px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:default" title="${c.name}">
          <span style="font-family:'JetBrains Mono',monospace;font-size:11px;color:${col};font-weight:700">${c.code}</span>
          <span style="font-size:11px;color:#71717a">${c.name}</span>
        </div>`).join('')}
      </div>
    </div>`;
  }).join('');
}
window.renderHTTPCodes = renderHTTPCodes;

let _httpCodesInit = false;
function initHTTPCodes() {
  if (_httpCodesInit) return; _httpCodesInit = true;
  renderHTTPCodes();
  $('http-codes-search')?.addEventListener('input', e => renderHTTPCodes(e.target.value));
}
window.initHTTPCodes = initHTTPCodes;

// ── F34: MEETING TIME FINDER ──────────────────────────
function renderMeetingTimeFinder() {
  const el = $('meeting-time-finder');
  if (!el) return;
  const selectedClocks = getWorldClocks();
  if (!selectedClocks.length) {
    el.innerHTML = '<p style="font-size:12px;color:#52525b">Add cities in World Clock first.</p>';
    return;
  }
  const now = new Date();
  // Find overlap: 9am-5pm in all zones
  const hours = Array.from({length:24}, (_,h)=>h);
  const goodHours = hours.filter(h => {
    const testTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0);
    return selectedClocks.every(c => {
      const localH = parseInt(testTime.toLocaleTimeString('en-US', { timeZone: c.tz, hour: 'numeric', hour12: false }));
      return localH >= 9 && localH < 18;
    });
  });
  if (!goodHours.length) {
    el.innerHTML = '<p style="font-size:12px;color:#f87171">No overlap found between 9am-5pm across selected timezones.</p>';
    return;
  }
  el.innerHTML = `<p style="font-size:12px;color:#86efac;margin-bottom:8px">✅ Good meeting times (local):</p>` +
    goodHours.slice(0,5).map(h => {
      const t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0);
      return `<div style="display:flex;gap:10px;margin-bottom:4px;flex-wrap:wrap">
        ${selectedClocks.map(c => `<span style="font-size:11px;color:#d4d4d8;background:rgba(255,255,255,.05);padding:2px 8px;border-radius:4px">${c.flag} ${t.toLocaleTimeString('en-US', {timeZone:c.tz,hour:'2-digit',minute:'2-digit'})}</span>`).join('')}
      </div>`;
    }).join('');
}
window.renderMeetingTimeFinder = renderMeetingTimeFinder;

// ── F35: AFFIRMATIONS ────────────────────────────────
const AFFIRMATIONS = [
  'You are capable of achieving your goals today.',
  'Every expert was once a beginner. Keep going.',
  'Your focus and effort will make the difference.',
  'Small consistent steps lead to big results.',
  'You have the skills and determination to succeed.',
  'Today is a new opportunity to do great work.',
  'Challenges are just opportunities in disguise.',
  'Your potential is limitless. Believe in yourself.',
  'Progress over perfection — every day.',
  'You are making a difference with your work.'
];

function renderDailyAffirmation() {
  const el = $('daily-affirmation');
  if (!el) return;
  const idx = new Date().getDate() % AFFIRMATIONS.length;
  el.innerHTML = `<p style="font-size:12px;color:#a78bfa;font-style:italic;text-align:center;margin:0">"${AFFIRMATIONS[idx]}"</p>`;
}
window.renderDailyAffirmation = renderDailyAffirmation;

// ── F36: WEEKLY PRODUCTIVITY REPORT ──────────────────
function generateWeeklyReport() {
  const el = $('weekly-report');
  if (!el) return;
  const today = new Date();
  const weekDates = Array.from({length:7}, (_,i) => {
    const d = new Date(today); d.setDate(d.getDate() - (6-i));
    return d.toISOString().split('T')[0];
  });
  const habits = getHabits();
  const journal = getJournal();
  const pomoData = getPomoAnalytics();

  const habitDays = weekDates.filter(d => habits.some(h => h.completions[d])).length;
  const journalDays = weekDates.filter(d => journal[d]).length;
  const weekSessions = pomoData.sessions.filter(s => weekDates.includes(s.date.split('T')[0])).length;
  const weekMinutes = pomoData.sessions.filter(s => weekDates.includes(s.date.split('T')[0])).reduce((a,s)=>a+s.minutes,0);

  el.innerHTML = `<div class="g4">
    <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
      <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#a78bfa;margin:0">${habitDays}/7</p>
      <p style="font-size:10px;color:#52525b;margin:4px 0 0">Habit Days</p>
    </div>
    <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
      <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#86efac;margin:0">${journalDays}/7</p>
      <p style="font-size:10px;color:#52525b;margin:4px 0 0">Journal Days</p>
    </div>
    <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
      <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#f59e0b;margin:0">${weekSessions}</p>
      <p style="font-size:10px;color:#52525b;margin:4px 0 0">Pomodoros</p>
    </div>
    <div style="text-align:center;padding:12px;background:rgba(255,255,255,.03);border-radius:10px">
      <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#93c5fd;margin:0">${weekMinutes}</p>
      <p style="font-size:10px;color:#52525b;margin:4px 0 0">Focus Mins</p>
    </div>
  </div>`;
}
window.generateWeeklyReport = generateWeeklyReport;

// ── F37: KANBAN BOARD ────────────────────────────────
const KANBAN_KEY = 'cw-v15-kanban';
function getKanban() { try { return JSON.parse(localStorage.getItem(KANBAN_KEY)) || { todo:[], doing:[], done:[] }; } catch { return {todo:[],doing:[],done:[]}; } }
function saveKanban(k) { localStorage.setItem(KANBAN_KEY, JSON.stringify(k)); }

let _kanbanInit = false;
function initKanban() {
  if (_kanbanInit) return; _kanbanInit = true;
  if (!$('kanban-todo')) return;
  renderKanban();
  $('btn-kanban-add')?.addEventListener('click', addKanbanCard);
}
window.initKanban = initKanban;

function renderKanban() {
  const k = getKanban();
  const cols = { todo: $('kanban-todo'), doing: $('kanban-doing'), done: $('kanban-done') };
  Object.entries(cols).forEach(([status, el]) => {
    if (!el) return;
    const cards = k[status] || [];
    el.innerHTML = cards.map(c => `<div style="padding:10px;border-radius:8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin-bottom:6px;cursor:grab" draggable="true" data-id="${c.id}" data-status="${status}">
      <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0 0 4px">${esc(c.title)}</p>
      ${c.desc ? `<p style="font-size:10px;color:#52525b;margin:0 0 6px">${esc(c.desc)}</p>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center">
        ${status !== 'done' ? `<button class="btn btn-g" style="font-size:9px;padding:2px 6px" onclick="moveKanban('${c.id}','${status}','${status==='todo'?'doing':'done'}')">→ ${status==='todo'?'Doing':'Done'}</button>` : ''}
        ${status !== 'todo' ? `<button class="btn btn-g" style="font-size:9px;padding:2px 6px" onclick="moveKanban('${c.id}','${status}','${status==='doing'?'todo':'doing'}')">← Back</button>` : ''}
        <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px" onclick="deleteKanban('${c.id}','${status}')">✕</button>
      </div>
    </div>`).join('') || `<p style="font-size:11px;color:#3a3840;text-align:center;padding:12px">Empty</p>`;
  });
}

function addKanbanCard() {
  const title = $('kanban-input')?.value.trim();
  if (!title) return;
  const k = getKanban();
  k.todo.unshift({ id: Date.now().toString(), title, desc: '', created: Date.now() });
  saveKanban(k);
  if ($('kanban-input')) $('kanban-input').value = '';
  renderKanban();
}

function moveKanban(id, fromStatus, toStatus) {
  const k = getKanban();
  const idx = k[fromStatus].findIndex(c => c.id === id);
  if (idx < 0) return;
  const [card] = k[fromStatus].splice(idx, 1);
  k[toStatus].unshift(card);
  saveKanban(k);
  renderKanban();
}

function deleteKanban(id, status) {
  const k = getKanban();
  k[status] = k[status].filter(c => c.id !== id);
  saveKanban(k);
  renderKanban();
}
window.moveKanban = moveKanban;
window.deleteKanban = deleteKanban;

// ── F38: SNIPPET COPY TO DEVTOOLS ─────────────────────
function addSnippetToDevtools(id) {
  const snippet = getSnippets().find(s => s.id === id);
  if (!snippet) return;
  const inp = $('json-input') || $('enc-input');
  if (inp) { inp.value = snippet.code; addNotification('Sent', `"${snippet.title}" sent to Dev Tools`, 'success'); }
}
window.addSnippetToDevtools = addSnippetToDevtools;

// ── F39: EXPENSE RECURRING FLAG ───────────────────────
function toggleExpenseRecurring(id) {
  const expenses = getExpenses();
  const e = expenses.find(x => x.id === id);
  if (e) { e.recurring = !e.recurring; saveExpenses(expenses); renderExpenses($('expense-filter')?.value||'all'); }
}
window.toggleExpenseRecurring = toggleExpenseRecurring;

// Override renderExpenses to show recurring badge
const _origRenderExpenses = renderExpenses;
function renderExpenses(filter = 'all') {
  const list = $('expenses-list');
  if (!list) return;
  let expenses = getExpenses();
  if (filter !== 'all') expenses = expenses.filter(e => e.category === filter);
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalEl = $('expenses-total');
  if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
  if (!expenses.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No expenses recorded.</p>';
    renderExpenseCategories([]); renderExpenseChart([]);
    return;
  }
  list.innerHTML = expenses.slice(0, 50).map(e => `
    <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05)">
      <span style="font-size:16px">${CATEGORY_ICONS[e.category] || '📦'}</span>
      <div style="flex:1">
        <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0">${esc(e.desc)}${e.recurring ? ' <span style="font-size:9px;color:#a78bfa">↻ recurring</span>' : ''}</p>
        <p style="font-size:10px;color:#52525b;margin:2px 0 0">${e.date}</p>
      </div>
      <span style="font-size:13px;font-weight:700;color:#f4f4f5">$${e.amount.toFixed(2)}</span>
      <button style="background:transparent;border:none;color:${e.recurring?'#a78bfa':'#52525b'};cursor:pointer;font-size:12px" onclick="toggleExpenseRecurring('${e.id}')" title="Toggle recurring">↻</button>
      <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteExpense('${e.id}')">✕</button>
    </div>
  `).join('');
  renderExpenseCategories(expenses);
  renderExpenseChart(expenses);
}

// ── F40: PROJECT DEADLINE TRACKING ────────────────────
const _origRenderProjects = renderProjects;
function renderProjects() {
  const el = $('projects-list');
  if (!el) return;
  const projects = getProjects();
  if (!projects.length) {
    el.innerHTML = '<p style="font-size:12px;color:#52525b;text-align:center;padding:20px">No projects yet. Create one to get started!</p>';
    return;
  }
  const today = new Date();
  el.innerHTML = projects.map(p => {
    const totalTasks = p.tasks.length;
    const doneTasks = p.tasks.filter(t => t.done).length;
    const pct = totalTasks ? Math.round((doneTasks/totalTasks)*100) : 0;
    let deadlineBadge = '';
    if (p.deadline) {
      const dl = new Date(p.deadline+'T00:00:00');
      const daysLeft = Math.ceil((dl - today) / 86400000);
      const dlColor = daysLeft < 0 ? '#f87171' : daysLeft <= 3 ? '#f59e0b' : '#86efac';
      deadlineBadge = `<span style="font-size:10px;color:${dlColor};background:${dlColor}20;padding:2px 6px;border-radius:4px;margin-left:6px">${daysLeft < 0 ? 'Overdue' : daysLeft === 0 ? 'Due today' : `${daysLeft}d left`}</span>`;
    }
    return `<div style="padding:16px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-left:3px solid ${p.color}">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div>
          <p style="font-size:14px;font-weight:700;color:#d4d4d8;margin:0">${esc(p.name)}${deadlineBadge}</p>
          ${p.desc ? `<p style="font-size:11px;color:#52525b;margin:2px 0 0">${esc(p.desc)}</p>` : ''}
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn btn-g" style="font-size:10px;padding:4px 8px" onclick="addProjectTask('${p.id}')">+ Task</button>
          <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px" onclick="deleteProject('${p.id}')">✕</button>
        </div>
      </div>
      ${totalTasks ? `<div style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span style="font-size:10px;color:#52525b">${doneTasks}/${totalTasks} tasks</span>
          <span style="font-size:10px;color:#52525b">${pct}%</span>
        </div>
        <div style="height:4px;border-radius:9999px;background:rgba(255,255,255,.05);overflow:hidden"><div style="height:100%;width:${pct}%;background:${p.color};border-radius:9999px;transition:width .3s"></div></div>
      </div>` : ''}
      <div style="display:flex;flex-direction:column;gap:4px">
        ${p.tasks.slice(0,5).map(t => `<div style="display:flex;align-items:center;gap:6px;padding:4px 0">
          <input type="checkbox" ${t.done?'checked':''} onchange="toggleProjectTask('${p.id}','${t.id}')" style="accent-color:${p.color}"/>
          <span style="font-size:12px;color:${t.done?'#52525b':'#d4d4d8'};${t.done?'text-decoration:line-through':''};flex:1">${esc(t.title)}</span>
          <button style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px" onclick="deleteProjectTask('${p.id}','${t.id}')">✕</button>
        </div>`).join('')}
        ${p.tasks.length > 5 ? `<p style="font-size:10px;color:#52525b">+${p.tasks.length-5} more tasks</p>` : ''}
      </div>
    </div>`;
  }).join('');
}

// ── F41: CLIPBOARD HISTORY PREVIEW ───────────────────
// Adds per-item copy button with toast notification in existing clipboard feature
function copyClipboardItem(text) {
  navigator.clipboard.writeText(text).then(() => addNotification('Copied', 'Item copied to clipboard', 'success'));
}
window.copyClipboardItem = copyClipboardItem;

// ── F42: SEARCH SHORTCUT (?) for shortcuts modal ─────
document.addEventListener('keydown', e => {
  if (e.key === '?' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    const modal = $('shortcuts-modal');
    if (modal) modal.style.display = modal.style.display === 'flex' ? 'none' : 'flex';
  }
});

// ── v15 BOOT HOOKS ────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  safe(initColorPicker, 'colorPicker');
  safe(initUUIDGen, 'uuidGen');
  safe(initTimestampConverter, 'tsConverter');
  safe(initLoremIpsum, 'loremIpsum');
  safe(initQRCode, 'qrCode');
  safe(initDiffViewer, 'diffViewer');
  safe(initUnitConverter, 'unitConverter');
  safe(initCalculator, 'calculator');
  safe(initBudgetLimits, 'budgetLimits');
  safe(initMeetingCountdown, 'meetingCountdown');
  safe(initTabCounter, 'tabCounter');
  safe(initDisplaySettings, 'displaySettings');
  safe(initCustomGreeting, 'customGreeting');
  safe(initHTTPCodes, 'httpCodes');
  safe(initKanban, 'kanban');
  safe(initSmartPasteReading, 'smartPaste');
  safe(initNoteAutoSave, 'noteAutoSave');
  safe(initAIQuickPrompts, 'aiQuickPrompts');
  safe(renderDailyAffirmation, 'affirmation');
  safe(renderProductivityScore, 'productivityScore');
  safe(generateWeeklyReport, 'weeklyReport');
  safe(renderJournalStreak, 'journalStreak');
  safe(renderMoodChart, 'moodChart');
});

// Also init kanban and unit converter on panel switch
const _origSwitchPanelV15 = window._v15PanelHook;
qsa('.tnav').forEach(btn => {
  btn.addEventListener('click', () => {
    const p = btn.dataset.panel;
    if (p === 'kanban') safe(initKanban, 'kanban');
    if (p === 'aichat') safe(initAIQuickPrompts, 'aiQuickPrompts');
    if (p === 'stats') { safe(renderProductivityScore, 'prodScore'); safe(generateWeeklyReport, 'weeklyReport'); }
    if (p === 'journal') { safe(renderJournalStreak, 'journalStreak'); safe(renderMoodChart, 'moodChart'); }
    if (p === 'worldclock') safe(renderMeetingTimeFinder, 'meetingTimeFinder');
    if (p === 'expenses') safe(renderBudgetLimits, 'budgetLimits');
  });
});

// ── v15 BUTTON WIRING ─────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Weekly report button
  $('btn-weekly-report')?.addEventListener('click', generateWeeklyReport);

  // Journal export button
  $('btn-journal-export')?.addEventListener('click', exportJournal);

  // Expenses CSV export
  $('btn-expenses-csv')?.addEventListener('click', exportExpensesCSV);

  // Note export
  $('btn-note-export')?.addEventListener('click', exportNote);

  // Budget limits toggle form
  $('btn-budget-add')?.addEventListener('click', () => {
    const form = $('budget-add-form');
    if (form) form.style.display = form.style.display === 'none' ? 'flex' : 'none';
  });
  $('btn-budget-save')?.addEventListener('click', () => {
    const cat = $('budget-category')?.value;
    const amt = parseFloat($('budget-limit-amount')?.value);
    if (!cat || !amt || amt <= 0) return;
    saveBudgetLimit(cat, amt);
    const form = $('budget-add-form');
    if (form) form.style.display = 'none';
    if ($('budget-limit-amount')) $('budget-limit-amount').value = '';
  });

  // Meeting time finder
  $('btn-find-meeting-time')?.addEventListener('click', renderMeetingTimeFinder);

  // Passphrase generator
  $('btn-passphrase-gen')?.addEventListener('click', generatePassphrase);
  $('btn-passphrase-copy')?.addEventListener('click', () => {
    const out = $('passphrase-output')?.value;
    if (out) navigator.clipboard.writeText(out).then(() => addNotification('Copied', 'Passphrase copied', 'success'));
  });
  $('pp-word-count')?.addEventListener('input', e => {
    if ($('pp-word-count-val')) $('pp-word-count-val').textContent = e.target.value;
  });

  // Custom greeting save
  $('btn-greeting-save')?.addEventListener('click', () => {
    const val = $('setting-greeting')?.value?.trim();
    chrome.storage.local.set({ customGreeting: val }, () => {
      if (typeof initCustomGreeting === 'function') initCustomGreeting();
      addNotification('Saved', 'Greeting updated', 'success');
    });
  });

  // Font size & compact mode
  $('setting-font-size')?.addEventListener('change', e => applyFontSize(e.target.value));
  $('setting-compact')?.addEventListener('change', e => applyCompactMode(e.target.checked));

  // AI quick prompt buttons
  qsa('.qp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $('aichat-input');
      if (inp) { inp.value = btn.dataset.prompt; inp.focus(); }
    });
  });
});

// ── EXPORT FOR BOOT ───────────────────────────────────
// These will be called from script.js boot sequence
window.initNotesPro = initNotesPro;
window.initExpenses = initExpenses;
window.initMeetings = initMeetings;
window.initHabits = initHabits;
window.initSnippets = initSnippets;
window.initVault = initVault;
window.initFocusMode = initFocusMode;
window.initPomodoroAnalytics = initPomodoroAnalytics;
window.recordPomodoroSession = recordPomodoroSession;
window.initDataExport = initDataExport;
window.initThemeBuilder = initThemeBuilder;
window.initCommandPalettePro = initCommandPalettePro;
window.initNotificationCenter = initNotificationCenter;
// v12 features
window.initAIChat = initAIChat;
window.initReadingList = initReadingList;
window.initWorldClock = initWorldClock;
window.initJournal = initJournal;
window.initPassGen = initPassGen;
window.initProjects = initProjects;
// v15 features
window.initCalculator = initCalculator;
window.initUnitConverter = initUnitConverter;
window.initKanban = initKanban;
window.renderKanban = renderKanban;
window.addKanbanCard = addKanbanCard;
window.moveKanban = moveKanban;
window.deleteKanbanCard = deleteKanbanCard;
window.initColorPicker = initColorPicker;
window.initUUIDGen = initUUIDGen;
window.initTimestampConverter = initTimestampConverter;
window.initLoremIpsum = initLoremIpsum;
window.initQRCode = initQRCode;
window.initDiffViewer = initDiffViewer;
window.initHTTPCodes = initHTTPCodes;
window.renderProductivityScore = renderProductivityScore;
window.renderDailyAffirmation = renderDailyAffirmation;
window.generateWeeklyReport = generateWeeklyReport;
window.renderJournalStreak = renderJournalStreak;
window.renderMoodChart = renderMoodChart;
window.renderMeetingTimeFinder = renderMeetingTimeFinder;
window.renderBudgetLimits = renderBudgetLimits;
window.saveBudgetLimit = saveBudgetLimit;
window.exportExpensesCSV = exportExpensesCSV;
window.exportNote = exportNote;
window.exportJournal = exportJournal;
window.toggleNotePin = toggleNotePin;
window.generatePassphrase = generatePassphrase;
window.applyFontSize = applyFontSize;
window.applyCompactMode = applyCompactMode;
window.initDisplaySettings = initDisplaySettings;
window.initCustomGreeting = initCustomGreeting;
window.initTaskSearch = initTaskSearch;
window.initVaultSearch = initVaultSearch;
window.generateVaultPassword = generateVaultPassword;
