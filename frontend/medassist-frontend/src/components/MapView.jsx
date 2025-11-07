import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import L from 'leaflet';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.3/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.3/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.3/images/marker-shadow.png',
});

export default function MapView({ results = [], userLocation }) {
  const center = userLocation || [12.9716, 77.5946];
  return (
    <div className="h-96 rounded-xl overflow-hidden">
      <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {userLocation && <CircleMarker center={userLocation} radius={8} pathOptions={{ color: '#0f766e' }} />}
        {results.map(r => (
          <Marker key={r.medicineId} position={[r.coordinates[1], r.coordinates[0]]}>
            <Popup>
              <div>
                <b>{r.medicineName}</b><br />
                {r.pharmacyName}<br />
                ₹{r.price} • {r.distanceKm} km
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
