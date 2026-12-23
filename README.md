# NodeDesk

NodeDesk is an open-source local model desktop starter. Electron provides the Windows desktop shell, Ollama serves downloaded models for inference, and a separate Python runner provides an experimental CPU LoRA/GRPO training path.

## Project layout

```text
electron/                 Electron main process and isolated preload bridge
src/                      React + TypeScript + Tailwind UI
training/                 Python GRPO runner and example JSONL data
migrations/               SQLite schema for agents, chats, and shared memory
```

## Run the desktop app on Windows

Install Node.js (LTS), npm, and Ollama. Rust/Cargo is not required.

Make sure Ollama is running and the local API responds:

```powershell
ollama list
Invoke-RestMethod http://127.0.0.1:11434/api/tags
```

From this project directory:

```powershell
npm install
npm run electron:dev
```

The Electron app opens the React UI. The left panel lists agent names only. Chat history and the new-context button stay in the chat header. General Settings lets you create named agent profiles, assign each a different Ollama model and role prompt, load or unload several models, and set which agent new chats use. Each conversation context keeps its own history and can override model settings. Chats send inference requests through Ollama's local API; separate chats can generate independently.

To use Gemini, create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey), then open **General settings → Gemini API** and save the key. NodeDesk stores it with Electron's OS-protected storage and lists models available to that key. Choose the Gemini provider and model in an agent profile. Gemini requests use the cloud API and need an internet connection; they do not download model weights.

To build a Windows installer after the app works in development:

```powershell
npm run dist
```

## Training experiment (CPU)

This laptop has 16 GB system RAM and an Intel Core i5-8365U. Start with a small Hugging Face Transformers checkpoint such as Qwen2.5 0.5B Instruct. The existing `qwen2.5:0.5b` Ollama package is for inference and is not itself a training checkpoint. Use a compatible Hugging Face model ID or local Transformers-format checkpoint for training.

The included runner is an experimental GRPO LoRA example. It trains against a simple exact-answer reward from JSONL `prompt`/`target` rows. GRPO generates multiple answers per prompt, so even a small model can run very slowly on this CPU. The 3B and 14B models are not realistic training targets for this laptop. The Intel integrated GPU is not assumed to accelerate training.

In **Settings → Post-training**, use **Add .py script** to copy a custom Python script into NodeDesk's per-user `custom-training-scripts` folder, then select it from the script menu. Custom scripts should accept the same command-line options as the built-in runner: `--model`, `--data`, and `--output`. The app prepares the command for PowerShell; it does not execute arbitrary custom scripts itself.

Create a Python environment and install CPU PyTorch plus the runner packages:

```powershell
py -3.11 -m venv .venv-training
.\.venv-training\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r training\requirements-cpu.txt
```

Run the tiny example:

```powershell
python training\train_grpo.py --model Qwen/Qwen2.5-0.5B-Instruct --data training\example.jsonl --steps 2 --generations 2 --output runs\qwen-grpo-test
```

Replace the example dataset with your own JSONL file. Each line must have a `prompt` and a `target`. The script saves a LoRA adapter under the output directory. That adapter is not automatically installed into Ollama; model merging and export/conversion into an Ollama-compatible format are not implemented yet.

## Current limits

- The chat UI is not yet wired to the Electron Ollama bridge.
- The trainer is a command-line experiment, not yet launched or monitored from the UI.
- The GRPO reward example is only a demonstration; useful RL requires a carefully designed reward and evaluation set.
- No model download, checkpoint conversion, adapter merge, cancellation, or training progress UI is included yet.
