import unittest

import forecasts as f


def sample(high=1.0, low=-5.0, precip=0.0):
    return {"daily": {
        "time": ["2026-01-01", "2026-01-02"],
        "temperature_2m_max": [high, None],
        "temperature_2m_min": [low, -8.0],
        "precipitation_sum": [precip, 2.4],
    }}


class ForecastTests(unittest.TestCase):
    def test_parse_keeps_missing_values_as_none(self):
        days = f.parse_daily(sample())
        self.assertEqual(days["2026-01-01"], {
            "high": 1.0, "low": -5.0, "precip": 0.0,
            "probability": None, "rain": None, "snow": None})
        self.assertIsNone(days["2026-01-02"]["high"])

    def test_extra_fields_and_showers_count_as_rain(self):
        payload = sample()
        payload["daily"].update(precipitation_probability_max=[80, None], rain_sum=[1.5, None],
                                showers_sum=[0.5, 1], snowfall_sum=[3.2, 0])
        days = f.parse_daily(payload)
        self.assertEqual([days["2026-01-01"][k] for k in ("probability", "rain", "snow")],
                         [80, 2.0, 3.2])
        self.assertIsNone(days["2026-01-02"]["rain"])

    def test_empty_answer_is_an_error(self):
        empty = {"daily": {"time": ["2026-01-01"], **{k: [None] for k in f.FIELDS.values()}}}
        with self.assertRaises(ValueError):
            f.parse_daily(empty)

    def test_one_failure_does_not_stop_the_others(self):
        def get(url, params):
            if params["models"] == f.MODELS["GFS"]:
                raise OSError("down")
            return sample()
        good, errors = f.fetch_all(get)
        self.assertEqual(list(good), ["GEM", "ECMWF"])
        self.assertEqual(errors, {"GFS": "OSError: down"})

    def test_table_shows_missing_day_and_value(self):
        table = f.format_table({"GEM": f.parse_daily(sample()), "GFS": {}})
        self.assertIn("1.0 / -5.0 C, 0.0 mm", table)
        self.assertIn("? / -8.0 C, 2.4 mm", table)
        self.assertIn("no data", table)


if __name__ == "__main__":
    unittest.main()
