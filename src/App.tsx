import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Model = { name: string; size: number };
type Provider = "ollama" | "gemini";
type Message = { role: "user" | "assistant"; content: string };
type Agent = { id: string; name: string; provider: Provider; model: string; temperature: number; systemPrompt: string };
type Chat = { id: string; agentId: string; title: string; provider: Provider; model: string; temperature: number; systemPrompt: string; messages: Message[] };
type Page = "chat" | "settings";
type TrainingScript = { name: string; path: string };
const newChat = (agent: Agent): Chat => ({ id: crypto.randomUUID(), agentId: agent.id, title: "New chat", provider: agent.provider ?? "ollama", model: agent.model, temperature: agent.temperature, systemPrompt: agent.systemPrompt, messages: [] });
const bytes = (n: number) => n >= 1_000_000_000 ? `${(n / 1_000_000_000).toFixed(1)} GB` : `${(n / 1_000_000).toFixed(0)} MB`;

export default function App() {
  const [page, setPage] = useState<Page>("chat");
  const [models, setModels] = useState<Model[]>([]);
  const [geminiModels, setGeminiModels] = useState<Array<{ name: string; displayName?: string }>>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [geminiStatus, setGeminiStatus] = useState("");
  const [runningModels, setRunningModels] = useState<string[]>([]);
  const [runtimeAction, setRuntimeAction] = useState("");
  const [defaultModel, setDefaultModel] = useState(localStorage.getItem("nodedesk.defaultModel") ?? "");
  const [agents, setAgents] = useState<Agent[]>(() => {
    try { const saved = JSON.parse(localStorage.getItem("nodedesk.agents") ?? "null") as Agent[] | null; if (saved?.length) return saved.map((agent) => ({ ...agent, provider: agent.provider ?? "ollama" })); } catch { /* initialize default */ }
    return [{ id: "agent-default", name: "General Assistant", provider: "ollama", model: localStorage.getItem("nodedesk.defaultModel") ?? "", temperature: 0.7, systemPrompt: "" }];
  });
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ name: "", provider: "ollama" as Provider, model: "", temperature: 0.7, systemPrompt: "" });
  const [defaultAgentId, setDefaultAgentId] = useState(localStorage.getItem("nodedesk.defaultAgent") ?? "agent-default");
  const [chats, setChats] = useState<Chat[]>(() => {
    try { return (JSON.parse(localStorage.getItem("nodedesk.chats") ?? "[]") as Chat[]).map((chat) => ({ ...chat, agentId: chat.agentId ?? "agent-default", provider: chat.provider ?? "ollama" })); } catch { return []; }
  });
  const [activeId, setActiveId] = useState(() => localStorage.getItem("nodedesk.activeChat") ?? "");
  const [ollamaError, setOllamaError] = useState("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [draft, setDraft] = useState("");
  const [busyChats, setBusyChats] = useState<Set<string>>(() => new Set());
  const [chatError, setChatError] = useState("");
  const [trainingModel, setTrainingModel] = useState("Qwen/Qwen2.5-0.5B-Instruct");
  const [datasetPath, setDatasetPath] = useState("training\\example.jsonl");
  const [trainingScripts, setTrainingScripts] = useState<TrainingScript[]>([]);
  const [selectedScript, setSelectedScript] = useState("builtin");
  const [trainingStatus, setTrainingStatus] = useState("Training runs are managed separately from chat.");
  const bottom = useRef<HTMLDivElement>(null);
  const activeChat = chats.find((chat) => chat.id === activeId);
  const activeAgent = agents.find((agent) => agent.id === activeChat?.agentId);
  const activeModel = activeChat?.model ?? "";
  const selected = useMemo(() => models.find((model) => model.name === activeModel), [models, activeModel]);
  const providerModels = (provider: Provider) => provider === "ollama" ? models.map((model) => ({ name: model.name, label: `${model.name}   ${bytes(model.size)}` })) : geminiModels.map((model) => ({ name: model.name, label: model.displayName ?? model.name }));
  const geminiSelected = (showAddProfile && profileDraft.provider === "gemini") || agents.some((agent) => agent.provider === "gemini") || chats.some((chat) => chat.provider === "gemini");

  useEffect(() => { localStorage.setItem("nodedesk.chats", JSON.stringify(chats)); }, [chats]);
  useEffect(() => { localStorage.setItem("nodedesk.agents", JSON.stringify(agents)); }, [agents]);
  useEffect(() => { if (activeId) localStorage.setItem("nodedesk.activeChat", activeId); }, [activeId]);
  useEffect(() => { void refreshModels(); void window.nodeDesk?.geminiStatus().then((status) => { setGeminiConfigured(status.configured); if (status.configured) void refreshGeminiModels(); }).catch(() => {}); void window.nodeDesk?.listTrainingScripts().then(setTrainingScripts).catch(() => {}); }, []);
  const activeBusy = activeId ? busyChats.has(activeId) : false;
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [activeChat?.messages, activeBusy]);

  async function refreshModels() {
    if (!window.nodeDesk) { setOllamaError("Open NodeDesk as an Electron app to connect to Ollama."); return; }
    setLoadingModels(true); setOllamaError("");
    try {
      const [result, running] = await Promise.all([window.nodeDesk.listModels(), window.nodeDesk.listRunningModels()]);
      setModels(result.models ?? []); setRunningModels((running.models ?? []).map((model) => model.name));
    }
    catch (error) { setOllamaError(error instanceof Error ? error.message : "Could not connect to Ollama."); }
    finally { setLoadingModels(false); }
  }

  async function refreshGeminiModels() {
    try {
      const result = await window.nodeDesk?.listGeminiModels();
      setGeminiModels(result?.models ?? []);
      setGeminiStatus(`Loaded ${result?.models.length ?? 0} Gemini models.`);
    } catch (error) { setGeminiStatus(error instanceof Error ? error.message : "Could not list Gemini models."); }
  }

  async function saveGeminiKey() {
    try {
      const result = await window.nodeDesk?.saveGeminiKey(geminiKeyInput);
      setGeminiConfigured(result?.configured ?? false); setGeminiKeyInput("");
      if (result?.configured) await refreshGeminiModels();
      else { setGeminiModels([]); setGeminiStatus("Gemini API key removed."); }
    } catch (error) { setGeminiStatus(error instanceof Error ? error.message : "Could not save the Gemini API key."); }
  }

  function updateChat(id: string, patch: Partial<Chat>) {
    setChats((current) => current.map((chat) => chat.id === id ? { ...chat, ...patch } : chat));
  }

  async function setModelRuntime(model: string, action: "load" | "unload") {
    if (!window.nodeDesk) return;
    setRuntimeAction(model); setOllamaError("");
    try {
      if (action === "load") await window.nodeDesk.loadModel(model);
      else await window.nodeDesk.unloadModel(model);
      const running = await window.nodeDesk.listRunningModels();
      setRunningModels((running.models ?? []).map((item) => item.name));
    } catch (error) { setOllamaError(error instanceof Error ? error.message : `Could not ${action} ${model}.`); }
    finally { setRuntimeAction(""); }
  }

  function createChat(agentId = defaultAgentId) {
    const agent = agents.find((item) => item.id === agentId) ?? agents[0] ?? { id: "agent-default", name: "General Assistant", provider: "ollama" as Provider, model: defaultModel, temperature: 0.7, systemPrompt: "" };
    const chat = newChat(agent);
    setChats((current) => [chat, ...current]); setActiveId(chat.id); setPage("chat"); setDraft(""); setChatError("");
  }

  function openAgent(agentId: string) {
    const latest = chats.find((chat) => chat.agentId === agentId);
    if (latest) { setActiveId(latest.id); setPage("chat"); setChatError(""); }
    else createChat(agentId);
  }

  function chooseDefaultModel(name: string) {
    setDefaultModel(name); localStorage.setItem("nodedesk.defaultModel", name);
    setAgents((current) => current.map((agent) => agent.id === defaultAgentId ? { ...agent, model: name } : agent));
  }

  function updateAgent(id: string, patch: Partial<Agent>) {
    setAgents((current) => current.map((agent) => agent.id === id ? { ...agent, ...patch } : agent));
    setChats((current) => current.map((chat) => {
      if (chat.agentId !== id || chat.messages.length) return chat;
      return { ...chat, ...patch };
    }));
  }

  function addAgent() {
    setProfileDraft({ name: "", provider: "ollama", model: defaultModel, temperature: 0.7, systemPrompt: "" });
    setShowAddProfile(true);
  }

  function saveAgent() {
    const name = profileDraft.name.trim();
    if (!name) return;
    const agent: Agent = { id: crypto.randomUUID(), ...profileDraft, name };
    // Adding a profile appends it and leaves the existing default agent unchanged.
    setAgents((current) => [...current, agent]);
    setShowAddProfile(false);
  }

  function assignChatAgent(chatId: string, agentId: string) {
    const agent = agents.find((item) => item.id === agentId);
    if (agent) updateChat(chatId, { agentId, provider: agent.provider, model: agent.model, temperature: agent.temperature, systemPrompt: agent.systemPrompt });
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !activeChat || !activeModel || activeBusy || !window.nodeDesk) return;
    const next = [...activeChat.messages, { role: "user" as const, content }];
    const title = activeChat.title === "New chat" ? content.slice(0, 42) : activeChat.title;
    updateChat(activeChat.id, { messages: next, title }); setDraft(""); setBusyChats((current) => new Set(current).add(activeChat.id)); setChatError("");
    try {
      const response = await window.nodeDesk.chat(activeChat.provider, activeModel, next, activeChat.systemPrompt, activeChat.temperature);
      setChats((current) => current.map((chat) => chat.id === activeChat.id ? { ...chat, messages: [...next, { role: "assistant", content: response.message?.content ?? "" }] } : chat));
    } catch (error) { setChatError(error instanceof Error ? error.message : "The model request failed."); }
    finally { setBusyChats((current) => { const nextBusy = new Set(current); nextBusy.delete(activeChat.id); return nextBusy; }); }
  }

  async function addTrainingScript() {
    try {
      const script = await window.nodeDesk?.addTrainingScript();
      if (!script) return;
      setTrainingScripts((existing) => [...existing.filter((item) => item.name !== script.name), script]);
      setSelectedScript(script.path); setTrainingStatus(`Added ${script.name}. It is selected for the next training command.`);
    } catch (error) { setTrainingStatus(error instanceof Error ? error.message : "Could not add the script."); }
  }

  function prepareTrainingCommand() {
    const script = selectedScript === "builtin" ? "training\\train_grpo.py" : selectedScript;
    setTrainingStatus(`python "${script}" --model "${trainingModel}" --data "${datasetPath}" --output "runs\\my-training-run"`);
  }

  return <main className="flex h-screen min-h-[560px] bg-[#0b100f] text-[#e8efec]">
    <nav className="flex w-[68px] shrink-0 flex-col items-center gap-3 border-r border-white/8 bg-[#111816] py-5">
      <div className="mb-5 grid size-10 place-items-center rounded-2xl bg-emerald-400 font-bold text-[#092016]">N</div>
      <button onClick={() => setPage("chat")} className={`grid size-10 place-items-center rounded-xl ${page === "chat" ? "bg-white/10 text-emerald-200" : "text-white/45 hover:bg-white/5"}`} aria-label="Chats" title="Chats"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M5 5.75h14A1.75 1.75 0 0 1 20.75 7.5v8A1.75 1.75 0 0 1 19 17.25h-8.2L5.25 20v-2.75A1.75 1.75 0 0 1 3.25 15.5v-8A1.75 1.75 0 0 1 5 5.75Z"/><path strokeLinecap="round" d="M7.5 10h9M7.5 13.5h6"/></svg></button>
      <button onClick={() => setPage("settings")} className={`grid size-10 place-items-center rounded-xl ${page === "settings" ? "bg-white/10 text-emerald-200" : "text-white/45 hover:bg-white/5"}`} aria-label="Settings" title="Settings"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M10.4 3.8h3.2l.55 2.05a6.7 6.7 0 0 1 1.45.84l2.03-.62 1.6 2.77-1.48 1.52c.12.55.12 1.12 0 1.67l1.48 1.52-1.6 2.77-2.03-.62a6.7 6.7 0 0 1-1.45.84l-.55 2.05h-3.2l-.55-2.05a6.7 6.7 0 0 1-1.45-.84l-2.03.62-1.6-2.77 1.48-1.52a4.3 4.3 0 0 1 0-1.67L4.77 8.84l1.6-2.77 2.03.62a6.7 6.7 0 0 1 1.45-.84L10.4 3.8Z"/><circle cx="12" cy="11.5" r="2.5"/></svg></button>
    </nav>

    {page === "chat" ? <>
      <aside className="flex w-[300px] shrink-0 flex-col border-r border-white/8 bg-[#111816]">
        <header className="flex h-[76px] items-center justify-between px-5"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">NodeDesk</p><h1 className="mt-1 text-lg font-semibold">Agents</h1></div><button onClick={() => setPage("settings")} className="grid size-9 place-items-center rounded-full bg-emerald-400 text-xl font-light text-[#092016]" aria-label="Add agent">+</button></header>
        <div className="px-4 pb-3"><div className="rounded-xl border border-white/5 bg-[#1a2420] px-3 py-2.5 text-sm text-white/35">Agent managers</div></div>
        <div className="flex-1 overflow-y-auto">{agents.map((agent) => { const isActive = activeAgent?.id === agent.id; return <button key={agent.id} onClick={() => openAgent(agent.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${isActive ? "bg-[#1c2a24]" : "hover:bg-white/5"}`}><span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#284239] text-xs font-semibold text-emerald-200">{agent.name.slice(0, 2).toUpperCase()}</span><span className="min-w-0 truncate text-sm font-medium">{agent.name}</span></button>; })}{!agents.length && <p className="px-5 py-4 text-sm leading-6 text-white/45">Add an agent in General settings.</p>}</div>
        <div className="mt-auto border-t border-white/8 p-4"><button onClick={() => setPage("settings")} className="w-full rounded-xl border border-white/10 py-2.5 text-sm text-white/70">General settings</button></div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[76px] items-center justify-between gap-4 border-b border-white/8 px-6"><div className="min-w-0"><h2 className="truncate text-sm font-semibold">{activeAgent?.name ?? "Choose an agent"}</h2><p className="mt-1 text-xs text-emerald-300">{activeModel || "Choose a model in General settings"}</p></div><div className="flex shrink-0 items-center gap-2"><select value={activeChat?.id ?? ""} onChange={(e) => { setActiveId(e.target.value); setChatError(""); }} className="max-w-40 rounded-lg border border-white/10 bg-[#141d19] px-2 py-2 text-xs text-white/75 sm:max-w-56"><option value="" disabled>Chat history</option>{chats.filter((chat) => chat.agentId === activeAgent?.id).map((chat) => <option key={chat.id} value={chat.id}>{chat.title}</option>)}</select><button onClick={() => activeAgent && createChat(activeAgent.id)} disabled={!activeAgent} className="grid size-9 place-items-center rounded-lg bg-emerald-400 text-xl text-[#092016] disabled:opacity-40" aria-label="New chat window">+</button><button onClick={() => setPage("settings")} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70">Settings</button></div></header>
        <div className="flex-1 overflow-y-auto px-5 py-8 md:px-10">
          {!activeChat && <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center"><div className="mb-5 grid size-16 place-items-center rounded-3xl border border-emerald-300/15 bg-emerald-300/8 text-2xl text-emerald-200">AI</div><h3 className="text-xl font-medium">Your private AI workspace</h3><p className="mt-2 text-sm leading-6 text-white/45">Create a chat window with + or configure your model in General settings.</p><button onClick={createChat} className="mt-5 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-[#092016]">New chat</button></div>}
          {activeChat && !activeChat.messages.length && <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center"><div className="mb-5 grid size-16 place-items-center rounded-3xl border border-emerald-300/15 bg-emerald-300/8 text-2xl text-emerald-200">AI</div><h3 className="text-xl font-medium">Start a conversation</h3><p className="mt-2 max-w-md text-sm leading-6 text-white/45">This chat uses its own model and settings. Set them in General settings, then talk to the completed model here.</p>{!activeModel && <button onClick={() => setPage("settings")} className="mt-5 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-[#092016]">Set up this chat</button>}</div>}
          {activeChat && <div className="mx-auto flex max-w-3xl flex-col gap-5">{activeChat.messages.map((message, index) => <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><article className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-7 ${message.role === "user" ? "rounded-br-md bg-emerald-500 text-[#06150e]" : "rounded-bl-md border border-white/8 bg-[#141d19] text-white/90"}`}>{message.content}</article></div>)}{activeBusy && <div className="w-fit rounded-2xl rounded-bl-md border border-white/8 bg-[#141d19] px-4 py-3 text-sm text-white/45">Thinking...</div>}{chatError && <p className="text-sm text-rose-300">{chatError}</p>}<div ref={bottom} /></div>}
        </div>
        <form onSubmit={sendMessage} className="mx-auto w-full max-w-3xl px-5 pb-5"><div className="flex items-end gap-3 rounded-2xl border border-white/8 bg-[#141d19] p-3"><textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} disabled={!activeChat || !activeModel || activeBusy} rows={1} className="max-h-36 min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-white/35 disabled:opacity-50" placeholder={activeModel ? "Message your model..." : "Choose a model for this chat in Settings"} /><button disabled={!activeChat || !activeModel || activeBusy || !draft.trim()} className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-400 text-base font-bold text-[#092016] disabled:opacity-35" aria-label="Send message">&gt;</button></div><p className="mt-2 text-center text-[10px] text-white/30">Local inference | Chat-specific settings | Press Enter to send</p></form>
      </section>
    </> : <section className="min-w-0 flex-1 overflow-y-auto"><header className="sticky top-0 z-10 flex h-[76px] items-center border-b border-white/8 bg-[#0b100f]/95 px-6"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">NodeDesk</p><h1 className="mt-1 text-lg font-semibold">General settings</h1></div></header><div className="mx-auto max-w-3xl space-y-7 p-6 md:p-10">
      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">New chat defaults</h2><p className="mt-1 text-sm text-white/45">Choose which named agent the + button uses for new conversations.</p></div><button onClick={() => void refreshModels()} disabled={loadingModels} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/75 disabled:opacity-40">{loadingModels ? "Refreshing " : "Refresh models"}</button></div>{ollamaError && <p className="mt-4 rounded-xl border border-rose-300/15 bg-rose-300/5 p-3 text-sm text-rose-200">{ollamaError}</p>}<label className="mt-5 block text-xs font-medium text-white/55">Default agent</label><select value={defaultAgentId} onChange={(e) => { setDefaultAgentId(e.target.value); localStorage.setItem("nodedesk.defaultAgent", e.target.value); }} className="mt-2 w-full rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none">{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select><p className="mt-3 text-xs text-white/40">Only downloaded Ollama models are listed in each agent's model selector. Use `ollama pull &lt;model-tag&gt;` to add models.</p></section>

      {geminiSelected && <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><div><h2 className="font-semibold">Gemini API</h2><p className="mt-1 text-sm text-white/45">Add a Google AI Studio key to use Gemini models without downloading them.</p></div><label className="mt-4 block text-xs text-white/55">API key</label><input type="password" autoComplete="new-password" value={geminiKeyInput} onChange={(e) => setGeminiKeyInput(e.target.value)} placeholder={geminiConfigured ? "Key saved securely - enter a new key to replace" : "Paste Gemini API key"} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none placeholder:text-white/30" /><div className="mt-3 flex flex-wrap items-center gap-2"><button disabled={!geminiKeyInput.trim()} onClick={() => void saveGeminiKey()} className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-[#092016] disabled:opacity-40">Save key and load models</button><button onClick={() => { setGeminiKeyInput(""); void window.nodeDesk?.saveGeminiKey("").then(() => { setGeminiConfigured(false); setGeminiModels([]); setGeminiStatus("Gemini API key removed."); }).catch((error) => setGeminiStatus(String(error))); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70">Remove key</button><span className="text-xs text-white/45">{geminiStatus || (geminiConfigured ? "API key saved securely" : "No key configured")}</span></div><p className="mt-3 text-xs leading-5 text-white/35">The key is encrypted in Electron's app data and used only by the desktop main process for Google API requests.</p></section>}

      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Agent profiles</h2><p className="mt-1 text-sm text-white/45">Create profiles with any name, provider, model, and system instructions.</p></div><button onClick={addAgent} className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-semibold text-[#092016]">Add new profile</button></div>{showAddProfile && <div className="mt-5 rounded-xl border border-emerald-300/15 bg-[#141d19] p-4"><h3 className="text-sm font-semibold">New profile</h3><label className="mt-4 block text-xs text-white/55">Profile name</label><input autoFocus value={profileDraft.name} onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })} placeholder="Enter any name" className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none placeholder:text-white/30" /><label className="mt-4 block text-xs text-white/55">Provider</label><select value={profileDraft.provider} onChange={(e) => setProfileDraft({ ...profileDraft, provider: e.target.value as Provider, model: "" })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none"><option value="ollama">Ollama   local</option><option value="gemini">Gemini   API</option></select><label className="mt-4 block text-xs text-white/55">Model</label><select value={profileDraft.model} onChange={(e) => setProfileDraft({ ...profileDraft, model: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none"><option value="">Choose model </option>{providerModels(profileDraft.provider).map((model) => <option key={model.name} value={model.name}>{model.label}</option>)}</select><label className="mt-4 block text-xs text-white/55">Temperature: {profileDraft.temperature.toFixed(1)}</label><input type="range" min="0" max="2" step="0.1" value={profileDraft.temperature} onChange={(e) => setProfileDraft({ ...profileDraft, temperature: Number(e.target.value) })} className="mt-2 w-full accent-emerald-400" /><label className="mt-4 block text-xs text-white/55">System instructions</label><textarea value={profileDraft.systemPrompt} onChange={(e) => setProfileDraft({ ...profileDraft, systemPrompt: e.target.value })} rows={4} placeholder="Set this profile's role, responsibilities, and response rules" className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none placeholder:text-white/30" /><div className="mt-4 flex gap-2"><button disabled={!profileDraft.name.trim() || !profileDraft.model} onClick={saveAgent} className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-[#092016] disabled:opacity-40">Create profile</button><button onClick={() => setShowAddProfile(false)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70">Cancel</button></div></div>}<div className="mt-5 space-y-4">{agents.map((agent) => <article key={agent.id} className="rounded-xl border border-white/8 bg-[#141d19] p-4"><label className="block text-xs text-white/55">Agent name</label><input value={agent.name} onChange={(e) => updateAgent(agent.id, { name: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none" /><label className="mt-4 block text-xs text-white/55">Provider</label><select value={agent.provider} onChange={(e) => updateAgent(agent.id, { provider: e.target.value as Provider, model: "" })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none"><option value="ollama">Ollama   local</option><option value="gemini">Gemini   API</option></select><label className="mt-4 block text-xs text-white/55">Assigned model</label><select value={agent.model} onChange={(e) => updateAgent(agent.id, { model: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none"><option value="">Choose model </option>{providerModels(agent.provider).map((model) => <option key={model.name} value={model.name}>{model.label}</option>)}</select><label className="mt-4 block text-xs text-white/55">Temperature: {agent.temperature.toFixed(1)}</label><input type="range" min="0" max="2" step="0.1" value={agent.temperature} onChange={(e) => updateAgent(agent.id, { temperature: Number(e.target.value) })} className="mt-2 w-full accent-emerald-400" /><label className="mt-4 block text-xs text-white/55">System instructions</label><textarea value={agent.systemPrompt} onChange={(e) => updateAgent(agent.id, { systemPrompt: e.target.value })} rows={4} placeholder="Set this agent's role, responsibilities, and response rules" className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none placeholder:text-white/30" /><p className="mt-2 text-xs text-white/35">These instructions are sent as the system message whenever this agent replies.</p><button onClick={() => createChat(agent.id)} className="mt-4 rounded-lg border border-emerald-300/20 px-3 py-2 text-xs text-emerald-100">New chat with {agent.name}</button></article>)}</div></section>

      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><div><h2 className="font-semibold">Models in memory</h2><p className="mt-1 text-sm text-white/45">Load several models to keep them available across separate chats.</p></div><div className="mt-4 space-y-2">{models.map((model) => { const running = runningModels.includes(model.name); const pending = runtimeAction === model.name; return <div key={model.name} className="flex items-center justify-between gap-3 rounded-xl bg-[#141d19] p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{model.name}</p><p className={`mt-1 text-xs ${running ? "text-emerald-300" : "text-white/40"}`}>{running ? "Loaded in Ollama" : `Available   ${bytes(model.size)}`}</p></div><button disabled={!!runtimeAction} onClick={() => void setModelRuntime(model.name, running ? "unload" : "load")} className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs text-white/75 disabled:opacity-40">{pending ? "Working " : running ? "Unload" : "Load"}</button></div>; })}{!models.length && <p className="text-sm text-white/40">Refresh models to see installed models.</p>}</div><p className="mt-3 text-xs leading-5 text-white/35">Ollama may unload or reject models when available RAM/VRAM is insufficient. Loaded models are requested to stay available for 30 minutes.</p></section>

      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Individual chat settings</h2><p className="mt-1 text-sm text-white/45">Assign each conversation to an agent; optionally adjust this chat's settings.</p></div><button onClick={createChat} className="grid size-9 place-items-center rounded-full bg-emerald-400 text-xl text-[#092016]" aria-label="Add chat">+</button></div>{!chats.length && <p className="mt-5 text-sm text-white/40">No chats yet. Press + to add a chat window.</p>}<div className="mt-5 space-y-4">{chats.map((chat) => <article key={chat.id} className="rounded-xl border border-white/8 bg-[#141d19] p-4"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-medium">{chat.title}</h3><p className="mt-1 text-xs text-white/40">{agents.find((agent) => agent.id === chat.agentId)?.name ?? "No agent"}   {chat.messages.length} messages</p></div><button onClick={() => { setActiveId(chat.id); setPage("chat"); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70">Open chat</button></div><label className="mt-4 block text-xs text-white/55">Assigned agent</label><select value={chat.agentId} onChange={(e) => assignChatAgent(chat.id, e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none">{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}   {agent.model || "no model"}</option>)}</select><label className="mt-4 block text-xs text-white/55">Provider</label><select value={chat.provider} onChange={(e) => updateChat(chat.id, { provider: e.target.value as Provider, model: "" })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none"><option value="ollama">Ollama</option><option value="gemini">Gemini API</option></select><label className="mt-4 block text-xs text-white/55">Model override for this chat</label><select value={chat.model} onChange={(e) => updateChat(chat.id, { model: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none"><option value="">Choose model </option>{providerModels(chat.provider).map((model) => <option key={model.name} value={model.name}>{model.label}</option>)}</select><label className="mt-4 block text-xs text-white/55">Temperature: {chat.temperature.toFixed(1)}</label><input type="range" min="0" max="2" step="0.1" value={chat.temperature} onChange={(e) => updateChat(chat.id, { temperature: Number(e.target.value) })} className="mt-2 w-full accent-emerald-400" /><label className="mt-4 block text-xs text-white/55">System prompt override</label><textarea value={chat.systemPrompt} onChange={(e) => updateChat(chat.id, { systemPrompt: e.target.value })} rows={3} placeholder="Agent role instructions, editable for this chat" className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-[#1a2420] px-3 py-2.5 text-sm outline-none placeholder:text-white/30" /></article>)}</div></section>

      <section className="rounded-2xl border border-white/8 bg-[#111816] p-5 md:p-6"><h2 className="font-semibold">Post-training</h2><p className="mt-1 text-sm leading-6 text-white/45">Training has its own checkpoint, dataset, and output, separate from chat conversations.</p><label className="mt-5 block text-xs font-medium text-white/55">Source checkpoint (Hugging Face ID or local Transformers folder)</label><input value={trainingModel} onChange={(e) => setTrainingModel(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none" /><label className="mt-4 block text-xs font-medium text-white/55">Dataset (JSONL with prompt and target)</label><input value={datasetPath} onChange={(e) => setDatasetPath(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none" /><label className="mt-4 block text-xs font-medium text-white/55">Training script</label><div className="mt-2 flex gap-2"><select value={selectedScript} onChange={(e) => setSelectedScript(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#1a2420] px-3 py-3 text-sm outline-none"><option value="builtin">NodeDesk GRPO LoRA runner</option>{trainingScripts.map((script) => <option key={script.path} value={script.path}>{script.name}</option>)}</select><button onClick={() => void addTrainingScript()} className="shrink-0 rounded-xl border border-white/10 px-3 text-xs text-white/75">Add .py script</button></div><div className="mt-4 rounded-xl border border-amber-200/10 bg-amber-200/5 p-3 text-xs leading-5 text-amber-100/75">CPU GRPO can be very slow. Training uses source weights, not an Ollama inference tag. The result still needs export before Ollama can use it.</div><button onClick={prepareTrainingCommand} className="mt-4 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 py-2.5 text-sm text-emerald-100">Prepare training command</button><code className="mt-3 block break-all rounded-xl bg-black/20 p-3 text-xs leading-5 text-white/55">{trainingStatus}</code><p className="mt-2 text-xs text-white/35">Training is launched from PowerShell; the button prepares the command.</p></section>
    </div></section>}
  </main>;
}
