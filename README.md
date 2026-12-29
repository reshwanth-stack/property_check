# HomeCheck AI — Evidence-Based Property Condition Report Tool

HomeCheck AI turns a property address and up to 10 labeled property photos into a structured draft condition report using **Leaflet + OpenStreetMap + Esri World Imagery** for maps and **Groq** (`qwen/qwen3.8-27b` by default) for batched visual drafting.

## Architecture
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts, Lucide React
- **Backend:** Python FastAPI, SQLAlchemy (SQLite by default, PostgreSQL supported via `DATABASE_URL`), ReportLab PDF generator, Pillow image compression
- **Maps & Location (no API key or billing required):**
  - Interactive Map: Leaflet with OpenStreetMap standard tiles and Esri World Imagery satellite tiles
  - Address Search (on Enter / Locate only, 1 req/s rate limit, cached): OpenStreetMap Nominatim
  - Nearby Places (cached, timeout handling): OpenStreetMap Overpass API
  - Elevation (metres): Open-Meteo Elevation API
- **AI Analysis:** Official `groq` Python SDK called strictly from the backend. Photos are resized/compressed to JPEG under 4 MB and sent in batches of `GROQ_IMAGES_PER_REQUEST` (default `3`).

## Environment Variables (`.env`)
Copy `.env.example` to `.env` in the project root or `backend/.env`:

| Variable | Description |
|---|---|
| `DATABASE_URL` | `sqlite:///./homecheck.db` (default) or PostgreSQL URL |
| `JWT_SECRET` | Strong random secret for JWT auth tokens |
| `GROQ_API_KEY` | Server-side API key from [console.groq.com](https://console.groq.com) (never exposed to frontend) |
| `GROQ_MODEL` | Model ID (default `qwen/qwen3.8-27b`) |
| `GROQ_IMAGES_PER_REQUEST` | Max photos per Groq request (default `3`) |
| `NOMINATIM_EMAIL` | Contact email sent in Nominatim `User-Agent` header per OSM policy |
| `CORS_ORIGINS` | Allowed frontend origins (default `http://localhost:5173,http://127.0.0.1:5173`) |

## Running Locally

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, visit **Setup**, and click **Test AI Connection** (`/api/health/ai`).

## Privacy
Uploaded photos, their types, and property details are sent to Groq for draft visual analysis. Review [Groq's data policy](https://console.groq.com/docs/legal) before uploading private client photos.
