PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    model_path TEXT,
    config_json TEXT NOT NULL DEFAULT '{}',
    instructions TEXT NOT NULL DEFAULT '',
    skills_json TEXT NOT NULL DEFAULT '[]',
    runtime_status TEXT NOT NULL DEFAULT 'unloaded'
        CHECK (runtime_status IN ('unloaded', 'loading', 'ready', 'generating', 'error')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Contacts are the WhatsApp-style address book entries. Agent contacts point to an
-- instantiated local agent; group contacts point to a shared conversation.
CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('agent', 'group')),
    agent_id TEXT REFERENCES agents(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    avatar_path TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((kind = 'agent' AND agent_id IS NOT NULL) OR (kind = 'group' AND agent_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_one_per_agent
    ON contacts(agent_id) WHERE agent_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('direct', 'group')),
    contact_id TEXT UNIQUE REFERENCES contacts(id) ON DELETE SET NULL,
    title TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_participants (
    chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('participant', 'supervisor')),
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (chat_id, agent_id)
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    sender_kind TEXT NOT NULL CHECK (sender_kind IN ('user', 'agent', 'system')),
    sender_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
    body TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    sequence_no INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (chat_id, sequence_no),
    CHECK ((sender_kind = 'agent' AND sender_agent_id IS NOT NULL) OR sender_kind != 'agent')
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_sequence ON messages(chat_id, sequence_no);
CREATE INDEX IF NOT EXISTS idx_contacts_display_name ON contacts(display_name);

-- Shared cross-agent memory. The embedding is stored as a BLOB until sqlite-vec is
-- initialized by the app, allowing a portable base schema without an extension dependency.
CREATE TABLE IF NOT EXISTS entity_memory (
    id TEXT PRIMARY KEY,
    entity_key TEXT NOT NULL,
    content TEXT NOT NULL,
    embedding BLOB,
    source_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_entity_memory_key ON entity_memory(entity_key);
