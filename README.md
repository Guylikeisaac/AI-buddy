# SyncUp bots

Two separate projects. Each has its own dependencies, settings and README.

| Folder | Who talks to it | What it does | Local URL |
|---|---|---|---|
| [`recruiter-bot/`](recruiter-bot/README.md) | Recruiters viewing a candidate's profile | Answers questions about the candidate and passes on what it can't answer | http://localhost:3000 |
| [`candidate-buddy/`](candidate-buddy/README.md) | Signed-in candidates | The mascot on the job page (the user side). Reacts to applying, being shortlisted, viewed, rejected, and new matches | http://localhost:3001 |

Using an AI agent? Point it at [`AGENTS.md`](AGENTS.md).

Run commands from inside a project folder. Both use the same MongoDB database and share its `users` collection.

On Vercel, create one project per folder and set **Root Directory** to that folder.
