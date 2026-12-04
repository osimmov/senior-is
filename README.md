# Newton

Newton is a task planner for organizing your days, hours, weeks, and months.

![Newton screenshot](docs/screenshot.png)

## Features

- Create, edit, complete, and reschedule tasks.
- Drag tasks between dates and time slots.
- Track changes and completed work in the progress log.
- Get AI day insights and task rankings.
- Sign in to save your workspace to your account.

## Tech Stack

- **React + Vite** for the app.
- **Tailwind CSS** for styling and **dnd-kit** for drag and drop.
- **Supabase** for authentication and storing each user's workspace in Postgres.
- **Claude via a Node proxy** for AI insights and rankings, with local Ollama support for insights.

## Run Locally

```bash
npm install
npm run dev
```

For AI features using Claude, configure the API settings in `.env` using `.env.example`, then run `npm run dev:full` to start the app and proxy together.

## Build

```bash
npm run build
npm run preview
```
