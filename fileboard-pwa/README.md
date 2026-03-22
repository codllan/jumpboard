# File Board — Takeoff Tracker

A PWA for tracking takeoff foot placement in long jump and triple jump.  
Take a photo with a tape measure in frame, tap to calibrate and measure, and track athlete trends over time.

## Deploy to Vercel (free, ~3 minutes)

### Prerequisites
- A [GitHub](https://github.com) account
- A [Vercel](https://vercel.com) account (sign up free with GitHub)

### Steps

1. **Create a GitHub repo**
   - Go to https://github.com/new
   - Name it `fileboard` (or whatever you like)
   - Leave it public or private — either works
   - Click "Create repository"

2. **Upload these files to the repo**
   - On the repo page, click "uploading an existing file"
   - Drag the entire contents of this folder into the upload area
   - Click "Commit changes"

3. **Connect to Vercel**
   - Go to https://vercel.com/new
   - Click "Import" next to your `fileboard` repo
   - Framework Preset should auto-detect "Vite" — if not, select it
   - Click "Deploy"
   - Wait ~60 seconds for the build

4. **Install on your phone**
   - Open the Vercel URL on your phone's browser (e.g. `fileboard.vercel.app`)
   - **iOS**: Tap Share → "Add to Home Screen"
   - **Android**: Tap the menu → "Install app" or "Add to Home Screen"

That's it — you now have a full-screen app on your home screen that works offline.

## Local Development

```bash
npm install
npm run dev
```

## Tech Stack
- React 18 + Vite
- vite-plugin-pwa for offline support
- localStorage for data persistence
- Zero external dependencies at runtime
