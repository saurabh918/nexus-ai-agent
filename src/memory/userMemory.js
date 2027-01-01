
import pool from "../config/db.js";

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
  { pattern: /\breact(?:\s*\.?\s*js)?\b/i, value: "React.js" },
  { pattern: /\bnext(?:\s*\.?\s*js)?\b/i, value: "Next.js" },
  { pattern: /\bjavascript\b/i, value: "JavaScript" },
  { pattern: /\btypescript\b/i, value: "TypeScript" },
  { pattern: /\bexpress\s*\.?\s*js\b/i, value: "Express.js" },
  { pattern: /\bmongodb\b/i, value: "MongoDB" },
  { pattern: /\bmysql\b/i, value: "MySQL" },
  { pattern: /\bpython\b/i, value: "Python" },
  { pattern: /\bjava\b/i, value: "Java" },
];

export async function getUserMemory(sessionId) {
  const result = await pool.query(
    `SELECT memory
     FROM user_memories
     WHERE session_id = $1`,
    [sessionId]
  );

  return result.rows[0]?.memory || {};
}

export async function updateUserMemory(sessionId, message) {
  const memory = {
    ...await getUserMemory(sessionId),
  };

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
    const existingTechnologies = Array.isArray(memory.technology)
      ? memory.technology
      : memory.technology
        ? [memory.technology]
        : [];

    const detectedTechnologies = technologyPatterns
      .filter((item) => item.pattern.test(message))
      .map((item) => item.value);

    memory.technology = [
      ...new Set([
        ...existingTechnologies,
        ...detectedTechnologies,
      ]),
    ];
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `INSERT INTO conversations (session_id, title)
       VALUES ($1, 'New Chat')
       ON CONFLICT (session_id) DO NOTHING`,
      [sessionId]
    );

    await client.query(
      `INSERT INTO user_memories (
         session_id,
         memory,
         updated_at
       )
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (session_id)
       DO UPDATE SET
         memory = EXCLUDED.memory,
         updated_at = NOW()`,
      [sessionId, JSON.stringify(memory)]
    );

    await client.query("COMMIT");

    return memory;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function clearUserMemory(sessionId) {
  await pool.query(
    "DELETE FROM user_memories WHERE session_id = $1",
    [sessionId]
  );
}
