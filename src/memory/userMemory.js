
const userMemories = new Map();

const excludedNames = new Set([
  "working",
  "learning",
  "using",
  "currently",
  "interested",
  "trying",
  "looking",
  "building",
]);

const technologyPatterns = [
  { pattern: /\bnode\s*\.?\s*js\b/i, value: "Node.js" },
  { pattern: /\breact\s*\.?\s*js\b/i, value: "React.js" },
  { pattern: /\bnext\s*\.?\s*js\b/i, value: "Next.js" },
  { pattern: /\bjavascript\b|\bjs\b/i, value: "JavaScript" },
  { pattern: /\btypescript\b|\bts\b/i, value: "TypeScript" },
  { pattern: /\bexpress\s*\.?\s*js\b/i, value: "Express.js" },
  { pattern: /\bmongodb\b/i, value: "MongoDB" },
  { pattern: /\bmysql\b/i, value: "MySQL" },
  { pattern: /\bpython\b/i, value: "Python" },
  { pattern: /\bjava\b/i, value: "Java" },
];

export function getUserMemory(sessionId) {
  return userMemories.get(sessionId) || {};
}

export function updateUserMemory(sessionId, message) {
  const memory = { ...getUserMemory(sessionId) };

  const nameMatch = message.match(
    /\b(?:my name is|i am)\s+([a-z]{2,})\b/i
  );

  if (
    nameMatch &&
    !excludedNames.has(nameMatch[1].toLowerCase())
  ) {
    memory.name =
      nameMatch[1].charAt(0).toUpperCase() +
      nameMatch[1].slice(1).toLowerCase();
  }

  const hasTechnologyContext =
    /\b(work(?:ing)? with|work(?:ing)? on|technology|tech stack|developer)\b/i.test(
      message
    );

  if (hasTechnologyContext) {
    for (const item of technologyPatterns) {
      if (item.pattern.test(message)) {
        memory.technology = item.value;
        break;
      }
    }
  }

  userMemories.set(sessionId, memory);

  return memory;
}

export function clearUserMemory(sessionId) {
  userMemories.delete(sessionId);
}
