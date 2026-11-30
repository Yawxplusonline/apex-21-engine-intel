# APEX 21-ENGINE INTEL

**System-League Games, 5-Minute Interval Terminal & Autonomous Tomorrow Auto-Rollover**

## Features
- **21-Pillar Syndicate Decision Core**: Dynamically evaluates all 21 engines (E1–E21) including xG & 5-Game Form, Implied Value & Steam, Overround %, Shannon Entropy (E16), and Match-Specific Federation Business & Play Patterns (E20–E21).
- **Strict System-League Rules**: Automatically excludes non-system leagues; 🇩🇰 **Denmark 1st Division** strictly gets **Over 1.5 Goals**, while all other system leagues strictly get **1X** or **X2**.
- **Autonomous Daily Rollover (00:00 GMT)**: Live GMT clock & rollover countdown automatically promotes Tomorrow's Games into Today's Live & Upcoming feed at midnight UTC (including cold-start rollover).
- **5-Minute Draw & Under 0.5 Goals Terminal**: Evaluates slow-start leagues under Betwinner 00:00–04:59 & 00:00–09:59 rules with odds floor ≥ 1.10, early-goal < 10%, and H2H shields.
- **Bookmaker Losing-Odds Detector & Counter-Trap Terminal**: Live 1/X/2 Overround %, Vig-Free probabilities, RLM drift detection, and counter-trap tips.
- **Win / Loss History & Settlement Ledger**: Auto-grades finished fixtures into `WON` / `LOST`, groups by date with Day Net units (100u flat stake), and supports quick FT settlement for custom/imported matches.
- **100% Autonomous Real-Time Live Feed**: Zero API keys required — continuously syncs real-time ESPN soccer scoreboards (scores, clocks, logos, 5-game form, live odds) every 30s via Server-Sent Events locally and Vercel Functions in the cloud.

## Running the App
- **One-click Windows launch**: Double-click `Launch-APEX-21-Engine.bat`
- **Production server**:
  ```bash
  npm run build
  npm start
  ```
  Then open `http://localhost:3000`
- **Development mode**:
  ```bash
  npm run dev
  ```
