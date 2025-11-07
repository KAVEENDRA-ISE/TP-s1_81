import React from 'react';

export default function ResultsList({ results = [] }) {
  if (!results.length) return <p className="text-slate-500">No results yet</p>;

  return (
    <ul className="divide-y">
      {results.map(r => (
        <li key={r.medicineId} className="py-3 flex justify-between">
          <div>
            <div className="font-semibold">{r.medicineName}</div>
            <div className="text-sm text-slate-600">{r.pharmacyName}</div>
          </div>
          <div className="text-right">
            <div className="font-semibold">₹{r.price}</div>
            <div className="text-sm text-slate-500">{r.distanceKm} km</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
