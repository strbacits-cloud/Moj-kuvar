const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 8000;
const HOST = "127.0.0.1";
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "data", "kuvar.json");
const MEDIA_DIR = path.join(ROOT, "media");
const MAX_BODY = 2 * 1024 * 1024 * 1024;

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".pdf": "application/pdf"
};

fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
fs.mkdirSync(MEDIA_DIR, { recursive: true });

function sendJson(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;

        req.on("data", chunk => {
            size += chunk.length;
            if (size > MAX_BODY) {
                reject(new Error("Fajl je prevelik."));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });

        req.on("end", () => resolve(Buffer.concat(chunks)));
        req.on("error", reject);
    });
}

function safeMediaName(rawName) {
    let decoded = "fajl";

    try {
        decoded = decodeURIComponent(rawName || "fajl");
    } catch {
        decoded = "fajl";
    }

    const base = path.basename(decoded);
    const ext = (path.extname(base) || "").toLowerCase().replace(/[^.a-z0-9]/g, "");
    const stem = (path.basename(base, path.extname(base))
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40)) || "fajl";

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const random = Math.random().toString(36).slice(2, 8);

    return `${stamp}-${random}-${stem}${ext}`;
}

function loadData() {
    try {
        const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
        return {
            recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
            meta: parsed.meta && typeof parsed.meta === "object" ? parsed.meta : null
        };
    } catch {
        return { recipes: [], meta: null };
    }
}

function saveData(data) {
    const temp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(temp, DATA_FILE);
}

function serveFile(res, filePath) {
    fs.stat(filePath, (error, stats) => {
        if (error || !stats.isFile()) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Nije pronađeno");
            return;
        }

        const type = MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";

        res.writeHead(200, {
            "Content-Type": type,
            "Content-Length": stats.size,
            "Cache-Control": "no-cache"
        });

        fs.createReadStream(filePath).pipe(res);
    });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    const pathname = decodeURIComponent(url.pathname);

    try {
        if (pathname === "/api/data") {
            if (req.method === "GET") {
                return sendJson(res, 200, loadData());
            }

            if (req.method === "PUT") {
                const body = await readBody(req);
                const parsed = JSON.parse(body.toString("utf8"));
                const data = {
                    recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
                    meta: parsed.meta && typeof parsed.meta === "object" ? parsed.meta : null
                };
                saveData(data);
                return sendJson(res, 200, { ok: true, recipes: data.recipes.length });
            }

            return sendJson(res, 405, { error: "Metod nije dozvoljen." });
        }

        if (pathname === "/api/media" && req.method === "POST") {
            const body = await readBody(req);

            if (!body.length) {
                return sendJson(res, 400, { error: "Fajl je prazan." });
            }

            const originalName = req.headers["x-file-name"] || "fajl";
            const type = req.headers["content-type"] || "application/octet-stream";
            const name = safeMediaName(originalName);

            fs.writeFileSync(path.join(MEDIA_DIR, name), body);

            return sendJson(res, 201, { name: name, url: `media/${name}`, type: type });
        }

        if (pathname.startsWith("/api/media/") && req.method === "DELETE") {
            const name = path.basename(pathname.slice("/api/media/".length));
            const filePath = path.join(MEDIA_DIR, name);

            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }

            return sendJson(res, 200, { ok: true });
        }

        if (req.method !== "GET" && req.method !== "HEAD") {
            return sendJson(res, 405, { error: "Metod nije dozvoljen." });
        }

        const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const filePath = path.join(ROOT, relative);

        if (!filePath.startsWith(ROOT)) {
            res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Zabranjeno");
            return;
        }

        serveFile(res, filePath);
    } catch (error) {
        console.error("Greška:", error.message);
        sendJson(res, 500, { error: error.message || "Greška na serveru." });
    }
});

server.listen(PORT, HOST, () => {
    console.log(`Moj kuvar radi na http://${HOST}:${PORT}/`);
    console.log(`Podaci: ${DATA_FILE}`);
    console.log(`Mediji: ${MEDIA_DIR}`);
});
