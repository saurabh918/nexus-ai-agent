
const conversations = new Map();

const MAX_CONVERSATION_TURNS = 10;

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

export function getConversation(sessionId) {
  return conversations.get(sessionId) || [];
}

export function saveConversation(sessionId, history) {
  const trimmedHistory = trimHistory(history);

  conversations.set(sessionId, trimmedHistory);
}

export function clearConversation(sessionId) {
  conversations.delete(sessionId);
}
