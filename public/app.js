```javascript
let selectedPlace = null;
let collectedReviews = [];
let totalPagesFetched = 0;

const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");
const searchMessage = document.getElementById("searchMessage");
const searchResults = document.getElementById("searchResults");

const workspace = document.getElementById("workspace");
const placeName = document.getElementById("placeName");
const placeAddress = document.getElementById("placeAddress");

const collectButton = document.getElementById("collectButton");
const collectionMessage = document.getElementById("collectionMessage");

const reviewCount = document.getElementById("reviewCount");
const averageRating = document.getElementById("averageRating");
const pageCount = document.getElementById("pageCount");

const reviewsList = document.getElementById("reviewsList");
const jsonButton = document.getElementById("jsonButton");
const csvButton = document.getElementById("csvButton");


// SEARCH FOR PLACES
async function searchPlaces() {
  const query = searchInput.value.trim();

  if (!query) {
    searchMessage.textContent = "Please enter a place to search.";
    return;
  }

  searchButton.disabled = true;
  searchMessage.textContent = "Searching for locations...";
  searchResults.innerHTML = "";

  try {
    const response = await fetch(
      `/api/search?q=${encodeURIComponent(query)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Search failed.");
    }

    const places = data.locations || [];

    if (places.length === 0) {
      searchMessage.textContent = "No locations found.";
      return;
    }

    searchMessage.textContent = `Found ${places.length} locations.`;

    places.forEach(place => {
      const item = document.createElement("div");
      item.className = "result-item";

      const info = document.createElement("div");

      const heading = document.createElement("h3");
      heading.textContent = place.name || "Unnamed location";

      const address = document.createElement("p");
      address.textContent = place.address || "Address unavailable";

      info.appendChild(heading);
      info.appendChild(address);

      const selectButton = document.createElement("button");
      selectButton.textContent = "SELECT ↗";

      selectButton.addEventListener("click", () => {
        selectPlace(place);
      });

      item.appendChild(info);
      item.appendChild(selectButton);

      searchResults.appendChild(item);
    });

  } catch (error) {
    searchMessage.textContent = error.message;
  } finally {
    searchButton.disabled = false;
  }
}


// SELECT A LOCATION
function selectPlace(place) {
  selectedPlace = place;
  collectedReviews = [];
  totalPagesFetched = 0;

  placeName.textContent = place.name || "Selected location";
  placeAddress.textContent = place.address || "";

  workspace.classList.remove("hidden");

  reviewCount.textContent = "0";
  averageRating.textContent = "—";
  pageCount.textContent = "0";

  reviewsList.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">⌁</div>
      <h3>No reviews loaded</h3>
      <p>Click collect reviews to get started.</p>
    </div>
  `;

  collectionMessage.textContent = "";

  jsonButton.disabled = true;
  csvButton.disabled = true;

  workspace.scrollIntoView({ behavior: "smooth" });
}


// COLLECT REVIEWS
async function collectReviews() {
  if (!selectedPlace) {
    collectionMessage.textContent = "Please select a location first.";
    return;
  }

  collectButton.disabled = true;
  collectButton.textContent = "COLLECTING...";

  collectionMessage.textContent = "Connecting to Tripadvisor...";

  collectedReviews = [];
  totalPagesFetched = 0;

  reviewsList.innerHTML = "";

  try {
    const response = await fetch(
      `/api/reviews/${encodeURIComponent(selectedPlace.id)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not collect reviews.");
    }

    collectedReviews = data.reviews || [];
    totalPagesFetched = data.pagesFetched || 0;

    updateStatistics();
    displayReviews();

    collectionMessage.textContent =
      `Collection complete. ${collectedReviews.length} reviews retrieved.`;

    jsonButton.disabled = collectedReviews.length === 0;
    csvButton.disabled = collectedReviews.length === 0;

  } catch (error) {
    collectionMessage.textContent = error.message;
  } finally {
    collectButton.disabled = false;
    collectButton.textContent = "COLLECT REVIEWS ↗";
  }
}


// UPDATE STATISTICS
function updateStatistics() {
  reviewCount.textContent = collectedReviews.length;
  pageCount.textContent = totalPagesFetched;

  const ratings = collectedReviews
    .map(review => Number(review.rating))
    .filter(rating => Number.isFinite(rating) && rating > 0);

  if (ratings.length > 0) {
    const average =
      ratings.reduce((sum, rating) => sum + rating, 0) /
      ratings.length;

    averageRating.textContent = average.toFixed(1) + "/5";
  } else {
    averageRating.textContent = "—";
  }
}


// DISPLAY REVIEWS
function displayReviews() {
  reviewsList.innerHTML = "";

  if (collectedReviews.length === 0) {
    reviewsList.innerHTML = `
      <div class="empty-state">
        <h3>No reviews available</h3>
        <p>The API returned no reviews for this location.</p>
      </div>
    `;
    return;
  }

  collectedReviews.forEach(review => {
    const card = document.createElement("article");
    card.className = "review-card";

    const title = document.createElement("h3");
    title.textContent = review.title || "Untitled review";

    const body = document.createElement("p");
    body.textContent = review.text || "No review text available.";

    const meta = document.createElement("div");
    meta.className = "review-meta";

    const rating = document.createElement("span");
    rating.textContent = `RATING: ${review.rating ?? "N/A"}/5`;

    const date = document.createElement("span");
    date.textContent = `DATE: ${review.published || "Unknown"}`;

    const author = document.createElement("span");
    author.textContent = `AUTHOR: ${review.author || "Anonymous"}`;

    meta.appendChild(rating);
    meta.appendChild(date);
    meta.appendChild(author);

    card.appendChild(title);
    card.appendChild(body);
    card.appendChild(meta);

    reviewsList.appendChild(card);
  });
}


// DOWNLOAD JSON
function downloadJSON() {
  if (!collectedReviews.length) return;

  const data = {
    location: selectedPlace.name,
    collectedAt: new Date().toISOString(),
    totalReviews: collectedReviews.length,
    reviews: collectedReviews
  };

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  downloadFile(blob, "tripadvisor-reviews.json");
}


// DOWNLOAD CSV
function downloadCSV() {
  if (!collectedReviews.length) return;

  const columns = ["title", "text", "rating", "published", "author"];

  const rows = [
    columns.join(","),
    ...collectedReviews.map(review =>
      columns.map(column => {
        const value = String(review[column] ?? "")
          .replace(/"/g, '""');

        return `"${value}"`;
      }).join(",")
    )
  ];

  const blob = new Blob(
    [rows.join("\n")],
    { type: "text/csv;charset=utf-8;" }
  );

  downloadFile(blob, "tripadvisor-reviews.csv");
}


// CREATE DOWNLOAD
function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}


// BUTTON EVENTS
searchButton.addEventListener("click", searchPlaces);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchPlaces();
  }
});

collectButton.addEventListener("click", collectReviews);

jsonButton.addEventListener("click", downloadJSON);
csvButton.addEventListener("click", downloadCSV);
```
