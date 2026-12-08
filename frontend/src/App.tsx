import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Bookings from './pages/Bookings';
import Navbar from './components/Navbar';
import './index.css';

function App() {
  const [token, setToken] = React.useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = React.useState<any>(
    localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user') as string) : null
  );

  const handleLogin = (newToken: string, newUser: any) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <BrowserRouter>
      {token && <Navbar user={user} onLogout={handleLogout} />}
      <div className="app-container">
        <Routes>
          <Route 
            path="/auth" 
            element={!token ? <Auth onLogin={handleLogin} /> : <Navigate to="/" />} 
          />
          <Route 
            path="/" 
            element={token ? <Dashboard user={user} /> : <Navigate to="/auth" />} 
          />
          <Route 
            path="/bookings" 
            element={token ? <Bookings /> : <Navigate to="/auth" />} 
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
