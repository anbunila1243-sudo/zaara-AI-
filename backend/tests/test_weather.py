"""Tests for Open-Meteo weather tool with mocked HTTP responses."""

from __future__ import annotations

from unittest.mock import MagicMock

from tools import weather


def _mock_response(payload: dict, status_code: int = 200) -> MagicMock:
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = payload
    resp.raise_for_status.return_value = None
    return resp


def test_get_weather_parses_open_meteo_response(monkeypatch) -> None:
    """get_weather queries geocoding and forecast APIs with timeout=5 and formats result."""
    calls: list[dict] = []

    def fake_get(url: str, *, params: dict, timeout: float):
        calls.append({"url": url, "params": params, "timeout": timeout})
        if "geocoding" in url:
            return _mock_response(
                {
                    "results": [
                        {
                            "name": "Chennai",
                            "country": "India",
                            "latitude": 13.0878,
                            "longitude": 80.2785,
                        }
                    ]
                }
            )
        return _mock_response(
            {
                "current": {
                    "temperature_2m": 31.4,
                    "apparent_temperature": 34.8,
                    "relative_humidity_2m": 68,
                    "wind_speed_10m": 14.2,
                    "weather_code": 2,
                }
            }
        )

    monkeypatch.setattr(weather.requests, "get", fake_get)

    summary = weather.get_weather("Chennai")
    assert len(calls) == 2
    assert all(call["timeout"] == 5.0 for call in calls)
    assert "Chennai, India" in summary
    assert "partly cloudy" in summary
    assert "31.4°C" in summary
    assert "68%" in summary


def test_get_weather_city_not_found(monkeypatch) -> None:
    """get_weather returns a clear message when geocoding returns no results."""
    monkeypatch.setattr(
        weather.requests,
        "get",
        lambda url, *, params, timeout: _mock_response({"results": []}),
    )

    result = weather.get_weather("AtlantisNowhere")
    assert "not found" in result.lower()
