import cors from "cors";
import express from "express";
import dotenv from "dotenv";
import { runAgent } from "./agents/orchestrator.js";
import {
  getConversation,
  saveConversation,
} from "./memory/conversationStore.js";

dotenv.config();

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "https://nexus-ai-agent-mauve.vercel.app",
];

app.use(cors({
  origin: allowedOrigins,
}));

app.use(express.json());

app.get("/", (req, res) => {
  res.send("NEXUS AI Agent is Running!");
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message || !sessionId) {
      return res.status(400).json({
        success: false,
        message: "Message and sessionId are required",
      });
    }

    const history = getConversation(sessionId);

    const result = await runAgent(message, history);

    saveConversation(sessionId, result.history);

    res.json({
      success: true,
      reply: result.reply,
    });
  } catch (error) {
    console.error("Agent Error:", error);

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`NEXUS Server running on port ${PORT}`);
});
