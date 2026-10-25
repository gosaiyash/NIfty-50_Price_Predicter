from __future__ import annotations

import logging
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from stockpredict_web.backend.service_layer import PROJECT_ROOT, get_services
from stockpredict_web.backend.routers import (
    dashboard,
    prediction,
    model_lab,
    market_info,
    data_manager,
    history,
    settings,
)

logger = logging.getLogger("stockpredict_web")

def create_app() -> FastAPI:
    """Build and configure the StockPredict FastAPI application."""
    app = FastAPI(
        title="StockPredict Web API",
        description="Full-featured Web Application API for StockPredict Phase 15.1 Multi-Model Machine Learning Platform.",
        version="1.0.0",
        docs_url="/api/docs",
        redoc_url="/api/redoc",
    )

    # Configure CORS for local development and web clients
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register Routers
    app.include_router(dashboard.router)
    app.include_router(prediction.router)
    app.include_router(model_lab.router)
    app.include_router(market_info.router)
    app.include_router(data_manager.router)
    app.include_router(history.router)
    app.include_router(settings.router)

    @app.get("/api/health")
    def health_check():
        """Health check endpoint indicating backend and SQLite readiness."""
        services = get_services()
        db_ok = Path(services.prediction_repository.db.path).exists()
        return {
            "status": "HEALTHY",
            "database_connected": db_ok,
            "models_available": 6,
            "version": "1.0.0",
        }

    # Serve built frontend if available
    dist_dir = PROJECT_ROOT / "stockpredict_web" / "frontend" / "dist"
    assets_dir = dist_dir / "assets"
    
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_frontend(full_path: str, request: Request):
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "API endpoint not found"})

        index_file = dist_dir / "index.html"
        if index_file.exists():
            # If path points directly to a file in dist (e.g. favicon, vite.svg)
            target = dist_dir / full_path
            if target.is_file():
                return FileResponse(target)
            return FileResponse(index_file)

        return JSONResponse(
            status_code=200,
            content={
                "message": "StockPredict Web Backend is running.",
                "api_docs": "/api/docs",
                "frontend": "Frontend dist is not yet built. Run npm run dev in stockpredict_web/frontend or npm run build.",
            },
        )

    return app


app = create_app()
