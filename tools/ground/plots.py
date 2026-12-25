import json

data = {
    "cell": 240,
    "palette": [],
    "houseColours": [],
    "cells": {},
    "houses": [],
    "infield": {},
    "infieldPalette": [],
    "infieldGrass": 0,
    "credit": "Contains modified Copernicus Sentinel data 2026"
}

with open("public/ground/plots.json", "w") as f:
    json.dump(data, f, separators=(",", ":"))

print("VISR: Disabled inaccurate BLR farmland, houses and airport ground overlays.")