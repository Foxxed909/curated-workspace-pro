# Curated Workspace - Progress Report
**Date:** June 7, 2026  
**Version:** 15.0.0 (Current)

## ✅ Completed
- [x] Basic adblocker functionality
- [x] Content blocking rules
- [x] Cookie rules
- [x] HTTPS rules
- [x] Background script
- [x] Content script
- [x] Cosmetic filtering
- [x] Features Pro script
- [x] Tailwind CSS integration
- [x] v14 version bump
- [x] Workspace Health settings card
- [x] Atmospheric scene backgrounds
- [x] RSS URL validation
- [x] Empty-state cleanup for Data and API panels
- [x] v15 — 40+ new features (see below)
- [x] v15 — UI for all new features in index.html
- [x] v15 — manifest.json bumped to 15.0 with qrserver CSP
- [x] v15 — GitHub repo created and pushed

## 🐛 Bug Fixes Applied (2026-05-15)
- [x] **`escLong` double-escaping** — fixed re-encoding bug
- [x] **World Clock broken flags** — fixed Sydney 🇦🇺 and Berlin 🇩🇪
- [x] **AI Chat wrong API key source** — fixed to read from `chrome.storage.local('apiKey')`
- [x] **AI Chat outdated model + no conversation history** — uses `claude-haiku-4-5-20251001` with full thread history
- [x] **Password Vault empty after unlock** — fixed `renderVault()` to call `decryptData()`
- [x] **Code Snippet editing creates duplicates** — fixed with `_editingSnippetId` variable
- [x] **AI hard-coded to Claude** — replaced with multi-provider gateway (Codex, Claude, OpenRouter)
- [x] **AI Chat duplicate send handlers** — guarded `initAIChat()` with init flag
- [x] **AI sidebar could not control pages** — added provider-aware web sidebar
- [x] **Meeting link XSS** — added `safeMeetingLink()` URL protocol validation
- [x] **Expense form not clearing** — all fields now reset on submit
- [x] **Double-listener accumulation** — module-level boolean guards on all init functions
- [x] **Note markdown links not rendered** — added `[text](url)` regex in `previewNote()`
- [x] **btn-add-habit not wired in focus panel** — added second listener

## 🚀 v15 New Features (2026-06-07)
- [x] **F1: Color Converter** — HEX/RGB/HSL with swatch picker + copy buttons
- [x] **F2: UUID Generator** — crypto.getRandomValues v4, bulk 1–10, click-to-copy
- [x] **F3: Timestamp Converter** — ts→date, date→ts, "Now" button
- [x] **F4: Lorem Ipsum Generator** — words/sentences/paragraphs modes, copy
- [x] **F5: QR Code Generator** — api.qrserver.com canvas, download, copy
- [x] **F6: Text Diff Viewer** — line-by-line LCS diff with green/red highlighting
- [x] **F7: Unit Converter** — length, weight, temp, area, volume, speed, data + quick ref
- [x] **F8: Calculator** — safe-eval, keyboard support, history, AC/±/% keys
- [x] **F9: Note Pin + Word Count + Export** — pin-first sort, word/char counter, .md export
- [x] **F10: Budget Limits** — per-category monthly budget with progress bars
- [x] **F11: Expense CSV Export** — properly quoted CSV download
- [x] **F12: Passphrase Generator** — word count slider + separator options
- [x] **F13: AI Quick Prompts** — 8 one-click prompt presets in AI Chat panel
- [x] **F14: Reading List Enhancements** — estimated read time, archive badge
- [x] **F15: Journal Streak** — consecutive-day streak badge
- [x] **F16: Mood Chart** — 30-day canvas chart from journal entries
- [x] **F17: Journal Export** — full journal as .txt download
- [x] **F18: Meeting Countdown** — topbar badge showing time to next meeting
- [x] **F19: Tab Counter** — topbar badge showing open tab count
- [x] **F20: Font Size Setting** — small/normal/large body font-size in Settings
- [x] **F21: Compact Mode** — reduced padding CSS toggle in Settings
- [x] **F22: Custom Greeting** — personalized greeting text saved per device
- [x] **F23: Pomodoro Break Timer** — break countdown after work sessions
- [x] **F24: Task Search** — live filter on Tasks panel by title
- [x] **F25: Vault Search** — live filter on Vault entries
- [x] **F26: Vault Password Generate** — 20-char random password with 3s reveal
- [x] **F27: World Clock DST Badge** — Jan/Jul offset diff shows DST indicator
- [x] **F28: Project Deadlines** — deadline badge (overdue/days left) on project cards
- [x] **F29: AI Conversation History** — last 20 conversations saved to storage
- [x] **F30: Smart Paste (Reading)** — auto-fills title from URL hostname on paste
- [x] **F31: Habit Notes** — notes field in habit modal + displayed in subtitle
- [x] **F32: Habit Calendar** — 7-day colored boxes per habit
- [x] **F33: Productivity Score** — SVG circle score from habits+journal+pomodoro
- [x] **F34: Daily Affirmation** — 30 affirmations rotating by day of month
- [x] **F35: Weekly Report** — 7-day habits, journal entries, pomodoro sessions
- [x] **F36: Kanban Board** — full Todo/In-Progress/Done board with card management
- [x] **F37: Expense Recurring Toggle** — mark expenses as recurring with badge
- [x] **F38: Snippet to DevTools** — paste snippet into JSON/encode input
- [x] **F39: HTTP Status Codes** — searchable reference with 40+ codes
- [x] **F40: Meeting Time Finder** — finds 9am-5pm overlap across timezones
- [x] **F41: Clipboard History Enhance** — per-item copy with toast
- [x] **F42: Keyboard Shortcut (?)** — opens shortcuts modal from any panel

## New Panels (v15)
- [x] Calculator (`#panel-calc`)
- [x] Unit Converter (`#panel-unit`)
- [x] Kanban Board (`#panel-kanban`)

## 🐛 Known Issues
- None at this time

## Feature Backlog
1. Enhanced workspace customization
2. Theme builder
3. Widget system
4. Productivity timer
5. Focus mode
6. Workspace templates
7. Team collaboration
8. Cloud sync
9. Analytics dashboard
10. Custom rules editor

## 📈 Next Steps
- Gather tester feedback on v15 features
- Implement pricing tier system
- Improve UI/UX
- Continue testing
