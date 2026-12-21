const agents = [
  { name: "Local Assistant", detail: "Ready · Llama GGUF", initials: "LA" },
  { name: "Research Agent", detail: "Unloaded · Mistral GGUF", initials: "RA" },
];

export default function App() {
  return (
    <main className="flex h-screen min-h-[480px] bg-[#0b100f] text-[#e8efec]">
      <nav className="flex w-[68px] shrink-0 flex-col items-center gap-3 border-r border-white/8 bg-[#111816] py-5">
        <div className="mb-5 grid size-10 place-items-center rounded-2xl bg-emerald-400 font-bold text-[#092016]">N</div>
        <button className="grid size-10 place-items-center rounded-xl bg-white/10 text-sm" aria-label="Chats">◉</button>
        <button className="grid size-10 place-items-center rounded-xl text-sm text-white/45" aria-label="Models">⬡</button>
        <button className="mt-auto grid size-10 place-items-center rounded-xl text-sm text-white/45" aria-label="Settings">⚙</button>
      </nav>

      <aside className="flex w-[300px] shrink-0 flex-col border-r border-white/8 bg-[#111816]">
        <header className="flex h-[76px] items-center justify-between px-5">
          <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">NodeDesk</p><h1 className="mt-1 text-lg font-semibold">Conversations</h1></div>
          <button className="grid size-9 place-items-center rounded-full bg-emerald-400 text-xl font-light text-[#092016]" aria-label="Add agent">+</button>
        </header>
        <div className="px-4 pb-3"><input className="w-full rounded-xl border border-white/5 bg-[#1a2420] px-3 py-2.5 text-sm outline-none placeholder:text-white/35" placeholder="Search agents and chats" /></div>
        <div className="px-4 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">Agents</div>
        {agents.map((agent, index) => <button key={agent.name} className={`flex items-center gap-3 px-4 py-3 text-left ${index === 0 ? "bg-[#1c2a24]" : "hover:bg-white/5"}`}>
          <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-[#284239] text-xs font-semibold text-emerald-200">{agent.initials}<i className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#111816] ${index === 0 ? "bg-emerald-400" : "bg-white/25"}`} /></span>
          <span className="min-w-0"><span className="block truncate text-sm font-medium">{agent.name}</span><span className="mt-1 block truncate text-xs text-white/45">{agent.detail}</span></span>
        </button>)}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[76px] items-center justify-between border-b border-white/8 px-6">
          <div><h2 className="text-sm font-semibold">Local Assistant</h2><p className="mt-1 text-xs text-emerald-300">Ready on this device</p></div>
          <button className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70">Agent settings</button>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="mb-4 grid size-16 place-items-center rounded-3xl border border-emerald-300/15 bg-emerald-300/8 text-2xl text-emerald-200">✳</div>
          <h3 className="text-lg font-medium">Your local AI workspace</h3>
          <p className="mt-2 max-w-sm text-sm leading-6 text-white/45">Choose an agent to start a conversation. Models run on your device when their inference backend is configured.</p>
        </div>
        <div className="px-6 pb-5"><div className="flex items-center gap-3 rounded-2xl border border-white/8 bg-[#141d19] p-3"><input className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-white/35" placeholder="Message Local Assistant" /><button className="grid size-9 place-items-center rounded-xl bg-emerald-400 text-sm font-bold text-[#092016]" aria-label="Send message">↑</button></div><p className="mt-2 text-center text-[10px] text-white/30">Local inference · Your conversations stay on this device</p></div>
      </section>

      <aside className="hidden w-[250px] shrink-0 border-l border-white/8 bg-[#111816] p-5 xl:block">
        <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-[#284239] text-sm font-semibold text-emerald-200">LA</div>
        <h2 className="text-base font-semibold">Local Assistant</h2><p className="mt-1 text-xs text-white/40">Agent profile</p>
        <div className="my-5 h-px bg-white/8" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">Model</p><p className="mt-2 text-sm">No model loaded</p>
        <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">Persona</p><p className="mt-2 text-sm leading-6 text-white/60">A helpful local agent. Edit its instructions and model settings here.</p>
        <button className="mt-5 w-full rounded-xl border border-white/10 py-2.5 text-sm text-white/70">Edit agent</button>
      </aside>
    </main>
  );
}
