"""Generate src/lib/airports.generated.json from the public-domain OurAirports CSV.

Usage: python3 scripts/generate-airport-catalog.py airports.csv > src/lib/airports.generated.json
Source revision: https://github.com/davidmegginson/ourairports-data/tree/a72143c0bce3040286c5fef33d944bb083277d21
"""

import csv
import json
import sys


def main():
    with open(sys.argv[1], encoding="utf-8-sig", newline="") as source:
        airports = [
            [
                row["iata_code"],
                row["icao_code"],
                row["municipality"] or row["name"],
                row["iso_country"],
                round(float(row["latitude_deg"]), 4),
                round(float(row["longitude_deg"]), 4),
            ]
            for row in csv.DictReader(source)
            if row["type"] in {"large_airport", "medium_airport"}
            and row["iata_code"]
            and row["scheduled_service"] == "yes"
        ]

    print("[")
    print(",\n".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in sorted(airports)))
    print("]")


if __name__ == "__main__":
    main()
