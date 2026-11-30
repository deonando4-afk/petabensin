/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#22352f",
        moss: "#547565",
        cream: "#f5f7f1",
        road: "#52615d",
        apricot: "#f3a978",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 18px 50px rgba(37, 59, 49, .10)",
      },
    },
  },
  plugins: [],
};
