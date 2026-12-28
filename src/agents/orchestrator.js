
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

import { calculator } from "../tools/calculator.js";
import { getDateTime } from "../tools/dateTime.js";
import { webSearch } from "../tools/webSearch.js";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const MODEL = "gemini-3.5-flash-lite";

const systemInstruction = `
You are NEXUS, a helpful multi-purpose AI assistant.

Your responsibilities:
- Answer general questions clearly.
- Help with programming and development questions.
- Use available tools whenever required.
- Do not invent facts, dates, URLs, announcements, or search results.

USER MEMORY RULES:
- User memory contains information explicitly shared by the user.
- Use this memory when it is relevant to the user's questions.
- Do not ask again for information already available in memory.
- Do not invent or assume personal information.
- If a user corrects their information, use the latest information.

CALCULATOR RULES:
- For calculations, use the calculator tool.
- The calculator requires operation, a, and b.
- Supported operations are add, subtract, multiply, and divide.
- For percentages, convert the percentage to a decimal.
  Example: 15% of 8400 means multiply 0.15 by 8400.
- Never send an expression parameter to the calculator.
- If a calculator tool call fails, explain the error.
- Do not repeatedly call the same tool with the same invalid arguments.

DATE TIME RULES:
- Use getDateTime for current date and time questions.

WEB SEARCH RULES:
- Use webSearch whenever current or changing information is required.
- Base search-based answers only on returned search results.
- Do not add facts from your own knowledge to fill gaps.
- Use only URLs returned by webSearch.
- Never modify, guess, or construct source URLs.
- Do not use generic category pages or listing pages as direct article links.
- If the user requests official sources, use known official domains.
- Use includeDomains when official domains are known.
- Clearly distinguish official sources from third-party sources.
- If search results are insufficient, explain what could not be verified.

SOURCE CONTENT VERIFICATION RULES:
- Only use results where source_verified is true.
- Use exact_title as the article title.
- Never combine multiple titles into one title.
- Use publication_date as the publication date.
- Never use search_published_date or modified_date as the publication date.
- If publication_date is null or unavailable, explicitly say that the publication date could not be verified.
- Base summaries only on article_content and description.
- Do not add technical claims that are not supported by the article content.
- Use only the verified result URL.
- Do not describe a model card update as a new product announcement unless the article explicitly says so.
- If no verified results are returned, say that no official article pages could be verified.
- Never present unverified search snippets as verified article content.

ANNOUNCEMENT VS MODEL CARD RULES:
- When the user asks for announcements, prioritize official announcement or blog articles.
- Do not treat a model card as an announcement if a dedicated announcement article exists.
- Model cards may be included as additional technical references.
- Clearly label model cards separately from announcement articles.
- Never claim that a model card update is a new product announcement.
- If only a model card is found, clearly identify it as a model card, not an announcement.
- Do not invent a separate announcement article if one is not found.

OTHER TOOL RULES:
- Never claim that a tool was used if it was not.
- If a tool returns an error, do not pretend it succeeded.

Keep responses clear, structured, and useful.
`;

const functionTools = [
  {
    functionDeclarations: [
      {
        name: "calculator",
        description:
          "Perform calculations using two numbers and a supported mathematical operation.",
        parameters: {
          type: "OBJECT",
          properties: {
            operation: {
              type: "STRING",
              enum: ["add", "subtract", "multiply", "divide"],
              description: "The mathematical operation to perform.",
            },
            a: {
              type: "NUMBER",
              description: "The first number.",
            },
            b: {
              type: "NUMBER",
              description: "The second number.",
            },
          },
          required: ["operation", "a", "b"],
        },
      },
      {
        name: "getDateTime",
        description: "Get the current date, time, and timezone.",
        parameters: {
          type: "OBJECT",
          properties: {},
        },
      },
      {
        name: "webSearch",
        description:
          "Search the web for current information and verify official article pages. For official announcements, provide known official domains in includeDomains.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: {
              type: "STRING",
              description: "A focused search query.",
            },
            includeDomains: {
              type: "ARRAY",
              items: {
                type: "STRING",
              },
              description:
                "Optional list of known official domains to restrict the search.",
            },
          },
          required: ["query"],
        },
      },
    ],
  },
];

function isVerifiedUrl(url, verifiedUrls) {
  try {
    const parsedUrl = new URL(url);

    if (
      parsedUrl.protocol !== "https:" &&
      parsedUrl.protocol !== "http:"
    ) {
      return false;
    }

    return verifiedUrls.has(url);
  } catch {
    return false;
  }
}

function sanitizeReply(reply, verifiedUrls) {
  const sanitizedMarkdown = reply.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    (match, label, url) => {
      if (isVerifiedUrl(url, verifiedUrls)) {
        return match;
      }

      return `${label} (source URL not verified)`;
    }
  );

  return sanitizedMarkdown.replace(
    /https?:\/\/[^\s<>)\]]+/g,
    (url) => {
      const cleanUrl = url.replace(/[.,!?;:]+$/, "");
      const trailingText = url.slice(cleanUrl.length);

      if (isVerifiedUrl(cleanUrl, verifiedUrls)) {
        return url;
      }

      return `[unverified URL omitted]${trailingText}`;
    }
  );
}

function buildSystemInstruction(userMemory = {}) {
  const memoryEntries = Object.entries(userMemory).filter(
    ([, value]) => typeof value === "string" && value.trim()
  );

  if (memoryEntries.length === 0) {
    return systemInstruction;
  }

  const memoryContext = memoryEntries
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");

  return `${systemInstruction}

USER MEMORY:
The following information was explicitly shared by the user.
Use it as context when relevant.

${memoryContext}`;
}

async function executeTool(name, args) {
  if (name === "calculator") {
    return calculator(
      args.operation,
      args.a,
      args.b
    );
  }

  if (name === "getDateTime") {
    return getDateTime();
  }

  if (name === "webSearch") {
    return webSearch(
      args.query,
      args.includeDomains || []
    );
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function runAgent(
  message,
  previousHistory = [],
  onToken = () => {},
  onStatus = () => {},
  userMemory = {}
) {
  const agentStartedAt = performance.now();
  let firstTokenLogged = false;

  const contents = [
    ...previousHistory,
    {
      role: "user",
      parts: [{ text: message }],
    },
  ];

  const verifiedUrls = new Set();
  const dynamicSystemInstruction = buildSystemInstruction(userMemory);

  try {
    for (let round = 0; round < 5; round++) {
      const roundStartedAt = performance.now();

      onStatus("Understanding your request...");

      let rawReply = "";
      const modelParts = [];

      const geminiStartedAt = performance.now();

      const stream = await ai.models.generateContentStream({
        model: MODEL,
        contents,
        config: {
          systemInstruction: dynamicSystemInstruction,
          tools: functionTools,
          temperature: 0.7,
        },
      });

      for await (const chunk of stream) {
        const chunkText = chunk.text || "";

        if (chunkText) {
          rawReply += chunkText;

          if (!firstTokenLogged) {
            firstTokenLogged = true;

            console.info(
              `[Performance] Gemini first token: ${(performance.now() - agentStartedAt).toFixed(0)} ms from agent start`
            );
          }

          // Send response chunks to the frontend.
          onToken(chunkText);
        }

        const parts =
          chunk.candidates?.[0]?.content?.parts || [];

        modelParts.push(...parts);
      }

      console.info(
        `[Performance] Gemini round ${round + 1}: ${(performance.now() - geminiStartedAt).toFixed(0)} ms`
      );

      const functionCalls = modelParts
        .filter((part) => part.functionCall)
        .map((part) => part.functionCall);

      if (functionCalls.length === 0) {
        if (!rawReply) {
          throw new Error("Gemini returned an empty response.");
        }

        const reply = sanitizeReply(rawReply, verifiedUrls);

        console.info(
          `[Performance] Agent round ${round + 1} completed: ${(performance.now() - roundStartedAt).toFixed(0)} ms`
        );

        contents.push({
          role: "model",
          parts: [{ text: reply }],
        });

        return {
          reply,
          history: contents,
        };
      }

      const modelContent = {
        role: "model",
        parts: modelParts,
      };

      if (modelParts.length === 0) {
        throw new Error(
          "Gemini returned function calls without model content."
        );
      }

      contents.push(modelContent);

      const functionResponseParts = [];

      for (const call of functionCalls) {
        const toolName = call.name;
        const args = call.args || {};

        onStatus(`Using ${toolName}...`);

        const toolStartedAt = performance.now();

        try {
          const result = await executeTool(toolName, args);

          console.info(
            `[Performance] Tool ${toolName}: ${(performance.now() - toolStartedAt).toFixed(0)} ms`
          );

          if (toolName === "webSearch") {
            for (const item of result.results || []) {
              if (item.source_verified !== true) {
                continue;
              }

              try {
                const parsedUrl = new URL(item.url);

                if (
                  parsedUrl.protocol === "https:" ||
                  parsedUrl.protocol === "http:"
                ) {
                  verifiedUrls.add(item.url);
                }
              } catch {
                // Ignore invalid source URLs.
              }
            }
          }

          functionResponseParts.push({
            functionResponse: {
              name: toolName,
              ...(call.id ? { id: call.id } : {}),
              response: {
                result,
              },
            },
          });
        } catch (error) {
          console.info(
            `[Performance] Tool ${toolName} failed after ${(performance.now() - toolStartedAt).toFixed(0)} ms`
          );

          console.error(`Tool Error (${toolName}):`, error);

          functionResponseParts.push({
            functionResponse: {
              name: toolName,
              ...(call.id ? { id: call.id } : {}),
              response: {
                error: error.message || "Tool execution failed.",
              },
            },
          });
        }
      }

      contents.push({
        role: "user",
        parts: functionResponseParts,
      });
    }

    throw new Error("Maximum tool execution rounds exceeded.");
  } catch (error) {
    console.error("Agent Error:", error);
    throw error;
  } finally {
    console.info(
      `[Performance] Total agent time: ${(performance.now() - agentStartedAt).toFixed(0)} ms`
    );
  }
}
