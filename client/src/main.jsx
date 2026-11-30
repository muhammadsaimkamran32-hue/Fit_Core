
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';

// Context Providers
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { ThemeProvider } from './context/ThemeContext';
import { PublicSettingsProvider } from './context/PublicSettingsContext';

// System Components
import MaintenanceGate from './components/system/MaintenanceGate';

// Global Styles
import './styles/fonts.css';
import './styles/tokens-user.css';
import './styles/tokens-admin.css';
import './styles/base.css';
import './styles/animations.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/responsive.css';
import './styles/utilities.css';
import './styles/face.css';
import './styles/aiscan.css';
import './styles/theme-light.css';
import './styles/system.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <PublicSettingsProvider>
          <AuthProvider>
            <PreferencesProvider>
              <ThemeProvider>
                <MaintenanceGate>
                  <App />
                </MaintenanceGate>
              </ThemeProvider>
            </PreferencesProvider>
          </AuthProvider>
        </PublicSettingsProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
