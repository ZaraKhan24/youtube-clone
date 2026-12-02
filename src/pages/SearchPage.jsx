import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import ChatBot from "../components/ChatBot";
import { VideoGridSkeleton } from "../components/Skeletons";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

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
  const filteredVideos = lowerQuery
    ? videos.filter((vid) => {
        const title = (vid.title || "").toLowerCase();
        const channel = (vid.channelName || "").toLowerCase();
        const desc = (vid.description || "").toLowerCase();
        return (
          title.includes(lowerQuery) ||
          channel.includes(lowerQuery) ||
          desc.includes(lowerQuery)
        );
      })
    : videos;

  // Selecting a search suggestion opens the Search Results page (not direct video)
  const handleSelectSuggestion = (selected) => {
    const term =
      typeof selected === "string"
        ? selected
        : selected?.title || query;
    navigate(`/results?search_query=${encodeURIComponent(term.trim())}`);
  };

  // Clicking a video card on Search Page opens the Watch Page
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
                No videos found for &ldquo;{query}&rdquo;.
              </p>
              <button
                type="button"
                className="watch-sub-btn"
                onClick={() => navigate("/")}
              >
                Back to Home
              </button>
            </div>
          ) : (
            <div className="search-results-list">
              {filteredVideos.map((video) => {
                const vidId = video._id || video.id;
                const channelName = video.channelName || "Creator";
                const initial = channelName.trim().charAt(0).toUpperCase() || "C";
                const timeAgo =
                  video.uploadedAt ||
                  (video.createdAt ? formatTimeAgo(video.createdAt) : "just now");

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
