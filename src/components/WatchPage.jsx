import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ThumbsUp, ThumbsDown, Share2 } from "lucide-react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import ChatBot from "./ChatBot";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export default function WatchPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [video, setVideo] = useState(null);
  const [allVideos, setAllVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // "none" | "like" | "dislike"
  const [reaction, setReaction] = useState("none");
  const [likeCount, setLikeCount] = useState(0);
  const [subscribed, setSubscribed] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState([]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setShowFullDesc(false);
    setReaction("none");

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
          <div className="watch-page">
            <div className="watch-main">
              <div className="watch-player-box">
                {videoSrc ? (
                  <video
                    src={videoSrc}
                    controls
                    autoPlay
                    className="watch-video-element"
                  />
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
                  {/* Combined Like / Dislike Pill (YouTube style) */}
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
