// Complete 87-Club Domestic League vs. International / Continental Strength & Weakness Intelligence
// Feeds directly into:
// - Engine E4 (Tactical, Pitch/Climate, Away Fortress Fragility, Neutral-Venue & Altitude Traps)
// - Engine E13 (Recovery, Travel & Post-Continental Hangover Detection)
// - MatchCard & 21-Engine AuditModal live Domestic vs. International scouting panels

export const TEAM_PROFILES = [
  // ======================== 1. EUROPE TOP-5 & UEFA ELITE (29) ========================
  {
    name: 'Manchester City',
    pattern: /manchester city|\bman city\b/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'Suffocating Etihad possession, high home PPG & relentless territorial control.',
      weakness: 'Vulnerable to direct counters without holding #6; short pre-match odds (<1.12).',
    },
    international: {
      strength: 'Elite 2-leg game control at Etihad & high shot volume vs European peers.',
      weakness: 'Away knockout transitions against elite pace (Real Madrid, Bayern, PSG).',
    },
    bestAction: 'Home 1X via Live Sniper (≥1.18); skip short pre-match ML.',
    flags: { highLineExposure: true },
  },
  {
    name: 'Arsenal',
    pattern: /\barsenal\b/i,
    region: 'UEFA · England',
    domestic: {
      strength: '100% home fortress, league-best set-piece xG (E11) & elite rest-defense.',
      weakness: 'Can stall (0–0 / 1–1) away against compact low blocks when creators are muted.',
    },
    international: {
      strength: 'Disciplined defensive structure & corner threat travel well in UCL groups.',
      weakness: 'Cautious in away UCL knockout ties; struggles to kill ties early on the road.',
    },
    bestAction: 'Home 1X Fortress; Away X2 only when ≥1.20.',
    flags: {},
  },
  {
    name: 'Liverpool',
    pattern: /\bliverpool\b/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'Explosive transitions, Anfield cauldron surge (E18) & elite 2nd-half fitness.',
      weakness: 'Concedes early counters if high press is bypassed; heavy fixture rotation.',
    },
    international: {
      strength: 'Historic Anfield European DNA; thrives in open end-to-end UCL tempo.',
      weakness: 'Vulnerable away in hostile Southern European cauldrons defending leads.',
    },
    bestAction: 'Anfield 1X / Live Over 1.5 when 0–0 at 25\'.',
    flags: {},
  },
  {
    name: 'Chelsea',
    pattern: /\bchelsea\b/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'High attacking volume, deep 5-sub bench (E12) & strong vs bottom-half.',
      weakness: 'Young-squad defensive lapses & high variance vs physical set-piece teams.',
    },
    international: {
      strength: 'Deep squad rotates effortlessly through European group stages.',
      weakness: 'Inexperienced spine (E3) under extreme away UCL knockout pressure.',
    },
    bestAction: 'Home 1X ≥1.20 or Live Over 1.5; avoid short pre-match ML.',
    flags: {},
  },
  {
    name: 'Aston Villa',
    pattern: /aston villa/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'Structured Emery offside trap, Villa Park fortress & strong set-pieces.',
      weakness: 'Post-UCL Sunday hangover dips (E13) immediately after European travel.',
    },
    international: {
      strength: 'Elite Unai Emery knockout tactical prep & deadly counter-attacking underdog.',
      weakness: 'High defensive line punished away by elite UCL speedsters.',
    },
    bestAction: 'Home 1X on full rest (≥4d); fade/skip right after away Europe.',
    flags: { postContinentalHangover: true, highLineExposure: true },
  },
  {
    name: 'Newcastle United',
    pattern: /newcastle( united)?\b/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'Ferocious St. James\' Park intensity (E17/E18) & physical home xG dominance.',
      weakness: 'Sharply weaker away from home; midfield legs fade in 2-game weeks.',
    },
    international: {
      strength: 'St. James\' Park overwhelms continental sides unused to EPL physicality.',
      weakness: 'Struggles to control possession away in Europe; naive away management.',
    },
    bestAction: 'Strong Home 1X (TOP PICK tier); avoid Away straight wins.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'Tottenham Hotspur',
    pattern: /tottenham|\bspurs\b/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'High-tempo attack & strong 2nd-half goal surge as opponents tire (2H > 1H).',
      weakness: 'Fragile high line & set-piece xGA (E11); prone to wild shock losses.',
    },
    international: {
      strength: 'Open matches reliably produce Over 1.5 & 2H > 1H splits.',
      weakness: 'Lacks knockout cynicism; collapses mentally in decisive away ties.',
    },
    bestAction: 'Prioritize 2H > 1H & 0–0 HT Pivot; skip 1X/X2 traps.',
    flags: { highLineExposure: true },
  },
  {
    name: 'Barcelona',
    pattern: /barcelona/i,
    region: 'UEFA · Spain',
    domestic: {
      strength: '4.0 GF/g (92.9% W, 100% O1.5), relentless youth press & elite La Liga xG.',
      weakness: 'High offside line concedes 1.1+ GA/g; post-UCL 1–1 draw trap & <1.15 odds.',
    },
    international: {
      strength: 'High-scoring spectacles; overwhelms mid-tier UCL sides on technical tempo.',
      weakness: 'High line exposed by elite UCL transition forwards in knockouts.',
    },
    bestAction: 'Over 1.5 Goals (Ex-O2.5) when xG ≥2.80; 1X via Sniper only.',
    flags: { postContinentalHangover: true, highLineExposure: true },
  },
  {
    name: 'Real Madrid',
    pattern: /real madrid/i,
    region: 'UEFA · Spain',
    domestic: {
      strength: 'Clutch finishing, 10-game win streak, late-goal bench depth & Bernabéu floor.',
      weakness: 'Flat away starts vs physical low-block La Liga sides (Getafe, Mallorca).',
    },
    international: {
      strength: '#1 international club mentality globally; thrives in UCL knockouts & chaos.',
      weakness: 'Concedes high 1H xGA away before turning games around after 65\'.',
    },
    bestAction: '1X/X2 via Sniper; elite live comeback angle if 0–0 / trailing at HT.',
    flags: { intlOverperformer: true },
  },
  {
    name: 'Atlético Madrid',
    pattern: /atl[eé]tico madrid/i,
    region: 'UEFA · Spain',
    domestic: {
      strength: 'Metropolitano fortress (78.6% W), elite compactness & game-state control.',
      weakness: 'Away La Liga grinds (1–0 / 1–1) & conservative when protecting 1-goal leads.',
    },
    international: {
      strength: 'Built for 2-leg knockouts; brutal home defensive record & set-piece threat.',
      weakness: 'Significantly weaker away in Europe; struggles chasing 2-goal deficits.',
    },
    bestAction: 'Metropolitano Home 1X; avoid high away goal totals.',
    flags: { homeFortressAwayFragile: true },
  },
  {
    name: 'Inter Milan',
    pattern: /inter( milan|nazionale)?\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: '100% San Siro win record, best 3-5-2 structure in Italy & deep bench.',
      weakness: 'Coppa Italia / post-UCL rotation draws (1–1) & unplayable <1.10 odds.',
    },
    international: {
      strength: 'Elite European tactical maturity; absorbs pressure & hits on wing-backs.',
      weakness: 'Ageing core can tire late against extreme high-press UCL teams in 2nd legs.',
    },
    bestAction: 'Home 1X at Live ≥1.18 (never @1.05); watch Cup rotation (E2).',
    flags: { postContinentalHangover: true, cupRotationRisk: true },
  },
  {
    name: 'AC Milan',
    pattern: /\bac milan\b|\bmilan\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: '100% Over 1.5 hit rate, explosive left-flank transitions & steady scoring.',
      weakness: 'Defensive concentration lapses & inconsistent midfield shield.',
    },
    international: {
      strength: 'Counter-attacking pace excels in open UCL matches vs possession giants.',
      weakness: 'Exposed away in Europe when forced to defend deep for long spells.',
    },
    bestAction: 'Live Over 0.5 (20\'–30\' 0–0 ≥1.18) or X2 value vs bottom-half.',
    flags: {},
  },
  {
    name: 'Juventus',
    pattern: /juventus/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: 'Ultra-low xGA, disciplined tactical shape & elite 1X/X2 unbeaten floor.',
      weakness: 'Draw-magnet risk (0–0 / 1–1) against deep Serie A parked buses.',
    },
    international: {
      strength: 'Hard to break down in UCL groups; strong clean-sheet probability at home.',
      weakness: 'Lacks firepower to outscore top UCL title contenders in knockouts.',
    },
    bestAction: 'Pure 1X/X2 double-chance specialist (protects against draws).',
    flags: {},
  },
  {
    name: 'Atalanta',
    pattern: /atalanta/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: 'Relentless man-to-man press, top Serie A attacking xG & strong away goals.',
      weakness: 'Man-marking leaves huge space when legs are heavy; shock home losses.',
    },
    international: {
      strength: 'Elite European disruptor (UEL champions); continental peers hate 1v1 press.',
      weakness: 'High-variance scorelines vs elite press-resistant UCL midfields.',
    },
    bestAction: 'X2/1X when rested + strong Over 1.5 candidate.',
    flags: { intlOverperformer: true },
  },
  {
    name: 'Napoli',
    pattern: /\bnapoli\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: 'Intense Maradona home cauldron (E17/E18), compactness & sharp counters.',
      weakness: 'Static possession can stall against deep Serie A low blocks.',
    },
    international: {
      strength: 'Strong home European record fueled by atmosphere & tactical discipline.',
      weakness: 'Historically underperforms in away UCL knockouts vs physical giants.',
    },
    bestAction: 'Maradona Home 1X (≥1.18); cautious away in Europe.',
    flags: { homeFortressAwayFragile: true },
  },
  {
    name: 'AS Roma',
    pattern: /\bas roma\b|\broma\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: 'Strong Olimpico backing, aerial set-piece threat (E11) & defensive grit.',
      weakness: 'Poor away league form vs home; heavy derby card volatility (E7).',
    },
    international: {
      strength: 'Elite UEL/UECL knockout specialists — repeatedly outperform domestic form.',
      weakness: 'Away knockout legs rely heavily on low-block survival (0–0 / 1–0).',
    },
    bestAction: 'Olimpico Home 1X; strong 2-leg European home-leg angle.',
    flags: { homeFortressAwayFragile: true, intlOverperformer: true },
  },
  {
    name: 'Lazio',
    pattern: /\blazio\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: 'Unbeaten 11W–2D–0L (84.6% W), slick vertical passing & clinical efficiency.',
      weakness: 'Thinner bench depth (E12) than Inter/Juve; fatigue risk across 3 fronts.',
    },
    international: {
      strength: 'Vertical counters thrive in Europa/UCL group games at Olimpico.',
      weakness: 'Thin bench triggers drop-offs in away knockouts & the weekend game after.',
    },
    bestAction: 'Ride 1X/X2 domestic run; strictly check E13 post-Europe rest hours.',
    flags: { postContinentalHangover: true },
  },
  {
    name: 'FC Bayern Munich',
    pattern: /bayern( munich| m[uü]nchen)?\b/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: 'Overwhelming Bundesliga xG dominance, ruthless wings & Allianz win floor.',
      weakness: 'Unplayable pre-match odds (1.05–1.12); DFB-Pokal shock & high-line counters.',
    },
    international: {
      strength: 'Perennial UCL semifinal threat; dominant Allianz Arena record & intensity.',
      weakness: 'High line punished on transitions in away UCL knockouts (Spain/England).',
    },
    bestAction: 'Never stake @1.07 pre-match; wait for Live ≥1.18 or skip Cups.',
    flags: { cupRotationRisk: true, highLineExposure: true },
  },
  {
    name: 'Bayer Leverkusen',
    pattern: /leverkusen/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '90.9% O2.5 / 100% O1.5, high-tempo pressing & elite late-goal resilience.',
      weakness: 'High line concedes 1+ regularly (BTTS); occasional draws under rotation.',
    },
    international: {
      strength: 'Dynamic ball progression troubles European midfields; almost never blank.',
      weakness: 'Vulnerable to physical man-marking or clinical counters in finals.',
    },
    bestAction: 'Flagship Over 1.5 Goals (Ex-O2.5); 1X/X2 when ≥1.20.',
    flags: { highLineExposure: true },
  },
  {
    name: 'Borussia Dortmund',
    pattern: /dortmund/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '81k Yellow Wall home fortress (E17/E18), explosive pace & strong home xG.',
      weakness: 'Notorious away domestic frailty — routinely drops points at mid/low clubs.',
    },
    international: {
      strength: 'Consistently overperforms domestic form in UCL knockouts (compact + pace).',
      weakness: 'Switches off defensively in Bundesliga games flanking big UCL nights.',
    },
    bestAction: 'Home 1X ONLY in Bundesliga; fade/avoid Away domestic ML.',
    flags: { homeFortressAwayFragile: true, intlOverperformer: true },
  },
  {
    name: 'RB Leipzig',
    pattern: /leipzig/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '100% Over 1.5 hit rate, ferocious counter-pressing & athletic transitions.',
      weakness: 'Struggles vs deep low-blocks; inconsistent clean sheets.',
    },
    international: {
      strength: 'Athletic pace punishes slow European build-ups; reliable scoring floor.',
      weakness: 'Fades away in UCL against elite composure & hostile crowd pressure.',
    },
    bestAction: 'Live Over 0.5 (20\'–30\' 0–0 ≥1.18) & Home 1X ≥1.20.',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'Paris Saint-Germain',
    pattern: /paris saint[- ]germain|\bpsg\b/i,
    region: 'UEFA · France',
    domestic: {
      strength: 'Dominant Ligue 1 technical gap (75% W), deep bench & high home win floor.',
      weakness: 'Routine rotation/complacency right before UCL weeks (1–1 traps); <1.15 odds.',
    },
    international: {
      strength: 'Explosive wing talent can dismantle anyone at Parc des Princes.',
      weakness: 'Historic mental & structural fragility under sustained away UCL pressure.',
    },
    bestAction: 'Avoid pre-UCL league traps; wait for Live Sniper ≥1.18.',
    flags: { postContinentalHangover: true, cupRotationRisk: true },
  },
  {
    name: 'Sporting CP',
    pattern: /sporting( cp| lisbon)?\b/i,
    region: 'UEFA · Portugal',
    domestic: {
      strength: 'Ruthless Primeira Liga consistency, structured 3-4-3 & lethal striker xG.',
      weakness: 'Very short domestic odds (1.08–1.15); vulnerable to intense counter-press.',
    },
    international: {
      strength: 'Modern pressing structure competes well vs Top-5 clubs at Alvalade.',
      weakness: 'Away intensity jump in England/Spain exposes back-3 wide channels.',
    },
    bestAction: '1X via Live Sniper (≥1.18) or Over 1.5 vs open sides.',
    flags: {},
  },
  {
    name: 'Benfica',
    pattern: /benfica/i,
    region: 'UEFA · Portugal',
    domestic: {
      strength: '100% 2H > 1H record (12/12), Da Luz pressure & strong 5-sub bench (E12).',
      weakness: 'Slow 1st halves vs Primeira Liga buses (actually boosts 2H > 1H!).',
    },
    international: {
      strength: 'Huge European pedigree, Da Luz atmosphere & strong group-stage scoring.',
      weakness: 'Defensively exposed away against elite UCL superclubs.',
    },
    bestAction: 'Flagship 2H > 1H & 0–0 HT Pivot club + Home 1X Sniper.',
    flags: { intlOverperformer: true },
  },
  {
    name: 'FC Porto',
    pattern: /\b(fc )?porto\b/i,
    region: 'UEFA · Portugal',
    domestic: {
      strength: 'Estádio do Dragão fortress, elite defensive grit & ruthless consistency.',
      weakness: 'Can struggle breaking 10-man buses early; very short domestic odds.',
    },
    international: {
      strength: 'Elite European knockout battlers — masters of tempo control & home legs.',
      weakness: 'Away UCL trips vs top possession sides can turn lopsided.',
    },
    bestAction: 'Dragão Home 1X; tight-margin / slow-start specialist.',
    flags: { intlOverperformer: true },
  },
  {
    name: 'PSV Eindhoven',
    pattern: /\bpsv\b/i,
    region: 'UEFA · Netherlands',
    domestic: {
      strength: 'Eredivisie goal machine, huge home xG diff & relentless pressing.',
      weakness: 'Open defensive transitions when full-backs push high; <1.12 ML traps.',
    },
    international: {
      strength: 'High-tempo Philips Stadion nights produce goals & upsets.',
      weakness: 'Naive defensive spacing punished brutally away in UCL.',
    },
    bestAction: 'Home Over 1.5 / Live Sniper 1X; avoid away UCL clean sheets.',
    flags: { intlAwayFragile: true, highLineExposure: true },
  },
  {
    name: 'Feyenoord',
    pattern: /feyenoord/i,
    region: 'UEFA · Netherlands',
    domestic: {
      strength: 'De Kuip cauldron energy (E18), high pressing & physical vertical play.',
      weakness: 'Drops surprise points away at organized Eredivisie mid-table clubs.',
    },
    international: {
      strength: 'Thrives as high-energy European underdog at De Kuip; strong O1.5 profile.',
      weakness: 'Concedes heavily away in UCL against elite finishing.',
    },
    bestAction: 'De Kuip Home 1X (≥1.18) & Live Over 1.5.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'Galatasaray',
    pattern: /galatasaray/i,
    region: 'UEFA · Turkey',
    domestic: {
      strength: 'Unbeaten 10W–2D–0L (83% W), ferocious RAMS Park cauldron & elite attack.',
      weakness: 'Open midfield transition gaps; volatile card-heavy Istanbul derbies (E7).',
    },
    international: {
      strength: 'Terrifying Istanbul home atmosphere rattles Top-5 European visitors.',
      weakness: 'High-risk away European defense — routinely concedes 2–3+ on the road.',
    },
    bestAction: 'RAMS Park Home 1X Fortress; avoid away European clean-sheet/ML bets.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'Panathinaikos',
    pattern: /panathinaikos/i,
    region: 'UEFA · Greece',
    domestic: {
      strength: 'Dominant 11/12 (92% W) run, defensive discipline & clinical home edge.',
      weakness: 'Short domestic odds (1.12–1.20) & tense Athens derby card volatility.',
    },
    international: {
      strength: 'Disciplined low-block tough to break down in UECL/UEL home legs.',
      weakness: 'Limited attacking ceiling away against Top-5 European clubs.',
    },
    bestAction: 'Domestic 1X/X2 via Sniper (≥1.18); tight 1X/Under in Europe.',
    flags: {},
  },

  // ======================== 2. STEP-DOWN GOAL CLUBS (17) ========================
  {
    name: 'FC Vaduz',
    pattern: /vaduz/i,
    region: 'UEFA · Switzerland/LIE',
    domestic: {
      strength: '15/15 Over 2.5 (100%) — wide-open attacking play guarantees chances at both ends.',
      weakness: 'Leaky defense makes 1X/X2 unreliable (can lose 2–3 as easily as win 3–2).',
    },
    international: {
      strength: 'Open UECL qualifier underdog style produces high-scoring ties.',
      weakness: 'Large talent gap — frequently concedes 2–3+ away in UECL.',
    },
    bestAction: 'Pure Over 1.5 Goals (Ex-O2.5); never trust straight ML.',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'FC Liefering',
    pattern: /liefering/i,
    region: 'UEFA · Austria 2. Liga',
    domestic: {
      strength: '100% Over 2.5 — Red Bull Salzburg youth academy non-stop vertical press.',
      weakness: 'Youth naivety & zero game-management causes constant defensive collapses.',
    },
    international: {
      strength: 'Ineligible for senior UEFA (youth UEFA Youth League mirrors same 3+ goal DNA).',
      weakness: 'N/A for senior international competition.',
    },
    bestAction: 'Pure Over 1.5 Goals (Ex-O2.5) when Combined xG ≥2.80.',
    flags: {},
  },
  {
    name: 'FC Augsburg',
    pattern: /augsburg/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '90.9% O2.5 / 100% O1.5 — chaotic high-scoring Bundesliga matches.',
      weakness: 'Concedes heavily away; <20% clean-sheet rate.',
    },
    international: {
      strength: 'Physical style disrupts technical sides at home in rare European ties.',
      weakness: 'Lacks European squad depth & technical composure.',
    },
    bestAction: 'Over 1.5 Goals (especially vs attacking Bundesliga sides).',
    flags: {},
  },
  {
    name: 'Al Sadd',
    pattern: /al[- ]?sadd/i,
    region: 'AFC · Qatar',
    domestic: {
      strength: '90.9% O2.5 in a 73%+ O2.5 league; dominates Qatar Stars League possession.',
      weakness: 'Defensive complacency concedes cheap goals to weaker Qatari clubs.',
    },
    international: {
      strength: 'Experienced AFC Champions League Elite competitor with strong Doha scoring.',
      weakness: 'Exposed defensively away in Saudi Arabia, Iran & East Asia.',
    },
    bestAction: 'Over 1.5 Goals domestically & in Doha AFC home ties.',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'Maccabi Haifa',
    pattern: /maccabi haifa/i,
    region: 'UEFA · Israel',
    domestic: {
      strength: '90.9% O2.5 (10/11), aggressive front-foot football & Sammy Ofer volume.',
      weakness: 'High line concedes counters; occasional title-race volatility.',
    },
    international: {
      strength: 'Fearless attacking UEFA approach consistently produces goals.',
      weakness: 'Neutral-venue UEFA hosting removes home edge; concedes heavily vs Top-5.',
    },
    bestAction: 'Over 1.5 Goals domestically; downgrade Home 1X in neutral UEFA venues.',
    flags: { neutralVenuePenalty: true, intlAwayFragile: true },
  },
  {
    name: 'Maccabi Petah Tikva',
    pattern: /petah tikva/i,
    region: 'UEFA · Israel',
    domestic: {
      strength: '90.9% O2.5 (10/11), wide-open transitions & high BTTS rate.',
      weakness: '<20% clean-sheet rate & inconsistent finishing vs top Israeli clubs.',
    },
    international: {
      strength: 'Open matches with goals at both ends in rare UEFA qualifiers.',
      weakness: 'Neutral-venue disadvantage & heavily outclassed defensively in Europe.',
    },
    bestAction: 'Over 1.5 Goals only (avoid 1X/X2).',
    flags: { neutralVenuePenalty: true, intlAwayFragile: true },
  },
  {
    name: 'Viking FK',
    pattern: /\bviking\b/i,
    region: 'UEFA · Norway',
    domestic: {
      strength: '100% Home O2.5, high-tempo Norwegian attack & artificial-turf edge (E4).',
      weakness: 'Away form shakier; open transitions concede regularly.',
    },
    international: {
      strength: 'Strong artificial-turf home edge in summer UECL qualifiers.',
      weakness: 'Inexperienced in away European legs & mid-season schedule fatigue.',
    },
    bestAction: 'Home Over 1.5 Goals fortress; avoid away clean-sheet bets.',
    flags: {},
  },
  {
    name: 'Kongsvinger',
    pattern: /kongsvinger/i,
    region: 'UEFA · Norway 2',
    domestic: {
      strength: '100% Home O2.5 in Norway 1. Divisjon; fast direct vertical play.',
      weakness: 'Leaky backline makes match-result picks high variance.',
    },
    international: {
      strength: 'N/A (Domestic 2nd-tier club).',
      weakness: 'No international competition.',
    },
    bestAction: 'Home Over 1.5 Goals only.',
    flags: {},
  },
  {
    name: 'TSG Hoffenheim',
    pattern: /hoffenheim/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '100% O1.5; commits numbers forward relentlessly, almost never plays 0–0.',
      weakness: 'Chronically leaky defense & weak away consistency.',
    },
    international: {
      strength: 'Open Europa League fixtures consistently deliver 2+ goals.',
      weakness: 'Soft defensive underbelly away in Europe; collapses under high press.',
    },
    bestAction: 'Live Over 0.5 (20\'–30\' 0–0 ≥1.18) or O1.5 when xG ≥2.80.',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'Fiorentina',
    pattern: /fiorentina/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: '100% O1.5 in Serie A, strong Franchi attacking volume & proactive play.',
      weakness: 'Counter-attack exposure & post-UECL Sunday fatigue dips (E13).',
    },
    international: {
      strength: 'Proven UECL knockout powerhouse (multiple finals); scores reliably.',
      weakness: 'Concedes soft set-piece goals & struggles closing out big finals.',
    },
    bestAction: 'Live Over 0.5 (≥1.18) & Home 1X on full rest.',
    flags: { postContinentalHangover: true, intlOverperformer: true },
  },
  {
    name: 'Sassuolo',
    pattern: /sassuolo/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: '100% O1.5; technical vertical play creates chances at both ends.',
      weakness: 'Weak defensive structure vs physical or clinical strikers.',
    },
    international: {
      strength: 'Open tactical identity in rare European outings.',
      weakness: 'Lacks European defensive organization.',
    },
    bestAction: 'Live Over 0.5 (20\'–30\' 0–0 ≥1.18).',
    flags: {},
  },
  {
    name: 'Torino',
    pattern: /\btorino\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: '100% O1.5 floor in 2026/27 paired with physical midfield pressing.',
      weakness: 'Can bog down into 1–0 / 1–1 grinds against bottom-three low blocks.',
    },
    international: {
      strength: 'Physical duel intensity in rare European appearances.',
      weakness: 'Limited squad depth for dual domestic + continental schedules.',
    },
    bestAction: 'Live Over 0.5 (≥1.18) — verify Low-Block Visitor Shield.',
    flags: {},
  },
  {
    name: 'Brentford',
    pattern: /brentford/i,
    region: 'UEFA · England',
    domestic: {
      strength: '12/12 O1.5 (100%), lethal set-pieces (E11) & fast direct Gtech starts.',
      weakness: 'Concedes regularly away; low clean-sheet rate.',
    },
    international: {
      strength: 'Set-piece model would travel well in European competition.',
      weakness: 'Thin squad depth if stretched across continental travel.',
    },
    bestAction: 'Live Over 0.5 (≥1.18) & Home O1.5 vs open visitors.',
    flags: {},
  },
  {
    name: 'Brighton & Hove Albion',
    pattern: /brighton/i,
    region: 'UEFA · England',
    domestic: {
      strength: 'Leads EPL goal involvement (26 goals in 12), elite build-up & 100% O1.5.',
      weakness: 'Fearless high line & build-up from back invites counter goals.',
    },
    international: {
      strength: 'Fearless possession produces open high-goal UEL ties.',
      weakness: 'Exposed against clinical continental counter-attackers (e.g., Roma).',
    },
    bestAction: 'Live Over 0.5 (≥1.18) & Over 1.5 in open matchups.',
    flags: { highLineExposure: true },
  },
  {
    name: 'Hearts',
    pattern: /\bhearts\b|heart of midlothian/i,
    region: 'UEFA · Scotland',
    domestic: {
      strength: '14/14 O1.5 (100%) in Scottish Premiership; aggressive Tynecastle crowd.',
      weakness: 'Defensively vulnerable vs Old Firm & on away trips.',
    },
    international: {
      strength: 'Intense Tynecastle European nights produce open matches & goals.',
      weakness: 'Outmatched technically away in UECL group play.',
    },
    bestAction: 'Live Over 0.5 (20\'–30\' 0–0 ≥1.18); skip <1.10 pre-match.',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'RC Strasbourg',
    pattern: /strasbourg/i,
    region: 'UEFA · France',
    domestic: {
      strength: '100% O1.5 in Ligue 1; energetic young squad plays rapid transitions.',
      weakness: 'Inexperienced defending creates volatile results & high GA.',
    },
    international: {
      strength: 'Youth press suits open UEFA group games.',
      weakness: 'Lacks veteran continental game-management.',
    },
    bestAction: 'Live Over 0.5 (≥1.18) / O1.5 vs open Ligue 1 sides.',
    flags: {},
  },
  {
    name: 'Le Mans',
    pattern: /le mans/i,
    region: 'UEFA · France 2',
    domestic: {
      strength: '100% O1.5 hit rate; consistent attacking output in French domestic play.',
      weakness: 'Lower-tier defensive variance makes match-winner picks risky.',
    },
    international: {
      strength: 'N/A (Domestic French club).',
      weakness: 'No international competition.',
    },
    bestAction: 'Live Over 0.5 (20\'–30\' 0–0 ≥1.18) only.',
    flags: {},
  },

  // ======================== 3. 2H > 1H ANCHOR CLUBS (9 ADDITIONAL) ========================
  {
    name: 'Gamba Osaka',
    pattern: /gamba osaka/i,
    region: 'AFC · Japan J1',
    domestic: {
      strength: '16/16 (100%) 2H > 1H — disciplined slow 1H followed by relentless 2H surge.',
      weakness: 'Slow starts can leave them trailing early to set pieces.',
    },
    international: {
      strength: 'Organized Japanese tactical fitness dominates late in AFC CL2 matches.',
      weakness: 'Physical/aerial duel strain on away trips to West Asia or Australia.',
    },
    bestAction: 'Premier 2H > 1H & 0–0 HT Pivot club!',
    flags: {},
  },
  {
    name: 'Milton Keynes Dons',
    pattern: /milton keynes|mk dons/i,
    region: 'UEFA · England L2',
    domestic: {
      strength: '16/16 (100%) 2H > 1H — strong conditioning & late League Two finishing.',
      weakness: 'HIGH Equal/Tie (X) Trap (~30.8% L2 tie rate; 2H O0.5 can dip <85%).',
    },
    international: {
      strength: 'N/A (English League Two club).',
      weakness: 'No international competition.',
    },
    bestAction: 'Wait for 0–0 HT Pivot (≥1.25) or verify 2H > 1H ≥1.91.',
    flags: {},
  },
  {
    name: 'Oud-Heverlee Leuven',
    pattern: /leuven|oh leuven/i,
    region: 'UEFA · Belgium',
    domestic: {
      strength: '14/14 (100%) 2H > 1H — cautious 1H opens wide up after minute 55.',
      weakness: 'Mid-table fragility & moderate Equal/Tie risk vs bottom Belgian clubs.',
    },
    international: {
      strength: 'N/A / Rare continental participation.',
      weakness: 'Limited squad depth for multi-competition schedules.',
    },
    bestAction: '2H > 1H when λ_1H <1.10 + 0–0 HT Pivot.',
    flags: {},
  },
  {
    name: 'AS Monaco',
    pattern: /\bmonaco\b|as monaco/i,
    region: 'UEFA · France',
    domestic: {
      strength: '12/12 (100%) 2H > 1H; explosive athletic bench tears tired defenses after 60\'.',
      weakness: 'Occasional 1H blowout risk (λ_1H ≥1.10) in high-scoring home matches.',
    },
    international: {
      strength: 'Athletic youth pace & transitions excel in UCL vs elite European clubs.',
      weakness: 'Defensive naivety & red-card volatility (E7) in tense away UCL ties.',
    },
    bestAction: '2H > 1H when λ_1H <1.10; Live 0–0 HT Pivot is gold.',
    flags: {},
  },
  {
    name: 'Union Berlin',
    pattern: /union berlin/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '11/11 (100%) 2H > 1H — Alte Försterei low-block keeps 1H 0–0, 2H decides.',
      weakness: 'Moderate 0–0 FT Equal/Tie trap when opponent also sits deep.',
    },
    international: {
      strength: 'Compact block frustrates superior European visitors at home.',
      weakness: 'Limited chance creation away in UCL/UEL against elite technical teams.',
    },
    bestAction: 'Elite 0–0 HT Pivot (2H O0.5 ≥1.25) vs scoring opponents.',
    flags: {},
  },
  {
    name: 'FC St. Pauli',
    pattern: /st\.?\s*pauli/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: 'Compact 1H shape at Millerntor-Stadion (E18) & strong late fitness.',
      weakness: 'Lower Bundesliga conversion creates moderate Equal/Tie (0–0) risk.',
    },
    international: {
      strength: 'N/A (Domestic Bundesliga club).',
      weakness: 'No international competition.',
    },
    bestAction: '0–0 HT Pivot & 2H > 1H against open Bundesliga foes.',
    flags: {},
  },
  {
    name: 'FC Nantes',
    pattern: /\bnantes\b/i,
    region: 'UEFA · France',
    domestic: {
      strength: 'Cagey slow 1st halves; matches open up late when chasing/countering.',
      weakness: 'Poor clean-sheet consistency & moderate tie risk in defensive fixtures.',
    },
    international: {
      strength: 'Strong La Beaujoire crowd energy in rare European runs.',
      weakness: 'Lacks depth to balance European travel & Ligue 1 survival.',
    },
    bestAction: '0–0 HT Pivot when 0–0 at Halftime (≥1.25).',
    flags: {},
  },
  {
    name: 'Vissel Kobe',
    pattern: /vissel kobe/i,
    region: 'AFC · Japan J1',
    domestic: {
      strength: 'J1 champions mentality, superior conditioning & strong 2H pressure (low tie risk).',
      weakness: 'Heavy AFC + J1 schedule slows 1st halves (actually fuels 2H > 1H!).',
    },
    international: {
      strength: 'Dominant East-Zone AFC CL Elite contender; technical composure + late goals.',
      weakness: 'Away AFC travel fatigue (E13) across SE Asia/Korea slows opening halves.',
    },
    bestAction: 'Top-tier 2H > 1H & 0–0 HT Pivot in both J1 & AFC.',
    flags: { intlOverperformer: true },
  },
  {
    name: 'Sevilla FC',
    pattern: /sevilla/i,
    region: 'UEFA · Spain',
    domestic: {
      strength: 'Cautious 1H La Liga tempo & intense Sánchez-Pizjuán 2H crowd lift.',
      weakness: 'Domestic inconsistency & moderate Equal/Tie risk.',
    },
    international: {
      strength: '7× Europa League Kings — unmatched 2-leg knockout steel & composure.',
      weakness: 'Struggles in UCL groups vs Top-5 superpowers compared to UEL.',
    },
    bestAction: '2H > 1H / 0–0 HT Pivot in La Liga; never fade in UEL knockouts.',
    flags: { intlOverperformer: true },
  },

  // ======================== 4. AFRICA — CAF GIANTS & FEATURED (14) ========================
  {
    name: 'Al Ahly',
    pattern: /al[- ]?ahly/i,
    region: 'CAF · Egypt',
    domestic: {
      strength: 'Unmatched Egyptian depth, Cairo fortress & ultra-disciplined slow starts.',
      weakness: 'Heavy CAF + FIFA congestion causes occasional 0–0/1–1 draws; <1.15 odds.',
    },
    international: {
      strength: 'Record 12× CAF CL Kings — supreme 2-leg maturity & 75k Cairo Stadium wall.',
      weakness: 'Ultra-cautious 0–0 / 1–0 away CAF legs in sub-Saharan heat — skip away ML.',
    },
    bestAction: 'Cairo Home 1X (Live ≥1.18) + 10-Min Draw in Egypt.',
    flags: { intlOverperformer: true, cupRotationRisk: true },
  },
  {
    name: 'Pyramids FC',
    pattern: /pyramids/i,
    region: 'CAF · Egypt',
    domestic: {
      strength: 'High technical quality, strong domestic PPG & disciplined opening 15 mins.',
      weakness: 'Small home crowd (E18); occasional slips in high-pressure Cairo fixtures.',
    },
    international: {
      strength: 'Growing CAF CL/CC force with strong ball retention & home scoring.',
      weakness: 'Less resilient under hostile away North/Sub-Saharan crowd intimidation.',
    },
    bestAction: 'Domestic 1X/X2 (≥1.20) + 5m/10m Slow-Start Interval.',
    flags: {},
  },
  {
    name: 'Mamelodi Sundowns',
    pattern: /sundowns/i,
    region: 'CAF · South Africa',
    domestic: {
      strength: 'Total PSL dominance, elite possession depth & strong home unbeaten floor.',
      weakness: 'Heavy PSL rotation before CAF CL trips (E2/E13); <1.15 home odds.',
    },
    international: {
      strength: 'Best ball-playing side in Africa; crushes visitors at Loftus altitude (E4).',
      weakness: 'Vulnerable to ruthless North African cynicism in away CAF 2nd legs.',
    },
    bestAction: 'PSL Home 1X via Sniper (≥1.18) + 10m Draw; respect North African away traps.',
    flags: { postContinentalHangover: true, intlAwayFragile: true, cupRotationRisk: true },
  },
  {
    name: 'Orlando Pirates',
    pattern: /orlando pirates/i,
    region: 'CAF · South Africa',
    domestic: {
      strength: 'Orlando Stadium fortress, rapid wing transitions & strong cup pedigree.',
      weakness: 'Occasional away PSL draw/upset traps against deep low blocks.',
    },
    international: {
      strength: 'Fierce home CAF CL/CC record; physical pace disrupts slower visitors.',
      weakness: 'Long continental travel (E13) sharply cuts away scoring output.',
    },
    bestAction: 'Home 1X (≥1.18) + Slow-Start 10-Min Draw in PSL.',
    flags: { homeFortressAwayFragile: true },
  },
  {
    name: 'Espérance Tunis',
    pattern: /esp[eé]rance/i,
    region: 'CAF · Tunisia',
    domestic: {
      strength: 'Dominant Tunisian Ligue 1 control & intimidating 60k Radès fortress.',
      weakness: 'Away Tunisian league games turn into cagey 0–0 / 1–1 battles.',
    },
    international: {
      strength: 'Perennial CAF CL finalist — masters of dark arts, set pieces & home legs.',
      weakness: 'Ultra-conservative away CAF legs (0–0 / 0–1 survival); scarce away goals.',
    },
    bestAction: 'Radès Home 1X Fortress; avoid away straight wins in CAF.',
    flags: { homeFortressAwayFragile: true, intlOverperformer: true, intlAwayFragile: true },
  },
  {
    name: 'RS Berkane',
    pattern: /berkane/i,
    region: 'CAF · Morocco',
    domestic: {
      strength: 'Disciplined Botola home fortress, compact block & aerial set-piece threat.',
      weakness: 'Low-scoring away league matches & high Moroccan draw rate.',
    },
    international: {
      strength: 'Multiple CAF Confed Cup winners — near-unbeatable in Berkane.',
      weakness: 'Low goal output away in humid West/Central African trips.',
    },
    bestAction: 'Home 1X (Botola & CAF CC) + 5m/10m Slow-Start Interval.',
    flags: { homeFortressAwayFragile: true, intlOverperformer: true },
  },
  {
    name: 'FAR Rabat',
    pattern: /far rabat|\bas far\b/i,
    region: 'CAF · Morocco',
    domestic: {
      strength: 'Military tactical discipline, top Botola PPG & strong home unbeaten rate.',
      weakness: 'Occasional 1–1 away stalemates against low-block Moroccan rivals.',
    },
    international: {
      strength: 'Rising CAF CL contender with intense home pressing & organization.',
      weakness: 'Still building deep away knockout composure in Cairo/Tunis cauldrons.',
    },
    bestAction: 'Home 1X (≥1.18) & Botola 10-Min Draw.',
    flags: {},
  },
  {
    name: 'Raja Casablanca',
    pattern: /raja casablanca|\braja\b/i,
    region: 'CAF · Morocco',
    domestic: {
      strength: 'Massive Stade Mohammed V fanbase (E18), technical flair & strong 1X floor.',
      weakness: 'Board/off-pitch volatility (E8) can cause dips; tight away Botola games.',
    },
    international: {
      strength: 'Rich CAF CL & CC pedigree; Casablanca cauldron overwhelms visitors.',
      weakness: 'Away CAF midfield control breaks down on poor sub-Saharan pitches (E4).',
    },
    bestAction: 'Home 1X when E8 news is clean; 10-Min Draw in Botola.',
    flags: { homeFortressAwayFragile: true },
  },
  {
    name: 'Wydad AC',
    pattern: /wydad/i,
    region: 'CAF · Morocco',
    domestic: {
      strength: 'Elite Moroccan pedigree, passionate home support & physical grit.',
      weakness: 'Inconsistent rebuild stretches & away scoring droughts in Botola.',
    },
    international: {
      strength: 'Historic CAF CL giants — built for tense home knockouts & set pieces.',
      weakness: 'Scarce away knockout goals; exposed on counters when chasing.',
    },
    bestAction: 'Home 1X at Casablanca (≥1.18); verify E8 stability.',
    flags: { homeFortressAwayFragile: true, intlOverperformer: true },
  },
  {
    name: 'USM Alger',
    pattern: /usm alger/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Ultra-compact Algerian defense, Algiers fortress & <7% early-goal rate.',
      weakness: 'Low away attacking ceiling; frequent 0–0 / 1–0 scorelines.',
    },
    international: {
      strength: 'CAF Confed Cup winners — brutal home defensive discipline in Algiers.',
      weakness: 'Ultra-defensive away in Africa; rarely wins away CAF legs outright.',
    },
    bestAction: 'Home 1X + 5-Min / 10-Min Draw goldmine!',
    flags: { homeFortressAwayFragile: true, intlOverperformer: true, intlAwayFragile: true },
  },
  {
    name: 'CR Belouizdad',
    pattern: /belouizdad/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Dominant Algerian Ligue 1 depth, relentless home pressure & physical spine.',
      weakness: 'Extreme short pre-match odds (1.03–1.10) = zero value; away lethargy.',
    },
    international: {
      strength: 'Consistent CAF CL/CC home fortress (rarely loses in Algiers).',
      weakness: 'Repeatedly falls short away against top North/South African CAF giants.',
    },
    bestAction: 'Skip @1.03 pre-match; wait for Live ≥1.18 or 10-Min Draw in Ligue 1.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'MC Alger',
    pattern: /mc alger/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Massive 5 Juillet fanbase (E17/E18), high home PPG & defensive compactness.',
      weakness: 'Intense Algiers derby card volatility (E7) & tight away fixtures.',
    },
    international: {
      strength: 'Electric home CAF nights lift intensity; very hard to score against.',
      weakness: 'Less seasoned in deep away CAF CL knockouts than Al Ahly/Espérance.',
    },
    bestAction: 'Home 1X (≥1.18) + 5m/10m Slow-Start Interval.',
    flags: { homeFortressAwayFragile: true },
  },
  {
    name: 'Ittihad Tanger',
    pattern: /ittihad tanger|\bir tanger\b/i,
    region: 'CAF · Morocco',
    domestic: {
      strength: 'Fierce Tangier home crowd, compact low-block & strong Home 1X value (1.22–1.30).',
      weakness: 'Weak away scoring & low total-goal output (1–0 / 0–0 profile).',
    },
    international: {
      strength: 'Limited CAF history; relies on resilient home defending.',
      weakness: 'Lacks continental squad depth & away firepower.',
    },
    bestAction: 'Home 1X Value Specialist + 10-Min Draw in Botola.',
    flags: { homeFortressAwayFragile: true },
  },
  {
    name: 'Hassania Agadir',
    pattern: /hassania agadir|agadir/i,
    region: 'CAF · Morocco',
    domestic: {
      strength: 'Disciplined Moroccan tactical shape & slow opening 15 mins (<7.5% early goals).',
      weakness: 'Weak away PPG & limited striker conversion vs top-half Botola sides.',
    },
    international: {
      strength: 'Resilient home defending in occasional CAF CC runs.',
      weakness: 'Outmatched away in continental ties.',
    },
    bestAction: 'Home 1X / Slow-Start 10-Min Draw only (avoid Away wins).',
    flags: { homeFortressAwayFragile: true },
  },

  // ======================== 5. SOUTH AMERICA — CONMEBOL / ARGENTINA (5) ========================
  {
    name: 'River Plate',
    pattern: /river plate/i,
    region: 'CONMEBOL · Argentina',
    domestic: {
      strength: '85k Estadio Monumental fortress (E17/E18), elite possession & top LPF home floor.',
      weakness: 'Away LPF form drops sharply on tight hostile pitches (frequent 1–1 draws).',
    },
    international: {
      strength: 'Copa Libertadores titan — Monumental home leg is among world\'s toughest.',
      weakness: 'Struggles at high-altitude away venues (La Paz/Quito, E4) & away in Brazil.',
    },
    bestAction: 'Monumental Home 1X Fortress; fade/caution at high altitude!',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true, altitudeAwayTrap: true },
  },
  {
    name: 'Boca Juniors',
    pattern: /boca juniors/i,
    region: 'CONMEBOL · Argentina',
    domestic: {
      strength: 'La Bombonera acoustic cauldron (E17/E18), physical midfield & strong 1X floor.',
      weakness: 'Chronic away inconsistency, low away scoring & card/red-card risk (E7).',
    },
    international: {
      strength: 'Built for chaotic Libertadores knockouts & penalties; Bombonera intimidates.',
      weakness: 'Outplayed technically away in Brazil; ultra-conservative 0–0 away setup.',
    },
    bestAction: 'La Bombonera Home 1X Specialist (protects 0–0); avoid away ML.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true, altitudeAwayTrap: true },
  },
  {
    name: 'Racing Club',
    pattern: /racing club/i,
    region: 'CONMEBOL · Argentina',
    domestic: {
      strength: 'High-intensity transitions, strong El Cilindro crowd & high xG creation.',
      weakness: 'Emotional volatility & defensive lapses chasing away games.',
    },
    international: {
      strength: 'Copa Sudamericana champions pedigree — ferocious home tempo & counters.',
      weakness: 'Away concentration slips under sustained Brazilian pressure or altitude.',
    },
    bestAction: 'Home 1X (≥1.18) & Live Over 1.5 at El Cilindro.',
    flags: { altitudeAwayTrap: true },
  },
  {
    name: 'Estudiantes LP',
    pattern: /estudiantes/i,
    region: 'CONMEBOL · Argentina',
    domestic: {
      strength: 'Compact tactical discipline, lethal set pieces (E11) & strong UNO home floor.',
      weakness: 'Can stall into 0–0 / 1–1 grinds when creators are absent.',
    },
    international: {
      strength: 'Historic 4× Libertadores DNA — gritty, cynical & tough in 2-leg ties.',
      weakness: 'Thin bench stretches thin during dual LPF + Libertadores weeks (E13).',
    },
    bestAction: 'Home 1X (≥1.18); tight 1X/Unders in knockouts.',
    flags: { postContinentalHangover: true, intlOverperformer: true },
  },
  {
    name: 'Vélez Sarsfield',
    pattern: /v[eé]lez sarsfield|\bvelez\b/i,
    region: 'CONMEBOL · Argentina',
    domestic: {
      strength: 'Energetic academy pressing, strong home PPG & modern ball progression.',
      weakness: 'Young squad can lose composure in hostile away Argentine cauldrons.',
    },
    international: {
      strength: 'Athletic pressing troubles slower South American sides at home.',
      weakness: 'Inexperienced away against veteran Brazilian/Colombian Libertadores sides.',
    },
    bestAction: 'Home 1X (≥1.18); avoid heavy away travel spots.',
    flags: {},
  },

  // ======================== 6. ASIA / MIDDLE EAST — AFC GIANTS (5) ========================
  {
    name: 'Al-Hilal',
    pattern: /al[- ]?hilal/i,
    region: 'AFC · Saudi Arabia',
    domestic: {
      strength: 'Overwhelming depth (11/12 W, 92%), European-tier spine & huge xG gap.',
      weakness: 'Short domestic odds (1.10–1.20); 1–1 draw trap right after midweek AFC.',
    },
    international: {
      strength: 'Record 4× AFC Champions League Kings — deepest, fastest roster in Asia.',
      weakness: 'Only vulnerable vs elite Saudi rivals or long East-Asia final travel.',
    },
    bestAction: 'Live Sniper 1X/X2 (≥1.18) or O1.5; skip <1.15 pre-match.',
    flags: { postContinentalHangover: true, intlOverperformer: true },
  },
  {
    name: 'Persepolis',
    pattern: /persepolis/i,
    region: 'AFC · Iran',
    domestic: {
      strength: '78k Azadi Stadium fortress (E17/E18), elite defense & strong Home 1X floor.',
      weakness: 'Very low-scoring league (1–0 / 0–0 grinds); tight away Iranian trips.',
    },
    international: {
      strength: 'Massive Tehran home intimidation; ultra-hard to break down in AFC groups.',
      weakness: 'Budget/talent gap vs Saudi super-clubs in away AFC knockouts.',
    },
    bestAction: 'Tehran Home 1X + 5-Min / 10-Min Draw in Iran Pro League.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'Esteghlal',
    pattern: /esteghlal/i,
    region: 'AFC · Iran',
    domestic: {
      strength: 'Disciplined low-block, Tehran home backing & <7% early-goal rate.',
      weakness: 'Occasional off-pitch management noise (E8) & scoring droughts.',
    },
    international: {
      strength: 'Gritty tactical underdog at home in AFC with strong aerial defense.',
      weakness: 'Outpaced away against high-budget Gulf AFC clubs.',
    },
    bestAction: 'Home 1X (when E8 clean) + 10-Min Draw in Iran.',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'Sepahan',
    pattern: /sepahan/i,
    region: 'AFC · Iran',
    domestic: {
      strength: 'High-altitude Isfahan home edge (E4), attacking structure & top Iranian PPG.',
      weakness: 'Drops occasional away points in physical Iranian away trips.',
    },
    international: {
      strength: 'Dangerous at Naghsh-e Jahan Stadium in AFC CL2; well-drilled shape.',
      weakness: 'Struggles keeping clean sheets away in Gulf heat/humidity (E4/E13).',
    },
    bestAction: 'Isfahan Home 1X + Slow-Start 10-Min Draw.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'Tractor',
    pattern: /\btractor\b/i,
    region: 'AFC · Iran',
    domestic: {
      strength: '70k+ Sahand Stadium cauldron (E18), 1,350m elevation & strong home PPG.',
      weakness: 'Away consistency lags behind home numbers; emotional derby swings.',
    },
    international: {
      strength: 'Intense Tabriz home cauldron makes AFC CL2 visitors deeply uncomfortable.',
      weakness: 'Limited deep away continental knockout track record.',
    },
    bestAction: 'Tabriz Home 1X (≥1.18) + 10-Min Draw.',
    flags: { homeFortressAwayFragile: true },
  },

  // ======================== 7. ACTIVE TODAY SLATE CLUBS (10) ========================
  {
    name: 'Olympique Akbou',
    pattern: /akbou/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Strong home momentum (1.92 PPG) & compact early defending (7.4% 1–15m).',
      weakness: 'Pre-match 1X @1.08 is heavily overpriced (0% Kelly).',
    },
    international: {
      strength: 'N/A (Newly promoted domestic force; no CAF track record).',
      weakness: 'No continental experience.',
    },
    bestAction: 'Live Sniper 1X ≥1.18 or 10-Min Draw (00:00–09:59).',
    flags: {},
  },
  {
    name: 'CR Temouchent',
    pattern: /temouchent/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Cautious low-tempo start (8.1% early goals) & deep defensive block.',
      weakness: 'Weak away scoring & low away PPG (0.95).',
    },
    international: {
      strength: 'N/A (Domestic club).',
      weakness: 'No international competition.',
    },
    bestAction: 'Fade straight win; 5m/10m Slow-Start Interval partner.',
    flags: {},
  },
  {
    name: 'Ben Aknoun',
    pattern: /ben aknoun/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Very slow opening 15 mins (6.4% early goals) & compact Algiers home block.',
      weakness: 'Low scoring output (1.24 PPG) & vulnerable late vs superior visitors.',
    },
    international: {
      strength: 'N/A (Domestic club).',
      weakness: 'No international competition.',
    },
    bestAction: '5m/10m Slow-Start Draw (00:00–09:59); skip straight home win.',
    flags: {},
  },
  {
    name: 'MC Oran',
    pattern: /mc oran|\boran\b/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Experienced Algerian side (1.52 PPG), disciplined start (7.1%) & home crowd.',
      weakness: 'Away draws/losses cap X2 value unless odds drift ≥1.43.',
    },
    international: {
      strength: 'Historic CAF pedigree in Oran.',
      weakness: 'Limited recent continental impact away from home.',
    },
    bestAction: 'Wait for Sniper X2 ≥1.43 or use 10-Min Draw (@1.24).',
    flags: {},
  },
  {
    name: 'JS Saoura',
    pattern: /saoura/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Saharan Béchar heat/travel home fortress (E4/E13) & ultra-slow start (6.1%).',
      weakness: 'Current finishing dip (1.18 PPG) leaves them exposed to clinical counters.',
    },
    international: {
      strength: 'Past CAF group-stage home thorn in Béchar desert heat.',
      weakness: 'Weak away record across sub-Saharan & North Africa.',
    },
    bestAction: '5m/10m Slow-Start Interval (@1.23); skip pre-match 1X/X2 traps.',
    flags: { homeFortressAwayFragile: true, intlAwayFragile: true },
  },
  {
    name: 'JS Kabylie',
    pattern: /kabylie/i,
    region: 'CAF · Algeria',
    domestic: {
      strength: 'Historic Algerian giant (1.64 PPG), Tizi Ouzou backing & slow starts (6.9%).',
      weakness: 'Away matches often finish 0–0 / 1–1; X2 requires Sniper odd ≥1.38.',
    },
    international: {
      strength: 'Rich CAF trophy pedigree (multiple CAF CL/CC titles) — fierce home legs.',
      weakness: 'Tight conservative away legs with low goal ceiling.',
    },
    bestAction: '10-Min Draw (@1.23) or Live X2 ≥1.38.',
    flags: { intlOverperformer: true },
  },
  {
    name: 'AS Douanes Nouakchott',
    pattern: /douanes/i,
    region: 'CAF · Mauritania',
    domestic: {
      strength: 'Compact Mauritanian domestic champion; physical low-block home grit.',
      weakness: 'Large quality & depth gap away vs North African giants (0.90 equiv. PPG).',
    },
    international: {
      strength: 'Organized home underdog defense in Nouakchott.',
      weakness: 'Heavy away CAF underdog — concedes high xGA in Algiers/Cairo/Casablanca.',
    },
    bestAction: 'Never back away; use to spot opponent trap odds (skip CRB @1.03).',
    flags: { intlAwayFragile: true },
  },
  {
    name: 'Hertha BSC',
    pattern: /hertha/i,
    region: 'UEFA · Germany 2',
    domestic: {
      strength: 'Strong 2. Bundesliga form & dangerous counter-attacking transition pace.',
      weakness: 'Wide tier gap defensively against elite Bundesliga attacks.',
    },
    international: {
      strength: 'N/A (Current 2. Bundesliga club).',
      weakness: 'No current European competition.',
    },
    bestAction: 'Cup variance spoiler — reason to never stake Bayern @1.07 pre-match.',
    flags: {},
  },
  {
    name: 'Genoa',
    pattern: /\bgenoa\b/i,
    region: 'UEFA · Italy',
    domestic: {
      strength: 'Gritty Luigi Ferraris home atmosphere & compact mid-table Serie A block.',
      weakness: 'Low away xG (1.15 PPG); struggles resisting elite pressure over 90\'.',
    },
    international: {
      strength: 'N/A (Domestic Serie A club).',
      weakness: 'No current European competition.',
    },
    bestAction: 'Watch for Inter cup rotation (E2); wait for Live Inter 1X ≥1.18.',
    flags: {},
  },
  {
    name: 'Bradford City',
    pattern: /bradford/i,
    region: 'UEFA · England L2',
    domestic: {
      strength: '18k+ Valley Parade crowd (huge L2 E17/E18 edge) & compact 1H shape.',
      weakness: 'League Two finishing variance & elevated ~28% draw rate.',
    },
    international: {
      strength: 'N/A (English League Two club).',
      weakness: 'No international competition.',
    },
    bestAction: 'Paired with MK Dons → 1X Sniper & 2H > 1H (≥1.91) / 0–0 HT (≥1.25).',
    flags: {},
  },

  // ======================== 8. HT / FT DRAW SPECIALIST CLUBS (18) ========================
  {
    name: '1. FC Köln',
    pattern: /k[oö]ln|cologne/i,
    region: 'UEFA · Germany',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — highest major European HT stalemate discipline.',
      weakness: 'Open matches vs elite top-2 attacks (>1.80 GF/g) break HT draw structure.',
    },
    international: {
      strength: 'Passionate RheinEnergieSTADION home nights in rare European campaigns.',
      weakness: 'Limited squad depth for dual domestic + European travel.',
    },
    bestAction: '1st Half or Match Result — X (4-Gate League Filter only).',
    flags: {},
  },
  {
    name: 'San Lorenzo',
    pattern: /san lorenzo/i,
    region: 'CONMEBOL · Argentina',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — classic Argentine compact defensive 1st halves.',
      weakness: 'Low attacking output makes straight wins unreliable; watch red-card derbies.',
    },
    international: {
      strength: 'Gritty Libertadores low-block frustrates favored South American visitors.',
      weakness: 'Struggles to score away in Brazil or high-altitude venues.',
    },
    bestAction: '1st Half or Match Result — X when combined goals <2.40.',
    flags: { altitudeAwayTrap: true },
  },
  {
    name: 'Wycombe Wanderers',
    pattern: /wycombe/i,
    region: 'UEFA · England L1',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — top English club for disciplined 1st-half stalemates.',
      weakness: 'Matches against runaway top-2 scorers break early parity.',
    },
    international: {
      strength: 'N/A (English League One club).',
      weakness: 'No international competition.',
    },
    bestAction: '1st Half or Match Result — X (compare vs Plain 1H Draw ≥2.05).',
    flags: {},
  },
  {
    name: 'Kawasaki Frontale',
    pattern: /kawasaki frontale|kawasaki/i,
    region: 'AFC · Japan J1',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — controlled balanced 1H before 2H goals open up.',
      weakness: 'High-scoring J1 shootouts (>2.40 combined xG) invalidate draw angle.',
    },
    international: {
      strength: 'Technical composure & structured midfield control in AFC Champions League.',
      weakness: 'Physical away trips in West/SE Asia can stretch defensive transitions.',
    },
    bestAction: '1st Half or Match Result — X when passing all 4 Pre-Match Gates.',
    flags: {},
  },
  {
    name: 'Damac FC',
    pattern: /\bdamac\b/i,
    region: 'AFC · Saudi Arabia',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — absorbs pressure cleanly through first 45 mins.',
      weakness: 'Skip vs runaway Saudi giants (Al-Hilal / Al-Ittihad >1.80 GF/g — Gate 1!).',
    },
    international: {
      strength: 'Compact low-block profile if ever in regional Gulf/AFC play.',
      weakness: 'Limited international roster depth.',
    },
    bestAction: '1st Half or Match Result — X strictly vs mid/lower Saudi parity rivals.',
    flags: {},
  },
  {
    name: 'Unión Magdalena',
    pattern: /uni[oó]n magdalena|magdalena/i,
    region: 'CONMEBOL · Colombia',
    domestic: {
      strength: '100% 1H Draw rate (10/10) — ultra-slow opening halves & Santa Marta heat.',
      weakness: 'Volatile 2nd-half defending makes HT X or FT X safer than FT X alone.',
    },
    international: {
      strength: 'N/A (Domestic Colombian club).',
      weakness: 'No current continental competition.',
    },
    bestAction: '1st Half or Match Result — X (Gate 1–4 league parity only).',
    flags: {},
  },
  {
    name: 'Mekelakeya',
    pattern: /mekelakeya/i,
    region: 'CAF · Ethiopia',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — heavy defensive shape & Ethiopian altitude tempo.',
      weakness: 'Low attacking conversion caps straight-win upside.',
    },
    international: {
      strength: 'High-altitude Addis Ababa conditioning slows CAF visitors early.',
      weakness: 'Limited CAF scoring depth away from Ethiopia.',
    },
    bestAction: '1st Half or Match Result — X + 5m/10m Slow-Start Interval.',
    flags: {},
  },
  {
    name: 'Ulinzi Stars',
    pattern: /ulinzi/i,
    region: 'CAF · Kenya',
    domestic: {
      strength: '4 straight FT draws in Kenya PL (~38.8% league draw rate — Africa\'s highest).',
      weakness: 'Scarce goal output makes Over bets unplayable.',
    },
    international: {
      strength: 'Disciplined military physical structure in rare regional CECAFA/CAF ties.',
      weakness: 'Low attacking ceiling in continental fixtures.',
    },
    bestAction: '1st Half or Match Result — X & 10-Min Draw in Kenya PL.',
    flags: {},
  },
  {
    name: 'Matebele FC',
    pattern: /matebele/i,
    region: 'CAF · Botswana',
    domestic: {
      strength: '100% 1H Draw rate (10/10) — tied at halftime in 10 straight domestic games.',
      weakness: 'Mean-reversion risk against top-2 scoring leaders; skip if opp >1.80 GF/g.',
    },
    international: {
      strength: 'N/A (Domestic Botswana Premier League club).',
      weakness: 'No continental track record.',
    },
    bestAction: '1st Half or Match Result — X (4-Gate verified parity only).',
    flags: {},
  },
  {
    name: 'Cabofriense',
    pattern: /cabofriense/i,
    region: 'CONMEBOL · Brazil',
    domestic: {
      strength: '100% 1H Draw rate (10/10) — compact low-tempo opening 45 mins.',
      weakness: 'Lower-tier volatility & high 2nd-half card/penalty swings.',
    },
    international: {
      strength: 'N/A (Brazilian state/lower-tier club).',
      weakness: 'No international competition.',
    },
    bestAction: '1st Half or Match Result — X (strictly 1–2 leg cap).',
    flags: {},
  },
  {
    name: 'Cerrado EC',
    pattern: /cerrado/i,
    region: 'CONMEBOL · Brazil',
    domestic: {
      strength: '100% 1H Draw rate (10/10) — level at halftime in 10 consecutive games.',
      weakness: 'Lower-tier liquidity & wide bookie overrounds — verify price ≥ target.',
    },
    international: {
      strength: 'N/A (Brazilian lower-tier club).',
      weakness: 'No international competition.',
    },
    bestAction: '1st Half or Match Result — X via Sniper target odd only.',
    flags: {},
  },
  {
    name: 'Al Naft SC',
    pattern: /al[- ]?naft/i,
    region: 'AFC · Iraq',
    domestic: {
      strength: '90% 1H Draw rate (9/10) — heavy defensive compactness & regular 0–0 HT.',
      weakness: 'Skip against top-scoring Iraqi leaders (>1.80 GF/g).',
    },
    international: {
      strength: 'Defensive grit in rare regional Arab/AFC ties.',
      weakness: 'Limited continental attacking depth.',
    },
    bestAction: '1st Half or Match Result — X (4-Gate verified).',
    flags: {},
  },
  {
    name: 'Termez Surkhon',
    pattern: /surkhon|termez/i,
    region: 'AFC · Uzbekistan',
    domestic: {
      strength: '6 consecutive FT draws (DDDDDD) — longest global draw streak.',
      weakness: 'Streak regression risk if opponent averages ≥1.80 GF/g.',
    },
    international: {
      strength: 'N/A (Domestic Uzbekistan Super League club).',
      weakness: 'No current AFC continental schedule.',
    },
    bestAction: '1st Half or Match Result — X (protects both HT & FT stalemate).',
    flags: {},
  },
  {
    name: 'Al Jubail',
    pattern: /al[- ]?jubail|jubail/i,
    region: 'AFC · Saudi Div 2',
    domestic: {
      strength: '87.5% FT draw rate (7/8 · 5 straight draws) — ultra-tight parity games.',
      weakness: 'Lower-division variance & wide bookmaker margins.',
    },
    international: {
      strength: 'N/A (Saudi Division 2 club).',
      weakness: 'No international competition.',
    },
    bestAction: '1st Half or Match Result — X via Betwinner Sniper comparator.',
    flags: {},
  },
  {
    name: 'SC Beira-Mar',
    pattern: /beira[- ]?mar/i,
    region: 'UEFA · Portugal',
    domestic: {
      strength: '87.5% FT draw rate (7/8 · 4 straight) — disciplined Portuguese stalemate DNA.',
      weakness: 'Skip cup ties (Taça de Portugal — Gate 4 League Only).',
    },
    international: {
      strength: 'N/A (Campeonato de Portugal club).',
      weakness: 'No European competition.',
    },
    bestAction: '1st Half or Match Result — X in league parity clashes.',
    flags: {},
  },
  {
    name: 'FC Elva',
    pattern: /\bfc elva\b|\belva\b/i,
    region: 'UEFA · Estonia',
    domestic: {
      strength: '5 straight FT draws (DDDDD) — balanced Esiliiga parity profile.',
      weakness: 'Estonian leagues can turn high-scoring vs top-2 sides — enforce Gate 1 & 2.',
    },
    international: {
      strength: 'N/A (Estonian 2nd-tier club).',
      weakness: 'No European competition.',
    },
    bestAction: '1st Half or Match Result — X only when Combined xG <2.40.',
    flags: {},
  },
  {
    name: 'Highlanders',
    pattern: /\bhighlanders\b/i,
    region: 'CAF · Zimbabwe',
    domestic: {
      strength: '4 consecutive FT draws — classic low-scoring Zimbabwe PSL stalemate shape.',
      weakness: 'Very low scoring makes straight winners risky.',
    },
    international: {
      strength: 'Gritty Bulawayo home defense in rare CAF appearances.',
      weakness: 'Weak away CAF scoring output.',
    },
    bestAction: '1st Half or Match Result — X in domestic PSL parity matchups.',
    flags: {},
  },
  {
    name: 'ASM Oran',
    pattern: /asm oran/i,
    region: 'CAF · Algeria L2',
    domestic: {
      strength: '4 straight FT draws — mirrors Algeria\'s ultra-low-scoring stalemate culture.',
      weakness: 'Low goal output & away relegation/promotion desperation swings.',
    },
    international: {
      strength: 'N/A (Algeria Ligue 2 club).',
      weakness: 'No continental competition.',
    },
    bestAction: '1st Half or Match Result — X & 10-Min Slow-Start Draw.',
    flags: {},
  },
];

const INTERNATIONAL_COMP_RE =
  /caf|champions league|europa|conference league|libertadores|sudamericana|afc|afcon|club world cup|nations league|world cup|international|uefa/i;

const DOMESTIC_CUP_RE =
  /pokal|coppa|fa cup|copa del rey|coupe de france|carabao|efl cup|league cup|knvb|taça|beker|super cup|trophy/i;

/**
 * Automatically classifies whether a match is Domestic League, Domestic Cup, or International / Continental.
 */
export function detectMatchCompetitionScope(raw, leagueId) {
  const hay = `${raw?.leagueLabel || ''} ${raw?.competition || ''} ${raw?.dataSource || ''}`;
  const isIntlLeagueId = leagueId === 'cafcc' || leagueId === 'afc2' || leagueId === 'afcon';
  const isDomesticCup =
    DOMESTIC_CUP_RE.test(hay) || raw?.context === 'CUP_VARIANCE';
  const isInternational =
    isIntlLeagueId || (!isDomesticCup && INTERNATIONAL_COMP_RE.test(hay) && !/verified 1x & x2 targets$/i.test(hay.trim()));

  if (isInternational) {
    return {
      mode: 'INTERNATIONAL',
      isInternational: true,
      isDomesticCup: false,
      scopeLabel: 'INTERNATIONAL / CONTINENTAL',
      shortLabel: 'INTL / CONTINENTAL',
      badgeTone: 'violet',
    };
  }
  if (isDomesticCup) {
    return {
      mode: 'DOMESTIC_CUP',
      isInternational: false,
      isDomesticCup: true,
      scopeLabel: 'DOMESTIC CUP',
      shortLabel: 'DOMESTIC CUP',
      badgeTone: 'amber',
    };
  }
  return {
    mode: 'DOMESTIC',
    isInternational: false,
    isDomesticCup: false,
    scopeLabel: 'DOMESTIC LEAGUE',
    shortLabel: 'DOMESTIC LEAGUE',
    badgeTone: 'emerald',
  };
}

/**
 * Finds the verified club profile for a team name, or synthesizes an honest league-grounded fallback.
 */
export function lookupTeamProfile(teamName, federation = null) {
  const clean = String(teamName || '').trim();
  const matched = TEAM_PROFILES.find((p) => p.pattern.test(clean));
  if (matched) {
    return {
      ...matched,
      verified: true,
    };
  }
  const fedCode = federation?.code || 'League';
  return {
    name: clean || 'Club',
    region: fedCode,
    verified: false,
    domestic: {
      strength: federation?.style || 'Structured domestic league profile evaluated via live xG & form.',
      weakness: 'Non-registry opponent — rely strictly on live Dixon-Coles xG, odds value & 21-Engine audit.',
    },
    international: {
      strength: 'Limited tracked continental baseline — judge by confirmed XI & travel rest.',
      weakness: 'Continental travel/tempo variance elevates upset & draw dispersion.',
    },
    bestAction: 'Follow 21-Engine EV % & Green-Light Sniper target odd strictly.',
    flags: {},
  };
}

/**
 * Evaluates both clubs' Domestic vs. International intelligence and produces concrete
 * Engine E4 (Tactical/Venue) and Engine E13 (Recovery/Post-Continental) flags.
 */
export function buildMatchTeamIntel({
  raw,
  leagueId,
  homeTeam,
  awayTeam,
  pick,
  federation,
  restHoursH,
  restHoursA,
  weather,
  ppgA,
}) {
  const scope = detectMatchCompetitionScope(raw, leagueId);
  const homeProfile = lookupTeamProfile(homeTeam, federation);
  const awayProfile = lookupTeamProfile(awayTeam, federation);

  const backedSide = pick === 'X2' ? 'AWAY' : pick === '1X' ? 'HOME' : 'BOTH';
  const backedProfile = backedSide === 'AWAY' ? awayProfile : homeProfile;
  const backedName = backedSide === 'AWAY' ? awayTeam : homeTeam;
  const activeKey = scope.isInternational ? 'international' : 'domestic';

  const e4Warnings = [];
  const e4Bonuses = [];
  let e4TeamFail = false;

  const e13Warnings = [];
  let e13TeamFail = false;

  const bf = backedProfile.flags || {};

  // --- Engine E4 Tactical & Competition-Aware Rules ---
  if (backedSide === 'AWAY') {
    if (scope.isInternational && bf.intlAwayFragile) {
      e4Warnings.push(
        `Intl Away Fragility (${backedName}): Historically concedes/drops sharply away in continental play.`
      );
      e4TeamFail = true;
    } else if (!scope.isInternational && bf.homeFortressAwayFragile) {
      const weakAwayPpg = Number.isFinite(ppgA) && ppgA < 1.55;
      e4Warnings.push(
        `Home-Fortress / Away-Fragile (${backedName}): Domestic form drops away from home cauldron.`
      );
      if (weakAwayPpg) e4TeamFail = true;
    }
    if (bf.altitudeAwayTrap && weather?.elevationM >= 1800) {
      e4Warnings.push(
        `High-Altitude Away Trap (${backedName} at ${weather.elevationM}m): Severe stamina & tempo drop.`
      );
      e4TeamFail = true;
    }
  } else if (backedSide === 'HOME') {
    if (scope.isInternational && bf.neutralVenuePenalty) {
      e4Warnings.push(
        `Neutral-Venue Penalty (${backedName}): Loses home fortress lift in continental hosting.`
      );
      e4TeamFail = true;
    } else if (bf.homeFortressAwayFragile) {
      e4Bonuses.push(`Verified Home Fortress (${backedName}): Elite home 1X crowd/tactical floor.`);
    }
    if (scope.isInternational && bf.intlOverperformer) {
      e4Bonuses.push(`Continental Pedigree (${backedName}): Proven international knockout overperformer.`);
    }
  }

  if (scope.isInternational && bf.highLineExposure) {
    e4Warnings.push(
      `High-Line Continental Exposure (${backedName}): Vulnerable to elite transition counters in Europe.`
    );
  }

  // --- Engine E13 Recovery & Post-Continental Hangover Rules ---
  const backedRest = backedSide === 'AWAY' ? restHoursA : restHoursH;
  if (!scope.isInternational && bf.postContinentalHangover) {
    if (backedRest !== null && backedRest < 78) {
      e13Warnings.push(
        `Post-Continental Hangover (${backedName} on ${backedRest}h rest): High surprise draw/loss risk after midweek travel.`
      );
      e13TeamFail = true;
    } else if (backedRest !== null && backedRest < 100) {
      e13Warnings.push(
        `Post-Continental Watch (${backedName} on ${backedRest}h rest): Monitor XI rotation & protect via 1X/X2.`
      );
    }
  }
  if (scope.isDomesticCup && bf.cupRotationRisk) {
    e13Warnings.push(
      `Cup Rotation Risk (${backedName}): Frequently rotates starters in domestic cup ties — confirm XI at T-45m.`
    );
  }

  // Build readable active flag badges for UI display
  const activeFlags = [];
  if (bf.homeFortressAwayFragile) {
    activeFlags.push({
      label: backedSide === 'AWAY' ? '⚠ Away Fragile Club' : '🛡 Home Fortress',
      tone: backedSide === 'AWAY' ? 'rose' : 'emerald',
    });
  }
  if (bf.intlOverperformer && scope.isInternational) {
    activeFlags.push({ label: '🏆 Intl Overperformer', tone: 'violet' });
  }
  if (bf.intlAwayFragile && scope.isInternational && backedSide === 'AWAY') {
    activeFlags.push({ label: '⚠ Intl Away Risk', tone: 'rose' });
  }
  if (bf.postContinentalHangover && !scope.isInternational) {
    activeFlags.push({ label: '⏱ Post-Continental Watch', tone: 'amber' });
  }
  if (bf.cupRotationRisk && scope.isDomesticCup) {
    activeFlags.push({ label: '🔄 Cup Rotation Risk', tone: 'amber' });
  }
  if (bf.highLineExposure) {
    activeFlags.push({ label: '⚡ High-Line Counter Risk', tone: 'sky' });
  }
  if (bf.neutralVenuePenalty && scope.isInternational) {
    activeFlags.push({ label: '⚠ Neutral Venue Penalty', tone: 'rose' });
  }
  if (bf.altitudeAwayTrap && backedSide === 'AWAY' && weather?.elevationM >= 1800) {
    activeFlags.push({ label: '🏔 Altitude Away Trap', tone: 'rose' });
  }

  return {
    scope,
    activeKey,
    backedSide,
    backedName,
    homeProfile,
    awayProfile,
    backedProfile,
    backedActive: backedProfile[activeKey],
    e4Warnings,
    e4Bonuses,
    e4TeamFail,
    e13Warnings,
    e13TeamFail,
    activeFlags,
  };
}
