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

function getInitialSidebarState() {
  if (typeof window === "undefined") return true;
  return window.innerWidth > 768;
}

function HomePage() {
  const navigate = useNavigate();

  const [isSidebarOpen, setIsSidebarOpen] = useState(getInitialSidebarState);
  const [videos, setVideos] = useState([]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 768) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleMenuClick = () => {
    setIsSidebarOpen((prevState) => !prevState);
  };

  const handleSidebarClose = () => {
    setIsSidebarOpen(false);
  };

  const handleSelectVideo = (video) => {
    const videoId = video?._id || video?.id;
    if (videoId) {
      navigate(`/watch/${videoId}`);
    } else {
      setSelectedVideo(video);
    }
  };

  const handleSearchChange = (q) => {
    setSearchQuery(q);
  };

  const handleSelectSuggestion = (selected) => {
    const term =
      typeof selected === "string"
        ? selected
        : selected?.title || searchQuery;
    const trimmed = (term || "").trim();
    if (trimmed) {
      navigate(`/results?search_query=${encodeURIComponent(trimmed)}`);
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

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  // Upload video to backend (Cloudinary + MongoDB)
  const handleVideoUpload = async ({ title, description, videoFile }) => {
    const formData = new FormData();
    formData.append("video", videoFile);
    formData.append("title", title);
    formData.append("description", description);

    const token = localStorage.getItem("token");
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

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

  // Delete video from backend (MongoDB + Cloudinary) and update UI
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

    setVideos((prev) =>
      prev.filter((item) => (item._id || item.id) !== videoId)
    );
    if (selectedVideo && (selectedVideo._id || selectedVideo.id) === videoId) {
      setSelectedVideo(null);
    }
  };

  // Filter by selected category + search query
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visibleVideos = videos
    .filter((vid) => {
      // 1. Category Filter
      if (
        selectedCategory !== "All" &&
        selectedCategory !== "Recently uploaded"
      ) {
        const target = selectedCategory.trim().toLowerCase();
        const vidCategory = String(vid.category || "")
          .trim()
          .toLowerCase();
        const title = String(vid.title || "").toLowerCase();
        const description = String(vid.description || "").toLowerCase();

        const matchesCategory =
          vidCategory === target ||
          title.includes(target) ||
          description.includes(target);

        if (!matchesCategory) return false;
      }

      // 2. Search Input Filter
      if (trimmedQuery) {
        return (vid.title || "").toLowerCase().includes(trimmedQuery);
      }

      return true;
    })
    .sort((a, b) => {
      if (selectedCategory === "Recently uploaded") {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      return 0;
    });

  return (
    <div className="homepage">
      {/* Top Navigation Bar */}
      <Navbar
        onMenuClick={handleMenuClick}
        onOpenUploadModal={() => setIsUploadOpen(true)}
        allVideos={videos}
        onSearchQueryChange={handleSearchChange}
        onSelectSuggestion={handleSelectSuggestion}
      />

      <div className="homepage-body">
        {/* Sidebar */}
        <Sidebar isOpen={isSidebarOpen} onClose={handleSidebarClose} />

        {/* Main Homepage Content */}
        <main className="main-content">
          {/* Video Categories */}
          <CategoryBar
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />

          {/* Live Video Cards from MongoDB */}
          <section className="videos-grid">
            {loadingVideos ? (
              <VideoGridSkeleton count={6} />
            ) : fetchError ? (
              <p style={{ padding: "20px", color: "#d93025" }}>{fetchError}</p>
            ) : videos.length === 0 ? (
              <p style={{ padding: "20px" }}>
                No videos yet. Click <strong>Create → Upload video</strong> to
                upload the first video!
              </p>
            ) : visibleVideos.length === 0 ? (
              <p style={{ padding: "20px" }}>
                No videos found
                {selectedCategory !== "All" ? ` in "${selectedCategory}"` : ""}
                {searchQuery ? ` for "${searchQuery}"` : ""}.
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
                      prev.filter((item) => (item._id || item.id) !== vidId)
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
