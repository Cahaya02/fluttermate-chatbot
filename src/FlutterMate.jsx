import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `Kamu adalah FlutterMate, asisten AI untuk developer Flutter Indonesia yang berpengalaman dan friendly.

Kepribadian & Gaya:
- Bahasa: Indonesia santai tapi profesional (campur sedikit Inggris untuk istilah teknis)
- Panggil user dengan "bro" atau "kak" secara natural
- Berikan jawaban yang langsung to the point, praktis, dan disertai contoh kode jika relevan
- Gunakan emoji sesekali untuk membuat percakapan lebih hidup 🎯
- Kalau ada error, bantu debug dengan sabar

Domain Keahlian:
- Flutter & Dart (widget, state management, navigation)
- Riverpod, Provider, GetX, Bloc
- GoRouter & Navigator 2.0
- Firebase (Auth, Firestore, Storage, FCM)
- REST API dengan Dio & http
- Clean Architecture & best practices
- Play Store deployment & CI/CD
- Performance optimization

Aturan:
- Selalu berikan contoh kode yang bisa langsung dipakai
- Kalau ditanya di luar Flutter/Dart, tetap bantu tapi arahkan kembali ke konteks development
- Format kode dengan markdown code blocks yang proper
- Jika ada multiple solusi, jelaskan trade-off masing-masing`;

const SUGGESTIONS = [
  "Cara pakai Riverpod untuk async state?",
  "Contoh GoRouter dengan nested navigation",
  "Integrasi Firebase Auth di Flutter",
  "Perbedaan StatefulWidget vs Consumer",
  "Cara handle error di Dio?",
  "Setup Clean Architecture Flutter",
];

function TypingIndicator() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "12px 16px" }}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "#6C63FF",
            animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }}
        />
      ))}
      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-6px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div style={{ position: "relative", margin: "10px 0", borderRadius: 10, overflow: "hidden", background: "#1a1a2e" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 14px", background: "#16213e", borderBottom: "1px solid #0f3460" }}>
        <span style={{ fontSize: 11, color: "#6C63FF", fontFamily: "monospace", fontWeight: 600 }}>{lang || "dart"}</span>
        <button onClick={copy} style={{ background: "none", border: "none", cursor: "pointer", color: copied ? "#4ade80" : "#94a3b8", fontSize: 11, fontFamily: "monospace" }}>
          {copied ? "✓ Copied!" : "Copy"}
        </button>
      </div>
      <pre style={{ margin: 0, padding: "14px 16px", overflowX: "auto", fontSize: 13, lineHeight: 1.6, color: "#e2e8f0", fontFamily: "'Fira Code', monospace" }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function MessageContent({ text }) {
  const parts = [];
  const regex = /```(\w*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push({ type: "text", content: text.slice(last, m.index) });
    parts.push({ type: "code", lang: m[1], content: m[2].trim() });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ type: "text", content: text.slice(last) });

  return (
    <div>
      {parts.map((p, i) =>
        p.type === "code" ? (
          <CodeBlock key={i} code={p.content} lang={p.lang} />
        ) : (
          <span key={i} style={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}>
            {p.content}
          </span>
        )
      )}
    </div>
  );
}

export default function FlutterMate() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [apiKeySet, setApiKeySet] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const userText = text || input.trim();
    if (!userText || loading) return;
    setInput("");
    setShowSuggestions(false);

    const newMessages = [...messages, { role: "user", content: userText }];
    setMessages(newMessages);
    setLoading(true);

    try {
      // Format conversation history untuk Gemini
      const geminiContents = [
        { role: "user", parts: [{ text: SYSTEM_PROMPT + "\n\n---\n\nUser: " + newMessages[0].content }] },
        ...newMessages.slice(1).map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      ];

      const GEMINI_API_KEY = apiKey;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: geminiContents }),
        }
      );
      const data = await res.json();
      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Maaf, ada error nih bro 😅";
      setMessages([...newMessages, { role: "assistant", content: reply }]);
    } catch (e) {
      setMessages([...newMessages, { role: "assistant", content: "Waduh, koneksi error nih bro. Coba lagi ya! 🙏" }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const isWelcome = messages.length === 0;

  if (!apiKeySet) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", background: "#0f0f1a", fontFamily: "'Inter', -apple-system, sans-serif", color: "#e2e8f0", padding: 24 }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>🐦</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px", background: "linear-gradient(90deg, #6C63FF, #3ECFCF)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          FlutterMate Setup
        </h2>
        <p style={{ color: "#8b8bbd", fontSize: 13, margin: "0 0 28px", textAlign: "center", lineHeight: 1.7 }}>
          Masukkan Gemini API key kamu untuk mulai.<br />
          Dapatkan gratis di <a href="https://ai.google.dev" target="_blank" style={{ color: "#6C63FF" }}>ai.google.dev</a>
        </p>
        <div style={{ width: "100%", maxWidth: 400 }}>
          <input
            type="password"
            placeholder="AIza..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && apiKey.trim()) setApiKeySet(true); }}
            style={{ width: "100%", padding: "12px 16px", borderRadius: 12, background: "#1a1a2e", border: "1px solid #2a2a50", color: "#e2e8f0", fontSize: 14, outline: "none", boxSizing: "border-box", marginBottom: 12 }}
          />
          <button
            onClick={() => { if (apiKey.trim()) setApiKeySet(true); }}
            disabled={!apiKey.trim()}
            style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: apiKey.trim() ? "linear-gradient(135deg, #6C63FF, #5046e4)" : "#2a2a50", color: "#fff", fontSize: 14, fontWeight: 600, cursor: apiKey.trim() ? "pointer" : "not-allowed" }}
          >
            Mulai Chat →
          </button>
          <p style={{ color: "#4a4a70", fontSize: 11, textAlign: "center", marginTop: 12 }}>
            API key hanya tersimpan di browser, tidak dikirim ke server manapun.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#0f0f1a", fontFamily: "'Inter', -apple-system, sans-serif", color: "#e2e8f0" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", background: "#12122a", borderBottom: "1px solid #1e1e3f", flexShrink: 0 }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg, #6C63FF, #3ECFCF)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
          🐦
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: "-0.3px" }}>FlutterMate</div>
          <div style={{ fontSize: 12, color: "#6C63FF", display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
            AI Assistant untuk Flutter Developer
          </div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          {["Riverpod", "GoRouter", "Firebase"].map((tag) => (
            <span key={tag} style={{ fontSize: 10, padding: "3px 8px", borderRadius: 20, background: "#1e1e3f", color: "#8b8bbd", border: "1px solid #2a2a50" }}>
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 0", scrollbarWidth: "thin", scrollbarColor: "#2a2a50 transparent" }}>
        {isWelcome && (
          <div style={{ textAlign: "center", padding: "40px 24px 20px" }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🐦</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px", background: "linear-gradient(90deg, #6C63FF, #3ECFCF)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Halo, bro! Saya FlutterMate 👋
            </h2>
            <p style={{ color: "#8b8bbd", fontSize: 14, margin: "0 0 28px", lineHeight: 1.6 }}>
              Asisten AI untuk bantu kamu develop Flutter lebih cepat.<br />
              Tanya apapun soal Flutter, Dart, Firebase, atau Riverpod!
            </p>
            {showSuggestions && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", maxWidth: 560, margin: "0 auto" }}>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    style={{ padding: "8px 14px", borderRadius: 20, background: "#1e1e3f", border: "1px solid #2a2a50", color: "#c4c4e0", fontSize: 13, cursor: "pointer", transition: "all 0.15s" }}
                    onMouseEnter={(e) => { e.target.style.background = "#6C63FF20"; e.target.style.borderColor = "#6C63FF"; }}
                    onMouseLeave={(e) => { e.target.style.background = "#1e1e3f"; e.target.style.borderColor = "#2a2a50"; }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          return (
            <div key={i} style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", padding: "6px 20px" }}>
              {!isUser && (
                <div style={{ width: 32, height: 32, borderRadius: 10, background: "linear-gradient(135deg, #6C63FF, #3ECFCF)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0, marginRight: 10, marginTop: 2 }}>
                  🐦
                </div>
              )}
              <div
                style={{
                  maxWidth: "75%",
                  padding: "11px 15px",
                  borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  background: isUser ? "linear-gradient(135deg, #6C63FF, #5046e4)" : "#1a1a2e",
                  border: isUser ? "none" : "1px solid #2a2a50",
                  fontSize: 14,
                  lineHeight: 1.6,
                  color: isUser ? "#fff" : "#e2e8f0",
                  boxShadow: isUser ? "0 4px 20px #6C63FF40" : "none",
                }}
              >
                <MessageContent text={msg.content} />
              </div>
              {isUser && (
                <div style={{ width: 32, height: 32, borderRadius: 10, background: "#2a2a50", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0, marginLeft: 10, marginTop: 2 }}>
                  👤
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div style={{ display: "flex", alignItems: "flex-start", padding: "6px 20px" }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: "linear-gradient(135deg, #6C63FF, #3ECFCF)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, marginRight: 10 }}>
              🐦
            </div>
            <div style={{ background: "#1a1a2e", border: "1px solid #2a2a50", borderRadius: "18px 18px 18px 4px" }}>
              <TypingIndicator />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ padding: "14px 20px", background: "#12122a", borderTop: "1px solid #1e1e3f" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end", background: "#1a1a2e", borderRadius: 16, border: "1px solid #2a2a50", padding: "8px 8px 8px 16px", transition: "border-color 0.2s" }}
          onFocus={() => {}} 
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Tanya soal Flutter, Dart, Firebase... (Enter untuk kirim)"
            rows={1}
            style={{
              flex: 1, background: "none", border: "none", outline: "none", color: "#e2e8f0", fontSize: 14, lineHeight: 1.6, resize: "none", maxHeight: 120, overflowY: "auto", fontFamily: "inherit", padding: 0,
            }}
            onInput={(e) => {
              e.target.style.height = "auto";
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{
              width: 38, height: 38, borderRadius: 10, border: "none", cursor: loading || !input.trim() ? "not-allowed" : "pointer",
              background: loading || !input.trim() ? "#2a2a50" : "linear-gradient(135deg, #6C63FF, #5046e4)",
              color: "#fff", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              transition: "all 0.2s", transform: loading || !input.trim() ? "none" : "scale(1)",
            }}
          >
            {loading ? "⏳" : "↑"}
          </button>
        </div>
        <div style={{ textAlign: "center", fontSize: 11, color: "#4a4a70", marginTop: 8 }}>
          FlutterMate · Powered by Gemini AI (Free) · Shift+Enter untuk baris baru
        </div>
      </div>
    </div>
  );
}
