module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cg: { DEFAULT: '#003E88', 50: '#EEF4FB', 100: '#D6E4F5', 200: '#A9C6EA', 500: '#1F5BA8', 600: '#003E88', 700: '#002F69', 800: '#00244F', 900: '#001A3A' },
        crm: { DEFAULT: '#2D6FEB', 50: '#EAF1FE', 100: '#D6E4FB', 200: '#A9C6F5', 600: '#2D6FEB', 700: '#1F5BD8', 800: '#1A4DB8' },
        fundo: '#F7F8FC',
        borda: '#E3E8F2',
        flame: '#EE1B24',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(16,24,40,.04)' },
    },
  },
  plugins: [],
};
