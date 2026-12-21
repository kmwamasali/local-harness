# NodeDesk

NodeDesk is a Tauri desktop shell for local AI agents. It connects to the locally installed Ollama service over HTTP and streams chat responses to the UI over Tauri IPC.

## Project layout

```text
.
├── README.md
├── package.json                   # React/TypeScript frontend scripts and dependencies
├── src/                            # React presentation layer
│   ├── App.tsx                     # Three-pane desktop shell starter
│   ├── main.tsx
│   └── index.css                   # Tailwind CSS entry point
├── src-tauri/
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs
│       ├── lib.rs
│       ├── commands/               # Tauri IPC commands
│       └── inference/              # Engine manager and backend adapter
└── migrations/
    └── 0001_initial.sql            # Contacts, agents, chats, messages, shared memory
```

## Current scope

The Ollama chat adapter is wired to the local default endpoint at `http://127.0.0.1:11434`. The model field accepts an installed Ollama tag such as `qwen2.5-coder:3b`. Chat history, model management UI, voice, downloads, and Git history are subsequent modules.

## Run NodeDesk in development

### Prerequisites

- Node.js and npm
- Rust stable with Cargo
- The platform prerequisites for Tauri v2 (WebView2 on Windows; see the [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/))
- Ollama installed and running locally, with at least one model available

### Start Ollama

Start the Ollama app/service. On Windows, launching Ollama normally keeps its local API available in the background. Check that the service responds and list installed models:

```powershell
ollama list
Invoke-RestMethod http://127.0.0.1:11434/api/tags
```

If a model is missing, download it once with `ollama pull <model-tag>`, for example:

```powershell
ollama pull qwen2.5-coder:3b
```

### Install and launch NodeDesk

From the repository root:

```powershell
npm install
npm run tauri dev
```

This starts Vite and opens the Tauri desktop window. The Rust backend connects to `http://127.0.0.1:11434`; the model tag sent to the backend must match a tag shown by `ollama list` (for example, `qwen2.5-coder:14b`). The current UI is a presentation starter and does not yet expose model selection or wire its message composer to the streaming command.

To build the frontend bundle only:

```powershell
npm run build
```
