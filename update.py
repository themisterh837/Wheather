"""Step 4: the daily job. Fetch, score and write data/weather.json.

Run with:  python3 update.py
The file is rebuilt on every run, so running twice a day cannot duplicate days.
If a source fails, its last good result is kept, with the date it was made,
and the failure is listed under "errors".
"""
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from consensus import build_days
from forecasts import MODELS, TIMEZONE, fetch_all, get_json
from history import fetch_day_ahead, fetch_observations
from scoring import describe, score_model

OUTPUT = Path(__file__).parent / "data" / "weather.json"


def build(now, previous, get=get_json):
    today = now.date().isoformat()
    stamp = now.isoformat(timespec="seconds")
    errors = []

    def failed(source, error):
        errors.append({"source": source, "error": str(error)})

    forecasts, forecast_errors = fetch_all(get)
    for name, error in forecast_errors.items():
        failed(f"{name} forecast", error)
    if forecasts:
        forecast = {"updated_at": stamp, "days": build_days(forecasts)}
    else:
        forecast = previous.get("forecast")

    accuracy = dict(previous.get("accuracy", {}))
    try:
        observed = fetch_observations(today, get)
    except Exception as error:
        observed = None
        failed("Environment Canada observations", f"{type(error).__name__}: {error}")
    if observed:
        for name, model in MODELS.items():
            try:
                scores = score_model(fetch_day_ahead(model, get), observed, today)
            except Exception as error:
                failed(f"{name} past runs", f"{type(error).__name__}: {error}")
                continue
            accuracy[name] = {
                "scored_on": today,
                **{w: {**s, "text": describe(name, s)} for w, s in scores.items()},
            }

    return {
        "generated_at": stamp,
        "location": "Sherbrooke airport, Quebec",
        "timezone": TIMEZONE,
        "units": {"temperature": "°C", "precipitation": "mm", "rain": "mm",
                  "snow": "cm", "probability": "%"},
        "sources": ["Weather data by Open-Meteo.com (CC BY 4.0)",
                    "Observations: Environment and Climate Change Canada"],
        "forecast": forecast,
        "accuracy": accuracy,
        "errors": errors,
    }


def load_previous(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        return {}


def main():
    data = build(datetime.now(ZoneInfo(TIMEZONE)), load_previous(OUTPUT))
    OUTPUT.parent.mkdir(exist_ok=True)
    temporary = OUTPUT.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                         encoding="utf-8")
    temporary.replace(OUTPUT)  # never leaves a half-written file behind
    for scores in data["accuracy"].values():
        print("30 days -", scores["last_30_days"]["text"])
    for e in data["errors"]:
        print(f"FAILED {e['source']}: {e['error']}", file=sys.stderr)


if __name__ == "__main__":
    main()
