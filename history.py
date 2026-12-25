"""Fetch what is needed for scoring: day-ahead forecasts and observations."""
from datetime import date, timedelta

from forecasts import LATITUDE, LONGITUDE, get_json
from scoring import WINDOWS, daily_from_hourly

PAST_RUNS_URL = "https://previous-runs-api.open-meteo.com/v1/forecast"
OBSERVATIONS_URL = "https://api.weather.gc.ca/collections/climate-daily/items"
CLIMATE_ID = "7028123"  # "SHERBROOKE", the current station at the airport
DAYS_BACK = max(WINDOWS) + 1


def fetch_day_ahead(model, get=get_json):
    """What `model` predicted 24 hours earlier, as {climate day: values}."""
    days = daily_from_hourly(get(PAST_RUNS_URL, {
        "latitude": LATITUDE,
        "longitude": LONGITUDE,
        "hourly": "temperature_2m_previous_day1,precipitation_previous_day1",
        "models": model,
        "timezone": "UTC",
        "past_days": DAYS_BACK + 1,
        "forecast_days": 1,
    })["hourly"])
    if not any(v is not None for day in days.values() for v in day.values()):
        raise ValueError("the source returned no values")
    return days


def fetch_observations(today, get=get_json):
    """Observed values as {climate day: values}; missing values are None."""
    start = date.fromisoformat(today) - timedelta(days=DAYS_BACK)
    payload = get(OBSERVATIONS_URL, {
        "f": "json",
        "CLIMATE_IDENTIFIER": CLIMATE_ID,
        "datetime": f"{start}/{today}",
        "limit": 100,
    })
    observed = {}
    for feature in payload["features"]:
        p = feature["properties"]
        observed[p["LOCAL_DATE"][:10]] = {
            "high": p["MAX_TEMPERATURE"],
            "low": p["MIN_TEMPERATURE"],
            "precip": p["TOTAL_PRECIPITATION"],
        }
    if not observed:
        raise ValueError("the station returned no days")
    return observed
