import tailwindcssAnimate from 'tailwindcss-animate';
const config = {
    darkMode: ['class'],
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                background: '#0B0F19',
                surface: '#111827',
                card: '#151C2C',
                border: '#263244',
                primary: {
                    DEFAULT: '#6366F1',
                    hover: '#5558E6',
                    foreground: '#FFFFFF',
                },
                secondary: {
                    DEFAULT: '#22C55E',
                    foreground: '#062812',
                },
                foreground: '#F9FAFB',
                muted: {
                    DEFAULT: '#1E293B',
                    foreground: '#94A3B8',
                },
                danger: '#EF4444',
                warning: '#F59E0B',
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
                mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
            },
            boxShadow: {
                panel: '0 8px 30px rgba(0, 0, 0, 0.35)',
                glow: '0 0 24px rgba(99, 102, 241, 0.18)',
            },
        },
    },
    plugins: [tailwindcssAnimate],
};
export default config;
