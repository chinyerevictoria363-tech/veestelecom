/** @type {import('tailwindcss').Config} */
module.exports = {
  prefix: "tw-",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {},
    colors: {
      white: '#ffffff',
      dark: '#000000',
      main: '#080583',
      secondary: '#EBF4F9',
      tetiary: "#3FE8FF"
    }
  },
  plugins: [],
};
