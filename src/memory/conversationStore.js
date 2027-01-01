
import pool from "../config/db.js";

const MAX_CONVERSATION_TURNS = 10;
const MAX_STORED_CHATS = 50;
const MAX_TITLE_LENGTH = 50;

function trimHistory(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  const userTurnIndexes = [];

  history.forEach((content, index) => {
    if (content.role !== "user") return;

    const hasTextMessage = content.parts?.some(
      (part) => typeof part.text === "string"
    );

    if (hasTextMessage) {
      userTurnIndexes.push(index);
    }
  });

  if (userTurnIndexes.length <= MAX_CONVERSATION_TURNS) {
    return history;
  }

  const startIndex =
    userTurnIndexes[userTurnIndexes.length - MAX_CONVERSATION_TURNS];

  return history.slice(startIndex);
}

function createTitle(history) {
  const firstUserMessage = history.find(
    (content) =>
      content.role === "user" &&
      content.parts?.some((part) => typeof part.text === "string")
  );

  const text = firstUserMessage?.parts
    ?.filter((part) => typeof part.text === "string")
    .map((part) => part.text)
    .join(" ")
    .trim();

  if (!text) {
    return "New Chat";
  }

  if (text.length > MAX_TITLE_LENGTH) {
    return `${text.slice(0, MAX_TITLE_LENGTH).trim()}...`;
  }

  return text;
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).getTime();
}

export async function getConversation(sessionId) {
  const result = await pool.query(
    `SELECT role, parts
     FROM messages
     WHERE session_id = $1
     ORDER BY id ASC`,
    [sessionId]
  );

  return result.rows.map((row) => ({
    role: row.role,
    parts: row.parts,
  }));
}

export async function saveConversation(sessionId, history) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const trimmedHistory = trimHistory(history);
    const title = createTitle(history);

    await client.query(
      `INSERT INTO conversations (
         session_id,
         title,
         created_at,
         updated_at
       )
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT (session_id)
       DO UPDATE SET
         title = CASE
           WHEN conversations.title = 'New Chat'
           THEN EXCLUDED.title
           ELSE conversations.title
         END,
         updated_at = NOW()`,
      [sessionId, title]
    );

    await client.query(
      "DELETE FROM messages WHERE session_id = $1",
      [sessionId]
    );

    for (const content of trimmedHistory) {
      await client.query(
        `INSERT INTO messages (session_id, role, parts)
         VALUES ($1, $2, $3::jsonb)`,
        [
          sessionId,
          content.role,
          JSON.stringify(content.parts || []),
        ]
      );
    }

    await client.query(
      `DELETE FROM conversations
       WHERE session_id IN (
         SELECT session_id
         FROM conversations
         ORDER BY updated_at DESC
         OFFSET $1
       )`,
      [MAX_STORED_CHATS]
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getAllConversations() {
  const result = await pool.query(
    `SELECT
       session_id,
       title,
       created_at,
       updated_at
     FROM conversations
     ORDER BY updated_at DESC`
  );

  return result.rows.map((chat) => ({
    sessionId: chat.session_id,
    title: chat.title,
    createdAt: formatTimestamp(chat.created_at),
    updatedAt: formatTimestamp(chat.updated_at),
  }));
}

export async function getConversationDetails(sessionId) {
  const result = await pool.query(
    `SELECT
       session_id,
       title,
       created_at,
       updated_at
     FROM conversations
     WHERE session_id = $1`,
    [sessionId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const chat = result.rows[0];
  const history = await getConversation(sessionId);

  return {
    sessionId: chat.session_id,
    title: chat.title,
    history,
    createdAt: formatTimestamp(chat.created_at),
    updatedAt: formatTimestamp(chat.updated_at),
  };
}

export async function clearConversation(sessionId) {
  await pool.query(
    "DELETE FROM conversations WHERE session_id = $1",
    [sessionId]
  );
}
