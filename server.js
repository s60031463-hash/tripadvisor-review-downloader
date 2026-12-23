```javascript
require("dotenv").config();

const express = require("express");
const https = require("https");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

const API_KEY = process.env.TRIPADVISOR_API_KEY;
const API_BASE = "https://api.content.tripadvisor.com/api/v1";


// MAKE TRIPADVISOR API REQUEST
function tripadvisorRequest(path) {
  return new Promise((resolve, reject) => {
    if (!API_KEY) {
      return reject(new Error("Tripadvisor API key is missing."));
    }

    const url = new URL(API_BASE + path);
    url.searchParams.set("key", API_KEY);

    https.get(url, response => {
      let body = "";

      response.on("data", chunk => {
        body += chunk;
      });

      response.on("end", () => {
        let data;

        try {
          data = JSON.parse(body);
        } catch {
          return reject(new Error("Invalid response from Tripadvisor."));
        }

        if (response.statusCode < 200 || response.statusCode >= 300) {
          return reject(
            new Error(data.message || `Tripadvisor returned status ${response.statusCode}.`)
          );
        }

        resolve(data);
      });

    }).on("error", reject);
  });
}


// SEARCH LOCATIONS
app.get("/api/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.status(400).json({
        error: "Please enter a search term."
      });
    }

    const data = await tripadvisorRequest(
      `/location/search?searchQuery=${encodeURIComponent(query)}&category=restaurants,hotels,attractions&language=en`
    );

    const locations = (data.data || []).map(location => ({
      id: location.location_id,
      name: location.name,
      address: location.address_obj
        ? [
            location.address_obj.address_string,
            location.address_obj.city,
            location.address_obj.country
          ].filter(Boolean).join(", ")
        : "Address unavailable"
    }));

    res.json({ locations });

  } catch (error) {
    console.error("Search error:", error.message);

    res.status(502).json({
      error: error.message
    });
  }
});


// COLLECT REVIEWS
app.get("/api/reviews/:id", async (req, res) => {
  try {
    const locationId = req.params.id;

    if (!/^\d+$/.test(locationId)) {
      return res.status(400).json({
        error: "Invalid location ID."
      });
    }

    const reviews = [];
    let pagesFetched = 0;
    let page = 0;
    const maxPages = 50;

    while (page < maxPages) {
      const data = await tripadvisorRequest(
        `/location/${locationId}/reviews?language=en&limit=5&offset=${page * 5}`
      );

      const currentReviews = data.data || [];

      if (currentReviews.length === 0) {
        break;
      }

      currentReviews.forEach(review => {
        reviews.push({
          title: review.title || "",
          text: review.text || "",
          rating: review.rating || null,
          published: review.published_date || "",
          author: review.user
            ? review.user.username || ""
            : ""
        });
      });

      pagesFetched++;
      page++;

      if (currentReviews.length < 5) {
        break;
      }
    }

    res.json({
      reviews,
      pagesFetched,
      totalReviews: reviews.length
    });

  } catch (error) {
    console.error("Review error:", error.message);

    res.status(502).json({
      error: error.message
    });
  }
});


// HOME PAGE
app.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});


// START SERVER
app.listen(PORT, () => {
  console.log(`Review Intelligence running on port ${PORT}`);
});
```
