/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--colors-background)",
        surface: {
          main: "var(--colors-surface-main)",
          accent: "var(--colors-surface-accent)",
          contrast: "var(--colors-surface-contrast)"
        },
        primary: {
          DEFAULT: "var(--colors-primary)",
          hovered: "var(--colors-primary-hovered)",
          pressed: "var(--colors-primary-pressed)",
          disabled: "var(--colors-primary-disabled)"
        },
        text: {
          accent: "var(--colors-text-accent-default)",
          main: "var(--colors-text-main)",
          secondary: "var(--colors-text-secondary)",
          "primary-disabled": "var(--colors-text-primary-disabled)"
        },
        icon: {
          primary: "var(--colors-icon-primary)",
          secondary: "var(--colors-icon-secondary)",
          active: "var(--colors-icon-active)",
          "disk-hovered": "var(--colors-icon-disk-hovered)",
          "disk-pressed": "var(--colors-icon-disk-pressed)"
        },
        divider: {
          main: "var(--colors-divider-main)"
        }
      },
      fontFamily: {
        heading: "var(--fonts-heading)",
        body: "var(--fonts-body)"
      },
      fontSize: {
        "2xs": "var(--fontSizes-2xs)",
        xs: "var(--fontSizes-xs)",
        s: "var(--fontSizes-s)",
        m: "var(--fontSizes-m)",
        l: "var(--fontSizes-l)",
        xl: "var(--fontSizes-xl)",
        "2xl": "var(--fontSizes-2xl)",
        "3xl": "var(--fontSizes-3xl)",
        "4xl": "var(--fontSizes-4xl)",
        "5xl": "var(--fontSizes-5xl)",
        "6xl": "var(--fontSizes-6xl)"
      },
      spacing: {
        1: "var(--space-1)",
        2: "var(--space-2)",
        3: "var(--space-3)",
        4: "var(--space-4)",
        5: "var(--space-5)",
        6: "var(--space-6)",
        7: "var(--space-7)",
        8: "var(--space-8)"
      },
      borderRadius: {
        xs: "var(--radius-xs)",
        s: "var(--radius-s)",
        m: "var(--radius-m)",
        l: "var(--radius-l)",
        xl: "var(--radius-xl)",
        pill: "var(--radius-pill)"
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)"
      }
    }
  },
  plugins: []
};
