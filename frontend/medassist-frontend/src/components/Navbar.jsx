import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const nav = useNavigate();
  const user = JSON.parse(localStorage.getItem('medassist_user') || '{}');

  const logout = () => {
    localStorage.removeItem('medassist_token');
    localStorage.removeItem('medassist_user');
    nav('/login');
  };

  return (
    <header className="bg-white shadow">
      <div className="max-w-6xl mx-auto px-4 py-3 flex justify-between items-center">
        <h1 className="font-bold text-primary text-xl">💊 MedAssist</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm">{user.email || 'Guest'}</span>
          <button onClick={logout} className="text-sm text-primary hover:underline">Logout</button>
        </div>
      </div>
    </header>
  );
}
