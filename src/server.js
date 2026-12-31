import "dotenv/config";
import cors from "cors";
import express from "express";

import { runAgent } from "./agents/orchestrator.js";

import {
  getConversation,
  saveConversation,
  clearConversation,
  getAllConversations,
  getConversationDetails,
} from "./memory/conversationStore.js";

import {
  getUserMemory,
  updateUserMemory,
  clearUserMemory,
} from "./memory/userMemory.js";

const app = express();

app.disable("x-powered-by");

const PORT = process.env.PORT || 5000;

const allowedOrigins = [
  "http://localhost:5173",
  "https://nexus-ai-agent-mauve.vercel.app",
];

const isValidSessionId = (sessionId) => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    sessionId
  );
};

function formatConversation(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .filter(
      (content) =>
        (content.role === "user" || content.role === "model") &&
        content.parts?.some((part) => typeof part.text === "string")
    )
    .map((content) => ({
      role: content.role === "model" ? "assistant" : "user",
      content: content.parts
        .filter((part) => typeof part.text === "string")
        .map((part) => part.text)
        .join("\n"),
    }));
}

app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "NEXUS AI Agent is Running!",
  });
});

// Get all saved chats
app.get("/api/chats", (req, res) => {
  res.status(200).json({
    success: true,
    chats: getAllConversations(),
  });
});

// Get a specific chat
app.get("/api/chats/:sessionId", (req, res) => {
  const { sessionId } = req.params;

  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({
      success: false,
      message: "Valid UUID sessionId is required.",
    });
  }

  const chat = getConversationDetails(sessionId);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Chat not found.",
    });
  }

  res.status(200).json({
    success: true,
    chat: {
      sessionId: chat.sessionId,
      title: chat.title,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
      messages: formatConversation(chat.history),
    },
  });
});

// Delete a specific chat
app.delete("/api/chats/:sessionId", (req, res) => {
  const { sessionId } = req.params;

  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({
      success: false,
      message: "Valid UUID sessionId is required.",
    });
  }

  const chat = getConversationDetails(sessionId);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Chat not found.",
    });
  }

  clearConversation(sessionId);
  clearUserMemory(sessionId);

  res.status(200).json({
    success: true,
    message: "Chat deleted successfully.",
  });
});

app.post("/api/chat", async (req, res) => {
  const { message, sessionId } = req.body || {};

  if (
    typeof message !== "string" ||
    !message.trim() ||
    typeof sessionId !== "string" ||
    !isValidSessionId(sessionId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid message and UUID sessionId are required.",
    });
  }

  if (message.length > 10000) {
    return res.status(413).json({
      success: false,
      message: "Message is too long. Maximum 10000 characters.",
    });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  res.flushHeaders?.();

  let disconnected = false;

  res.on("close", () => {
    if (!res.writableEnded) {
      disconnected = true;
    }
  });

  const sendEvent = (data) => {
    if (!disconnected && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }
  };

  try {
    const cleanMessage = message.trim();

    const history = getConversation(sessionId);

    const userMemory = updateUserMemory(
      sessionId,
      cleanMessage
    );

    const result = await runAgent(
      cleanMessage,
      history,
      (token) => {
        sendEvent({
          type: "token",
          text: token,
        });
      },
      (status) => {
        sendEvent({
          type: "status",
          message: status,
        });
      },
      userMemory
    );

    if (!disconnected && !res.writableEnded) {
      saveConversation(sessionId, result.history);
      sendEvent({ type: "done" });
    }
  } catch (error) {
    console.error("Chat API Error:", error);

    sendEvent({
      type: "error",
      message: "NEXUS could not complete your request. Please try again.",
    });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// Existing New Chat endpoint
app.delete("/api/chat/:sessionId", (req, res) => {
  const { sessionId } = req.params;

  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({
      success: false,
      message: "Valid UUID sessionId is required.",
    });
  }

  clearConversation(sessionId);
  clearUserMemory(sessionId);

  res.status(200).json({
    success: true,
    message: "Conversation and user memory cleared.",
  });
});

app.use((error, req, res, next) => {
  console.error("Server Error:", error);

  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large.",
    });
  }

  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body.",
    });
  }

  res.status(error.status || 500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
});

app.listen(PORT, () => {
  console.log(`NEXUS Server running on port ${PORT}`);
});