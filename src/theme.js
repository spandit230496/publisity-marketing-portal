import { createTheme, responsiveFontSizes } from '@mui/material/styles';

// Publisity brand: WhatsApp-inspired green, clean SaaS feel.
const base = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#075E54', light: '#128C7E', dark: '#054c44' },
    secondary: { main: '#25D366' },
    background: { default: '#F0F2F5', paper: '#ffffff' },
    success: { main: '#25D366', light: '#5BE49B', dark: '#128C7E', 50: '#E8F9EF' },
    warning: { main: '#FFC107' },
    error: { main: '#EA4335' },
  },
  typography: {
    fontFamily: [
      '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto',
      '"Helvetica Neue"', 'Arial', 'sans-serif',
    ].join(','),
    h4: { fontWeight: 700 },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 10, minHeight: 44, padding: '10px 20px' },
        contained: { boxShadow: 'none' },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: { borderRadius: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.08)' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: { borderRadius: 10, margin: '2px 8px' },
      },
    },
  },
});

export const theme = responsiveFontSizes(base);
