use futures_util::StreamExt;
use serde::Deserialize;
use thiserror::Error;
use tokio::sync::mpsc;

#[derive(Clone)]
pub struct OllamaClient {
    http: reqwest::Client,
    base_url: String,
}

impl Default for OllamaClient {
    fn default() -> Self {
        Self { http: reqwest::Client::new(), base_url: "http://127.0.0.1:11434".into() }
    }
}

#[derive(Debug, Error)]
pub enum EngineError {
    #[error("Ollama request failed: {0}")]
    Http(#[from] reqwest::Error),
    #[error("Ollama stream failed: {0}")]
    Stream(String),
    #[error("Ollama returned invalid stream data: {0}")]
    Json(#[from] serde_json::Error),
}

#[derive(Deserialize)]
struct ChatChunk { message: Option<ChatMessage>, done: bool }
#[derive(Deserialize)]
struct ChatMessage { content: Option<String> }

impl OllamaClient {
    pub async fn stream_chat(&self, model: &str, prompt: &str, tx: mpsc::Sender<String>) -> Result<(), EngineError> {
        let response = self.http.post(format!("{}/api/chat", self.base_url))
            .json(&serde_json::json!({
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "stream": true
            }))
            .send().await?.error_for_status()?;

        let mut stream = response.bytes_stream();
        let mut pending = Vec::new();
        while let Some(chunk) = stream.next().await {
            pending.extend_from_slice(&chunk.map_err(|error| EngineError::Stream(error.to_string()))?);
            while let Some(newline) = pending.iter().position(|byte| *byte == b'\n') {
                let line: Vec<u8> = pending.drain(..=newline).collect();
                let line = line.strip_suffix(b"\n").unwrap_or(&line);
                if line.is_empty() { continue; }
                let part: ChatChunk = serde_json::from_slice(line)?;
                if let Some(text) = part.message.and_then(|message| message.content) {
                    if tx.send(text).await.is_err() { return Ok(()); }
                }
                if part.done { return Ok(()); }
            }
        }
        Ok(())
    }
}
