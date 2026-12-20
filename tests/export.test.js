// Run with: node --test tests/*.test.js
// Loads the script out of tautulli-html.html, so the page itself is what is tested.
process.env.TZ = "Europe/Copenhagen";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const htmlFile = process.env.HTML_FILE || path.join(__dirname, "..", "tautulli-html.html");
const html = fs.readFileSync(htmlFile, "utf8");
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];

const sandbox = { URLSearchParams, Blob, URL, console };
sandbox.document = { getElementById: () => ({}) };
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

const { fmt, buildExport } = sandbox;

// Seconds since epoch for a wall-clock time in Copenhagen.
const at = (iso) => Math.floor(new Date(iso).getTime() / 1000);
const film = (title, year, iso, watched = 1) => ({
  title,
  year,
  date: at(iso),
  watched_status: watched,
});
const lines = (csv) => csv.split("\n");

test("a film watched just after midnight keeps its local date", () => {
  assert.equal(fmt(at("2026-12-19T00:30:00+01:00")), "2026-12-19");
  assert.equal(fmt(at("2026-07-19T00:30:00+02:00")), "2026-07-19");
  assert.equal(fmt(at("2026-12-19T23:45:00+01:00")), "2026-12-19");
});

test("fmt returns an empty string without a timestamp", () => {
  assert.equal(fmt(0), "");
  assert.equal(fmt(undefined), "");
});

test("unfinished films are left out and counted", () => {
  const out = buildExport(
    [
      film("Finished", 2020, "2026-01-10T20:00:00+01:00", 1),
      film("Quarter", 2021, "2026-01-11T20:00:00+01:00", 0.25),
      film("Half", 2022, "2026-01-12T20:00:00+01:00", 0.5),
      film("Almost", 2023, "2026-01-13T20:00:00+01:00", 0.75),
      film("Zero", 2024, "2026-01-14T20:00:00+01:00", 0),
    ],
    false
  );
  assert.deepEqual(lines(out.csv), ["Title,Year,WatchedDate", '"Finished",2020,2026-01-10']);
  assert.equal(out.count, 1);
  assert.equal(out.skippedUnfinished, 4);
});

test("watched_status arrives as a string from some Tautulli versions", () => {
  const out = buildExport([film("Text", 2020, "2026-01-10T20:00:00+01:00", "1")], false);
  assert.equal(out.count, 1);
});

test("only unfinished plays gives an empty export", () => {
  const out = buildExport([film("Quarter", 2021, "2026-01-11T20:00:00+01:00", 0.25)], false);
  assert.equal(out.count, 0);
  assert.equal(out.skippedUnfinished, 1);
});

test("removing re-watches keeps the first watch, although Tautulli lists newest first", () => {
  const newestFirst = [
    film("Heat", 1995, "2026-06-01T20:00:00+02:00"),
    film("Heat", 1995, "2025-03-01T20:00:00+01:00"),
    film("Heat", 1995, "2024-01-01T20:00:00+01:00"),
  ];
  const out = buildExport(newestFirst, true);
  assert.deepEqual(lines(out.csv), ["Title,Year,WatchedDate", '"Heat",1995,2024-01-01']);
  assert.equal(out.duplicates, 2);
});

test("re-watches stay when the option is off", () => {
  const out = buildExport(
    [film("Heat", 1995, "2026-06-01T20:00:00+02:00"), film("Heat", 1995, "2025-03-01T20:00:00+01:00")],
    false
  );
  assert.deepEqual(lines(out.csv), [
    "Title,Year,WatchedDate",
    '"Heat",1995,2025-03-01',
    '"Heat",1995,2026-06-01',
  ]);
});

test("the same film on the same day is only listed once", () => {
  const out = buildExport(
    [film("Heat", 1995, "2026-06-01T21:00:00+02:00"), film("Heat", 1995, "2026-06-01T18:00:00+02:00")],
    false
  );
  assert.equal(out.count, 1);
  assert.equal(out.duplicates, 1);
});

test("films with the same title but another year are different films", () => {
  const out = buildExport(
    [film("Dune", 1984, "2026-06-01T20:00:00+02:00"), film("Dune", 2021, "2026-06-02T20:00:00+02:00")],
    true
  );
  assert.equal(out.count, 2);
});

test("quotes in titles are escaped and a missing year stays empty", () => {
  const out = buildExport([film('Say "Hi", Please', undefined, "2026-06-01T20:00:00+02:00")], false);
  assert.equal(lines(out.csv)[1], '"Say ""Hi"", Please",,2026-06-01');
});

test("falls back to the stopped time when date is missing", () => {
  const row = { title: "Old", year: 2000, stopped: at("2026-02-03T20:00:00+01:00"), watched_status: 1 };
  assert.equal(lines(buildExport([row], false).csv)[1], '"Old",2000,2026-02-03');
});

test("a film watched in two sittings is exported once, on the day it was finished", () => {
  // Tautulli lists the newest row first. The first sitting stopped halfway.
  const out = buildExport(
    [
      film("Heat", 1995, "2026-06-02T21:00:00+02:00", 1),
      film("Heat", 1995, "2026-06-01T20:00:00+02:00", 0.5),
    ],
    false
  );
  assert.deepEqual(lines(out.csv), ["Title,Year,WatchedDate", '"Heat",1995,2026-06-02']);
  assert.equal(out.skippedUnfinished, 1);
});
