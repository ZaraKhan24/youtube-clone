import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function WatchPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [video, setVideo] = useState(null);
  const [allVideos, setAllVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [liked, setLiked] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState([]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setShowFullDesc(false);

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

        const found = videosArray.find((item) => item._id === id);
        if (found) {
          setVideo(found);
        } else {
          const singleRes = await fetch(`${API_BASE}/api/videos/${id}`);
          if (!singleRes.ok) throw new Error("Video not found");
          const singleData = await singleRes.json();
          setVideo(singleData.video || singleData);
        }
      } catch (err) {
        setError(err.message || "Unable to load video");
      } finally {
        setLoading(false);
      }
    }

    if (id) loadWatchData();
  }, [id]);

  const recommendations = allVideos.filter((item) => item._id !== id);
  const videoSrc = video?.videoUrl || video?.url || video?.fileUrl || "";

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

  if (loading) {
    return <div className="watch-status">Loading video...</div>;
  }

  if (error || !video) {
    return (
      <div className="watch-status">
        <p>{error || "Video not found"}</p>
        <button onClick={() => navigate("/")}>Back to Home</button>
      </div>
    );
  }

  return (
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
            <div className="watch-no-video">Video stream URL not available</div>
          )}
        </div>

        <h1 className="watch-title">{video.title}</h1>

        <div className="watch-meta-row">
          <div className="watch-channel-info">
            <div className="watch-avatar">
              {(video.channelName || "C")[0].toUpperCase()}
            </div>
            <div>
              <div className="watch-channel-name">
                {video.channelName || "Creator"}
              </div>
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
            <button
              type="button"
              className={`watch-action-btn ${liked ? "active" : ""}`}
              onClick={() => setLiked((l) => !l)}
            >
              {liked ? "Liked" : "Like"}
            </button>
            <button
              type="button"
              className="watch-action-btn"
              onClick={() => navigator.clipboard?.writeText(window.location.href)}
            >
              Share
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
          <form onSubmit={handleAddComment} className="watch-comment-form">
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
            {recommendations.map((item) => (
              <div
                key={item._id}
                className="watch-rec-card"
                onClick={() => navigate(`/watch/${item._id}`)}
              >
                <img
                  src={item.thumbnailUrl || item.thumbnail || item.imageUrl || ""}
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
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
