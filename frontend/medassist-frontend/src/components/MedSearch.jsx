import React, { useState } from 'react';
import api from '../lib/api';
import ResultsList from './ResultsList';
import MapView from './MapView';

export default function MedSearch() {
  const [file, setFile] = useState(null);
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);

  const detectLocation = () => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLon(pos.coords.longitude.toFixed(6));
      },
      () => alert('Could not get location')
    );
  };

  const search = async () => {
    if (!file || !lat || !lon) return alert('Upload image and set location');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('prescription', file);
      fd.append('latitude', lat);
      fd.append('longitude', lon);
      const res = await api.post('/api/search-by-image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResults(res.data.results || []);
    } catch (err) {
      alert(err.response?.data?.message || 'Error searching');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="bg-white p-6 rounded-xl shadow">
        <h3 className="font-semibold mb-3">Upload Prescription</h3>
        <input type="file" onChange={e => setFile(e.target.files[0])} className="mb-3" />
        <input value={lat} onChange={e=>setLat(e.target.value)} placeholder="Latitude" className="w-full border p-2 rounded mb-2" />
        <input value={lon} onChange={e=>setLon(e.target.value)} placeholder="Longitude" className="w-full border p-2 rounded" />
        <div className="mt-3 flex gap-2">
          <button onClick={detectLocation} className="px-3 py-2 bg-slate-200 rounded">Detect</button>
          <button onClick={search} disabled={loading} className="px-3 py-2 bg-primary text-white rounded">{loading ? 'Searching...' : 'Search'}</button>
        </div>
      </div>

      <div className="lg:col-span-2">
        <MapView results={results} />
        <div className="mt-4 bg-white p-4 rounded-xl shadow">
          <ResultsList results={results} />
        </div>
      </div>
    </div>
  );
}
