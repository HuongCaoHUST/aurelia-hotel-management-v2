import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.jsx';
import './features/stage/sidebar-light.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
