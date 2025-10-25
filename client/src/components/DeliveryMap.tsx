import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { Card } from "@/components/ui/card";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix for default marker icons in React-Leaflet
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface DeliveryMapProps {
  latitude: number;
  longitude: number;
  title?: string;
  description?: string;
}

export function DeliveryMap({ latitude, longitude, title, description }: DeliveryMapProps) {
  return (
    <Card className="overflow-hidden">
      <MapContainer
        center={[latitude, longitude]}
        zoom={15}
        scrollWheelZoom={false}
        style={{ height: "300px", width: "100%" }}
        data-testid="map-delivery-location"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]}>
          <Popup>
            {title && <div className="font-semibold">{title}</div>}
            {description && <div className="text-sm text-muted-foreground">{description}</div>}
            <div className="text-xs mt-1">
              📍 {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </Card>
  );
}
