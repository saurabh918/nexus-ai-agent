import {
  useState,
  useEffect,
  useRef,
  Children,
  isValidElement,
} from "react";

import axios from "axios";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

import javascript from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
import jsx from "react-syntax-highlighter/dist/esm/languages/prism/jsx";
import typescript from "react-syntax-highlighter/dist/esm/languages/prism/typescript";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import json from "react-syntax-highlighter/dist/esm/languages/prism/json";
import bash from "react-syntax-highlighter/dist/esm/languages/prism/bash";
import css from "react-syntax-highlighter/dist/esm/languages/prism/css";
import markup from "react-syntax-highlighter/dist/esm/languages/prism/markup";
import python from "react-syntax-highlighter/dist/esm/languages/prism/python";
import sql from "react-syntax-highlighter/dist/esm/languages/prism/sql";

import "./App.css";

SyntaxHighlighter.registerLanguage("javascript", javascript);
SyntaxHighlighter.registerLanguage("js", javascript);
SyntaxHighlighter.registerLanguage("jsx", jsx);
SyntaxHighlighter.registerLanguage("typescript", typescript);
SyntaxHighlighter.registerLanguage("ts", typescript);
SyntaxHighlighter.registerLanguage("tsx", tsx);
SyntaxHighlighter.registerLanguage("json", json);
SyntaxHighlighter.registerLanguage("bash", bash);
SyntaxHighlighter.registerLanguage("sh", bash);
SyntaxHighlighter.registerLanguage("css", css);
SyntaxHighlighter.registerLanguage("html", markup);
SyntaxHighlighter.registerLanguage("xml", markup);
SyntaxHighlighter.registerLanguage("python", python);
SyntaxHighlighter.registerLanguage("sql", sql);

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const REQUEST_TIMEOUT = 60000;

function createSessionId() {
  return crypto.randomUUID();
}

function getSavedMessages() {
  const saved = localStorage.getItem("nexus-messages");

  if (!saved) return [];

  try {
    return JSON.parse(saved);
  } catch {
    localStorage.removeItem("nexus-messages");
    return [];
  }
}

function getSavedSession() {
  return localStorage.getItem("nexus-session") || createSessionId();
}

function normalizeMessages(messages = []) {
  if (!Array.isArray(messages)) return [];

  return messages.map((msg) => ({
    role: msg.role === "model" ? "assistant" : msg.role,
    text: msg.text ?? msg.content ?? "",
  }));
}

function App() {
  const [sessionId, setSessionId] = useState(getSavedSession);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState(getSavedMessages);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [failedMessage, setFailedMessage] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [chatHistory, setChatHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [deletingChatId, setDeletingChatId] = useState(null);

  const messagesContainerRef = useRef(null);
  const particleCanvasRef = useRef(null);
  const textareaRef = useRef(null);
  const abortControllerRef = useRef(null);


  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const particles = [];
    let animationFrameId = null;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let isPageVisible = !document.hidden;

    const colors = [[105, 151, 255], [133, 112, 255], [92, 205, 255]];
    const random = (min, max) => Math.random() * (max - min) + min;

    const createParticle = () => ({
      x: random(0, width),
      y: random(0, height),
      vx: random(-0.22, 0.22),
      vy: random(-0.18, 0.18),
      radius: random(0.8, 1.8),
      alpha: random(0.35, 0.85),
      color: colors[Math.floor(Math.random() * colors.length)],
      turn: random(0, Math.PI * 2),
      turnSpeed: random(0.002, 0.009),
    });

    const drawFrame = (moveParticles = true) => {
      context.clearRect(0, 0, width, height);

      particles.forEach((particle) => {
        if (moveParticles && !motionQuery.matches) {
          particle.turn += random(-particle.turnSpeed, particle.turnSpeed);
          particle.vx += Math.cos(particle.turn) * 0.0018;
          particle.vy += Math.sin(particle.turn) * 0.0018;
          particle.vx = Math.max(-0.32, Math.min(0.32, particle.vx));
          particle.vy = Math.max(-0.32, Math.min(0.32, particle.vy));
          particle.x += particle.vx;
          particle.y += particle.vy;
          if (particle.x < -10) particle.x = width + 10;
          if (particle.x > width + 10) particle.x = -10;
          if (particle.y < -10) particle.y = height + 10;
          if (particle.y > height + 10) particle.y = -10;
        }
      });

      for (let first = 0; first < particles.length; first += 1) {
        const particle = particles[first];
        for (let second = first + 1; second < particles.length; second += 1) {
          const other = particles[second];
          const dx = particle.x - other.x;
          const dy = particle.y - other.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < 115) {
            const opacity = (1 - distance / 115) * 0.13;
            context.beginPath();
            context.moveTo(particle.x, particle.y);
            context.lineTo(other.x, other.y);
            context.strokeStyle = `rgba(126, 151, 255, ${opacity})`;
            context.lineWidth = 0.7;
            context.stroke();
          }
        }

        const [red, green, blue] = particle.color;
        const glow = context.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, particle.radius * 5);
        glow.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${particle.alpha})`);
        glow.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
        context.beginPath();
        context.fillStyle = glow;
        context.arc(particle.x, particle.y, particle.radius * 5, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.fillStyle = `rgba(${red}, ${green}, ${blue}, ${particle.alpha})`;
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
      }
    };

    const resizeCanvas = () => {
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const isMobile = window.matchMedia("(max-width: 700px)").matches;
      const areaCount = Math.round((width * height) / 22000);
      const count = Math.min(isMobile ? 32 : 68, Math.max(isMobile ? 18 : 30, areaCount));
      particles.length = 0;
      for (let index = 0; index < count; index += 1) particles.push(createParticle());
      drawFrame(false);
    };

    const animate = () => {
      if (!isPageVisible) return;
      drawFrame(!motionQuery.matches);
      if (!motionQuery.matches) animationFrameId = window.requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
      if (!isPageVisible) return;
      if (motionQuery.matches) drawFrame(false);
      else animationFrameId = window.requestAnimationFrame(animate);
    };

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      startAnimation();
    };

    resizeCanvas();
    startAnimation();
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    motionQuery.addEventListener?.("change", startAnimation);

    return () => {
      if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resizeCanvas);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery.removeEventListener?.("change", startAnimation);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("nexus-session", sessionId);
  }, [sessionId]);

  useEffect(() => {
    localStorage.setItem("nexus-messages", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    if (!loading) {
      textareaRef.current?.focus();
    }
  }, [loading]);

  useEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea) return;

    const maxHeight = 140;

    textarea.style.height = "26px";

    const newHeight = Math.min(textarea.scrollHeight, maxHeight);

    textarea.style.height = `${newHeight}px`;
    textarea.style.overflowY =
      textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [message]);

  useEffect(() => {
    const handleOffline = () => {
      setIsOnline(false);
      abortControllerRef.current?.abort();
    };

    const handleOnline = () => {
      setIsOnline(true);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);

      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handleEscape = (e) => {
      if (e.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isMobileMenuOpen]);

  const fetchChatHistory = async () => {
    try {
      setHistoryError("");

      const response = await axios.get(`${API_URL}/api/chats`);

      if (response.data.success) {
        setChatHistory(response.data.chats || []);
      }
    } catch (err) {
      console.error("Fetch chat history failed:", err);
      setHistoryError("Unable to load chat history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchChatHistory();
  }, []);

  useEffect(() => {
    const restoreCurrentChat = async () => {
      if (messages.length > 0) return;

      try {
        const response = await axios.get(
          `${API_URL}/api/chats/${sessionId}`
        );

        if (response.data.success) {
          const loadedMessages = normalizeMessages(
            response.data.chat.messages || []
          );

          setMessages(loadedMessages);
        }
      } catch (err) {
        if (err.response?.status !== 404) {
          console.error("Restore conversation failed:", err);
        }
      }
    };

    restoreCurrentChat();
  }, [sessionId]);

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const markdownComponents = {
    a({ href, children, ...props }) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          {...props}
        >
          {children}
        </a>
      );
    },

    code({ className, children, ...props }) {
      return (
        <code className={`inline-code ${className || ""}`} {...props}>
          {children}
        </code>
      );
    },

    pre({ children }) {
      const codeElement = Children.toArray(children).find(isValidElement);

      if (!codeElement) return <pre>{children}</pre>;

      const className = codeElement.props.className || "";
      const match = /language-([\w-]+)/.exec(className);
      const language = match ? match[1].toLowerCase() : "";

      const code = String(
        codeElement.props.children || ""
      ).replace(/\n$/, "");

      return (
        <div className="code-block">
          <div className="code-header">
            <span>{language || "Code"}</span>

            <button
              type="button"
              className="copy-code"
              onClick={() => copyText(code)}
            >
              Copy code
            </button>
          </div>

          <SyntaxHighlighter
            language={language}
            style={oneDark}
            PreTag="div"
            customStyle={{
              margin: 0,
              padding: "16px",
              background: "#141b2d",
              fontSize: "13px",
              lineHeight: "1.6",
              overflowX: "auto",
            }}
            codeTagProps={{
              style: {
                fontFamily: "monospace",
              },
            }}
          >
            {code}
          </SyntaxHighlighter>
        </div>
      );
    },
  };

  const sendMessage = async (text = message, isRetry = false) => {
    const userText = text.trim();

    if (!userText || loading) return;

    if (!navigator.onLine) {
      setIsOnline(false);
      setError("You are offline. Please check your internet connection.");
      return;
    }

    setError("");
    setMessage("");
    setLoading(true);
    setStatus("Connecting to DISCENZA...");

    if (!isRetry) {
      setFailedMessage(null);

      setMessages((prev) => [
        ...prev,
        { role: "user", text: userText },
        { role: "assistant", text: "", loading: true },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "", loading: true },
      ]);
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let timedOut = false;
    let doneReceived = false;

    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userText,
          sessionId,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorMessage = "Unable to connect to DISCENZA.";

        try {
          const data = await response.json();
          errorMessage = data.message || errorMessage;
        } catch {
          // Keep the default error message.
        }

        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error("Response stream is not available.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";

      const processEvent = (event) => {
        const line = event
          .split(/\r?\n/)
          .find((item) => item.startsWith("data:"));

        if (!line) return;

        const data = JSON.parse(line.slice(5).trim());

        if (data.type === "status") {
          setStatus(data.message);
        }

        if (data.type === "token") {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];

            if (last?.role !== "assistant") return prev;

            updated[updated.length - 1] = {
              ...last,
              text: last.text + data.text,
              loading: false,
            };

            return updated;
          });
        }

        if (data.type === "error") {
          throw new Error(data.message || "DISCENZA request failed.");
        }

        if (data.type === "done") {
          doneReceived = true;
        }
      };

      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || "";

        for (const event of events) {
          processEvent(event);
        }
      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      if (!doneReceived) {
        throw new Error("Connection interrupted. Please try again.");
      }

      setFailedMessage(null);

      setMessages((prev) =>
        prev.map((item) => ({
          ...item,
          loading: false,
        }))
      );

      fetchChatHistory();
    } catch (err) {
      let errorMessage;

      if (!navigator.onLine) {
        errorMessage =
          "Connection lost. Please check your internet and try again.";
      } else if (timedOut) {
        errorMessage = "Request timed out. Please try again.";
      } else if (err.name === "AbortError") {
        errorMessage = "Request was interrupted. Please try again.";
      } else {
        errorMessage = err.message || "Something went wrong.";
      }

      setError(errorMessage);
      setFailedMessage(userText);

      setMessages((prev) => {
        const updated = [...prev];

        if (updated[updated.length - 1]?.role === "assistant") {
          updated.pop();
        }

        return updated;
      });
    } finally {
      clearTimeout(timeoutId);

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      setLoading(false);
      setStatus("");
    }
  };

  const newChat = () => {
    if (loading) return;

    setIsMobileMenuOpen(false);

    const newId = createSessionId();

    setSessionId(newId);
    localStorage.setItem("nexus-session", newId);

    setMessages([]);
    localStorage.removeItem("nexus-messages");

    setFailedMessage(null);
    setError("");
    setMessage("");
  };

  const openChat = async (chatId) => {
    if (loading || chatId === sessionId) {
      setIsMobileMenuOpen(false);
      return;
    }

    try {
      setError("");
      setHistoryError("");

      const response = await axios.get(
        `${API_URL}/api/chats/${chatId}`
      );

      if (!response.data.success) {
        throw new Error("Unable to open this conversation.");
      }

      const chat = response.data.chat;
      const loadedMessages = normalizeMessages(chat.messages || []);

      setSessionId(chat.sessionId);
      setMessages(loadedMessages);

      localStorage.setItem("nexus-session", chat.sessionId);
      localStorage.setItem(
        "nexus-messages",
        JSON.stringify(loadedMessages)
      );

      setFailedMessage(null);
      setMessage("");
      setIsMobileMenuOpen(false);
    } catch (err) {
      console.error("Open chat failed:", err);
      setHistoryError(
        err.response?.status === 404
          ? "This conversation is no longer available."
          : "Unable to open this conversation."
      );
    }
  };

  const deleteChat = async (chatId) => {
    if (loading || deletingChatId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    setDeletingChatId(chatId);
    setHistoryError("");

    try {
      await axios.delete(`${API_URL}/api/chats/${chatId}`);

      setChatHistory((prev) =>
        prev.filter((chat) => chat.sessionId !== chatId)
      );

      if (chatId === sessionId) {
        const newId = createSessionId();

        setSessionId(newId);
        setMessages([]);
        localStorage.setItem("nexus-session", newId);
        localStorage.removeItem("nexus-messages");

        setFailedMessage(null);
        setError("");
        setMessage("");
      }
    } catch (err) {
      console.error("Delete chat failed:", err);
      setHistoryError("Unable to delete this conversation.");
    } finally {
      setDeletingChatId(null);
    }
  };

  const retryLastMessage = () => {
    if (loading) return;

    if (failedMessage) {
      sendMessage(failedMessage, true);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className={`app ${isMobileMenuOpen ? "mobile-menu-open" : ""}`}>
      <canvas ref={particleCanvasRef} className="particle-canvas" aria-hidden="true" />
      {isMobileMenuOpen && (
        <button
          type="button"
          className="mobile-sidebar-overlay"
          aria-label="Close navigation menu"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${isMobileMenuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <span>D</span>
            <i />
          </div>

          <div>
            <h2>DISCENZA</h2>
            <span>AI AGENT</span>
          </div>

          <button
            type="button"
            className="sidebar-close"
            aria-label="Close menu"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            ×
          </button>
        </div>

        <button
          className="new-chat"
          onClick={newChat}
          disabled={loading}
        >
          + New Chat
        </button>

        <div className="chat-history">
          <div className="history-heading">
            <span>RECENT CHATS</span>

            <button
              type="button"
              className="history-refresh"
              onClick={fetchChatHistory}
              disabled={historyLoading}
              aria-label="Refresh chat history"
              title="Refresh history"
            >
              ↻
            </button>
          </div>

          {historyLoading && (
            <p className="history-message">Loading chats...</p>
          )}

          {!historyLoading && chatHistory.length === 0 && (
            <p className="history-message">No previous chats yet.</p>
          )}

          {historyError && (
            <p className="history-error">{historyError}</p>
          )}

          <div className="history-list">
            {chatHistory.map((chat) => (
              <div
                className={`history-item ${
                  chat.sessionId === sessionId ? "history-item-active" : ""
                }`}
                key={chat.sessionId}
              >
                <button
                  type="button"
                  className="history-open"
                  onClick={() => openChat(chat.sessionId)}
                  disabled={loading || deletingChatId === chat.sessionId}
                  title={chat.title}
                >
                  <span className="history-chat-icon">◷</span>
                  <span className="history-title">{chat.title}</span>
                </button>

                <button
                  type="button"
                  className="history-delete"
                  onClick={() => deleteChat(chat.sessionId)}
                  disabled={loading || deletingChatId === chat.sessionId}
                  aria-label={`Delete ${chat.title}`}
                  title="Delete chat"
                >
                  {deletingChatId === chat.sessionId ? "…" : "×"}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="sidebar-bottom">
          <span className="online-dot"></span>
          DISCENZA is ready
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-header-actions">
            <button
              type="button"
              className="mobile-menu-button"
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>

          <div>
            <h3>DISCENZA Workspace</h3>
            <p>General Assistant · Developer Assistant · Smart Tools</p>
          </div>

          <button
            className="new-chat mobile-new"
            onClick={newChat}
            disabled={loading}
          >
            + New Chat
          </button>
        </header>

        <section className="chat-area">
          <div className="messages" ref={messagesContainerRef}>
            {!isOnline && (
              <div className="error-box">
                <span>
                  You are offline. Check your internet connection.
                </span>
              </div>
            )}

            {messages.length === 0 && (
              <div className="welcome">
                <div className="discovery-portal" aria-hidden="true">
                  <div className="portal-aura" />
                  <div className="portal-orbit portal-orbit-one" />
                  <div className="portal-orbit portal-orbit-two" />
                  <div className="portal-ring portal-ring-back" />

                  <div className="portal-core">
                    <div className="portal-core-inner">
                      <span className="portal-symbol">✦</span>
                    </div>
                  </div>

                  <span className="portal-particle particle-one" />
                  <span className="portal-particle particle-two" />
                  <span className="portal-particle particle-three" />
                  <span className="portal-particle particle-four" />

                  <div className="portal-ring portal-ring-front" />
                </div>

                <div className="welcome-eyebrow">
                  <span />
                  YOUR AI DISCOVERY SPACE
                </div>

                <h1>
                  Think Beyond. <span>Discover More.</span>
                </h1>

                <p>
                  Your intelligent companion for ideas, knowledge and
                  possibilities.
                </p>

                <div className="suggestions">
                  {[
                    "Explain React useMemo with an example",
                    "Calculate 250 multiplied by 48",
                    "What is today's date and time?",
                    "Search for latest AI developments",
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => sendMessage(item)}
                      disabled={loading || !isOnline}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, index) => (
              <article className={`message ${msg.role}`} key={index}>
                <div className="avatar">
                  {msg.role === "user" ? "U" : "D"}
                </div>

                <div className="message-content">
                  <div className="message-label">
                    {msg.role === "user" ? "You" : "DISCENZA"}
                  </div>

                  <div className="markdown">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={markdownComponents}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>

                  {msg.role === "assistant" && msg.text && (
                    <button
                      className="copy-button"
                      onClick={() => copyText(msg.text)}
                    >
                      Copy
                    </button>
                  )}
                </div>
              </article>
            ))}

            {loading && status && (
              <div className="status">{status}</div>
            )}
          </div>

          {error && (
            <div className="error-box">
              <div className="error-content">
                <span>{error}</span>

                {failedMessage && (
                  <span className="error-question">
                    Failed question: {failedMessage}
                  </span>
                )}
              </div>

              <button
                onClick={retryLastMessage}
                disabled={loading || !isOnline || !failedMessage}
              >
                Retry
              </button>
            </div>
          )}

          <form className="chat-input" onSubmit={handleSubmit}>
            <textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isOnline ? "Message DISCENZA..." : "You are offline..."}
              rows={1}
              disabled={loading || !isOnline}
            />

            <button
              type="submit"
              disabled={loading || !message.trim() || !isOnline}
            >
              {loading ? "..." : "↑"}
            </button>
          </form>

          <p className="input-note">
            DISCENZA can make mistakes. Verify important information.
          </p>
        </section>
      </main>
    </div>
  );
}

export default App;