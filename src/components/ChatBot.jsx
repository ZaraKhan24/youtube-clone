import React, { useState, useRef, useEffect } from "react";
import { X, Send, RotateCcw, Trash2, Play } from "lucide-react";
import { useNavigate } from "react-router-dom";
import robotIcon from "../assets/robot.png";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const CHAT_STORAGE_KEY = "yt_chatbot_session_state_v1";

const INITIAL_ASSISTANT_MESSAGE = {
  role: "assistant",
  content:
    "Hi! Ask me about the uploaded videos here (like the latest video title) or how to upload, search, or manage videos in this app.",
  recommendations: [],
  isError: false,
};

function isFullPageReload() {
  if (typeof window === "undefined") return false;
  try {
    const navEntries = window.performance?.getEntriesByType?.("navigation");
    if (Array.isArray(navEntries) && navEntries.length > 0) {
      return navEntries[0].type === "reload";
    }
    return window.performance?.navigation?.type === 1;
  } catch {
    return false;
  }
}

function loadPersistedChatState() {
  if (typeof window === "undefined") {
    return { messages: [INITIAL_ASSISTANT_MESSAGE], lastFailedPrompt: "" };
  }

  try {
    if (isFullPageReload()) {
      window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
      return { messages: [INITIAL_ASSISTANT_MESSAGE], lastFailedPrompt: "" };
    }

    const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) {
      return { messages: [INITIAL_ASSISTANT_MESSAGE], lastFailedPrompt: "" };
    }

    const parsed = JSON.parse(raw);
    const savedMessages =
      Array.isArray(parsed?.messages) && parsed.messages.length > 0
        ? parsed.messages
        : [INITIAL_ASSISTANT_MESSAGE];

    return {
      messages: savedMessages,
      lastFailedPrompt:
        typeof parsed?.lastFailedPrompt === "string"
          ? parsed.lastFailedPrompt
          : "",
    };
  } catch {
    return { messages: [INITIAL_ASSISTANT_MESSAGE], lastFailedPrompt: "" };
  }
}

function renderInlineBold(lineText) {
  const parts = lineText.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} style={{ fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return (
      <React.Fragment key={index}>{part.replace(/\*+/g, "")}</React.Fragment>
    );
  });
}

function FormattedMessage({ content }) {
  const lines = String(content || "").split("\n");
  return (
    <div style={{ whiteSpace: "pre-wrap" }}>
      {lines.map((line, idx) => (
        <React.Fragment key={idx}>
          {renderInlineBold(line)}
          {idx < lines.length - 1 && <br />}
        </React.Fragment>
      ))}
    </div>
  );
}

function extractVideoRecommendationsFromText(text, availableVideos = []) {
  const cleanText = String(text || "");
  if (!cleanText.trim()) return [];

  const lowerText = cleanText.toLowerCase();
  const matchedList = [];

  const addVideoMatch = (videoObj, fallbackTitle = "") => {
    if (videoObj) {
      const vidId = String(videoObj._id || videoObj.id || "");
      const titleKey = String(videoObj.title || fallbackTitle || "")
        .trim()
        .toLowerCase();
      const exists = matchedList.some((item) => {
        const itemId = String(item._id || item.id || "");
        if (vidId && itemId) return vidId === itemId;
        return (
          String(item.title || "")
            .trim()
            .toLowerCase() === titleKey
        );
      });
      if (!exists) {
        matchedList.push(videoObj);
      }
      return;
    }

    const cleanTitle = String(fallbackTitle || "").trim();
    if (!cleanTitle) return;
    const exists = matchedList.some(
      (item) =>
        String(item.title || "")
          .trim()
          .toLowerCase() === cleanTitle.toLowerCase()
    );
    if (!exists) {
      matchedList.push({ title: cleanTitle });
    }
  };

  // 1. Direct match against videos passed from parent page
  if (Array.isArray(availableVideos) && availableVideos.length > 0) {
    const sortedByTitleLength = [...availableVideos]
      .filter((v) => String(v?.title || "").trim().length > 0)
      .sort(
        (a, b) => String(b.title || "").length - String(a.title || "").length
      );

    for (const vid of sortedByTitleLength) {
      const titleStr = String(vid.title || "").trim();
      if (titleStr.length >= 2 && lowerText.includes(titleStr.toLowerCase())) {
        addVideoMatch(vid, titleStr);
      }
    }
  }

  // 2. Also extract **bold** or quoted titles ("..." / “...”) if mentioned
  const candidatePatterns = [
    ...cleanText.matchAll(/\*\*([^*]+)\*\*/g),
    ...cleanText.matchAll(/[“"]([^”"\n]{2,80})[”"]/g),
  ];

  for (const match of candidatePatterns) {
    const candidate = String(match[1] || "").trim();
    if (
      !candidate ||
      /^(note|tip|summary|channel|category|video|videos|here)$/i.test(candidate)
    ) {
      continue;
    }

    const foundVideo = Array.isArray(availableVideos)
      ? availableVideos.find((v) => {
          const vTitle = String(v?.title || "")
            .trim()
            .toLowerCase();
          const cLower = candidate.toLowerCase();
          return vTitle === cLower || vTitle.includes(cLower);
        })
      : null;

    if (foundVideo) {
      addVideoMatch(foundVideo, candidate);
    } else if (matchedList.length === 0) {
      addVideoMatch(null, candidate);
    }
  }

  return matchedList.slice(0, 4);
}

function ChatBot({ videos = [] }) {
  const navigate = useNavigate();
  const initialStateRef = useRef(null);
  if (!initialStateRef.current) {
    initialStateRef.current = loadPersistedChatState();
  }

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState(
    initialStateRef.current.lastFailedPrompt
  );
  const [messages, setMessages] = useState(initialStateRef.current.messages);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify({ messages, lastFailedPrompt })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [messages, lastFailedPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  const sendMessageText = async (text) => {
    const cleanText = String(text || "").trim();
    if (!cleanText || loading) return;

    const updatedMessages = [
      ...messages,
      { role: "user", content: cleanText, recommendations: [], isError: false },
    ];
    setMessages(updatedMessages);
    setInput("");
    setLastFailedPrompt("");
    setLoading(true);

    const compactVideos = Array.isArray(videos)
      ? videos.slice(0, 25).map((v) => ({
          id: v._id || v.id,
          title: v.title || "",
          channelName: v.channelName || "",
          category: v.category || "",
          description: (v.description || "").slice(0, 160),
        }))
      : [];

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleanText,
          history: updatedMessages.slice(-6).map(({ role, content }) => ({
            role,
            content,
          })),
          videos: compactVideos,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Could not get reply");
      }

      const replyText = data.reply || "No response received.";
      const explicitRecs = Array.isArray(data.recommendations)
        ? data.recommendations
        : Array.isArray(data.videos)
        ? data.videos
        : [];

      const recs =
        explicitRecs.length > 0
          ? explicitRecs
          : extractVideoRecommendationsFromText(replyText, videos);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: replyText,
          recommendations: recs,
          isError: false,
        },
      ]);
    } catch (err) {
      setLastFailedPrompt(cleanText);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err.message || "Sorry, I couldn't respond right now.",
          recommendations: [],
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await sendMessageText(input);
  };

  const handleRetry = async () => {
    if (!lastFailedPrompt || loading) return;
    await sendMessageText(lastFailedPrompt);
  };

  const handleClearChat = () => {
    if (loading) return;
    setLastFailedPrompt("");
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    inputRef.current?.focus();
  };

  const handleOpenRecommendation = (rec) => {
    const recId = rec?._id || rec?.id;
    if (recId) {
      setIsOpen(false);
      navigate(`/watch/${recId}`);
      return;
    }
    const term = String(rec?.title || "").trim();
    if (term) {
      setIsOpen(false);
      navigate(`/results?search_query=${encodeURIComponent(term)}`);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label="Open AI Chatbot"
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          position: "fixed",
          bottom: "22px",
          right: "22px",
          width: "56px",
          height: "56px",
          borderRadius: "50%",
          border: "1px solid #e5e5e5",
          backgroundColor: "#ffffff",
          padding: "8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 6px 20px rgba(0, 0, 0, 0.22)",
          cursor: "pointer",
          zIndex: 1300,
        }}
      >
        {isOpen ? (
          <X size={24} color="#0f0f0f" />
        ) : (
          <img
            src={robotIcon}
            alt="AI Assistant"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
            }}
          />
        )}
      </button>

      {isOpen && (
        <div
          style={{
            position: "fixed",
            bottom: "88px",
            right: "22px",
            width: "350px",
            maxWidth: "calc(100vw - 32px)",
            height: "445px",
            backgroundColor: "#ffffff",
            border: "1px solid #e5e5e5",
            borderRadius: "14px",
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.2)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            zIndex: 1300,
          }}
        >
          <div
            style={{
              padding: "12px 14px",
              borderBottom: "1px solid #efefef",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#fafafa",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <img
                src={robotIcon}
                alt="Video Assistant"
                style={{
                  width: "24px",
                  height: "24px",
                  objectFit: "contain",
                  flexShrink: 0,
                }}
              />
              <span
                style={{ fontWeight: 600, fontSize: "14px", color: "#0f0f0f" }}
              >
                Youtube Assistant
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <button
                type="button"
                onClick={handleClearChat}
                disabled={loading}
                aria-label="Clear chat"
                title="Clear chat"
                style={{
                  background: "transparent",
                  border: "none",
                  borderRadius: "6px",
                  padding: "4px",
                  cursor: loading ? "not-allowed" : "pointer",
                  color: "#606060",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Trash2 size={16} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                style={{
                  background: "transparent",
                  border: "none",
                  borderRadius: "6px",
                  padding: "4px",
                  cursor: "pointer",
                  color: "#606060",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              padding: "12px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                  maxWidth: "84%",
                  padding: "9px 12px",
                  borderRadius: "12px",
                  fontSize: "13px",
                  lineHeight: 1.4,
                  backgroundColor:
                    msg.role === "user"
                      ? "#0f0f0f"
                      : msg.isError
                      ? "#fdecea"
                      : "#f2f2f2",
                  color:
                    msg.role === "user"
                      ? "#ffffff"
                      : msg.isError
                      ? "#c62828"
                      : "#0f0f0f",
                }}
              >
                <FormattedMessage content={msg.content} />

                {Array.isArray(msg.recommendations) &&
                  msg.recommendations.length > 0 && (
                    <div
                      style={{
                        marginTop: "8px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      {msg.recommendations.slice(0, 4).map((rec, idx) => (
                        <button
                          key={rec._id || rec.id || idx}
                          type="button"
                          onClick={() => handleOpenRecommendation(rec)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 8px",
                            borderRadius: "8px",
                            border: "1px solid #e0e0e0",
                            backgroundColor: "#ffffff",
                            color: "#0f0f0f",
                            fontSize: "12px",
                            fontWeight: 500,
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          <Play
                            size={12}
                            fill="#cc0000"
                            color="#cc0000"
                            style={{ flexShrink: 0 }}
                          />
                          <span
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {rec.title || "Watch video"}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                {msg.isError &&
                  i === messages.length - 1 &&
                  lastFailedPrompt && (
                    <button
                      type="button"
                      onClick={handleRetry}
                      disabled={loading}
                      style={{
                        marginTop: "8px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "5px 10px",
                        borderRadius: "14px",
                        border: "1px solid #c62828",
                        backgroundColor: "#ffffff",
                        color: "#c62828",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: loading ? "not-allowed" : "pointer",
                      }}
                    >
                      <RotateCcw size={12} />
                      <span>Retry</span>
                    </button>
                  )}
              </div>
            ))}

            {loading && (
              <div style={{ fontSize: "12.5px", color: "#606060" }}>
                Thinking...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            style={{
              display: "flex",
              gap: "8px",
              padding: "10px",
              borderTop: "1px solid #efefef",
            }}
          >
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask about videos or app..."
              value={input}
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "20px",
                border: "1px solid #d9d9d9",
                fontSize: "13px",
                outline: "none",
              }}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                border: "none",
                backgroundColor: "#cc0000",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                opacity: loading || !input.trim() ? 0.65 : 1,
              }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export default ChatBot;
