import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";

// Import components
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import CategoryBar from "./components/CategoryBar";
import VideoCard from "./components/VideoCard";
import UploadModal from "./components/UploadModal";
import VideoPlayerModal from "./components/VideoPlayerModal";
import ChatBot from "./components/ChatBot";
import { VideoGridSkeleton } from "./components/Skeletons";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

async function parseResponseSafe(res) {
  const text = await res.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { message: text || `Request failed (${res.status})` };
  }
}

function HomePage() {
  const navigate = useNavigate();

  // Sidebar is open on desktop and closed on mobile by default
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 768 : true
  );

  const [videos, setVideos] = useState([]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);

  // Toggle sidebar
  const handleMenuClick = () => {
    setIsSidebarOpen((prevState) => !prevState);
  };

  // Close sidebar
  const handleSidebarClose = () => {
    setIsSidebarOpen(false);
  };

  // Select a video and navigate to its watch page
  const handleSelectVideo = (video) => {
    const videoId = video?._id || video?.id;

    if (videoId) {
      navigate(`/watch/${videoId}`);
    } else {
      setSelectedVideo(video);
    }
  };

  // Fetch live videos from MongoDB backend
  const fetchVideos = useCallback(async () => {
    try {
      setLoadingVideos(true);
      setFetchError("");

      const res = await fetch(`${API_URL}/api/videos`);
      const data = await parseResponseSafe(res);

      if (!res.ok) {
        throw new Error(data.message || "Failed to load videos");
      }

      setVideos(Array.isArray(data) ? data : []);
    } catch (err) {
      setFetchError(err.message || "Could not connect to backend");
    } finally {
      setLoadingVideos(false);
    }
  }, []);

  // Load videos when the homepage mounts
  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  // Upload video to backend (Cloudinary + MongoDB)
  const handleVideoUpload = async ({
    title,
    description,
    videoFile,
  }) => {
    const formData = new FormData();

    formData.append("video", videoFile);
    formData.append("title", title);
    formData.append("description", description);

    const token = localStorage.getItem("token");

    const headers = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    const res = await fetch(`${API_URL}/api/videos`, {
      method: "POST",
      headers,
      body: formData,
    });

    const data = await parseResponseSafe(res);

    if (!res.ok) {
      throw new Error(data.message || "Upload failed");
    }

    if (data.video) {
      setVideos((prev) => [data.video, ...prev]);
    } else {
      await fetchVideos();
    }
  };

  // Delete video from backend (MongoDB + Cloudinary)
  const handleDeleteVideo = async (videoId) => {
    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please sign in first to delete your video");
    }

    const res = await fetch(`${API_URL}/api/videos/${videoId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await parseResponseSafe(res);

    if (!res.ok) {
      throw new Error(data.message || "Failed to delete video");
    }

    // Update the homepage after successful deletion
    setVideos((prev) =>
      prev.filter((item) => (item._id || item.id) !== videoId)
    );

    // Close the selected video if it was deleted
    if (
      selectedVideo &&
      (selectedVideo._id || selectedVideo.id) === videoId
    ) {
      setSelectedVideo(null);
    }
  };

  // Filter videos by title while searching
  const trimmedQuery = searchQuery.trim().toLowerCase();

  const visibleVideos = trimmedQuery
    ? videos.filter((vid) =>
        (vid.title || "").toLowerCase().includes(trimmedQuery)
      )
    : videos;

  return (
    <div className="homepage">
      {/* Top Navigation Bar */}
      <Navbar
        onMenuClick={handleMenuClick}
        onOpenUploadModal={() => setIsUploadOpen(true)}
        allVideos={videos}
        onSearchQueryChange={setSearchQuery}
        onSelectSuggestion={handleSelectVideo}
      />

      <div className="homepage-body">
        {/* Sidebar */}
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={handleSidebarClose}
        />

        {/* Main Homepage Content */}
        <main className="main-content">
          {/* Video Categories */}
          <CategoryBar />

          {/* Live Video Cards from MongoDB */}
          <section className="videos-grid">
            {loadingVideos ? (
              <p style={{ padding: "20px" }}>
                Loading videos...
              </p>
            ) : fetchError ? (
              <p style={{ padding: "20px", color: "#d93025" }}>
                {fetchError}
              </p>
            ) : videos.length === 0 ? (
              <p style={{ padding: "20px" }}>
                No videos yet. Click{" "}
                <strong>Create → Upload video</strong> to upload the first
                video!
              </p>
            ) : visibleVideos.length === 0 ? (
              <p style={{ padding: "20px" }}>
                No videos found for &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              visibleVideos.map((video, index) => (
                <VideoCard
                  key={video._id || video.id || index}
                  video={video}
                  onSelectVideo={handleSelectVideo}
                  onDeleteVideo={handleDeleteVideo}
                  onHideVideo={(vidId) =>
                    setVideos((prev) =>
                      prev.filter(
                        (item) => (item._id || item.id) !== vidId
                      )
                    )
                  }
                />
              ))
            )}
          </section>
        </main>
      </div>

      {/* Upload Video Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onVideoUploaded={handleVideoUpload}
      />

      {/* Fallback Video Playback Modal */}
      <VideoPlayerModal
        video={selectedVideo}
        onClose={() => setSelectedVideo(null)}
      />

      {/* AI Chatbot Widget */}
      <ChatBot />
    </div>
  );
}

export default HomePage;
