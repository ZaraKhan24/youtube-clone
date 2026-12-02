import React, { useRef } from "react";
import { ChevronRight } from "lucide-react";

const CATEGORIES = [
  "All",
  "Test",
  "Nature",
  "Mortgage",
  "Property",
  "Recently uploaded",
];

function CategoryBar({
  selectedCategory = "All",
  onSelectCategory = () => {},
}) {
  const listRef = useRef(null);

  const handleScrollNext = () => {
    if (listRef.current) {
      listRef.current.scrollBy({ left: 200, behavior: "smooth" });
    }
  };

  return (
    <div className="category-wrapper">
      <div className="category-list" ref={listRef}>
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className={`category-button ${
              selectedCategory === category ? "selected" : ""
            }`}
            onClick={() => onSelectCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="category-next"
        aria-label="Next categories"
        onClick={handleScrollNext}
      >
        <ChevronRight size={22} />
      </button>
    </div>
  );
}

export default CategoryBar;
