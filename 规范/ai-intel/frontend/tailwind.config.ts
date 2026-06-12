// tailwind.config.ts —— DESIGN.md 1.x 节的代码化。改 token 必须先改 DESIGN.md。
import type { Config } from "tailwindcss";

export const CATEGORY_COLORS: Record<string, { bg: string; fg: string; grad: string }> = {
  模型:     { bg: "#EEEDFE", fg: "#3C3489", grad: "#F4F3FC" },
  基础设施: { bg: "#E1F5EE", fg: "#085041", grad: "#EFFAF5" },
  云:       { bg: "#E6F1FB", fg: "#0C447C", grad: "#F0F7FD" },
  芯片:     { bg: "#FAECE7", fg: "#712B13", grad: "#FCF4F1" },
  应用:     { bg: "#EAF3DE", fg: "#27500A", grad: "#F4F9EC" },
  政策:     { bg: "#F1EFE8", fg: "#444441", grad: "#F7F6F2" },
};

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "#FDFCFA",
        ink: { DEFAULT: "#1F1E1C", secondary: "#6B6862", tertiary: "#A8A49C", dimmed: "#B4B0A8" },
        line: "#ECEAE4",
        highlight: "#FAF3E0",
        hot: "#E24B4A",
        link: "#2563EB",
      },
      fontFamily: {
        sans: ["system-ui", "PingFang SC", "Microsoft YaHei", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: { card: "8px" },
    },
  },
  plugins: [],
};
export default config;
