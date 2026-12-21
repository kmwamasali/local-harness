import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Model = { name: string; size: number; modified_at?: string };
type Message = { role: "user" | "assistant"; content: string };
type Page = "chat" | "settings";
type TrainingScript = { name: string; path: string };

const bytes = (n: number) => n >= 1_000_000_000 ? `${(n / 1_000_000_000).toFixed(1)} GB` : `${(n / 1_000_000).toFixed(0)} MB`;

export default function App() {
  const [page, setPage] = useState<Page>("chat");
  const [models, setModels] = useState<Model[]>([]);
  const [activeModel, setActiveModel] = useState(localStorage.getItem("nodedesk.activeModel") ?? "");
  const [ollamaError, setOllamaError] = useState("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [trainingModel, setTrainingModel] = useState("Qwen/Qwen2.5-0.5B-Instruct");
  const [datasetPath, setDatasetPath] = useState("training\\example.jsonl");
  const [trainingScripts, setTrainingScripts] = useState<TrainingScript[]>([]);
  const [selectedScript, setSelectedScript] = useState("builtin");
  const [trainingStatus, setTrainingStatus] = useState("Training runs are managed separately from chat.");
  const bottom = useRef<HTMLDivElement>(null);
  const selected = useMemo(() => models.find((model) => model.name === activeModel), [models, activeModel]);

  async function refreshModels() {
    if (!window.nodeDesk) { setOllamaError("Open NodeDesk as an Electron app to connect to Ollama."); return; }
    setLoadingModels(true); setOllamaError("");
    try {
      const result = await window.nodeDesk.listModels();
      setModels(result.models ?? []);
      if (activeModel && !result.models?.some((model) => model.name === activeModel)) {
        setActiveModel(""); localStorage.removeItem("nodedesk.activeModel");
      }
    } catch (error) {
      setOllamaError(error instanceof Error ? error.message : "Could not connect to Ollama.");
    } finally { setLoadingModels(false); }
  }

  useEffect(() => { void refreshModels(); }, []);
  useEffect(() => { void window.nodeDesk?.listTrainingScripts().then(setTrainingScripts).catch(() => {}); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  function chooseModel(name: string) {
    setActiveModel(name);
    if (name) localStorage.setItem("nodedesk.activeModel", name);
    else localStorage.removeItem("nodedesk.activeModel");
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !activeModel || busy || !window.nodeDesk) return;
    const next: Message[] = [...messages, { role: "user", content }];
    setMessages(next); setDraft(""); setBusy(true); setChatError("");
    try {
      const response = await window.nodeDesk.chat(activeModel, next);
      setMessages([...next, { role: "assistant", content: response.message?.content ?? "" }]);
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "The model request failed.");
    } finally { setBusy(false); }
  }

  async function addTrainingScript() {
    try {
      const script = await window.nodeDesk?.addTrainingScript();
      if (!script) return;
      setTrainingScripts((existing) => [...existing.filter((item) => item.name !== script.name), script]);
      setSelectedScript(script.path);
      setTrainingStatus(`Added ${script.name}. It is selected for the next training command.`);
    } catch (error) {
      setTrainingStatus(error instanceof Error ? error.message : "Could not add the script.");
    }
  }

  function prepareTrainingCommand() {
    const script = selectedScript === "builtin" ? "training\\train_grpo.py" : selectedScript;
    setTrainingStatus(`python "${script}" --model "${trainingModel}" --data "${datasetPath}" --output "runs\\my-training-run"`);
  }

  return <main className="flex h-screen min-h-[560px] bg-[#0b100f] text-[#e8efec]">
    <nav className="flex w-[68px] shrink-0 flex-col items-center gap-3 border-r border-white/8 bg-[#111816] py-5">
      <div className="mb-5 grid size-10 place-items-center rounded-2xl bg-emerald-400 font-bold text-[#092016]">N</div>
      <button onClick={() => setPage("chat")} className={`grid size-10 place-items-center rounded-xl text-sm ${page === "chat" ? "bg-white/10" : "text-white/45 hover:bg-white/5"}`} aria-label="Chats">◉</button>
      <button onClick={() => setPage("settings")} className={`grid size-10 place-items-center rounded-xl text-sm ${page === "settings" ? "bg-white/10" : "text-white/45 hover:bg-white/5"}`} aria-label="Settings">⚙</button>
    </nav>

    {page === "chat" ? <>
      <aside className="flex w-[300px] shrink-0 flex-col border-r border-white/8 bg-[#111816]">
        <header className="flex h-[76px] items-center justify-between px-5"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">NodeDesk</p><h1 className="mt-1 text-lg font-semibold">Chats</h1></div><button onClick={() => { setMessages([]); setChatError(""); }} className="grid size-9 place-items-center rounded-full bg-emerald-400 text-xl font-light text-[#092016]" aria-label="New chat">+</button></header>
        <div className="px-4 pb-3"><div className="rounded-xl border border-white/5 bg-[#1a2420] px-3 py-2.5 text-sm text-white/35">Search conversations</div></div>
        <div className="px-4 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">Model chats</div>
        {activeModel ? <button className="flex items-center gap-3 bg-[#1c2a24] px-4 py-3 text-left"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#284239] text-xs font-semibold text-emerald-200">AI</span><span className="min-w-0"><span className="block truncate text-sm font-medium">{activeModel}</span><span className="mt-1 block truncate text-xs text-white/45">{messages.length ? messages[messages.length - 1].content : "Ready for a conversation"}</span></span></button> : <div className="px-5 py-4 text-sm leading-6 text-white/45">Choose a completed model in Settings to start a chat.</div>}
        <div className="mt-auto border-t border-white/8 p-4"><button onClick={() => setPage("settings")} className="w-full rounded-xl border border-white/10 py-2.5 text-sm text-white/70">Model settings</button></div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[76px] items-center justify-between border-b border-white/8 px-6"><div><h2 className="text-sm font-semibold">{activeModel || "New conversation"}</h2><p className="mt-1 text-xs text-emerald-300">{selected ? "Local model ready" : "Select a model in Settings"}</p></div><button onClick={() => setPage("settings")} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70">Settings</button></header>
        <div className="flex-1 overflow-y-auto px-5 py-8 md:px-10">
          {!messages.length && <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center"><div className="mb-5 grid size-16 place-items-center rounded-3xl border border-emerald-300/15 bg-emerald-300/8 text-2xl text-emerald-200">✳</div><h3 className="text-xl font-medium">A private conversation, on your device</h3><p className="mt-2 max-w-md text-sm leading-6 text-white/45">Chat is for interacting with a completed model. Choose the model in Settings, then ask it anything.</p>{!activeModel && <button onClick={() => setPage("settings")} className="mt-5 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-[#092016]">Choose a model</button>}</div>}
          <div className="mx-auto flex max-w-3xl flex-col gap-5">{messages.map((message, index) => <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><article className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-7 ${message.role === "user" ? "rounded-br-md bg-emerald-500 text-[#06150e]" : "rounded-bl-md border border-white/8 bg-[#141d19] text-white/90"}`}>{message.content}</article></div>)}{busy && <div className="w-fit rounded-2xl rounded-bl-md border border-white/8 bg-[#141d19] px-4 py-3 text-sm text-white/45">Thinking…</div>}{chatError && <p className="text-sm text-rose-300">{chatError}</p>}<div ref={bottom} /></div>
        </div>
        <form onSubmit={sendMessage} className="mx-auto w-full max-w-3xl px-5 pb-5"><div className="flex items-end gap-3 rounded-2xl border border-white/8 bg-[#141d19] p-3"><textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} disabled={!activeModel || busy} rows={1} className="max-h-36 min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-white/35 disabled:opacity-50" placeholder={activeModel ? `Message ${activeModel}` : "Choose a model in Settings first"} /><button disabled={!activeModel || busy || !draft.trim()} className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-400 text-base font-bold text-[#092016] disabled:opacity-35" aria-label="Send message">↑</button></div><p className="mt-2 text-center text-[10px] text-white/30">Inference only · Chat history stays in this window</p></form>
      </section>
    </> : <section className="min-w-0 flex-1 overflow-y-auto"><header className="sticky top-0 z-10 flex h-[76px] items-center border-b border-white/8 bg-[#0b100f]/95 px-6"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">NodeDesk</p><h1 className="mt-1 text-lg font-semibold">Settings</h1></div></header><div className="mx-auto max-w-3xl space-y-7 p-6 md:p-10">
      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Inference model</h2><p className="mt-1 text-sm text-white/45">Choose an installed model for chat. Training and chat use separate workflows.</p></div><button onClick={() => void refreshModels()} disabled={loadingModels} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/75 disabled:opacity-40">{loadingModels ? "Refreshing…" : "Refresh models"}</button></div>{ollamaError && <p className="mt-4 rounded-xl border border-rose-300/15 bg-rose-300/5 p-3 text-sm text-rose-200">{ollamaError}</p>}<label className="mt-5 block text-xs font-medium text-white/55">Completed local models</label><select value={activeModel} onChange={(e) => chooseModel(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none"><option value="">Select a model…</option>{models.map((model) => <option key={model.name} value={model.name}>{model.name} · {bytes(model.size)}</option>)}</select>{selected ? <div className="mt-4 flex items-center justify-between rounded-xl bg-emerald-300/5 p-3"><span className="text-sm text-emerald-200">Selected and ready for chat</span><button onClick={() => { setPage("chat"); setMessages([]); }} className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-[#092016]">Open chat</button></div> : <p className="mt-3 text-xs text-white/40">Only models already downloaded in Ollama appear here. Use `ollama pull &lt;model-tag&gt;` to add one.</p>}</section>
      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><h2 className="font-semibold">Post-training</h2><p className="mt-1 text-sm leading-6 text-white/45">Training has its own model, dataset, and output. It does not run from a chat message. This laptop is configured for a small CPU experiment.</p><label className="mt-5 block text-xs font-medium text-white/55">Source checkpoint (Hugging Face ID or local Transformers folder)</label><input value={trainingModel} onChange={(e) => setTrainingModel(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none" /><label className="mt-4 block text-xs font-medium text-white/55">Training dataset (JSONL with prompt and target)</label><input value={datasetPath} onChange={(e) => setDatasetPath(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none" /><label className="mt-4 block text-xs font-medium text-white/55">Post-training script</label><div className="mt-2 flex gap-2"><select value={selectedScript} onChange={(e) => setSelectedScript(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none"><option value="builtin">NodeDesk GRPO LoRA runner</option>{trainingScripts.map((script) => <option key={script.path} value={script.path}>{script.name}</option>)}</select><button onClick={() => void addTrainingScript()} className="shrink-0 rounded-xl border border-white/10 px-3 text-xs text-white/75">Add .py script</button></div><p className="mt-2 text-xs text-white/35">Selected scripts are copied into NodeDesk’s custom-training-scripts folder. They can be selected here and receive the same command-line arguments.</p><div className="mt-4 rounded-xl border border-amber-200/10 bg-amber-200/5 p-3 text-xs leading-5 text-amber-100/75">GRPO on CPU may take a long time. The Ollama model tag selected above is for inference; training needs source checkpoint weights and tokenizer. The runner saves an adapter, which is not yet converted for Ollama.</div><div className="mt-4 flex flex-col gap-3"><button onClick={prepareTrainingCommand} className="w-fit rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 py-2.5 text-sm text-emerald-100">Prepare training command</button><code className="break-all rounded-xl bg-black/20 p-3 text-xs leading-5 text-white/55">{trainingStatus}</code></div><p className="mt-3 text-xs text-white/35">Training is currently launched from PowerShell; this button prepares the command only.</p></section>
      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><h2 className="font-semibold">Ollama connection</h2><p className="mt-1 text-sm text-white/45">Local API endpoint: <code className="text-emerald-200">http://127.0.0.1:11434</code></p><p className="mt-3 text-xs text-white/35">Make sure Ollama is running, then refresh the model list.</p></section>
    </div></section>}
  </main>;
}
