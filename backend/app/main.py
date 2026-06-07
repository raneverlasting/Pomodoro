from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from app.database.init_db import init_db
from app.routers.module_router import router as module_router
from app.routers.session_router import router as session_router
from app.routers.statistics_router import router as statistics_router
from app.routers.timer_router import router as timer_router


BASE_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = BASE_DIR / "frontend"
INDEX_FILE = FRONTEND_DIR / "index.html"

app = FastAPI(title="Study Timer App", version="0.1.0", docs_url=None, redoc_url=None)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


app.include_router(module_router)
app.include_router(timer_router)
app.include_router(session_router)
app.include_router(statistics_router)

if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "message": "Study Timer backend is running"}


@app.get("/docs", include_in_schema=False)
def custom_swagger_docs() -> HTMLResponse:
    return HTMLResponse(
        """
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Study Timer App API Docs</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
    <link rel="stylesheet" href="/static/css/base.css">
    <link rel="stylesheet" href="/static/css/swagger-theme.css">
</head>
<body class="docs-body">
    <header class="docs-header">
        <h1 class="docs-title"><a href="/">Study Timer App API</a></h1>
        <button class="theme-toggle" id="themeToggle" type="button" aria-label="Switch theme">
            <span class="theme-toggle__icon" id="themeIcon">L</span>
            <span class="theme-toggle__text" id="themeText">Light</span>
        </button>
    </header>
    <div id="swagger-ui"></div>
    <script src="/static/js/theme.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
    <script>
        window.ui = SwaggerUIBundle({
            url: "/openapi.json",
            dom_id: "#swagger-ui",
            deepLinking: true,
            presets: [
                SwaggerUIBundle.presets.apis,
                SwaggerUIStandalonePreset
            ],
            plugins: [
                SwaggerUIBundle.plugins.DownloadUrl
            ],
            layout: "StandaloneLayout"
        });
    </script>
</body>
</html>
        """
    )


@app.get("/")
def index() -> Response:
    if INDEX_FILE.exists():
        return FileResponse(INDEX_FILE)
    return JSONResponse({"status": "ok", "message": "Study Timer backend is running"})


@app.get("/pages/{page:path}", include_in_schema=False)
def serve_pages(page: str) -> Response:
    file_path = FRONTEND_DIR / "pages" / page
    if file_path.exists() and file_path.is_file():
        return FileResponse(file_path)
    return JSONResponse({"detail": "Not Found"}, status_code=404)


# Catch-all: serve any frontend file that is not handled by the /static mount or /pages route.
# Must be registered last so API routes always match first.
@app.get("/{path:path}", include_in_schema=False)
def serve_frontend_files(path: str) -> Response:
    file_path = FRONTEND_DIR / path
    if file_path.exists() and file_path.is_file():
        return FileResponse(file_path)
    return JSONResponse({"detail": "Not Found"}, status_code=404)
