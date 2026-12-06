import httpx

from app.config import get_settings


async def fetch_forecast(lat: float, lng: float, days: int = 7) -> dict:
    """Fetch daily and current weather forecast from Open-Meteo for given coordinates."""
    settings = get_settings()
    params = {
        "latitude": lat,
        "longitude": lng,
        "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
        "forecast_days": days,
        "timezone": "Asia/Colombo",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(settings.open_meteo_base_url, params=params)
        response.raise_for_status()
        return response.json()
