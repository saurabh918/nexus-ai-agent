
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { calculator } from "../tools/calculator.js";
import { getDateTime } from "../tools/dateTime.js";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const tools = [
  {
    functionDeclarations: [
      {
        name: "calculator",
        description: "Performs mathematical calculations",
        parameters: {
          type: "OBJECT",
          properties: {
            operation: {
              type: "STRING",
              enum: ["add", "subtract", "multiply", "divide"],
            },
            a: { type: "NUMBER" },
            b: { type: "NUMBER" },
          },
          required: ["operation", "a", "b"],
        },
      },
      {
        name: "getDateTime",
        description: "Gets current date, time and day",
        parameters: {
          type: "OBJECT",
          properties: {},
        },
      },
    ],
  },
];

export async function runAgent(message, history = []) {
  try {
    const contents = [
      ...history,
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    for (let step = 0; step < 5; step++) {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents,
        config: { tools },
      });

      const functionCalls = response.functionCalls || [];

      if (functionCalls.length === 0) {
        contents.push(response.candidates[0].content);

        return {
          reply: response.text,
          history: contents,
        };
      }

      contents.push(response.candidates[0].content);

      const functionResponses = [];

      for (const functionCall of functionCalls) {
        let result;

        try {
          if (functionCall.name === "calculator") {
            result = calculator(
              functionCall.args.operation,
              functionCall.args.a,
              functionCall.args.b
            );
          } else if (functionCall.name === "getDateTime") {
            result = getDateTime();
          } else {
            throw new Error("Unknown tool");
          }

          functionResponses.push({
            functionResponse: {
              name: functionCall.name,
              response: { result },
            },
          });
        } catch (error) {
          functionResponses.push({
            functionResponse: {
              name: functionCall.name,
              response: { error: error.message },
            },
          });
        }
      }

      contents.push({
        role: "user",
        parts: functionResponses,
      });
    }

    return {
      reply: "Maximum tool execution steps reached.",
      history: contents,
    };
  } catch (error) {
    console.error("Orchestrator Error:", error.message);
    throw error;
  }
}
