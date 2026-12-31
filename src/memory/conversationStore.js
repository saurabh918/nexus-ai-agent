const conversations = new Map();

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

function removeOldestChats() {
  if (conversations.size <= MAX_STORED_CHATS) {
    return;
  }

  const sortedChats = [...conversations.entries()].sort(
    (a, b) => a[1].updatedAt - b[1].updatedAt
  );

  const chatsToRemove = conversations.size - MAX_STORED_CHATS;

  for (let i = 0; i < chatsToRemove; i++) {
    conversations.delete(sortedChats[i][0]);
  }
}

export function getConversation(sessionId) {
  return conversations.get(sessionId)?.history || [];
}

export function saveConversation(sessionId, history) {
  const existingChat = conversations.get(sessionId);
  const now = Date.now();

  conversations.set(sessionId, {
    history: trimHistory(history),
    title: existingChat?.title || createTitle(history),
    createdAt: existingChat?.createdAt || now,
    updatedAt: now,
  });

  removeOldestChats();
}

export function getAllConversations() {
  return [...conversations.entries()]
    .map(([sessionId, chat]) => ({
      sessionId,
      title: chat.title,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getConversationDetails(sessionId) {
  const chat = conversations.get(sessionId);

  if (!chat) {
    return null;
  }

  return {
    sessionId,
    title: chat.title,
    history: chat.history,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
  };
}

export function clearConversation(sessionId) {
  conversations.delete(sessionId);
}