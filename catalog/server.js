const express = require("express");
const mongo = require("mongodb").MongoClient;

const app = express();

const url = `mongodb://${process.env.MONGODB_USERNAME}:${encodeURIComponent(process.env.MONGODB_PASSWORD)}@${process.env.MONGODB_HOST}:27017/${process.env.MONGODB_DATABASE}?authSource=admin`;

// Fetch the movie catalog from MongoDB, highest-rated first.
// The _id tiebreaker keeps the order deterministic across reloads and pods
// when movies share the same vote_average.
async function fetchCatalog(db) {
  return db
    .collection('catalog')
    .find()
    .sort({ vote_average: -1, _id: 1 })
    .toArray();
}

async function startWithRetry() {
  try {
    const client = await mongo.connect(url, { 
      connectTimeoutMS: 30000,
      socketTimeoutMS: 30000,
    });

    const db = client.db(process.env.MONGODB_DATABASE);

    app.get("/catalog/healthz", (req, res, next) => {
      res.sendStatus(200)
      return;
    });

    app.get("/catalog", async (req, res, next) => {
      console.log(`GET /catalog`)
      try {
        const results = await fetchCatalog(db);
        res.json(results);
      } catch (err) {
        console.log(`failed to query movies: ${err}`)
        res.json([]);
      }
    });

    app.listen(8080, () => {
      console.log("Server running on port 8080.");
    });
  } catch (err) {
    console.error(`Error connecting, retrying in 1 sec: ${err}`);
    setTimeout(startWithRetry, 1000);
  }
};

module.exports = { fetchCatalog };

// Only start the server when run directly, so tests can import fetchCatalog
// without opening a MongoDB connection.
if (require.main === module) {
  startWithRetry();
}