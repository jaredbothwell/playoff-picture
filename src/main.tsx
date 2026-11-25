import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initApp } from './app/store';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

initApp();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
