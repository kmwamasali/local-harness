mod commands;
mod inference;

use inference::OllamaClient;

pub fn run() {
    tauri::Builder::default()
        .manage(OllamaClient::default())
        .invoke_handler(tauri::generate_handler![commands::generate_stream])
        .run(tauri::generate_context!())
        .expect("error while running NodeDesk");
}
