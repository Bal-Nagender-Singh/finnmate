import os
import sys
import io

# Force UTF-8 encoding on Windows standard streams to prevent CP1252 UnicodeEncodeErrors
if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from api.analysis import router as analysis_router


# Initialize Sentry if configured
SENTRY_DSN = os.getenv("SENTRY_DSN")
if SENTRY_DSN:
    sentry_sdk.init(
        dsn=SENTRY_DSN,
        integrations=[FastApiIntegration()],
        environment=os.getenv("NODE_ENV", "development"),
        traces_sample_rate=1.0,
    )
    print("✓ Python Sentry Monitoring initialized.")

app = FastAPI(
    title="Finnmate AI Multi-Agent Service",
    description="Python FastAPI + LangGraph AI Service executing modular investment research committees.",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Root Health Check
@app.get("/")
async def root():
    return {
        "status": "online",
        "service": "Finnmate AI Agent Service",
        "engine": "LangGraph Python",
        "version": "1.0.0"
    }

# Register Routers
app.include_router(analysis_router, prefix="/api/analysis", tags=["Analysis"])

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    print(f"🚀 Starting Finnmate AI Service on port {port}...")
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
