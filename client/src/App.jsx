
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
const SCROLL_THRESHOLD = 100;

function createSessionId() {
  return crypto.randomUUID();
}

function App() {
  const [sessionId, setSessionId] = useState(createSessionId);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const messagesContainerRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const textareaRef = useRef(null);
  const abortControllerRef = useRef(null);
  const failedMessageRef = useRef(null);

  // Restore saved conversation.
  useEffect(() => {
    const saved = localStorage.getItem("nexus-messages");

    if (saved) {
      try {
        setMessages(JSON.parse(saved));
      } catch {
        localStorage.removeItem("nexus-messages");
      }
    }

    const savedSession = localStorage.getItem("nexus-session");

    if (savedSession) {
      setSessionId(savedSession);
    } else {
      localStorage.setItem("nexus-session", sessionId);
    }
  }, []);

  // Save messages.
  useEffect(() => {
    localStorage.setItem("nexus-messages", JSON.stringify(messages));
  }, [messages]);

  // Auto-scroll only when the user is near the bottom.
  useEffect(() => {
    const container = messagesContainerRef.current;

    if (!container || !isNearBottomRef.current) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: loading ? "auto" : "smooth",
    });
  }, [messages, loading]);

  // Track whether the user is near the bottom.
  const handleMessagesScroll = () => {
    const container = messagesContainerRef.current;

    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    isNearBottomRef.current =
      distanceFromBottom <= SCROLL_THRESHOLD;
  };

  // Focus the composer after a response finishes.
  useEffect(() => {
    if (!loading) {
      textareaRef.current?.focus();
    }
  }, [loading]);

  // Automatically adjust textarea height based on content.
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

  // Monitor internet connection.
  useEffect(() => {
    const handleOffline = () => {
      setIsOnline(false);

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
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

    // Sending a new message should resume auto-scroll.
    isNearBottomRef.current = true;

    setError("");
    setMessage("");
    setLoading(true);
    setStatus("Connecting to NEXUS...");

    if (!isRetry) {
      failedMessageRef.current = null;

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
        let errorMessage = "Unable to connect to NEXUS.";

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
          throw new Error(data.message || "NEXUS request failed.");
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

      failedMessageRef.current = null;

      setMessages((prev) =>
        prev.map((item) => ({
          ...item,
          loading: false,
        }))
      );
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
      failedMessageRef.current = userText;

      // Remove only the incomplete assistant response.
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

  const newChat = async () => {
    if (loading) return;

    try {
      await axios.delete(`${API_URL}/api/chat/${sessionId}`);
    } catch (err) {
      console.error("Clear conversation failed:", err);
    }

    const newId = createSessionId();

    setSessionId(newId);
    localStorage.setItem("nexus-session", newId);

    setMessages([]);
    localStorage.removeItem("nexus-messages");

    isNearBottomRef.current = true;
    failedMessageRef.current = null;
    setError("");
  };

  const retryLastMessage = () => {
    if (loading) return;

    const failedMessage = failedMessageRef.current;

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
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">N</div>
          <div>
            <h2>NEXUS</h2>
            <span>AI AGENT</span>
          </div>
        </div>

        <button
          className="new-chat"
          onClick={newChat}
          disabled={loading}
        >
          + New Chat
        </button>

        <div className="sidebar-bottom">
          <span className="online-dot"></span>
          NEXUS is ready
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <h3>Personal AI Assistant</h3>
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
          <div
            className="messages"
            ref={messagesContainerRef}
            onScroll={handleMessagesScroll}
          >
            {!isOnline && (
              <div className="error-box">
                <span>
                  You are offline. Check your internet connection.
                </span>
              </div>
            )}

            {messages.length === 0 && (
              <div className="welcome">
                <div className="welcome-icon">✦</div>
                <h1>Welcome to NEXUS</h1>
                <p>Your intelligent AI assistant. What can I help you with?</p>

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
                  {msg.role === "user" ? "U" : "N"}
                </div>

                <div className="message-content">
                  <div className="message-label">
                    {msg.role === "user" ? "You" : "NEXUS"}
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

                {failedMessageRef.current && (
                  <span className="error-question">
                    Failed question: {failedMessageRef.current}
                  </span>
                )}
              </div>

              <button
                onClick={retryLastMessage}
                disabled={loading || !isOnline || !failedMessageRef.current}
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
              placeholder={isOnline ? "Message NEXUS..." : "You are offline..."}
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
            NEXUS can make mistakes. Verify important information.
          </p>
        </section>
      </main>
    </div>
  );
}

export default App;
