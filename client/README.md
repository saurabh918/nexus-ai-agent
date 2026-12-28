# NEXUS – Frontend

This directory contains the frontend application of NEXUS, an experimental multi-purpose AI agent.

The frontend is built using React and Vite and communicates with the Express backend through Axios.

## Tech Stack

- React 19
- Vite
- Axios
- React Markdown
- Remark GFM
- React Syntax Highlighter
- CSS

## Features

- Conversational AI chat interface
- Markdown response rendering
- Code syntax highlighting
- Responsive chat UI
- Backend API integration
- Conversation interface with message history

## Installation

From the project root:

```bash
cd client
npm install
```

## Environment Variables

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000
```

For production, replace the local URL with the deployed backend URL.

## Development

Start the frontend development server:

```bash
npm run dev
```

Vite will display the local development URL in the terminal.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts development server |
| `npm run build` | Creates production build |
| `npm run preview` | Previews production build |
| `npm run lint` | Runs ESLint |

## Production Build

```bash
npm run build
```

The production files are generated inside the `dist` directory.

## Backend Connection

The frontend communicates with the NEXUS Express backend.

Configure the backend base URL using:

```env
VITE_API_URL=http://localhost:5000
```

Make sure the backend server is running before testing API functionality.

## Notes

- This application is part of the NEXUS full-stack AI agent project.
- Backend configuration is maintained in the root directory.
- Do not expose secret API keys in frontend environment variables.