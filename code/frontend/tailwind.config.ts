import type { Config } from 'tailwindcss';

export const CATEGORY_COLORS: Record<string, { fg: string; bg: string; grad: string }> = {
  "模型":     { fg: "#3C3489", bg: "#EEEDFE", grad: "#F4F3FC" },
  "基础设施": { fg: "#085041", bg: "#E1F5EE", grad: "#EFFAF5" },
  "云":       { fg: "#0C447C", bg: "#E6F1FB", grad: "#F0F7FD" },
  "芯片":     { fg: "#712B13", bg: "#FAECE7", grad: "#FCF4F1" },
  "应用":     { fg: "#27500A", bg: "#EAF3DE", grad: "#F4F9EC" },
  "政策":     { fg: "#444441", bg: "#F1EFE8", grad: "#F7F6F2" },
  "default":  { fg: "#6B6862", bg: "#ECEAE4", grad: "#FDFCFA" },
};

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page:      '#FDFCFA',
        card:      '#FFFFFF',
        ink:       '#1F1E1C',
        'ink-secondary':'#6B6862',
        'ink-tertiary': '#A8A49C',
        'ink-dimmed':   '#B4B0A8',
        border:    '#ECEAE4',
        highlight: '#FAF3E0',
        'hot-dot': '#E24B4A',
        link:      '#2563EB',
      },
      fontFamily: {
        sans: ['"system-ui","PingFang SC","Microsoft YaHei",sans-serif'],
        mono: ['"JetBrains Mono","ui-monospace",monospace'],
      },
      fontSize: {
        'page-title': ['22px', { lineHeight: '1.3', fontWeight: '500' }],
        'section-title': ['16px', { lineHeight: '1.3', fontWeight: '500' }],
        'item-title': ['14.5px', { lineHeight: '1.4', fontWeight: '500' }],
        'body': ['13px', { lineHeight: '1.6', fontWeight: '400' }],
        'meta': ['12px', { lineHeight: '1.5', fontWeight: '400' }],
        'tag': ['11px', { lineHeight: '1.3', fontWeight: '500' }],
      },
      fontWeight: {
        normal: '400',
        medium: '500',
      },
      borderRadius: {
        card: '8px',
        tag: '999px',
        mark: '3px',
      },
      spacing: {
        'card-px': '16px',
        'card-py': '14px',
        'card-gap': '8px',
        'section-gap': '24px',
      },
    },
  },
  plugins: [],
} satisfies Config;
