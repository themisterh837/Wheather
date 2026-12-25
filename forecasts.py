"""Step 1: fetch each model's 7-day forecast and print them side by side.

Run with:  python3 forecasts.py
Uses only Python's standard library. Weather data by Open-Meteo.com (CC-BY 4.0).
"""
import json
import sys
import time
import urllib.parse
import urllib.request

# Sherbrooke airport (CYSC), not a home address.
LATITUDE, LONGITUDE = 45.44, -71.69
TIMEZONE = "America/Toronto"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

# Display name -> Open-Meteo model name.
MODELS = {
    "GEM": "cmc_gem_seamless",
    "GFS": "ncep_gfs_seamless",
    "ECMWF": "ecmwf_ifs",
}
FIELDS = {
    "high": "temperature_2m_max",
    "low": "temperature_2m_min",
    "precip": "precipitation_sum",
}
# Nice to have: a model that lacks one of these still counts.
EXTRA_FIELDS = {
    "probability": "precipitation_probability_max",  # %
    "rain": "rain_sum",          # mm
    "showers": "showers_sum",    # mm, added to the rain below
    "snow": "snowfall_sum",      # cm
}


def get_json(url, params):
    full_url = url + "?" + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(full_url, timeout=30) as response:
                return json.load(response)
        except OSError as error:  # network problem or server error: wait and retry
            if attempt == 2:
                raise
            # 429 means "too many requests this minute", so wait for the next one.
            busy = getattr(error, "code", None) == 429
            time.sleep((35 if busy else 3) * (attempt + 1))


def parse_daily(payload):
    """Return {date: {"high", "low", "precip", ...}}; missing values stay None."""
    daily = payload["daily"]
    days = {}
    for i, date in enumerate(daily["time"]):
        day = {name: daily[key][i] for name, key in FIELDS.items()}
        for name, key in EXTRA_FIELDS.items():
            day[name] = daily[key][i] if key in daily else None
        showers = day.pop("showers")
        if day["rain"] is not None:
            day["rain"] = round(day["rain"] + (showers or 0), 2)
        days[date] = day
    if not any(v is not None for day in days.values() for v in day.values()):
        raise ValueError("the source returned no values")
    return days


def fetch_all(get=get_json):
    """Fetch every model separately, so one failure cannot stop the others."""
    forecasts, errors = {}, {}
    for name, model in MODELS.items():
        try:
            forecasts[name] = parse_daily(get(FORECAST_URL, {
                "latitude": LATITUDE,
                "longitude": LONGITUDE,
                "daily": ",".join([*FIELDS.values(), *EXTRA_FIELDS.values()]),
                "models": model,
                "timezone": TIMEZONE,
                "forecast_days": 7,
            }))
        except Exception as error:  # record any failure and keep going
            errors[name] = f"{type(error).__name__}: {error}"
    return forecasts, errors


def format_table(forecasts):
    def cell(day):
        if not day:
            return "no data"
        high, low, precip = (
            "?" if day[k] is None else f"{day[k]:.1f}" for k in FIELDS)
        return f"{high} / {low} C, {precip} mm"

    dates = sorted({date for days in forecasts.values() for date in days})
    lines = ["Date".ljust(12) + "".join(n.ljust(26) for n in forecasts)]
    for date in dates:
        lines.append(date.ljust(12) + "".join(
            cell(days.get(date)).ljust(26) for days in forecasts.values()))
    return "\n".join(line.rstrip() for line in lines)


def main():
    forecasts, errors = fetch_all()
    if forecasts:
        print("Sherbrooke airport: high / low, precipitation\n")
        print(format_table(forecasts))
    for name, error in errors.items():
        print(f"{name} failed: {error}", file=sys.stderr)
    return 0 if forecasts else 1


if __name__ == "__main__":
    sys.exit(main())
