import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FDFBF8",
          100: "#FAF5EE",
          200: "#F3E9DC",
          300: "#E8D7C3",
        },
        rosewood: {
          50: "#FFF1F2",
          100: "#FFE4E6",
          200: "#FECDD3",
          300: "#FDA4AF",
          400: "#FB7185",
          500: "#E85D75",
          600: "#D4425C",
          700: "#B23048",
          800: "#8F273B",
          900: "#732232",
        },
        sage: {
          50: "#F4F7F4",
          100: "#E4ECE5",
          200: "#C8DACB",
          500: "#6B8F71",
          600: "#537559",
        },
        warmgray: {
          50: "#FAF9F7",
          100: "#F3F0EC",
          200: "#E6E0D8",
          300: "#CDC4BA",
          400: "#A89F95",
          500: "#847A70",
          600: "#62584F",
          700: "#473F38",
          800: "#302A25",
          900: "#1F1B18",
        },
      },
      fontFamily: {
        sans: [
          "Pretendard",
          "Apple SD Gothic Neo",
          "Malgun Gothic",
          "Noto Sans KR",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "sans-serif",
        ],
        serif: [
          "Noto Serif KR",
          "Nanum Myeongjo",
          "Batang",
          "Georgia",
          "serif",
        ],
      },
      spacing: {
        4.5: "1.125rem",
      },
      backdropBlur: {
        xs: "2px",
      },
      boxShadow: {
        xs: "0 1px 2px rgba(48, 42, 37, 0.05)",
        soft: "0 4px 24px -4px rgba(48, 42, 37, 0.06), 0 1px 3px rgba(48, 42, 37, 0.04)",
        card: "0 2px 14px -2px rgba(212, 66, 92, 0.07), 0 1px 2px rgba(48, 42, 37, 0.04)",
        float: "0 14px 40px -10px rgba(48, 42, 37, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
