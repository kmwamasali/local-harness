interface Window {
  nodeDesk?: {
    listModels(): Promise<{ models: Array<{ name: string; size: number }> }>;
    chat(model: string, messages: Array<{ role: string; content: string }>): Promise<{ message: { content: string } }>;
  };
}
