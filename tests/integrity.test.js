import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(".");

function walkJs(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkJs(full));
    else if (entry.name.endsWith(".js")) results.push(full);
  }
  return results;
}

test("all ES module relative imports in src/ resolve to existing files", () => {
  const files = walkJs(path.join(root, "src"));
  const missing = [];
  const importRegex = /(?:from|import)\s+["'](\.[^"']+)["']/g;

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const target = path.resolve(path.dirname(file), match[1]);
      if (!fs.existsSync(target)) {
        missing.push(`${path.relative(root, file)} -> ${match[1]}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("all public/*.html entry pages exist and reference valid app.css and app.js", () => {
  const expected = [
    "index.html",
    "auth.html",
    "tenant-dashboard.html",
    "landlord-dashboard.html",
    "service-provider-dashboard.html",
    "find-house.html",
    "search-results.html",
    "services.html",
    "saved.html",
    "support.html",
    "admin-dashboard.html",
    "profile.html"
  ];
  for (const file of expected) {
    const full = path.join(root, "public", file);
    assert.ok(fs.existsSync(full), `Missing ${file}`);
    const html = fs.readFileSync(full, "utf8");
    assert.ok(html.includes('../src/styles/app.css'), `${file} missing app.css`);
    assert.ok(html.includes('../src/app/app.js'), `${file} missing app.js`);
  }
});

test("src/styles/app.css references only a single background image (no duplicate asset downloads)", () => {
  const css = fs.readFileSync(path.join(root, "src", "styles", "app.css"), "utf8");
  const matches = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => m[1]);
  assert.equal(new Set(matches).size, 1);
  assert.equal(matches[0], "../../assets/images/welcome.jpg");
});
