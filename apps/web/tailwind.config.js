/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        surface2: 'var(--surface2)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        accent: 'var(--red)',
        success: 'var(--green)',
        warning: 'var(--warning)',
      },
      fontFamily: {
        display: ['Instrument Serif', 'serif'],
        sans: ['DM Sans', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
      },
      borderRadius: {
        reference: '3px',
      },
      boxShadow: {
        reference: 'var(--shadow)',
      },
      transitionTimingFunction: {
        reference: 'var(--ease)',
      },
    },
  },
  plugins: [],
}