import { useEffect, useRef, useState } from "react";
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

  // Social & UI state
  const [reaction, setReaction] = useState("none"); // "none" | "like" | "dislike"
  const [likeCount, setLikeCount] = useState(0);
  const [subscribed, setSubscribed] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState([]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setShowFullDesc(false);
    setReaction("none");
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);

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
      } catch (err) {
        setError(err.message || "Unable to load video");
      } finally {
        setLoading(false);
      }
    }

    if (id) loadWatchData();
  }, [id]);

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

  const handleAddComment = (e) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setComments((prev) => [
      { id: Date.now(), author: "You", text: trimmed },
      ...prev,
    ]);
    setCommentText("");
  };

  const recommendations = allVideos.filter(
    (item) => String(item._id || item.id) !== String(id)
  );
  const videoSrc = video?.videoUrl || video?.url || video?.fileUrl || "";
  const channelName = video?.channelName || "Creator";
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="homepage">
      <Navbar
        onMenuClick={() => setIsSidebarOpen((prev) => !prev)}
        onOpenUploadModal={() => navigate("/")}
        allVideos={allVideos}
        onSearchQueryChange={(q) => {
          if (q.trim()) navigate("/");
        }}
        onSelectSuggestion={(selected) => {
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
          <div className="watch-status">Loading video...</div>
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

                    {/* Clean YouTube-Style Control Bar */}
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
                        {/* Left: Play/Pause + Volume + Time */}
                        <div className="yt-controls-left">
                          <button
                            type="button"
                            className="yt-icon-btn"
                            onClick={togglePlay}
                            aria-label={isPlaying ? "Pause" : "Play"}
                            title={isPlaying ? "Pause (k)" : "Play (k)"}
                          >
                            {isPlaying ? (
                              <Pause size={21} fill="currentColor" strokeWidth={1.8} />
                            ) : (
                              <Play size={21} fill="currentColor" strokeWidth={1.8} />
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

                        {/* Right: Autoplay Switch + CC + Settings + Theater + Fullscreen */}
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
                                  <Play size={9} fill="#0f0f0f" color="#0f0f0f" />
                                ) : (
                                  <Pause size={9} fill="#0f0f0f" color="#0f0f0f" />
                                )}
                              </span>
                            </span>
                          </button>

                          <button
                            type="button"
                            className={`yt-icon-btn ${ccEnabled ? "is-active" : ""}`}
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
                              <span className="yt-speed-badge">{playbackRate}x</span>
                            )}
                          </button>

                          <button
                            type="button"
                            className={`yt-icon-btn ${theaterMode ? "is-active" : ""}`}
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

              <div className="watch-comments-section">
                <h3>{comments.length} Comments</h3>
                <form
                  onSubmit={handleAddComment}
                  className="watch-comment-form"
                >
                  <input
                    type="text"
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button type="submit">Comment</button>
                </form>

                <div className="watch-comment-list">
                  {comments.map((c) => (
                    <div key={c.id} className="watch-comment-item">
                      <strong>{c.author}</strong>
                      <p>{c.text}</p>
                    </div>
                  ))}
                </div>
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

      <ChatBot />
    </div>
  );
}
