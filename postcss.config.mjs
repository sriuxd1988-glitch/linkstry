/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    // Tailwind v4 also adds vendor prefixes, so autoprefixer is no longer needed
    '@tailwindcss/postcss': {},
  },
};

export default config;
