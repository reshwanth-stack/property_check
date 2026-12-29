import asyncio
import math
import time
from typing import Any, Dict, List, Tuple

import httpx
from fastapi import APIRouter, HTTPException, Query

from app.config import NOMINATIM_EMAIL

router = APIRouter(prefix="/api/location", tags=["location"])

_last_nominatim_ts = 0.0
_nominatim_lock = asyncio.Lock()
_search_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_details_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
CACHE_TTL_SECONDS = 3600  # 1 hour sensible caching


def _nominatim_user_agent() -> str:
    contact = NOMINATIM_EMAIL or "contact@homecheck-ai.local"
    return f"HomeCheckAI/2.0 ({contact})"


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


@router.get("/search")
async def search_address(q: str = Query(..., min_length=3, max_length=300)):
    """Geocode addresses via OpenStreetMap Nominatim only (called on Enter / Locate).
    Enforces 1 request/second rate limit and caches results."""
    key = q.strip().lower()
    now = time.time()
    cached = _search_cache.get(key)
    if cached and (now - cached[0]) < CACHE_TTL_SECONDS:
        return cached[1]

    global _last_nominatim_ts
    async with _nominatim_lock:
        elapsed = time.time() - _last_nominatim_ts
        if elapsed < 1.0:
            await asyncio.sleep(1.0 - elapsed)
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(
                    "https://nominatim.openstreetmap.org/search",
                    params={"q": q.strip(), "format": "json", "addressdetails": 1, "limit": 6},
                    headers={"User-Agent": _nominatim_user_agent()},
                )
                _last_nominatim_ts = time.time()
                resp.raise_for_status()
                data = resp.json()
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Address lookup timed out. Please try again.")
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=503, detail=f"Nominatim address lookup failed: {exc}")

    results = [
        {
            "display_name": item.get("display_name", ""),
            "lat": float(item["lat"]),
            "lon": float(item["lon"]),
            "type": item.get("type", "address"),
            "provider": "OpenStreetMap Nominatim",
        }
        for item in data
    ]
    payload = {"query": q, "provider": "OpenStreetMap Nominatim", "results": results}
    _search_cache[key] = (time.time(), payload)
    return payload


@router.get("/details")
async def location_details(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    """Fetch elevation (Open-Meteo) and nearby places (Overpass API) with caching.
    Never fabricates data; clearly returns 'Not available' messages when requests fail."""
    cache_key = f"{lat:.4f},{lon:.4f}"
    now = time.time()
    cached = _details_cache.get(cache_key)
    if cached and (now - cached[0]) < CACHE_TTL_SECONDS:
        return cached[1]

    # 1. Elevation via Open-Meteo Elevation API
    elevation = None
    elevation_unit = "m"
    elevation_status = "Elevation not available"
    elevation_source = "Open-Meteo Elevation API"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            r = await client.get(
                "https://api.open-meteo.com/v1/elevation",
                params={"latitude": lat, "longitude": lon},
                headers={"User-Agent": _nominatim_user_agent()},
            )
            if r.status_code == 200:
                elev_list = r.json().get("elevation")
                if isinstance(elev_list, list) and elev_list and elev_list[0] is not None:
                    elevation = round(float(elev_list[0]), 1)
                    elevation_status = "Available"
    except httpx.HTTPError:
        elevation = None
        elevation_status = "Elevation not available"

    # 2. Nearby places via Overpass API (~1.5 km radius; main roads & stations up to 2 km)
    nearby_places: List[Dict[str, Any]] = []
    nearby_status = "Nearby data not available"
    nearby_source = "OpenStreetMap Overpass API"
    overpass_query = f"""
    [out:json][timeout:10];
    (
      node["amenity"~"hospital|clinic|school|college"](around:1500,{lat},{lon});
      node["shop"~"supermarket|convenience"](around:1500,{lat},{lon});
      node["public_transport"~"station|stop_position"](around:1500,{lat},{lon});
      node["highway"="bus_stop"](around:1500,{lat},{lon});
      node["railway"="station"](around:2000,{lat},{lon});
      way["highway"~"primary|secondary|trunk"](around:1000,{lat},{lon});
    );
    out center 35;
    """
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": overpass_query},
                headers={"User-Agent": _nominatim_user_agent()},
            )
            if resp.status_code == 200:
                seen = set()
                for el in resp.json().get("elements", []):
                    tags = el.get("tags") or {}
                    name = tags.get("name")
                    elat = el.get("lat") if el.get("lat") is not None else (el.get("center") or {}).get("lat")
                    elon = el.get("lon") if el.get("lon") is not None else (el.get("center") or {}).get("lon")
                    if not name or elat is None or elon is None:
                        continue

                    cat = "Point of Interest"
                    if tags.get("amenity") in ("hospital", "clinic"):
                        cat = "Hospital"
                    elif tags.get("amenity") in ("school", "college"):
                        cat = "School"
                    elif tags.get("shop") in ("supermarket", "convenience"):
                        cat = "Supermarket"
                    elif tags.get("railway") == "station" or tags.get("public_transport") or tags.get("highway") == "bus_stop":
                        cat = "Transport"
                    elif tags.get("highway") in ("primary", "secondary", "trunk"):
                        cat = "Main Road"

                    dedupe = (cat, name.lower())
                    if dedupe in seen:
                        continue
                    seen.add(dedupe)
                    nearby_places.append(
                        {
                            "name": name,
                            "category": cat,
                            "lat": float(elat),
                            "lon": float(elon),
                            "distance_km": haversine_km(lat, lon, float(elat), float(elon)),
                            "address": tags.get("addr:street", ""),
                        }
                    )
                nearby_places.sort(key=lambda x: x["distance_km"])
                nearby_places = nearby_places[:20]
                nearby_status = "Available" if nearby_places else "No nearby places found"
    except httpx.HTTPError:
        nearby_places = []
        nearby_status = "Nearby data not available"

    result = {
        "lat": lat,
        "lon": lon,
        "elevation": elevation,
        "elevation_unit": elevation_unit,
        "elevation_status": elevation_status,
        "elevation_source": elevation_source,
        "nearby_places": nearby_places,
        "nearby_status": nearby_status,
        "nearby_source": nearby_source,
    }
    _details_cache[cache_key] = (time.time(), result)
    return result
