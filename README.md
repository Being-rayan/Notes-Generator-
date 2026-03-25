# Note Formatter AI

Note Formatter AI is a local Node.js app that:

- builds a formatting profile from one or more sample PDFs
- accepts a raw notes PDF
- generates a formatted A4 two-column PDF
- optionally uses Gemini for better document structuring

The app serves a browser UI at `http://localhost:3000`.

## Requirements

- Windows
- Node.js installed
- A modern browser

Tested in this workspace with:

- Node.js `v24.14.0`
- npm `11.9.0`

## Project layout

```text
note-formatter-ai/
|- backend/
|  |- app/
|  |- data/
|  `- server.js
|- package.json
`- start-note-formatter.cmd
```

Important runtime folders:

- `backend/data/style_samples` stores reference PDFs used to build the style profile
- `backend/data/exports` stores generated output PDFs
- `backend/data/uploads` stores temporary uploads during processing

## Quick start

If you just want to launch the app on Windows, run:

```bat
start-note-formatter.cmd
```

That script starts the server in a separate PowerShell window and opens the browser automatically.

## Manual run in Command Prompt, step by step

These steps are for a normal Windows Command Prompt (`cmd.exe`) window.

### 1. Open Command Prompt

- Press `Win + R`
- Type `cmd`
- Press `Enter`

### 2. Go to the project folder

Run:

```bat
cd /d C:\Users\rayan\OneDrive\Desktop\notesAutomation\note-formatter-ai
```

If you move the project later, replace the path with the new location.

### 3. Install dependencies

Run this the first time, or any time `package.json` changes:

```bat
npm install
```

### 4. Optional: set environment variables

You can run the app without a Gemini key. The key can also be entered in the browser UI.

If you want to set values in the current Command Prompt session, use:

```bat
set GEMINI_API_KEY=your_key_here
set GEMINI_MODEL=gemini-2.5-flash
set PORT=3000
```

Notes:

- `GEMINI_API_KEY` is optional
- `GEMINI_MODEL` defaults to `gemini-2.5-flash`
- `PORT` defaults to `3000`

### 5. Start the server

Use either of these commands:

```bat
npm start
```

or:

```bat
node backend\server.js
```

### 6. Wait for the startup message

When the server is ready, you should see:

```text
note-formatter-ai listening on http://localhost:3000
```

### 7. Open the app in your browser

Open:

```text
http://localhost:3000
```

### 8. Use the app

In the browser:

1. Upload style sample PDFs and rebuild the profile if needed.
2. Upload a raw notes PDF.
3. Optionally add a Gemini API key and extra instructions.
4. Generate and download the formatted PDF.

### 9. Stop the server

Go back to the Command Prompt window and press:

```text
Ctrl + C
```

## Manual run in PowerShell

If you use PowerShell and see a script policy error with `npm`, use:

```powershell
npm.cmd install
npm.cmd start
```

Or run the Windows launcher:

```powershell
.\start-note-formatter.cmd
```

## Available scripts

From the project root:

```bat
npm start
npm run dev
npm run rebuild-profile
npm run smoke
```

What they do:

- `npm start` starts the production server
- `npm run dev` starts the server with Node watch mode
- `npm run rebuild-profile` rebuilds the default style profile
- `npm run smoke` runs the smoke test script

## Troubleshooting

### Port 3000 is already in use

Start the app on another port:

```bat
set PORT=3001
npm start
```

Then open:

```text
http://localhost:3001
```

### PowerShell says scripts are disabled

Use Command Prompt instead, or run:

```powershell
npm.cmd install
npm.cmd start
```

### The app opens but formatting falls back

The formatter can still run without Gemini, but structured output may be less accurate. Supply a valid Gemini API key in the UI or through `GEMINI_API_KEY` if you want Gemini-assisted structuring.
