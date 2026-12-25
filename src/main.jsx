import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { Snackbar, Alert } from '@mui/material';
import { theme } from './theme';
import { AuthProvider } from './auth/AuthContext';
import AppRoutes from './AppRoutes';
import { setToastHandler } from './api/client';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function ToastHost() {
  const [toast, setToast] = useState(null);
  React.useEffect(() => {
    setToastHandler((msg, severity) => {
      setToast({ msg, severity });
    });
  }, []);
  return (
    <Snackbar
      open={Boolean(toast)}
      autoHideDuration={4000}
      onClose={() => setToast(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity={toast?.severity || 'info'} variant="filled" onClose={() => setToast(null)}>
        {toast?.msg}
      </Alert>
    </Snackbar>
  );
}

function Root() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
      <ToastHost />
    </ThemeProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root />);
