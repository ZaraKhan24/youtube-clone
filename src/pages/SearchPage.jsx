import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import ChatBot from "../components/ChatBot";
import { VideoGridSkeleton } from "../components/Skeletons";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const SEARCH_FILTERS = [
  "All",
  "Shorts",
  "Unwatched",
  "Videos",
  "Recently uploaded",
  "Live",
];

function parseDurationToSeconds(durationStr) {
  if (!durationStr || typeof durationStr !== "string") return null;
  const parts = durationStr.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

function formatTimeAgo(dateInput) {
  if (!dateInput) return "just now";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);

  const diffSeconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000)
  );
  if (diffSeconds < 60) return "just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export default function SearchPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = (searchParams.get("search_query") || "").trim();

  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 768 : true
  );
  const [activeFilter, setActiveFilter] = useState("All");
  const [showFilterHint, setShowFilterHint] = useState(false);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 768) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    let active = true;

    async function loadVideos() {
      try {
        setLoading(true);
        setError("");
        const res = await fetch(`${API_URL}/api/videos`);
        const text = await res.text();
        const data = text ? JSON.parse(text) : [];
        if (!res.ok) {
          throw new Error(data.message || "Failed to load search results");
        }
        if (active) {
          setVideos(Array.isArray(data) ? data : data.videos || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Could not load videos");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadVideos();
    return () => {
      active = false;
    };
  }, [query]);

  const lowerQuery = query.toLowerCase();

  const filteredVideos = videos
    .filter((vid) => {
      if (!lowerQuery) return true;
      const title = (vid.title || "").toLowerCase();
      const channel = (vid.channelName || "").toLowerCase();
      const desc = (vid.description || "").toLowerCase();
      return (
        title.includes(lowerQuery) ||
        channel.includes(lowerQuery) ||
        desc.includes(lowerQuery)
      );
    })
    .filter((vid) => {
      if (activeFilter === "All") return true;
      if (activeFilter === "Live") return Boolean(vid.isLive);
      if (activeFilter === "Shorts") {
        const secs = parseDurationToSeconds(vid.duration);
        return secs !== null && secs <= 60;
      }
      if (activeFilter === "Unwatched") {
        return Number(vid.views ?? 0) === 0;
      }
      if (activeFilter === "Recently uploaded") {
        if (!vid.createdAt) return true;
        const ageMs = Date.now() - new Date(vid.createdAt).getTime();
        return Number.isFinite(ageMs) && ageMs <= 7 * 24 * 60 * 60 * 1000;
      }
      if (activeFilter === "Videos") {
        return !vid.isLive;
      }
      return true;
    })
    .sort((a, b) => {
      if (activeFilter === "Recently uploaded") {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      return 0;
    });

  const handleSelectSuggestion = (selected) => {
    const term =
      typeof selected === "string" ? selected : selected?.title || query;
    navigate(`/results?search_query=${encodeURIComponent(term.trim())}`);
  };

  const handleOpenWatch = (video) => {
    const vidId = video?._id || video?.id;
    if (vidId) {
      navigate(`/watch/${vidId}`);
    }
  };

  return (
    <div className="homepage">
      <Navbar
        onMenuClick={() => setIsSidebarOpen((prev) => !prev)}
        onOpenUploadModal={() => navigate("/")}
        allVideos={videos}
        onSearchQueryChange={(q) => {
          const trimmed = q.trim();
          if (trimmed && trimmed.toLowerCase() !== lowerQuery) {
            navigate(`/results?search_query=${encodeURIComponent(trimmed)}`);
          }
        }}
        onSelectSuggestion={handleSelectSuggestion}
      />

      <div className="homepage-body">
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="main-content search-results-main">
          {/* YouTube-Style Search Filter Bar */}
          <div className="search-filter-bar">
            <div className="search-filter-chips">
              {SEARCH_FILTERS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className={`search-filter-chip ${
                    activeFilter === chip ? "active" : ""
                  }`}
                  onClick={() => setActiveFilter(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="search-filters-btn"
              onClick={() => setShowFilterHint((prev) => !prev)}
            >
              <span>Filters</span>
              <SlidersHorizontal size={15} />
            </button>
          </div>

          {showFilterHint && (
            <div className="search-filter-note">
              Active filter: <strong>{activeFilter}</strong>
              {activeFilter !== "All" && (
                <button
                  type="button"
                  className="search-filter-reset"
                  onClick={() => setActiveFilter("All")}
                >
                  Reset
                </button>
              )}
            </div>
          )}

          {loading ? (
            <section className="videos-grid">
              <VideoGridSkeleton count={6} />
            </section>
          ) : error ? (
            <p className="search-empty-msg" style={{ color: "#d93025" }}>
              {error}
            </p>
          ) : filteredVideos.length === 0 ? (
            <div className="search-empty-msg">
              <p>
                No videos found for &ldquo;{query}&rdquo;
                {activeFilter !== "All" ? ` in ${activeFilter}` : ""}.
              </p>
              <button
                type="button"
                className="watch-sub-btn"
                onClick={() => {
                  if (activeFilter !== "All") {
                    setActiveFilter("All");
                  } else {
                    navigate("/");
                  }
                }}
              >
                {activeFilter !== "All" ? "Show All Results" : "Back to Home"}
              </button>
            </div>
          ) : (
            <div className="search-results-list">
              {filteredVideos.map((video) => {
                const vidId = video._id || video.id;
                const channelName = video.channelName || "Creator";
                const initial =
                  channelName.trim().charAt(0).toUpperCase() || "C";
                const timeAgo =
                  video.uploadedAt ||
                  (video.createdAt
                    ? formatTimeAgo(video.createdAt)
                    : "just now");

                return (
                  <article
                    key={vidId}
                    className="search-result-card"
                    onClick={() => handleOpenWatch(video)}
                  >
                    <div className="search-result-thumb-wrap">
                      <img
                        src={
                          video.thumbnail ||
                          video.thumbnailUrl ||
                          "/default-thumbnail.jpg"
                        }
                        alt={video.title}
                        className="search-result-thumb"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                      {video.duration && (
                        <span className="video-duration">{video.duration}</span>
                      )}
                    </div>

                    <div className="search-result-details">
                      <h2 className="search-result-title">{video.title}</h2>
                      <p className="search-result-meta">
                        {video.views ?? 0} views • {timeAgo}
                      </p>

                      <div className="search-result-channel">
                        <span className="search-result-avatar">{initial}</span>
                        <span className="search-result-channel-name">
                          {channelName}
                        </span>
                      </div>

                      {video.description && (
                        <p className="search-result-desc">
                          {video.description}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>

      <ChatBot />
    </div>
  );
}
