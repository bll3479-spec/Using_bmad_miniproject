"use client";

import { useState } from "react";

interface Source {
  title: string;
  slug: string;
}

interface Message {
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
}

const RAG_API_URL = process.env.NEXT_PUBLIC_RAG_API_URL ?? "http://localhost:8000";

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "안녕하세요! 이 블로그 내용에 대해 무엇이든 물어보세요." },
  ]);

  async function sendMessage() {
    const question = input.trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${RAG_API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.answer, sources: data.sources },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "죄송해요, 답변을 가져오지 못했어요. 잠시 후 다시 시도해주세요." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-widget">
      {open && (
        <div className="chat-panel">
          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={`chat-message ${m.role}`}>
                <div>{m.text}</div>
                {m.sources && m.sources.length > 0 && (
                  <div className="chat-sources">
                    출처: {m.sources.map((s) => s.title).join(", ")}
                  </div>
                )}
              </div>
            ))}
            {loading && <div className="chat-message assistant">생각하는 중...</div>}
          </div>
          <div className="chat-input-row">
            <input
              value={input}
              placeholder="질문을 입력하세요"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            />
            <button onClick={sendMessage}>전송</button>
          </div>
        </div>
      )}
      <button className="chat-toggle" onClick={() => setOpen((v) => !v)} aria-label="챗봇 열기">
        {open ? "×" : "💬"}
      </button>
    </div>
  );
}
