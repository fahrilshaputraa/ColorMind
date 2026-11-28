# Harbor Tokens

Design tokens exported from the Harbor design system.

## Light theme

```css
:root {
  --background: 0 0% 100%;
  --foreground: 222 47% 11%;
  --card: 0 0% 100%;
  --primary: 221 83% 53%;
  --primary-foreground: 0 0% 100%;
  --secondary: 210 40% 96%;
  --muted: 210 40% 96%;
  --muted-foreground: 215 16% 40%;
  --accent: 262 83% 58%;
  --accent-foreground: 0 0% 100%;
  --destructive: 0 72% 51%;
  --border: 214 32% 85%;
  --ring: 221 83% 53%;
  --radius: 12px;
  --font-sans: "DM Sans", system-ui, sans-serif;
  --font-heading: "Outfit", sans-serif;
  --font-mono: "Fira Code", monospace;
  --spacing: 4px;
}
```

## Dark theme

```css
.dark {
  --background: 222 47% 7%;
  --foreground: 210 40% 98%;
  --card: 222 47% 10%;
  --primary: 217 91% 65%;
  --primary-foreground: 222 47% 7%;
  --muted-foreground: 215 20% 70%;
  --border: 217 33% 24%;
}
```

## Usage notes

Tokens are consumed through Tailwind. Do not hard-code values in components.
