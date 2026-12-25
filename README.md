# Weather consensus

Compares the GEM, GFS and ECMWF forecasts for Sherbrooke airport, shows where
they agree, and scores each one against what was observed.

- `python3 forecasts.py` prints the models side by side.
- `python3 update.py` rebuilds `data/weather.json` (GitHub does this daily).
- `python3 -m unittest` runs the tests.

Python 3.9 or newer, nothing to install.

## How to read the results

- **Uncertain** means the highs differ by more than 4 °C, the wet/dry vote is not
  unanimous (2 against 1 still gives a winner), or fewer than two models answered.
- **Temperature error** is the average of the high's error and the low's error.
- **Precipitation score** is the share of days correctly called wet (0.2 mm or more) or dry.
- Scores use the forecast made 24 hours ahead. Days without observations are skipped.
- Scores use Environment Canada's climate day (06:00 to 06:00 UTC), which is
  1 a.m. to 1 a.m. in winter and 2 a.m. to 2 a.m. in summer.

## Sources

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0, free for
non-commercial use, under 10,000 calls a day; this uses 6). Observations:
Environment and Climate Change Canada, station SHERBROOKE, climate ID 7028123.

## Widget

`widget/` holds the source of the "Coton ouaté" iPhone widget, which runs in the
Claude app and reads `data/weather.json` from this repository.
