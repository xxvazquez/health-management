// Serves the static export in `out/` the way GitHub Pages does: `/day/`
// resolves to `day/index.html`, `/day` redirects to `/day/`, and anything
// missing gets `404.html` with a 404 status. A browser may reuse a file for ten
// minutes.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = join(import.meta.dirname, "..", "out");
const port = Number(process.env.PORT ?? 4391);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function isDir(path) {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  const path = normalize(join(root, decodeURIComponent(pathname)));
  if (!path.startsWith(root)) {
    res.writeHead(400).end();
    return;
  }

  let file = path;
  if (await isDir(path)) {
    if (!pathname.endsWith("/")) {
      res.writeHead(301, { Location: `${pathname}/` }).end();
      return;
    }
    file = join(path, "index.html");
  }

  if (await isFile(file)) {
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "max-age=600" });
    res.end(await readFile(file));
    return;
  }

  res.writeHead(404, { "Content-Type": TYPES[".html"] });
  res.end(await readFile(join(root, "404.html")));
}).listen(port, "127.0.0.1");
