from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.routes import health, prediction

app = FastAPI(
    title="Digital Health Twin API",
    description="API for personalized health monitoring and experimental health assessment.",
    version="1.0.0",
)

# Allow the local React frontend, the production Vercel domain, and every
# Vercel deployment of this project.
# Vercel gives each deployment its own URL, for example
#   https://frontend-<hash>-git-happens1.vercel.app
# so those are matched with a pattern limited to this team's "git-happens1"
# address, instead of listing each one by hand. The stable production
# domain does not follow that pattern, so it is listed explicitly.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://frontend-umber-five-16.vercel.app",
    ],
    allow_origin_regex=r"^https://frontend[a-z0-9-]*-git-happens1\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routes.
app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(prediction.router, prefix="/api", tags=["Prediction"])


@app.get("/")
def root():
    return {
        "message": "Digital Health Twin API is running",
        "status": "success",
    }
