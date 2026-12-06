import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
// SEED Sri Lanka design tokens — union of tokens used across the six original HTML pages.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'surface-lowest': '#FFFFFF',
        'surface-soft': '#F5F7F5',
        'surface-muted': '#EBEEF0',
        ink: '#14191F',
        'on-ink': '#FFFFFF',
        'ink-muted': '#525B66',
        'outline-subtle': '#E2E6E4',
        leaf: '#3D7A3C',
        'leaf-dark': '#285A29',
        'leaf-soft': '#689F58',
        'leaf-tint': '#E6F4EA',
        'on-leaf': '#FFFFFF',
        'on-leaf-tint': '#1B4D20',
        'amber-tint': '#FEF3C7',
        'on-amber-tint': '#78350F',
        'amber-solid': '#D97706',
        'coral-dot': '#E0533C',
        'lime-bar': '#84CC16',
        'red-alert': '#B91C1C',
        'on-red-alert': '#FFFFFF',
        'red-alert-tint': '#FEE2E2',
        'on-red-alert-tint': '#7F1D1D',
        'water-blue': '#0284C7',
        'water-tint': '#E0F2FE',
        'on-water-tint': '#075985',
      },
      fontFamily: {
        headline: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'headline-lg': ['28px', { lineHeight: '34px', letterSpacing: '-0.4px', fontWeight: '700' }],
        'headline-md': ['22px', { lineHeight: '28px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'display-sm': ['26px', { lineHeight: '32px', letterSpacing: '-0.4px', fontWeight: '700' }],
        'title-md': ['15px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '500' }],
      },
    },
  },
  plugins: [forms],
};
