"""Step 2: combine the models into one answer per day. No network access here."""
from statistics import median

WET_MM = 0.2          # a day is wet at this amount or more
MAX_HIGH_SPREAD = 4   # highs further apart than this (in C) are "uncertain"


def is_wet(mm):
    return round(mm, 2) >= WET_MM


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

    return {
        "high": round(median(highs), 1) if highs else None,
        "low": round(median(lows), 1) if lows else None,
        # None means a tie (possible when a model is missing) or no votes.
        "precipitation": None if wet == dry else "wet" if wet > dry else "dry",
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
