
import { useState, useEffect, useRef } from "react";
import axios from "axios";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL

function App() {
  const [message, setMessage] = useState("");

  const [messages, setMessages] = useState(() => {
    return JSON.parse(localStorage.getItem("nexus-messages") || "[]");
  });

  const [loading, setLoading] = useState(false);

  const [sessionId] = useState(() => {
    let id = localStorage.getItem("nexus-session");

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("nexus-session", id);
    }

    return id;
  });

  const chatEndRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("nexus-messages", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (e) => {
    e.preventDefault();

    if (!message.trim() || loading) return;

    const userMessage = message.trim();

    setMessages((prev) => [
      ...prev,
      { role: "user", text: userMessage },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const response = await axios.post(
        `${API_URL}/api/chat`,
        { message: userMessage, sessionId }
      );

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: response.data.reply },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Something went wrong. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <header>
        <h1>NEXUS AI</h1>
        <p>Your Personal AI Agent</p>
      </header>

      <main className="chat-container">
        <div className="messages">
          {messages.length === 0 && (
            <div className="welcome">
              <h2>Hello! I'm NEXUS.</h2>
              <p>How can I help you today?</p>
            </div>
          )}

          {messages.map((msg, index) => (
            <div key={index} className={`message ${msg.role}`}>
              {msg.text}
            </div>
          ))}

          {loading && (
            <div className="message assistant">NEXUS is thinking...</div>
          )}

          <div ref={chatEndRef} />
        </div>

        <form onSubmit={sendMessage}>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message NEXUS..."
          />
          <button type="submit" disabled={loading || !message.trim()}>
            Send
          </button>
        </form>
      </main>
    </div>
  );
}

export default App;
