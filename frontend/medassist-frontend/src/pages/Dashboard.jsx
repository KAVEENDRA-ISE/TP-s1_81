import React from 'react';
import Navbar from '../components/Navbar';
import MedSearch from '../components/MedSearch';

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="p-6 max-w-6xl mx-auto">
        <MedSearch />
      </main>
    </div>
  );
}
