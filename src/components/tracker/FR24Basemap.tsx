import { TileLayer } from "react-leaflet";

/**
 * Satellite basemap composite.
 *
 * Layers (bottom → top):
 *  1. Esri World Imagery — high-resolution satellite imagery.
 *  2. Esri World Boundaries and Places — ENGLISH place/country labels.
 */
export function FR24Basemap() {
  return (
    <>
      <TileLayer
        key="esri-imagery"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        attribution="Imagery &copy; Esri &middot; ADS-B: OpenSky Network &middot; Radar: RainViewer"
      />
      <TileLayer
        key="esri-labels-en"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
        zIndex={450}
        attribution=""
      />
    </>
  );
}
