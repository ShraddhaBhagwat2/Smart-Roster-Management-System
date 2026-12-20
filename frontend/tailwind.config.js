
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6758D8",
          light: "#F0EDFF",
          dark: "#5143BB",
        },
        dark: "#171B2D",
      },
    },
  },
  plugins: [],
};
