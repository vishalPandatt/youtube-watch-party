
        YOUTUBE WATCH PARTY SYSTEM

Watch Party system that allows multiple users to watch YouTube videos together in real
time. Users should be synchronized—when host pauses, seeks, or changes the video,
everyone in the party sees the same action.

## Live Demo

- **Frontend:** https://youtube-watch-party-1-lgb7.onrender.com/
- **Backend:** https://youtube-watch-party-0aun.onrender.com/
-**GitHub Repo** https://github.com/vishalPandatt/youtube-watch-party.git

## What it can do

- Create a room and share its room ID with friends.
- Join an existing room.
- Watch YouTube videos together.
- Keep play, pause, seek, and video changes in sync.
- Give users different roles: Host, Moderator, and Participant.
- Let the Host promote a Participant to Moderator or remove a participant.
- Allow Participants to request playback or video changes. The Host or Moderator can approve or reject those requests.

## Tech used

**Frontend**
- React
- Vite
- Socket.IO Client
- React YouTube

**Backend**
- Node.js
- Express
- Socket.IO

## Run it on your computer

You will need Node.js and npm installed.

### 1. Clone the project

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd YOUR_PROJECT_FOLDER
```

### 2. Start the backend

```bash
cd backend
npm install
```

Create a `.env` file in the `backend` folder:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
```

Start the backend:

```bash
npm run dev
```

### 3. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the `frontend` folder:

```env
VITE_SERVER_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL shown by Vite, usually `http://localhost:5173`.

## How it works

The React app handles the screens and the YouTube player. When a user performs an action, the frontend sends an event to the backend through Socket.IO.

The backend keeps track of rooms and participants. It checks the user's role before allowing playback controls, then sends approved updates to everyone in that room. Participants can send requests, which a Host or Moderator can approve or reject.

## Environment variables

| Location | Variable | Purpose |
| --- | --- | --- |
| Backend | `PORT` | Port used by the server |
| Backend | `CLIENT_URL` | Frontend URL allowed by CORS |
| Frontend | `VITE_SERVER_URL` | Backend URL used by Socket.IO |

For the deployed app, set these variables in the hosting platform to the corresponding deployed URLs.

## A note about room data

Room and participant information is currently stored in memory on the backend. This keeps the project simple, but rooms and their data may be lost if the server restarts.

---

Built as a full-stack project to practise React, Node.js, Express, and real-time communication with Socket.IO.
"""

pypandoc.convert_text(
    readme,
    "md",
    format="md",
    outputfile="/mnt/data/README.md",
    extra_args=["--standalone"],
)
print("Created /mnt/data/README.md")
