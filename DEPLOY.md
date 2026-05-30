# WAM Budget Head Calculator — Deployment Guide

## What's in this folder
A fully self-contained React + Vite + Tailwind app.  
Build output goes to `dist/` — ready for any static host.

## Option 1 — Netlify (recommended, free, same as original)

1. Go to https://app.netlify.com → "Add new site" → "Deploy manually"
2. Drag and drop the **`dist/`** folder onto the Netlify drop zone
3. Done — you get a live URL instantly (e.g. https://your-app.netlify.app)

### OR — connect via Git for auto-deploy on every push:
1. Push this `deploy/` folder to a GitHub repo
2. Netlify → "Import from Git" → select repo
3. Build command: `npm run build`
4. Publish directory: `dist`
5. The `netlify.toml` already has this configured

## Option 2 — Replit (same as original live URL)

1. Create a new Replit → choose "Import from GitHub" or upload files
2. Upload all files from this `deploy/` folder
3. In Replit shell: `npm install && npm run build`
4. Set run command to: `npx serve dist`
5. Replit will give you a public URL

## Option 3 — Vercel

1. `npm install -g vercel`
2. Run `vercel` inside this folder
3. Follow prompts — framework: Vite, output: dist

## Local preview
```
npm install
npm run dev        # development server at http://localhost:5173
npm run build      # production build → dist/
npm run preview    # preview the production build
```

## Key features in this build
- 2–12 partners, editable names
- Profit OR Bill Amount toggle
- Budget Head Allocation 8:2:3 (Heads: 2059-80-001 / 2059-80-052 / 3054-03-337)
- Formula A (15%) and Formula B (16.65%) deduction tables
- **Deductions calculated on each partner's profit share** (not prorata)
- Road Sanctions preset (9 sanctions, ₹8,68,411)
- Save/load custom presets via localStorage
- Print / Save as PDF
