import { TileLayer } from "react-leaflet";

/**
 * Flightradar24-style basemap composite.
 *
 * Layers (bottom → top):
 *  1. Esri World Hillshade  — terrain relief, the shading FR24 uses.
 *  2. CARTO Voyager (no labels) — soft land/water tint, country borders.
 *  3. Esri World Boundaries and Places — ENGLISH place/country labels
 *     (CARTO/OSM labels render in each country's local language, which is
 *     why the previous map showed non-English names).
 */
export function FR24Basemap({ variant = "map" }: { variant?: "map" | "satellite" }) {
  const labels = (
    <TileLayer
      key="esri-labels-en"
      url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
      zIndex={450}
      attribution=""
    />
  );

  if (variant === "satellite") {
    return (
      <>
        <TileLayer
          key="esri-imagery"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          attribution='Imagery &copy; Esri &middot; ADS-B: OpenSky Network'
        />
        {labels}
      </>
    );
  }

  return (
    <>
      <TileLayer
        key="esri-hillshade"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}"
        attribution='Relief &amp; labels &copy; Esri &middot; Basemap &copy; CARTO, &copy; OpenStreetMap contributors &middot; ADS-B: OpenSky Network &middot; Radar: RainViewer'
      />
      <TileLayer
        key="carto-voyager-nolabels"
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png"
        subdomains={["a", "b", "c", "d"]}
        opacity={0.55}
        attribution=""
      />
      {labels}
    </>
  );
}
