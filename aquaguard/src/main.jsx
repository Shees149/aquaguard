import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/Guards';
import { isConfigured } from './supabase/client';
import './styles/base.css';
import './styles/layout.css';
import './styles/pages.css';

const Setup = () => (
  <div className="center-box">
    <h1>Almost there 💧</h1>
    <p>Create a <code>.env</code> file from <code>.env.example</code>, add your Supabase URL and key,
      then stop and restart <code>npm run dev</code>. See SETUP.md, steps 6–8.</p>
  </div>
);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      {isConfigured ? (
        <BrowserRouter>
          <AuthProvider><App /></AuthProvider>
        </BrowserRouter>
      ) : <Setup />}
    </ErrorBoundary>
  </StrictMode>,
);
