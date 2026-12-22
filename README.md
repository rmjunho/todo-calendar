# Todo Calendar

A calendar and to-do web app that keeps tasks, events and yearly goals in one place, synced across devices.

**Live app:** https://todo-calendar.kro.kr (Korean and English; change the language in Settings)

## Features

- Year, month, week and day views
- Tasks and events with categories, notes, end times and weekly repeats on multiple days
- Yearly and monthly goals
- Drag to reorder tasks and categories
- Export the calendar as an image
- Light, dark and system themes
- Real-time sync between desktop and mobile

## Tech stack

- Vanilla JavaScript (ES modules), HTML and CSS, with no build step
- Firebase Authentication and Cloud Firestore
- Firestore security rules that limit each user to their own data, plus an admin role for account management
- Hosted on GitHub Pages

## Run locally

```bash
python -m http.server 5500
```

Open `http://localhost:5500/index.html`. Add `?selftest` to the URL to run the built-in checks and see the result in the browser console.

## How it was built

Designed and developed by Junho Lee, using Claude Code as an AI coding assistant.
