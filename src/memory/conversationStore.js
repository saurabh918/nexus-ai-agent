const conversations = new Map();

export function getConversation(sessionId) {
  if (!conversations.has(sessionId)) {
    conversations.set(sessionId, []);
  }

  return conversations.get(sessionId);
}

export function saveConversation(sessionId, history) {
  conversations.set(sessionId, history.slice(-20));
}