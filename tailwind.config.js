/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		borderRadius: {
  			none: '0px',
  			sm: 'calc((var(--radius) - 4px) * var(--nm-corner, 1))',
  			DEFAULT: 'calc(0.25rem * var(--nm-corner, 1))',
  			md: 'calc((var(--radius) - 2px) * var(--nm-corner, 1))',
  			lg: 'calc(var(--radius) * var(--nm-corner, 1))',
  			xl: 'calc(0.75rem * var(--nm-corner, 1))',
  			'2xl': 'calc(1rem * var(--nm-corner, 1))',
  			'3xl': 'calc(1.5rem * var(--nm-corner, 1))',
  			full: '9999px'
  		},
  		colors: {
  			nm: {
  				page: 'var(--nm-page)',
  				canvas: 'var(--nm-canvas)',
  				panel: 'var(--nm-panel)',
  				chrome: 'var(--nm-chrome)',
  				header: 'var(--nm-header)',
  				sidebar: 'var(--nm-sidebar)',
  				hover: 'var(--nm-hover)',
  				'hover-strong': 'var(--nm-hover-strong)',
  				border: 'var(--nm-border)',
  				'border-strong': 'var(--nm-border-strong)',
  				divider: 'var(--nm-divider)',
  				text: 'var(--nm-text)',
  				'text-secondary': 'var(--nm-text-secondary)',
  				'text-muted': 'var(--nm-text-muted)',
  				'text-faint': 'var(--nm-text-faint)',
  				'text-subtle': 'var(--nm-text-subtle)',
  				label: 'var(--nm-label)',
  				overlay: 'var(--nm-overlay)',
  				edge: 'var(--nm-edge)',
  				input: 'var(--nm-input)',
  				option: 'var(--nm-option)',
  				'option-text': 'var(--nm-option-text)',
  				tooltip: 'var(--nm-tooltip)',
  				'tooltip-text': 'var(--nm-tooltip-text)',
  				terminal: 'var(--nm-terminal-bg)',
  				'terminal-text': 'var(--nm-terminal-text)',
  				'terminal-prompt': 'var(--nm-terminal-prompt)',
  				bin: 'var(--nm-bin)',
  			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			liquid: {
  				blue: '#3b82f6',
  				purple: '#8b5cf6',
  				pink: '#ec4899',
  				cyan: '#06b6d4',
  				emerald: '#10b981',
  				amber: '#f59e0b',
  				rose: '#f43f5e',
  			},
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			sans: ['var(--font-body)'],
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)']
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
