import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './preview.css';
import { PreviewRoot } from './PreviewRoot.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreviewRoot />
  </StrictMode>,
);
