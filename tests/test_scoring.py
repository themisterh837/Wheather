import unittest
from datetime import datetime, timedelta

from scoring import daily_from_hourly, describe, score


def v(high, low, precip):
    return {"high": high, "low": low, "precip": precip}


class ScoringTests(unittest.TestCase):
    def test_known_scores(self):
        forecast = {"2026-01-09": v(2, -4, 0), "2026-01-08": v(0, 0, 0.2)}
        observed = {"2026-01-09": v(1, -6, 0.1), "2026-01-08": v(1, 0, 0)}
        s = score(forecast, observed, "2026-01-10", 7)
        # day errors: (1+2)/2 = 1.5 and (1+0)/2 = 0.5, average 1.0
        self.assertEqual(s, {"temp_error_c": 1.0, "temp_days": 2,
                             "precip_correct_pct": 50, "precip_days": 2})

    def test_missing_days_are_skipped_not_counted(self):
        forecast = {f"2026-01-0{d}": v(1, 0, 1) for d in range(5, 10)}
        observed = {"2026-01-09": v(None, 0, 1), "2026-01-08": v(1, 0, None),
                    "2026-01-07": v(None, None, None), "2026-01-06": v(1, 0, 1)}
        s = score(forecast, observed, "2026-01-10", 7)
        self.assertEqual((s["temp_days"], s["precip_days"]), (2, 2))
        self.assertEqual((s["temp_error_c"], s["precip_correct_pct"]), (0, 100))

    def test_window_excludes_today_and_older_days(self):
        days = {d: v(1, 0, 0) for d in ("2026-01-10", "2026-01-09", "2026-01-03", "2026-01-02")}
        self.assertEqual(score(days, days, "2026-01-10", 7)["temp_days"], 2)

    def test_no_data(self):
        s = score({}, {}, "2026-01-10", 7)
        self.assertIsNone(s["temp_error_c"])
        self.assertEqual(describe("GEM", s), "GEM: no temperature score, no precip score")

    def test_describe(self):
        self.assertEqual(describe("GEM", {"temp_error_c": 1.5, "precip_correct_pct": 80}),
                         "GEM: off by 1.5 °C, 80% on precip")

    def test_climate_day_runs_from_0601_to_0600_utc(self):
        start = datetime(2026, 1, 1)
        times = [start + timedelta(hours=h) for h in range(48)]
        temps = [0] * 48
        temps[6], temps[7], temps[30], temps[31] = 99, 5, -5, -99
        hourly = {"time": [t.strftime("%Y-%m-%dT%H:%M") for t in times],
                  "temperature_2m_previous_day1": temps,
                  "precipitation_previous_day1": [0.1] * 48}
        days = daily_from_hourly(hourly)
        self.assertEqual(days["2026-01-01"], v(5, -5, 2.4))
        self.assertEqual(days["2026-01-02"], v(None, None, None))  # incomplete
        hourly["temperature_2m_previous_day1"][10] = None
        self.assertEqual(daily_from_hourly(hourly)["2026-01-01"], v(None, None, 2.4))


if __name__ == "__main__":
    unittest.main()
