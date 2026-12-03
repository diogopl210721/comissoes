export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cg: { DEFAULT: '#003E88', 50: '#EEF4FB', 100: '#D6E4F5', 200: '#A9C6EA', 500: '#1F5BA8', 600: '#003E88', 700: '#002F69', 800: '#00244F', 900: '#001A3A' },
        flame: '#EE1B24',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.08)' },
    },
  },
  plugins: [],
};
