const test = require("node:test");
const assert = require("node:assert/strict");

const { fetchCatalog } = require("./server");

// A minimal in-memory stand-in for the MongoDB driver's
// db.collection(name).find().sort(spec).toArray() chain. It faithfully applies
// whatever sort spec the code under test passes, so the assertions verify the
// ordering behavior of server.js -- not the behavior of this double.
function fakeDb(docs) {
  return {
    collection() {
      return {
        find() {
          let data = docs.map((doc) => ({ ...doc }));
          const cursor = {
            sort(spec) {
              const keys = Object.entries(spec);
              data.sort((a, b) => {
                for (const [key, direction] of keys) {
                  if (a[key] < b[key]) return -1 * direction;
                  if (a[key] > b[key]) return 1 * direction;
                }
                return 0;
              });
              return cursor;
            },
            async toArray() {
              return data;
            },
          };
          return cursor;
        },
      };
    },
  };
}

// Deliberately unordered so a missing/incorrect sort is caught.
const unordered = [
  { _id: 1, original_title: "Moby Dock", vote_average: 5.8 },
  { _id: 5, original_title: "Cloud Atlas", vote_average: 7.9 },
  { _id: 3, original_title: "Crash Loop Backoff", vote_average: 4.2 },
  { _id: 4, original_title: "Kube", vote_average: 7.8 },
];

test("fetchCatalog returns movies sorted by vote_average descending", async () => {
  const results = await fetchCatalog(fakeDb(unordered));

  assert.deepEqual(
    results.map((m) => m.vote_average),
    [7.9, 7.8, 5.8, 4.2],
  );
});

test("fetchCatalog puts the highest-rated movie first", async () => {
  const results = await fetchCatalog(fakeDb(unordered));

  assert.equal(results[0].original_title, "Cloud Atlas");
});

test("fetchCatalog breaks ties deterministically by _id for stable ordering", async () => {
  const tied = [
    { _id: 7, original_title: "Zeta", vote_average: 6.0 },
    { _id: 2, original_title: "Alpha", vote_average: 6.0 },
    { _id: 5, original_title: "Mu", vote_average: 6.0 },
  ];

  const results = await fetchCatalog(fakeDb(tied));

  assert.deepEqual(
    results.map((m) => m._id),
    [2, 5, 7],
  );
});
