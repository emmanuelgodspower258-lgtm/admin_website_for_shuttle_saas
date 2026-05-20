# Aster Admin Web

Responsive admin dashboard starter built with plain HTML, CSS, and JavaScript.

## What is included

- Sidebar + topbar navigation with mobile drawer behavior
- KPI cards (revenue, open orders, completion rate, average ticket)
- Revenue line chart drawn on canvas (last 7 days)
- Searchable + filterable orders table
- New order modal (adds orders to dashboard state)
- Team task manager with complete/remove interactions
- Local persistence using browser `localStorage`
- Intentional visual language with gradients, shape accents, and subtle entry animations

## Run locally

Use any static server from this folder:

```bash
python3 -m http.server 4173
```

Then open:

`http://localhost:4173`

You can also open `index.html` directly in a browser, but serving it locally is recommended.

## Files

- `index.html`: dashboard structure and semantic layout
- `styles.css`: theme variables, responsive layout, and component styles
- `app.js`: dashboard behavior, rendering, chart drawing, and persistence
