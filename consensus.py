"""Step 2: combine the models into one answer per day. No network access here."""
from statistics import median

WET_MM = 0.2          # a day is wet at this amount or more
SNOW_CM = 0.2         # snowfall below this is not worth naming
MAX_HIGH_SPREAD = 4   # highs further apart than this (in C) are "uncertain"


def is_wet(mm):
    return round(mm, 2) >= WET_MM


def precipitation_type(rain, snow):
    """rain in mm, snow in cm: "rain", "snow", "mixed", or None if unknown."""
    rainy = rain is not None and round(rain, 2) >= WET_MM
    snowy = snow is not None and round(snow, 2) >= SNOW_CM
    if rainy and snowy:
        return "mixed"
    return "rain" if rainy else "snow" if snowy else None


def consensus_for_day(models):
    """models: {model name: {"high", "low", "precip"}}, None = missing."""
    def values(key):
        return [m[key] for m in models.values() if m.get(key) is not None]

    highs, lows = values("high"), values("low")
    votes = [is_wet(mm) for mm in values("precip")]
    wet, dry = votes.count(True), votes.count(False)

    reasons = []
    if highs and round(max(highs) - min(highs), 1) > MAX_HIGH_SPREAD:
        reasons.append("highs differ")
    if wet and dry:  # any disagreement, including 2 against 1
        reasons.append("precipitation vote split")
    if len(highs) < 2 or len(votes) < 2:
        reasons.append("too few models")

    def middle(key, digits):
        found = values(key)
        return round(median(found), digits) if found else None

    rain, snow = middle("rain", 1), middle("snow", 1)

    return {
        "high": round(median(highs), 1) if highs else None,
        "low": round(median(lows), 1) if lows else None,
        # None means a tie (possible when a model is missing) or no votes.
        "precipitation": None if wet == dry else "wet" if wet > dry else "dry",
        "probability": middle("probability", None),
        "rain_mm": rain,
        "snow_cm": snow,
        "precipitation_type": None if dry > wet else precipitation_type(rain, snow),
        "votes": {"wet": wet, "dry": dry},
        "uncertain": bool(reasons),
        "uncertain_reasons": reasons,
    }


def build_days(forecasts):
    """Turn {model: {date: values}} into a sorted list, one entry per date."""
    dates = sorted({date for days in forecasts.values() for date in days})
    result = []
    for date in dates:
        models = {n: days[date] for n, days in forecasts.items() if date in days}
        result.append({"date": date, "consensus": consensus_for_day(models),
                       "models": models})
    return result
