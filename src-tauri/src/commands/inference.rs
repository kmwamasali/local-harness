use tokio::sync::mpsc;

use serde::Serialize;
use tauri::ipc::Channel;

use crate::inference::OllamaClient;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "event", content = "data")]
pub enum GenerationEvent {
    Token { text: String },
    Finished,
}

#[tauri::command]
pub async fn generate_stream(
    ollama: tauri::State<'_, OllamaClient>,
    model: String,
    prompt: String,
    on_event: Channel<GenerationEvent>,
) -> Result<(), String> {
    let (tx, mut rx) = mpsc::channel::<String>(32);
    let client = ollama.inner().clone();
    let model_name = model.clone();
    let generate = tokio::spawn(async move { client.stream_chat(&model_name, &prompt, tx).await });
    while let Some(text) = rx.recv().await {
        on_event.send(GenerationEvent::Token { text }).map_err(|error| error.to_string())?;
    }
    generate.await.map_err(|error| error.to_string())?.map_err(|error| error.to_string())?;
    on_event
        .send(GenerationEvent::Finished)
        .map_err(|error| error.to_string())
}
