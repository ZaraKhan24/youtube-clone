import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ThumbsUp,
  ThumbsDown,
  Share2,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Subtitles,
  Settings,
  RectangleHorizontal,
  Maximize,
  ListFilter,
} from "lucide-react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import ChatBot from "./ChatBot";
import { WatchPageSkeleton } from "./Skeletons";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function formatClock(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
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

function formatHandle(name) {
  const clean = String(name || "user")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[^a-zA-Z0-9_.-]/g, "");
  return `@${(clean || "user").toLowerCase()}`;
}

function normalizeComment(raw, fallbackAuthor = "You") {
  const author =
    raw?.author ||
    raw?.userName ||
    raw?.username ||
    raw?.user?.name ||
    raw?.user?.username ||
    fallbackAuthor;

  const text = raw?.text || raw?.comment || raw?.content || "";
  const createdAt = raw?.createdAt || raw?.updatedAt || new Date().toISOString();

  return {
    id:
      raw?._id ||
      raw?.id ||
      `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    author,
    handle: raw?.handle || formatHandle(author),
    text,
    createdAt,
    timeLabel: raw?.timeAgo || formatTimeAgo(createdAt),
  };
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function getLocalCommentsKey(videoId) {
  return `yt_comments_${videoId}`;
}

function readLocalComments(videoId) {
  if (!videoId || typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getLocalCommentsKey(videoId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.map((item) => normalizeComment(item))
      : [];
  } catch {
    return [];
  }
}

function writeLocalComments(videoId, list) {
  if (!videoId || typeof window === "undefined") return;
  try {
    localStorage.setItem(getLocalCommentsKey(videoId), JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export default function WatchPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const playerBoxRef = useRef(null);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [video, setVideo] = useState(null);
  const [allVideos, setAllVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Player controls state
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [autoplayEnabled, setAutoplayEnabled] = useState(true);
  const [ccEnabled, setCcEnabled] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [theaterMode, setTheaterMode] = useState(false);

  // Social & Comments state
  const [reaction, setReaction] = useState("none"); // "none" | "like" | "dislike"
  const [likeCount, setLikeCount] = useState(0);
  const [subscribed, setSubscribed] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);

  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [sortBy, setSortBy] = useState("newest"); // "newest" | "oldest"

  const currentUser = getCurrentUser();
  const currentUserName =
    currentUser?.name || currentUser?.username || "You";

  const fetchCommentsForVideo = useCallback(async (videoId, fallbackList = []) => {
    if (!videoId) return;
    setLoadingComments(true);
    setCommentError("");
    const cachedLocal = readLocalComments(videoId);

    try {
      const endpoints = [
        `${API_BASE}/api/videos/${videoId}/comments`,
        `${API_BASE}/api/comments?videoId=${encodeURIComponent(videoId)}`,
      ];

      let loaded = null;
      for (const url of endpoints) {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json().catch(() => null);
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.comments)
          ? data.comments
          : null;
        if (list) {
          loaded = list;
          break;
        }
      }

      if (loaded) {
        const normalizedBackend = loaded.map((item) => normalizeComment(item));
        const merged = [...normalizedBackend];
        cachedLocal.forEach((loc) => {
          if (!merged.some((m) => String(m.id) === String(loc.id))) {
            merged.push(loc);
          }
        });
        setComments(merged);
      } else if (cachedLocal.length > 0) {
        setComments(cachedLocal);
      } else if (Array.isArray(fallbackList) && fallbackList.length > 0) {
        setComments(fallbackList.map((item) => normalizeComment(item)));
      } else {
        setComments([]);
      }
    } catch {
      if (cachedLocal.length > 0) {
        setComments(cachedLocal);
      } else if (Array.isArray(fallbackList) && fallbackList.length > 0) {
        setComments(fallbackList.map((item) => normalizeComment(item)));
      } else {
        setComments([]);
      }
    } finally {
      setLoadingComments(false);
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setShowFullDesc(false);
    setReaction("none");
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setCommentError("");

    async function loadWatchData() {
      setLoading(true);
      setError("");
      try {
        const listRes = await fetch(`${API_BASE}/api/videos`);
        if (!listRes.ok) throw new Error("Failed to load videos");
        const listData = await listRes.json();
        const videosArray = Array.isArray(listData)
          ? listData
          : listData.videos || [];

        setAllVideos(videosArray);

        let current = videosArray.find(
          (item) => String(item._id || item.id) === String(id)
        );

        if (!current) {
          const singleRes = await fetch(`${API_BASE}/api/videos/${id}`);
          if (!singleRes.ok) throw new Error("Video not found");
          const singleData = await singleRes.json();
          current = singleData.video || singleData;
        }

        setVideo(current);
        setLikeCount(Number(current?.likes) || 0);

        const resolvedId = current?._id || current?.id || id;
        const embeddedComments = Array.isArray(current?.comments)
          ? current.comments
          : [];
        await fetchCommentsForVideo(resolvedId, embeddedComments);
      } catch (err) {
        setError(err.message || "Unable to load video");
      } finally {
        setLoading(false);
      }
    }

    if (id) loadWatchData();
  }, [id, fetchCommentsForVideo]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !isMuted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      el.volume = 0.7;
      setVolume(0.7);
    }
  };

  const handleVolumeChange = (e) => {
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    if (videoRef.current) {
      videoRef.current.volume = nextVol;
      videoRef.current.muted = nextVol === 0;
    }
    setIsMuted(nextVol === 0);
  };

  const handleSeek = (e) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (videoRef.current) {
      videoRef.current.currentTime = nextTime;
    }
  };

  const cyclePlaybackRate = () => {
    const rates = [1, 1.25, 1.5, 2, 0.75];
    const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(nextRate);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  };

  const handleFullscreen = () => {
    const target = playerBoxRef.current || videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      target.requestFullscreen?.().catch(() => {});
    }
  };

  const handleLikeClick = () => {
    setReaction((prev) => {
      if (prev === "like") {
        setLikeCount((c) => Math.max(0, c - 1));
        return "none";
      }
      setLikeCount((c) => c + 1);
      return "like";
    });
  };

  const handleDislikeClick = () => {
    setReaction((prev) => {
      if (prev === "like") {
        setLikeCount((c) => Math.max(0, c - 1));
      }
      return prev === "dislike" ? "none" : "dislike";
    });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      alert("Video link copied!");
    } catch {
      alert("Could not copy link.");
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) return;

    const targetVideoId = video?._id || video?.id || id;
    if (!targetVideoId) return;

    setSubmittingComment(true);
    setCommentError("");

    const token = localStorage.getItem("token");
    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const payload = {
      videoId: targetVideoId,
      text: trimmed,
      comment: trimmed,
      content: trimmed,
      author: currentUserName,
    };

    try {
      let savedComment = null;

      const primaryRes = await fetch(
        `${API_BASE}/api/videos/${targetVideoId}/comments`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }
      );

      if (primaryRes.ok) {
        const data = await primaryRes.json().catch(() => ({}));
        const rawComment = data?.comment || data?.data || data;
        if (
          rawComment &&
          (rawComment.text ||
            rawComment.comment ||
            rawComment.content ||
            rawComment._id)
        ) {
          savedComment = normalizeComment(rawComment, currentUserName);
        }
      } else {
        const fallbackRes = await fetch(`${API_BASE}/api/comments`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        if (fallbackRes.ok) {
          const fbData = await fallbackRes.json().catch(() => ({}));
          const rawFb = fbData?.comment || fbData?.data || fbData;
          if (
            rawFb &&
            (rawFb.text || rawFb.comment || rawFb.content || rawFb._id)
          ) {
            savedComment = normalizeComment(rawFb, currentUserName);
          }
        }
      }

      if (!savedComment) {
        savedComment = normalizeComment(
          {
            author: currentUserName,
            text: trimmed,
            createdAt: new Date().toISOString(),
          },
          currentUserName
        );
      }

      setComments((prev) => {
        const updated = [savedComment, ...prev];
        writeLocalComments(targetVideoId, updated);
        return updated;
      });
      setCommentText("");
    } catch {
      const localComment = normalizeComment(
        {
          author: currentUserName,
          text: trimmed,
          createdAt: new Date().toISOString(),
        },
        currentUserName
      );
      setComments((prev) => {
        const updated = [localComment, ...prev];
        writeLocalComments(targetVideoId, updated);
        return updated;
      });
      setCommentText("");
    } finally {
      setSubmittingComment(false);
    }
  };

  const recommendations = allVideos.filter(
    (item) => String(item._id || item.id) !== String(id)
  );
  const videoSrc = video?.videoUrl || video?.url || video?.fileUrl || "";
  const channelName = video?.channelName || "Creator";
  const progressPercent =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const displayedComments = [...comments].sort((a, b) => {
    const timeA = new Date(a.createdAt || 0).getTime();
    const timeB = new Date(b.createdAt || 0).getTime();
    if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
      return sortBy === "newest" ? timeB - timeA : timeA - timeB;
    }
    return 0;
  });

  const userInitial = currentUserName.trim().charAt(0).toUpperCase() || "Y";

  return (
    <div className="homepage">
      <Navbar
        onMenuClick={() => setIsSidebarOpen((prev) => !prev)}
        onOpenUploadModal={() => navigate("/")}
        allVideos={allVideos}
        onSearchQueryChange={() => {}}
        onSelectSuggestion={(selected) => {
          if (typeof selected === "string") {
            const trimmed = selected.trim();
            if (trimmed) {
              navigate(`/results?search_query=${encodeURIComponent(trimmed)}`);
            }
            return;
          }
          const vidId = selected?._id || selected?.id;
          if (vidId) navigate(`/watch/${vidId}`);
        }}
      />

      <div className="homepage-body">
        {isSidebarOpen && (
          <Sidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
          />
        )}

        {loading ? (
          <WatchPageSkeleton />
        ) : error || !video ? (
          <div className="watch-status">
            <p>{error || "Video not found"}</p>
            <button
              type="button"
              className="watch-sub-btn"
              onClick={() => navigate("/")}
            >
              Back to Home
            </button>
          </div>
        ) : (
          <div className={`watch-page ${theaterMode ? "theater" : ""}`}>
            <div className="watch-main">
              <div ref={playerBoxRef} className="watch-player-box">
                {videoSrc ? (
                  <>
                    <video
                      ref={videoRef}
                      src={videoSrc}
                      autoPlay={autoplayEnabled}
                      playsInline
                      onClick={togglePlay}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onLoadedMetadata={() =>
                        setDuration(videoRef.current?.duration || 0)
                      }
                      onTimeUpdate={() =>
                        setCurrentTime(videoRef.current?.currentTime || 0)
                      }
                      onEnded={() => {
                        if (autoplayEnabled && recommendations.length > 0) {
                          const nextId =
                            recommendations[0]._id || recommendations[0].id;
                          if (nextId) navigate(`/watch/${nextId}`);
                        }
                      }}
                      className="watch-video-element"
                    />

                    <div
                      className="yt-controls-bar"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="yt-progress-track">
                        <div
                          className="yt-progress-fill"
                          style={{ width: `${progressPercent}%` }}
                        />
                        <input
                          type="range"
                          min={0}
                          max={duration || 100}
                          step={0.1}
                          value={currentTime}
                          onChange={handleSeek}
                          className="yt-seek-input"
                          aria-label="Seek video"
                        />
                      </div>

                      <div className="yt-controls-row">
                        <div className="yt-controls-left">
                          <button
                            type="button"
                            className="yt-icon-btn"
                            onClick={togglePlay}
                            aria-label={isPlaying ? "Pause" : "Play"}
                            title={isPlaying ? "Pause (k)" : "Play (k)"}
                          >
                            {isPlaying ? (
                              <Pause
                                size={21}
                                fill="currentColor"
                                strokeWidth={1.8}
                              />
                            ) : (
                              <Play
                                size={21}
                                fill="currentColor"
                                strokeWidth={1.8}
                              />
                            )}
                          </button>

                          <div className="yt-volume-wrap">
                            <button
                              type="button"
                              className="yt-icon-btn"
                              onClick={toggleMute}
                              aria-label={isMuted ? "Unmute" : "Mute"}
                              title={isMuted ? "Unmute (m)" : "Mute (m)"}
                            >
                              {isMuted || volume === 0 ? (
                                <VolumeX size={21} strokeWidth={1.8} />
                              ) : (
                                <Volume2 size={21} strokeWidth={1.8} />
                              )}
                            </button>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={isMuted ? 0 : volume}
                              onChange={handleVolumeChange}
                              className="yt-volume-slider"
                              aria-label="Volume"
                            />
                          </div>

                          <span className="yt-time-text">
                            {formatClock(currentTime)} / {formatClock(duration)}
                          </span>
                        </div>

                        <div className="yt-controls-right">
                          <button
                            type="button"
                            className="yt-autoplay-toggle"
                            onClick={() => setAutoplayEnabled((a) => !a)}
                            title="Autoplay is on/off"
                            aria-label="Toggle autoplay"
                            aria-pressed={autoplayEnabled}
                          >
                            <span
                              className={`yt-switch-track ${
                                autoplayEnabled ? "on" : ""
                              }`}
                            >
                              <span className="yt-switch-thumb">
                                {autoplayEnabled ? (
                                  <Play
                                    size={9}
                                    fill="#0f0f0f"
                                    color="#0f0f0f"
                                  />
                                ) : (
                                  <Pause
                                    size={9}
                                    fill="#0f0f0f"
                                    color="#0f0f0f"
                                  />
                                )}
                              </span>
                            </span>
                          </button>

                          <button
                            type="button"
                            className={`yt-icon-btn ${
                              ccEnabled ? "is-active" : ""
                            }`}
                            onClick={() => setCcEnabled((c) => !c)}
                            title="Subtitles/closed captions (c)"
                            aria-label="Subtitles"
                          >
                            <Subtitles size={21} strokeWidth={1.8} />
                          </button>

                          <button
                            type="button"
                            className="yt-icon-btn yt-settings-btn"
                            onClick={cyclePlaybackRate}
                            title={`Playback speed (${playbackRate}x)`}
                            aria-label="Settings"
                          >
                            <Settings size={20} strokeWidth={1.8} />
                            {playbackRate !== 1 && (
                              <span className="yt-speed-badge">
                                {playbackRate}x
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            className={`yt-icon-btn ${
                              theaterMode ? "is-active" : ""
                            }`}
                            onClick={() => setTheaterMode((t) => !t)}
                            title="Theater mode (t)"
                            aria-label="Theater mode"
                          >
                            <RectangleHorizontal size={21} strokeWidth={1.8} />
                          </button>

                          <button
                            type="button"
                            className="yt-icon-btn"
                            onClick={handleFullscreen}
                            title="Full screen (f)"
                            aria-label="Fullscreen"
                          >
                            <Maximize size={20} strokeWidth={1.8} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="watch-no-video">
                    Video stream URL not available
                  </div>
                )}
              </div>

              <h1 className="watch-title">{video.title}</h1>

              <div className="watch-meta-row">
                <div className="watch-channel-info">
                  <div className="watch-avatar">
                    {channelName.trim().charAt(0).toUpperCase() || "C"}
                  </div>
                  <div>
                    <div className="watch-channel-name">{channelName}</div>
                  </div>
                  <button
                    type="button"
                    className={`watch-sub-btn ${subscribed ? "active" : ""}`}
                    onClick={() => setSubscribed((s) => !s)}
                  >
                    {subscribed ? "Subscribed" : "Subscribe"}
                  </button>
                </div>

                <div className="watch-actions">
                  <div className="watch-like-group">
                    <button
                      type="button"
                      className={`watch-like-btn ${
                        reaction === "like" ? "active" : ""
                      }`}
                      onClick={handleLikeClick}
                    >
                      <ThumbsUp size={17} />
                      <span>{likeCount > 0 ? likeCount : "Like"}</span>
                    </button>

                    <span className="watch-like-divider" />

                    <button
                      type="button"
                      aria-label="Dislike"
                      className={`watch-dislike-btn ${
                        reaction === "dislike" ? "active" : ""
                      }`}
                      onClick={handleDislikeClick}
                    >
                      <ThumbsDown size={17} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="watch-action-btn"
                    onClick={handleShare}
                  >
                    <Share2 size={16} />
                    <span>Share</span>
                  </button>
                </div>
              </div>

              <div className="watch-description-box">
                <p className={showFullDesc ? "expanded" : "clamped"}>
                  {video.description || "No description provided."}
                </p>
                {video.description && video.description.length > 140 && (
                  <button
                    type="button"
                    className="watch-more-btn"
                    onClick={() => setShowFullDesc((prev) => !prev)}
                  >
                    {showFullDesc ? "Show less" : "Show more"}
                  </button>
                )}
              </div>

              {/* YouTube-Style Comments Section */}
              <div className="watch-comments-section">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "24px",
                    marginBottom: "16px",
                  }}
                >
                  <h3 style={{ margin: 0 }}>{comments.length} Comments</h3>

                  <button
                    type="button"
                    onClick={() =>
                      setSortBy((prev) =>
                        prev === "newest" ? "oldest" : "newest"
                      )
                    }
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      border: "none",
                      background: "transparent",
                      color: "#0f0f0f",
                      fontSize: "14px",
                      fontWeight: 500,
                      cursor: "pointer",
                      padding: "4px 6px",
                      borderRadius: "6px",
                    }}
                  >
                    <ListFilter size={18} />
                    <span>
                      Sort by ({sortBy === "newest" ? "Newest" : "Oldest"})
                    </span>
                  </button>
                </div>

                <form
                  onSubmit={handleAddComment}
                  className="watch-comment-form"
                  style={{ alignItems: "center" }}
                >
                  <div
                    className="watch-avatar"
                    style={{
                      width: "36px",
                      height: "36px",
                      fontSize: "14px",
                      backgroundColor: "#455a64",
                    }}
                  >
                    {userInitial}
                  </div>
                  <input
                    type="text"
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    disabled={submittingComment}
                  />
                  <button
                    type="submit"
                    disabled={submittingComment || !commentText.trim()}
                    style={{
                      opacity:
                        submittingComment || !commentText.trim() ? 0.6 : 1,
                    }}
                  >
                    {submittingComment ? "Posting..." : "Comment"}
                  </button>
                </form>

                {commentError && (
                  <p
                    style={{
                      color: "#d93025",
                      fontSize: "13px",
                      margin: "-10px 0 14px",
                    }}
                  >
                    {commentError}
                  </p>
                )}

                {loadingComments ? (
                  <p style={{ fontSize: "13.5px", color: "#606060" }}>
                    Loading comments...
                  </p>
                ) : (
                  <div className="watch-comment-list">
                    {displayedComments.map((c) => {
                      const initial =
                        String(c.author || "U")
                          .trim()
                          .charAt(0)
                          .toUpperCase() || "U";
                      return (
                        <div
                          key={c.id}
                          className="watch-comment-item"
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "12px",
                            backgroundColor: "transparent",
                            padding: "6px 0",
                          }}
                        >
                          <div
                            className="watch-avatar"
                            style={{
                              width: "36px",
                              height: "36px",
                              fontSize: "14px",
                              backgroundColor: "#37474f",
                            }}
                          >
                            {initial}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                marginBottom: "4px",
                                flexWrap: "wrap",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "13px",
                                  fontWeight: 600,
                                  color: "#0f0f0f",
                                }}
                              >
                                {c.handle}
                              </span>
                              <span
                                style={{
                                  fontSize: "12px",
                                  color: "#606060",
                                }}
                              >
                                {c.timeLabel}
                              </span>
                            </div>
                            <p
                              style={{
                                margin: 0,
                                fontSize: "14px",
                                lineHeight: 1.45,
                                color: "#0f0f0f",
                                wordBreak: "break-word",
                              }}
                            >
                              {c.text}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <aside className="watch-recommendations">
              <h3>Recommended videos</h3>
              {recommendations.length === 0 ? (
                <p className="watch-empty-rec">No other videos available.</p>
              ) : (
                <div className="watch-rec-list">
                  {recommendations.map((item) => {
                    const itemId = item._id || item.id;
                    return (
                      <div
                        key={itemId}
                        className="watch-rec-card"
                        onClick={() => navigate(`/watch/${itemId}`)}
                      >
                        <img
                          src={
                            item.thumbnail ||
                            item.thumbnailUrl ||
                            item.imageUrl ||
                            "/default-thumbnail.jpg"
                          }
                          alt={item.title}
                          className="watch-rec-thumb"
                        />
                        <div className="watch-rec-info">
                          <div className="watch-rec-title">{item.title}</div>
                          <div className="watch-rec-channel">
                            {item.channelName || "Creator"}
                          </div>
                          <div className="watch-rec-meta">
                            {item.views ?? 0} views
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        )}
      </div>

      <ChatBot videos={allVideos} />
    </div>
  );
}
