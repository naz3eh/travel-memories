import { describe, expect, it } from "vitest";
import {
  deduplicateFlightLegs,
  detectFlightCsvFormat,
  exportToOpenFlightsCsv,
  parseFlightCsv,
  parseFlightyCsv,
  parseMyFr24Csv,
  parseOpenFlightsCsv,
} from "../importers";

describe("Flighty CSV importer", () => {
  it.each([
    ["PDL", "LIS", "10:00", "13:15", 135],
    ["LAS", "JFK", "10:00", "18:00", 300],
  ])("computes offset-free durations from %s to %s in airport-local time", (from, to, dep, arr, minutes) => {
    const result = parseFlightCsv(
      "Date,From,To,Gate Departure (Scheduled),Gate Arrival (Scheduled)\n" +
      `2025-01-15,${from},${to},2025-01-15T${dep},2025-01-15T${arr}`,
    );
    expect(result.rows[0].leg?.durationMin).toBe(minutes);
  });

  it("parses standard Flighty export, drops PNR, skips canceled, and routes diverted flights", () => {
    const csv = [
      "Date,Airline,Flight,From,To,Canceled,Diverted To,Gate Departure (Scheduled),Aircraft Type Name,Tail Number,PNR,Seat,Seat Type,Cabin Class,Flight Reason,Notes,Flight Flighty ID",
      "2025-04-12,NH,830,BOM,NRT,false,,2025-04-12T20:15,Boeing 787-8,JA801A,XYZ999,15A,WINDOW,ECONOMY,LEISURE,Great flight,uuid-1",
      "2025-04-14,BA,138,BOM,LHR,true,,2025-04-14T02:00,Boeing 787-9,G-ZBKA,ABC123,12A,WINDOW,BUSINESS,BUSINESS,,uuid-2",
      "2025-05-01,TK,721,BOM,IST,false,SAW,2025-05-01T06:30,Boeing 777-300ER,TC-JJA,SECRET1,11K,WINDOW,BUSINESS,LEISURE,Weather diversion,uuid-3",
    ].join("\n");

    expect(detectFlightCsvFormat(csv)).toBe("flighty");
    const result = parseFlightyCsv(csv);

    expect(result.pnrStrippedCount).toBe(3);
    expect(result.skippedCount).toBe(1);
    expect(result.importedCount).toBe(2);
    expect(result.warningCount).toBe(1);

    const first = result.rows[0].leg!;
    expect(first.originCode).toBe("BOM");
    expect(first.destinationCode).toBe("NRT");
    expect(first.serviceNumber).toBe("NH830");
    expect(first.distanceKm).toBeGreaterThan(6000);
    expect(first.seatType).toBe("window");
    expect(first.cabinClass).toBe("economy");
    expect(first.externalId).toBe("uuid-1");
    // Ensure PNR never leaks onto the leg object
    expect(JSON.stringify(first)).not.toContain("XYZ999");

    // Diverted row routes to SAW
    const diverted = result.rows[2].leg!;
    expect(diverted.destinationCode).toBe("SAW");
    expect(diverted.divertedToCode).toBe("SAW");
  });

  it("matches Flighty columns by header name even when reordered and without Date column", () => {
    const csv = [
      "To,From,Gate Departure (Scheduled),Airline,Flight,PNR",
      "LHR,JFK,1/3/2024,BA,117,TOPSECRET",
    ].join("\n");

    const result = parseFlightyCsv(csv);
    expect(result.importedCount).toBe(1);
    expect(result.pnrStrippedCount).toBe(1);
    const leg = result.rows[0].leg!;
    expect(leg.originCode).toBe("JFK");
    expect(leg.destinationCode).toBe("LHR");
    expect(leg.departureDate).toBe("2024-01-03");
    expect(leg.distanceKm).toBeGreaterThan(5400);
  });
});

describe("OpenFlights CSV importer & exporter", () => {
  it.each([["Origin", "Destination"], ["Departure airport", "Arrival airport"]])(
    "imports the accepted airport headers %s and %s",
    (from, to) => {
      const result = parseFlightCsv(`Date,${from},${to},Flight_Number\n2025-01-01,BOM,SIN,SQ423`);
      expect(result).toMatchObject({ format: "openflights", importedCount: 1, skippedCount: 0 });
      expect(result.rows[0].leg).toMatchObject({ originCode: "BOM", destinationCode: "SIN" });
    },
  );

  it("parses UTF-8 BOM OpenFlights CSV and converts miles to km", () => {
    const csv =
      "\uFEFFDate,From,To,Flight_Number,Airline,Distance,Duration,Seat,Seat_Type,Class,Reason,Plane,Registration,Trip,Note\r\n" +
      '2025-07-14 08:30,BOM,SIN,SQ423,Singapore Airlines,2435,05:25,41A,W,Y,L,Airbus A350-900,9V-SMA,,"Window seat"\r\n';

    expect(detectFlightCsvFormat(csv)).toBe("openflights");
    const result = parseOpenFlightsCsv(csv);
    expect(result.importedCount).toBe(1);

    const leg = result.rows[0].leg!;
    expect(leg.originCode).toBe("BOM");
    expect(leg.destinationCode).toBe("SIN");
    expect(leg.departureDate).toBe("2025-07-14");
    expect(leg.departureTime).toBe("08:30");
    expect(leg.distanceKm).toBe(Math.round(2435 * 1.609344));
    expect(leg.durationMin).toBe(325);
    expect(leg.seatType).toBe("window");
    expect(leg.cabinClass).toBe("economy");
    expect(leg.reason).toBe("leisure");

    // Round-trip export -> import
    const exported = exportToOpenFlightsCsv([leg]);
    const reimported = parseOpenFlightsCsv(exported);
    expect(reimported.importedCount).toBe(1);
    expect(reimported.rows[0].leg!.originCode).toBe("BOM");
    expect(reimported.rows[0].leg!.destinationCode).toBe("SIN");
  });
});

describe("myFlightradar24 CSV importer", () => {
  it("gives different same-day departures unique IDs across files", () => {
    const parse = (time: string) => parseFlightCsv(
      `Date,Flight number,From,To,Dep time\n2025-01-01,,BOM,DEL,${time}`,
    ).rows[0].leg!;
    const first = parse("08:00");
    const second = parse("17:00");
    expect(deduplicateFlightLegs([first], [second]).unique).toEqual([second]);
    expect(first.id).not.toBe(second.id);
    expect(parse("08:00").id).toBe(first.id);
  });

  it("extracts bracketed IATA codes, maps numeric codes, and flags blank dates", () => {
    const csv = [
      "Date,Flight number,From,To,Dep time,Arr time,Duration,Airline,Aircraft,Registration,Seat number,Seat type,Flight class,Flight reason,Note",
      "2024-09-06,DL47,Amsterdam / Schiphol (AMS/EHAM),New York / JFK (JFK/KJFK),10:30:00,13:05:00,08:35:00,Delta Air Lines (DL/DAL),Airbus A330-900,N401DZ,4A,1,2,1,Smooth",
      ",BA138,Mumbai (BOM/VABB),London / Heathrow (LHR/EGLL),,,,,,14A,1,1,1,",
    ].join("\n");

    expect(detectFlightCsvFormat(csv)).toBe("myfr24");
    const result = parseMyFr24Csv(csv);
    expect(result.importedCount).toBe(1);
    expect(result.warningCount).toBe(1);

    const leg = result.rows[0].leg!;
    expect(leg.originCode).toBe("AMS");
    expect(leg.destinationCode).toBe("JFK");
    expect(leg.carrierCode).toBe("DL");
    expect(leg.carrierName).toBe("Delta Air Lines");
    expect(leg.seatType).toBe("window");
    expect(leg.cabinClass).toBe("business");
    expect(leg.distanceKm).toBeGreaterThan(5800);

    expect(result.rows[1].warning).toContain("Blank or incomplete date");
  });
});

describe("Deduplication", () => {
  it("matches a delayed Flighty departure against its exact scheduled time across logs", () => {
    const [flighty] = parseFlightCsv(
      "Date,From,To,Flight,Gate Departure (Actual),Gate Departure (Scheduled)\n" +
      "2025-01-01,BOM,DEL,,2025-01-01T09:20,2025-01-01T08:00",
    ).rows;
    const open = (time: string) => parseFlightCsv(
      `Date,From,To,Flight_Number\n2025-01-01 ${time},BOM,DEL,`,
    ).rows[0].leg!;
    expect(deduplicateFlightLegs([flighty.leg!], [open("08:00")]).duplicateCount).toBe(1);
    expect(deduplicateFlightLegs([flighty.leg!], [open("08:01")]).unique).toHaveLength(1);
  });

  it.each([["SWR", "LX", "Swiss International Air Lines"], ["AUA", "OS", "Austrian Airlines"]])(
    "matches %s and %s across flight logs",
    (icao, iata, name) => {
      const [flighty] = parseFlightCsv(
        `Date,From,To,Airline,Flight,Flight Flighty ID\n2025-01-01,ZRH,LHR,${icao},318,one`,
      ).rows;
      const [open] = parseFlightCsv(
        `Date,From,To,Airline,Flight_Number\n2025-01-01,ZRH,LHR,${name},${iata}318`,
      ).rows;
      expect(deduplicateFlightLegs([flighty.leg!], [open.leg!]).duplicateCount).toBe(1);
    },
  );

  it("deduplicates by externalId and by natural route+date+flight key", () => {
    const csv = [
      "Date,Airline,Flight,From,To,Canceled,Flight Flighty ID",
      "2025-04-12,NH,830,BOM,NRT,false,uuid-1",
      "2025-04-22,NH,829,NRT,BOM,false,uuid-2",
    ].join("\n");

    const parsed = parseFlightCsv(csv);
    const legs = parsed.rows.map((r) => r.leg!).filter(Boolean);

    const { unique, duplicateCount } = deduplicateFlightLegs([legs[0]], legs);
    expect(duplicateCount).toBe(1);
    expect(unique).toHaveLength(1);
    expect(unique[0].serviceNumber).toBe("NH829");
  });

  it("rejects impossible calendar dates like 2025-02-29", () => {
    const csv = "Date,Airline,Flight,From,To,Canceled\n2025-02-29,BA,117,JFK,LHR,false";
    const parsed = parseFlightyCsv(csv);
    expect(parsed.importedCount).toBe(0);
    expect(parsed.warningCount).toBe(1);
  });

  it("deduplicates cross-source ICAO vs IATA flight numbers (BAW117 vs BA117)", () => {
    const flighty = parseFlightyCsv("Date,Airline,Flight,From,To,Canceled\n2025-04-12,BAW,117,JFK,LHR,false").rows[0].leg!;
    const openflights = parseOpenFlightsCsv("Date,From,To,Flight_Number,Airline\n2025-04-12,JFK,LHR,BA117,British Airways").rows[0].leg!;
    const { unique, duplicateCount } = deduplicateFlightLegs([flighty], [openflights]);
    expect(duplicateCount).toBe(1);
    expect(unique).toHaveLength(0);
  });

  it("preserves distinct same-day flights lacking flight numbers when Flighty IDs differ", () => {
    const csv = [
      "Date,Airline,Flight,From,To,Canceled,Flight Flighty ID",
      "2025-04-12,BA,,LHR,CDG,false,uuid-a",
      "2025-04-12,BA,,LHR,CDG,false,uuid-b",
    ].join("\n");
    const legs = parseFlightyCsv(csv).rows.map((r) => r.leg!).filter(Boolean);
    const { unique, duplicateCount } = deduplicateFlightLegs([], legs);
    expect(duplicateCount).toBe(0);
    expect(unique).toHaveLength(2);
  });
});
