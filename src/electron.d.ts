interface Window {
  nodeDesk?: {
    listModels(): Promise<{ models: Array<{ name: string; size: number }> }>;
    listRunningModels(): Promise<{ models: Array<{ name: string; model: string; size: number; size_vram?: number; expires_at?: string }> }>;
    loadModel(model: string): Promise<unknown>;
    unloadModel(model: string): Promise<unknown>;
    chat(model: string, messages: Array<{ role: string; content: string }>, systemPrompt: string, temperature: number): Promise<{ message: { content: string } }>;
    listTrainingScripts(): Promise<Array<{ name: string; path: string }>>;
    addTrainingScript(): Promise<{ name: string; path: string } | null>;
  };
}
