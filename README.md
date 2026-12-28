# NEXUS – AI Agent

NEXUS is an experimental multi-purpose AI agent built using React, Node.js, Express and Google's Gemini API.

It uses AI-powered tool calling to perform tasks such as calculations, date and time retrieval, and web research. The project focuses on combining multiple tools into one conversational interface.

## Features

- **AI-powered conversations:** Uses Google Gemini to understand user queries and generate responses.
- **Calculator:** Performs mathematical calculations through a dedicated tool.
- **Date & Time:** Retrieves current date and time information.
- **Web Search:** Uses Tavily to search the web and verify official article sources.
- **Conversation Handling:** Maintains conversation data using an in-memory store.
- **Markdown Support:** Displays formatted responses, including code blocks.
- **Syntax Highlighting:** Supports readable code snippets in chat responses.
- **Responsive UI:** Chat interface designed for desktop and mobile devices.

## Tech Stack

### Frontend
- React 19
- Vite
- Axios
- React Markdown
- Remark GFM
- React Syntax Highlighter
- CSS

### Backend
- Node.js
- Express 5
- Google Gemini API (`@google/genai`)
- Tavily Search API
- CORS
- dotenv

## Project Structure

```text
NEXUS/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── src/
│   ├── agents/
│   │   └── orchestrator.js
│   ├── memory/
│   │   ├── conversationStore.js
│   │   └── userMemory.js
│   ├── skills/
│   ├── tools/
│   │   ├── calculator.js
│   │   ├── dateTime.js
│   │   ├── test-calculator.js
│   │   ├── test-dateTime.js
│   │   └── webSearch.js
│   └── server.js
│
├── .env
├── package.json
└── README.md
```

## Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- Google Gemini API key
- Tavily API key (for web search functionality)

## Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/saurabh918/nexus-ai-agent.git
cd nexus-ai-agent
```

### 2. Install Backend Dependencies

```bash
npm install
```

### 3. Configure Backend Environment Variables

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
TAVILY_API_KEY=your_tavily_api_key
PORT=5000
```

### 4. Install Frontend Dependencies

```bash
cd client
npm install
```

### 5. Configure Frontend Environment Variables

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000
```

Use the appropriate backend URL when deploying.

## Running the Project

The frontend and backend run separately during development.

### Start Backend

From the project root:

```bash
npm run dev
```

Backend runs on:

```text
http://localhost:5000
```

### Start Frontend

Open another terminal:

```bash
cd client
npm run dev
```

Vite will provide the frontend development URL in the terminal.

## Production Build

To create a frontend production build:

```bash
cd client
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## Backend Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts backend using Nodemon |
| `npm start` | Starts backend in production mode |

## Frontend Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Vite development server |
| `npm run build` | Creates production build |
| `npm run preview` | Previews production build |
| `npm run lint` | Runs ESLint |

## Environment Variables

| Variable | Location | Description |
|---|---|---|
| `GEMINI_API_KEY` | Root `.env` | Google Gemini API key |
| `TAVILY_API_KEY` | Root `.env` | Tavily API key |
| `PORT` | Root `.env` | Backend server port |
| `VITE_API_URL` | `client/.env` | Backend API base URL |

**Important:** Never commit `.env` files or expose API keys in frontend code.

## Deployment

NEXUS uses separate deployment environments for the frontend and backend.

- **Frontend:** Vercel
- **Backend:** Render

Configure the production environment variables in the respective deployment platforms.

Set `VITE_API_URL` to the deployed backend URL before building the frontend.

## Important Notes

- Conversation data is currently maintained using an in-memory store.
- In-memory conversation data can be lost when the backend restarts.
- The project is experimental and is being developed incrementally.
- Web search results depend on Tavily and the availability of external websites.

## Author

Developed as an experimental AI agent project to explore AI tool calling, orchestration, and full-stack application development.