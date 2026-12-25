import unittest

from consensus import build_days, consensus_for_day


def day(*rows):
    return consensus_for_day({
        str(i): dict(zip(("high", "low", "precip"), row)) for i, row in enumerate(rows)})


class ConsensusTests(unittest.TestCase):
    def test_agreement_uses_median(self):
        c = day((1, -5, 0), (2, -9, 0), (4, -6, 0.1))
        self.assertEqual((c["high"], c["low"], c["precipitation"]), (2, -6, "dry"))
        self.assertFalse(c["uncertain"])

    def test_two_against_one_has_a_winner_but_is_uncertain(self):
        c = day((1, 0, 0.2), (1, 0, 5), (1, 0, 0.1))
        self.assertEqual(c["precipitation"], "wet")
        self.assertEqual(c["votes"], {"wet": 2, "dry": 1})
        self.assertEqual(c["uncertain_reasons"], ["precipitation vote split"])

    def test_spread_must_be_more_than_four(self):
        self.assertFalse(day((3.9, 0, 0), (-0.1, 0, 0), (1, 0, 0))["uncertain"])
        self.assertTrue(day((4.1, 0, 0), (0, 0, 0), (1, 0, 0))["uncertain"])

    def test_tie_when_a_model_is_missing(self):
        c = day((1, 0, 0), (3, 0, 1))
        self.assertIsNone(c["precipitation"])
        self.assertEqual(c["high"], 2)
        self.assertTrue(c["uncertain"])

    def test_missing_values_and_no_models(self):
        c = day((1, 0, None), (None, None, 1), (3, 2, 1))
        self.assertEqual((c["high"], c["votes"]["wet"]), (2, 2))
        self.assertIsNone(day()["high"])
        self.assertEqual(day((1, 0, 0))["uncertain_reasons"], ["too few models"])

    def test_rain_snow_and_probability(self):
        def model(precip, probability, rain, snow):
            return {"high": 0, "low": -5, "precip": precip,
                    "probability": probability, "rain": rain, "snow": snow}
        snowy = consensus_for_day({"A": model(2, 60, 0, 2.5), "B": model(1, 75, 0, 1.2),
                                   "C": model(0, 20, 0, 0)})
        self.assertEqual((snowy["precipitation_type"], snowy["probability"], snowy["snow_cm"]),
                         ("snow", 60, 1.2))
        mixed = consensus_for_day({"A": model(9, 90, 5, 3), "B": model(9, 95, 6, 2)})
        self.assertEqual(mixed["precipitation_type"], "mixed")
        rain = consensus_for_day({"A": model(9, 90, 5, 0), "B": model(9, 95, 6, 0.1)})
        self.assertEqual(rain["precipitation_type"], "rain")
        dry = consensus_for_day({"A": model(0, 5, 0, 0), "B": model(0, 15, 0, 0)})
        self.assertEqual((dry["precipitation_type"], dry["probability"]), (None, 10))

    def test_older_data_without_the_extras(self):
        c = day((1, 0, 1), (1, 0, 1))
        self.assertIsNone(c["probability"])
        self.assertIsNone(c["precipitation_type"])

    def test_build_days_merges_dates_in_order(self):
        v = {"high": 1, "low": 0, "precip": 0}
        days = build_days({"A": {"2026-01-02": v}, "B": {"2026-01-01": v, "2026-01-02": v}})
        self.assertEqual([d["date"] for d in days], ["2026-01-01", "2026-01-02"])
        self.assertEqual(list(days[1]["models"]), ["A", "B"])


if __name__ == "__main__":
    unittest.main()
