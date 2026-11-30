"""Generate src/lib/airports.generated.json from the public-domain OurAirports CSV.

Usage: python3 scripts/generate-airport-catalog.py airports.csv > src/lib/airports.generated.json
Source revision: https://github.com/davidmegginson/ourairports-data/tree/a72143c0bce3040286c5fef33d944bb083277d21

To generate the separate time-zone database:
python3 scripts/generate-airport-catalog.py airports.csv openflights-airports.dat > src/lib/airport-timezones.generated.json
OpenFlights data (ODbL 1.0): https://openflights.org/data
Source revision: https://github.com/jpatokal/openflights/blob/ca55d419b8897f9e12891a9cc0ab4bc45c8b7346/data/airports.dat
"""

import csv
import json
import sys
from zoneinfo import available_timezones


def generate_timezones(airports, source_path):
    zones = available_timezones()
    iata_zones = {}
    icao_zones = {}
    with open(source_path, encoding="utf-8", newline="") as source:
        for row in csv.reader(source):
            iata, icao, zone = row[4], row[5], row[11]
            if zone in zones:
                if iata != r"\N":
                    iata_zones[iata] = zone
                if icao != r"\N":
                    icao_zones[icao] = zone

    by_zone = {}
    for iata, icao, *_ in sorted(airports):
        zone = icao_zones.get(icao) or iata_zones.get(iata)
        if zone:
            by_zone.setdefault(zone, []).append(iata)
    print("[")
    print(",\n".join(json.dumps([zone, " ".join(codes)], separators=(",", ":"))
                     for zone, codes in sorted(by_zone.items())))
    print("]")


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

    if len(sys.argv) > 2:
        generate_timezones(airports, sys.argv[2])
        return

    print("[")
    print(",\n".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in sorted(airports)))
    print("]")


if __name__ == "__main__":
    main()
