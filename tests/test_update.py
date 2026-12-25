import unittest
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import forecasts
import history
from update import build

NOW = datetime(2026, 1, 10, 6, 0, tzinfo=ZoneInfo("America/Toronto"))


def fake_get(broken=()):
    def get(url, params):
        if url in broken or params.get("models") in broken:
            raise OSError("down")
        if url == forecasts.FORECAST_URL:
            return {"daily": {"time": ["2026-01-10"], "temperature_2m_max": [1],
                              "temperature_2m_min": [0], "precipitation_sum": [0]}}
        if url == history.PAST_RUNS_URL:
            times = [datetime(2026, 1, 8) + timedelta(hours=h) for h in range(72)]
            return {"hourly": {"time": [t.isoformat() for t in times],
                               "temperature_2m_previous_day1": [2] * 72,
                               "precipitation_previous_day1": [0] * 72}}
        return {"features": [{"properties": {
            "LOCAL_DATE": "2026-01-09 00:00:00", "MAX_TEMPERATURE": 3,
            "MIN_TEMPERATURE": 2, "TOTAL_PRECIPITATION": 0}}]}
    return get


class UpdateTests(unittest.TestCase):
    def test_second_run_gives_the_same_file(self):
        first = build(NOW, {}, fake_get())
        self.assertEqual(first["errors"], [])
        self.assertEqual(first["accuracy"]["GEM"]["last_7_days"]["temp_error_c"], 0.5)
        self.assertEqual(first["accuracy"]["GEM"]["last_7_days"]["temp_days"], 1)
        self.assertEqual(build(NOW, first, fake_get()), first)

    def test_one_model_down(self):
        data = build(NOW, {}, fake_get({forecasts.MODELS["GFS"]}))
        self.assertEqual(list(data["forecast"]["days"][0]["models"]), ["GEM", "ECMWF"])
        self.assertEqual([e["source"] for e in data["errors"]],
                         ["GFS forecast", "GFS past runs"])

    def test_everything_down_keeps_last_good_results(self):
        first = build(NOW, {}, fake_get())
        down = fake_get({forecasts.FORECAST_URL, history.OBSERVATIONS_URL})
        data = build(NOW + timedelta(days=1), first, down)
        self.assertEqual(data["forecast"], first["forecast"])
        self.assertEqual(data["accuracy"], first["accuracy"])
        self.assertEqual(len(data["errors"]), 4)


if __name__ == "__main__":
    unittest.main()
