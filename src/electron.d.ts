interface Window {
  nodeDesk?: {
    listModels(): Promise<{ models: Array<{ name: string; size: number }> }>;
    chat(model: string, messages: Array<{ role: string; content: string }>): Promise<{ message: { content: string } }>;
    listTrainingScripts(): Promise<Array<{ name: string; path: string }>>;
    addTrainingScript(): Promise<{ name: string; path: string } | null>;
  };
}
