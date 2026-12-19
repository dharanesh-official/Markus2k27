/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        coral: '#E76F51', terracotta: '#E76F51', navy: '#172033', teal: '#087E8B',
        purple: '#9B5DE5', amber: '#E9A23B', slate: '#536273'
      }
    }
  },
  plugins: []
}