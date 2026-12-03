import React from "react";

export function VideoGridSkeleton({ count = 6 }) {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-video-card" aria-hidden="true">
          <div className="skeleton-box skeleton-thumb" />
          <div className="skeleton-meta-row">
            <div className="skeleton-box skeleton-avatar" />
            <div className="skeleton-lines">
              <div className="skeleton-box skeleton-line-lg" />
              <div className="skeleton-box skeleton-line-sm" />
              <div className="skeleton-box skeleton-line-xs" />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

export function SearchResultsSkeleton({ count = 5 }) {
  return (
    <div className="search-results-list" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-search-row">
          <div className="skeleton-box skeleton-search-thumb" />
          <div className="skeleton-search-details">
            <div className="skeleton-box skeleton-search-title" />
            <div className="skeleton-box skeleton-search-meta" />
            <div className="skeleton-search-channel">
              <div className="skeleton-box skeleton-search-avatar" />
              <div className="skeleton-box skeleton-search-channel-name" />
            </div>
            <div className="skeleton-box skeleton-search-desc" />
            <div className="skeleton-box skeleton-search-desc short" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function WatchPageSkeleton() {
  return (
    <div className="watch-page" aria-hidden="true">
      <div className="watch-main">
        <div className="skeleton-box skeleton-watch-player" />
        <div className="skeleton-box skeleton-watch-title" />
        <div className="skeleton-watch-channel-row">
          <div className="skeleton-box skeleton-avatar" />
          <div
            className="skeleton-box skeleton-line-sm"
            style={{ width: "140px" }}
          />
          <div className="skeleton-box skeleton-pill" />
        </div>
        <div className="skeleton-box skeleton-watch-desc" />
      </div>

      <aside className="watch-recommendations">
        <div
          className="skeleton-box skeleton-line-sm"
          style={{ width: "160px", marginBottom: "14px" }}
        />
        <div className="watch-rec-list">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="skeleton-rec-row">
              <div className="skeleton-box skeleton-rec-thumb" />
              <div className="skeleton-lines">
                <div className="skeleton-box skeleton-line-lg" />
                <div className="skeleton-box skeleton-line-xs" />
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
