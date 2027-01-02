import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// The same file the first version reads, so both always show the same builds.
const DATA = import.meta.env.DEV ? 'builds.json' : '../data/builds.json';
createRoot(document.getElementById('root')).render(<StrictMode><App dataUrl={DATA} /></StrictMode>);
