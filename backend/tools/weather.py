"""Weather lookup tool using Open-Meteo geocoding and forecast APIs."""

from __future__ import annotations

import logging

import requests

from config import HTTP_TIMEOUT_SECONDS
from tools.registry import tool

logger = logging.getLogger(__name__)

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

_WMO_CODES: dict[int, str] = {
    0: "clear sky",
    1: "mainly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "foggy",
    48: "depositing rime fog",
    51: "light drizzle",
    53: "moderate drizzle",
    55: "dense drizzle",
    61: "slight rain",
    63: "moderate rain",
    65: "heavy rain",
    71: "slight snow",
    73: "moderate snow",
    75: "heavy snow",
    80: "slight rain showers",
    81: "moderate rain showers",
    82: "violent rain showers",
    95: "thunderstorm",
    96: "thunderstorm with slight hail",
    99: "thunderstorm with heavy hail",
}


def fetch_weather_data(city: str) -> dict[str, object] | None:
    """Fetch structured Open-Meteo weather data for a city, or None if not found."""
    cleaned_city = city.strip()
    if not cleaned_city:
        raise ValueError("City name cannot be empty.")

    geo_resp = requests.get(
        GEOCODING_URL,
        params={"name": cleaned_city, "count": 1, "language": "en", "format": "json"},
        timeout=HTTP_TIMEOUT_SECONDS,
    )
    geo_resp.raise_for_status()
    geo_data = geo_resp.json()
    results = geo_data.get("results") or []
    if not results:
        logger.info("Weather lookup: city not found for %r", cleaned_city)
        return None

    place = results[0]
    lat = place["latitude"]
    lon = place["longitude"]
    resolved_name = place.get("name", cleaned_city)
    country = place.get("country", "")
    location_label = f"{resolved_name}, {country}".strip(", ")

    forecast_resp = requests.get(
        FORECAST_URL,
        params={
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
        },
        timeout=HTTP_TIMEOUT_SECONDS,
    )
    forecast_resp.raise_for_status()
    current = forecast_resp.json().get("current") or {}

    temp = current.get("temperature_2m")
    feels_like = current.get("apparent_temperature")
    humidity = current.get("relative_humidity_2m")
    wind = current.get("wind_speed_10m")
    code = current.get("weather_code")
    condition = (
        _WMO_CODES.get(int(code), f"weather code {code}")
        if code is not None
        else "unknown conditions"
    )

    return {
        "city": resolved_name,
        "location": location_label,
        "temperature_c": temp,
        "feels_like_c": feels_like,
        "humidity": humidity,
        "wind_kmh": wind,
        "condition": condition,
    }


@tool(
    name="get_weather",
    description="Get current weather conditions for a city using Open-Meteo.",
    params={
        "city": {
            "type": "string",
            "description": "City name, e.g. 'Chennai' or 'London'.",
            "required": True,
        }
    },
)
def get_weather(city: str) -> str:
    """Fetch current weather for a city using Open-Meteo without an API key."""
    cleaned_city = city.strip()
    data = fetch_weather_data(cleaned_city)
    if data is None:
        return f"City '{cleaned_city}' not found."

    summary = (
        f"Weather in {data['location']}: {data['condition']}, {data['temperature_c']}°C"
        f" (feels like {data['feels_like_c']}°C), humidity {data['humidity']}%, wind {data['wind_kmh']} km/h."
    )
    logger.debug("get_weather(%r) -> %s", cleaned_city, summary)
    return summary
