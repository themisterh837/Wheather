"""Step 3: score day-ahead forecasts against observations. No network access here."""
from datetime import date, datetime, timedelta

from consensus import is_wet

WINDOWS = (7, 30)


def daily_from_hourly(hourly):
    """Turn hourly UTC day-ahead values into Environment Canada climate days.

    A climate day runs from 06:01 UTC to 06:00 UTC the next day, so 07:00 UTC is
    its first hourly value. Days without all 24 values are left out.
    """
    buckets = {}
    for time, temp, precip in zip(hourly["time"],
                                  hourly["temperature_2m_previous_day1"],
                                  hourly["precipitation_previous_day1"]):
        day = (datetime.fromisoformat(time) - timedelta(hours=7)).date().isoformat()
        temps, precips = buckets.setdefault(day, ([], []))
        temps.append(temp)
        precips.append(precip)

    def complete(values):
        return len(values) == 24 and None not in values

    result = {}
    for day, (temps, precips) in buckets.items():
        ok = complete(temps)
        result[day] = {
            "high": max(temps) if ok else None,
            "low": min(temps) if ok else None,
            "precip": round(sum(precips), 2) if complete(precips) else None,
        }
    return result


def score(forecast, observed, today, window):
    """Score the `window` days that end yesterday. Days missing data are skipped."""
    errors, calls = [], []
    for back in range(1, window + 1):
        day = (date.fromisoformat(today) - timedelta(days=back)).isoformat()
        f, o = forecast.get(day), observed.get(day)
        if not f or not o:
            continue
        if None not in (f["high"], f["low"], o["high"], o["low"]):
            errors.append((abs(f["high"] - o["high"]) + abs(f["low"] - o["low"])) / 2)
        if None not in (f["precip"], o["precip"]):
            calls.append(is_wet(f["precip"]) == is_wet(o["precip"]))
    return {
        "temp_error_c": round(sum(errors) / len(errors), 1) if errors else None,
        "temp_days": len(errors),
        "precip_correct_pct": round(100 * sum(calls) / len(calls)) if calls else None,
        "precip_days": len(calls),
    }


def score_model(forecast, observed, today):
    return {f"last_{w}_days": score(forecast, observed, today, w) for w in WINDOWS}


def describe(name, s):
    """Example: GEM: off by 1.5 °C, 80% on precip"""
    temp = "no temperature score" if s["temp_error_c"] is None else f"off by {s['temp_error_c']} °C"
    rain = "no precip score" if s["precip_correct_pct"] is None else f"{s['precip_correct_pct']}% on precip"
    return f"{name}: {temp}, {rain}"
