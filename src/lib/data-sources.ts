// Cited, credible sources behind SkyTrack's live and reference data.
// Every number the app derives from an external dataset traces back to one of
// these entries so operators (and auditors) can verify provenance.

export type DataSource = {
  id: string;
  name: string;
  publisher: string;
  usedFor: string;
  url: string;
  licence: string;
  cadence: string;
};

export const DATA_SOURCES: DataSource[] = [
  {
    id: "opensky",
    name: "OpenSky Network — /states/all",
    publisher: "OpenSky Network Association",
    usedFor: "Live ADS-B aircraft positions, altitude, ground speed and heading on the tracker.",
    url: "https://opensky-network.org/apidoc/rest.html",
    licence: "Free for non-commercial research use; attribution required.",
    cadence: "Polled every 12 s (server-side cached)",
  },
  {
    id: "ourairports",
    name: "OurAirports airports.csv",
    publisher: "OurAirports (community dataset)",
    usedFor: "Airport identifiers, names, ICAO/IATA codes and coordinates for routing and map labels.",
    url: "https://ourairports.com/data/",
    licence: "Public domain (CC0).",
    cadence: "Refreshed on import",
  },
  {
    id: "noaa-metar",
    name: "Aviation Weather Center METAR/TAF",
    publisher: "NOAA / NWS Aviation Weather Center",
    usedFor: "Departure and arrival weather risk scoring: ceiling, visibility, wind and gust.",
    url: "https://aviationweather.gov/data/api/",
    licence: "US Government work — public domain.",
    cadence: "Hourly, with SPECI updates",
  },
  {
    id: "rainviewer",
    name: "RainViewer radar tiles",
    publisher: "RainViewer",
    usedFor: "Precipitation overlay on the live tracker.",
    url: "https://www.rainviewer.com/api.html",
    licence: "Free tier with attribution.",
    cadence: "Every 10 min",
  },
  {
    id: "icao-corsia",
    name: "ICAO CORSIA CO₂ Estimation and Reporting Tool factors",
    publisher: "International Civil Aviation Organization",
    usedFor: "Jet A-1 emission factor (3.16 kg CO₂ per kg fuel) used in carbon reporting and CORSIA exports.",
    url: "https://www.icao.int/environmental-protection/CORSIA/Pages/CERT.aspx",
    licence: "ICAO published standard — cited, not redistributed.",
    cadence: "Annual revision",
  },
  {
    id: "icao-annex6",
    name: "ICAO Annex 6 — Operation of Aircraft",
    publisher: "International Civil Aviation Organization",
    usedFor: "Maintenance release, journey log and operator record-keeping fields in the regulator export.",
    url: "https://www.icao.int/safety/airnavigation/Pages/Annex-6.aspx",
    licence: "Standards referenced by clause; document not redistributed.",
    cadence: "Amendment-driven",
  },
  {
    id: "easa-ftl",
    name: "EASA Flight Time Limitations (ORO.FTL, Subpart FTL)",
    publisher: "European Union Aviation Safety Agency",
    usedFor: "Maximum daily flight duty period tables driving crew duty-hour enforcement.",
    url: "https://www.easa.europa.eu/en/document-library/easy-access-rules/easy-access-rules-air-operations",
    licence: "Regulation (EU) 965/2012 — cited.",
    cadence: "Regulation amendments",
  },
  {
    id: "carto-esri",
    name: "CARTO Voyager + Esri World Hillshade basemaps",
    publisher: "CARTO / OpenStreetMap contributors, Esri",
    usedFor: "Terrain-relief map rendering under the traffic layer.",
    url: "https://carto.com/basemaps/",
    licence: "ODbL (OSM data) / Esri terms of use — attributed on map.",
    cadence: "Static tiles",
  },
];
