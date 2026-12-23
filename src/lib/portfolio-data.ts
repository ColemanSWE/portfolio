// Everything the site says lives here. Sections read from these exports.

export const CAREER_START = new Date(2019, 8, 1); // first dev job, Sep 2019

const DAY = 864e5;
export function yearsOfExperience(now: Date = new Date()): number {
  return Math.floor((now.getTime() - CAREER_START.getTime()) / (365.25 * DAY));
}
export function daysSinceStart(now: Date = new Date()): number {
  return Math.floor((now.getTime() - CAREER_START.getTime()) / DAY);
}

export const person = {
  name: 'Coleman Rose',
  role: 'Senior Software Engineer',
  location: 'Helsinki, Finland',
};

export const contact = {
  email: 'info@colemanro.se',
  github: 'https://github.com/colemanswe',
  linkedin: 'https://linkedin.com/in/coleman-rose',
};

export interface Job {
  dates: string;
  company: string;
  location: string;
  role: string;
  bullets: string[];
  tech: string[];
}

export const jobs: Job[] = [
  {
    dates: 'Aug 2025 – now',
    company: '255 PIX Studio',
    location: 'Helsinki',
    role: 'Engineering Lead',
    bullets: [
      "Build plugins and scripts for the VFX team's tools, including Nuke and DaVinci Resolve.",
      'Develop an automation system that combines production tracking with render-farm-style job scheduling.',
      'Set up 3D pre-production and AI image and video workflows in ComfyUI.',
      'Own engineering across a studio that moves between experiments quickly: prototype, test the idea, and ship or cut it fast.',
      'Led engineering on Everscene, a desktop app wiring Unreal Engine, ComfyUI and other AI animation tools into one workflow, and After Endings, an AI-driven narrative RPG. Both were prototyped end to end, then cut by the studio.',
    ],
    tech: ['Python', 'Nuke', 'DaVinci Resolve', 'ComfyUI', 'TypeScript', 'React', 'Next.js', 'FastAPI', 'Supabase', 'Postgres', 'Unreal Engine'],
  },
  {
    dates: 'Feb – Aug 2025',
    company: 'Limber AS',
    location: 'Helsinki',
    role: 'Senior Frontend Engineer',
    bullets: [
      'Led new feature work and kept the core platform healthy.',
      'Built DOM-heavy features with TypeScript, Lit and modern browser APIs.',
    ],
    tech: ['TypeScript', 'Lit', 'Browser APIs'],
  },
  {
    dates: 'Jul 2023 – Feb 2025',
    company: 'FireTail.io',
    location: 'Helsinki',
    role: 'Frontend Developer',
    bullets: [
      'Built and maintained UI in React, TypeScript, Tailwind and Ant Design.',
      'Ran CI/CD on GitHub Actions and AWS.',
      'Tested with Jest, Cypress and React Testing Library, and pitched in on the Python backend.',
    ],
    tech: ['React', 'TypeScript', 'Tailwind', 'AWS', 'Jest', 'Cypress', 'Python'],
  },
  {
    dates: 'Jan – Jul 2023',
    company: 'Sayduck',
    location: 'Helsinki',
    role: 'Senior Fullstack Developer',
    bullets: [
      'Worked on 3D e-commerce software, mostly on the backend.',
      'Built a 3D model viewer and UI in React, TypeScript and Three.js.',
    ],
    tech: ['Ruby on Rails', 'React', 'Three.js'],
  },
  {
    dates: 'Jan – Nov 2022',
    company: 'izz.ai',
    location: 'Munich',
    role: 'Software Developer',
    bullets: ['Built front-end features for the Engel & Völkers real estate platform.'],
    tech: ['React', 'TypeScript', 'Next.js', 'Material UI'],
  },
  {
    dates: 'Feb 2021 – Jan 2022',
    company: 'Coronation',
    location: 'Stockholm',
    role: 'Software Developer',
    bullets: [
      'Built React components for iamai.se and turned wireframes into UI.',
      'Reworked routing and the front-end architecture.',
    ],
    tech: ['React', 'Redux', 'jQuery', 'Bootstrap'],
  },
  {
    dates: 'Sep 2019 – Jan 2021',
    company: 'Beamon People (ALTEN)',
    location: 'Stockholm',
    role: 'Software Developer',
    bullets: ['Full-stack work from picking the stack through launch and maintenance.'],
    tech: ['React', 'TypeScript', 'NestJS', 'Python', 'Contentful'],
  },
];

export const game = {
  title: 'Absolution Engine',
  kicker: 'Now making · solo project',
  genre: 'Horror · Godot 4',
  pitch:
    "A horror game I'm building solo in Godot. It's still changing a lot, so the links below are the best place to see where it's at.",
  stats: [
    { value: '94', label: 'custom shaders' },
    { value: '1', label: 'developer' },
  ],
  tech: 'Godot 4 · GDScript · GLSL · Blender',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/absolutionengine/' },
    { label: 'TikTok', href: 'https://www.tiktok.com/@absolutionengine' },
    { label: 'YouTube', href: 'https://www.youtube.com/@AbsolutionEngine' },
  ],
  images: [
    {
      src: '/textures/absolution-loud-square.jpg', caption: 'Absolution Engine · The Plaza',
      alt: "Absolution Engine: the Plaza's loud look, a checkerboard square with chrome towers, a fountain and floating glass bubbles",
    },
    {
      src: '/textures/absolution-loud-aerial.jpg', caption: 'Absolution Engine · Aerial view',
      alt: 'Absolution Engine: aerial view of the loud Plaza on its island, reflected in flat blue water',
    },
  ],
};

export const erosionStudio = {
  num: '001',
  title: 'Erosion Studio',
  meta: 'Desktop app · open source',
  body: 'A desktop photo and video editor. Effects stack like layers, video gets a timeline, and everything exports to PNG, GIF, MP4 or WebM. It ships with 55+ effects, and both images above came out of it.',
  chips: ['glitch', 'distortion', 'colour', 'retro', 'style', 'face'],
  tech: 'Electron · React · Three.js · GLSL · FFmpeg · Zustand · MIT licence',
  links: [{ label: 'Source on GitHub', href: 'https://github.com/ColemanSWE/erosion-studio' }],
  images: [
    { src: '/textures/erosion-portrait.jpg', caption: 'Erosion Studio · Portrait', alt: 'Glitch portrait exported from Erosion Studio' },
    { src: '/textures/erosion-regions.png', caption: 'Erosion Studio · Landscape', alt: 'Glitch landscape exported from Erosion Studio' },
  ],
};

export const unikaupunki = {
  num: '002',
  title: 'Unikaupunki',
  meta: 'Interactive ambient album · in development',
  body: "A Helsinki you can walk through in a dream. In Sörnäinen, lift a chrome disc and the yellow house comes apart. Open the glass paving and the metro plays the notes you leave open. Take the stairs to Hakaniemi and the market hall unfolds like a tackle box, then the tram shelter to Senaatintori, where the cathedral steps go down through the sea and never stop. The trams are gone, but you can still hear the city's real ones arrive when they do: a small Node server follows HSL's live feed and streams each arrival to the browser, where it comes in on the beat.",
  tech: 'Svelte · TypeScript · Three.js · Web Audio · Node · MQTT · Server-Sent Events · Vercel',
  links: [{ label: 'Walk it in your browser', href: 'https://unikaupunki-vercel.vercel.app/' }],
  images: [
    { src: '/textures/unikaupunki-sornainen.jpg', caption: 'Unikaupunki · Sörnäinen', alt: 'A pink and yellow house beside the elevated metro in Sörnäinen' },
    { src: '/textures/unikaupunki-hakaniemi.jpg', caption: 'Unikaupunki · Hakaniemi', alt: 'A striped awning and the Circle House reflected in the water at Hakaniemi' },
  ],
};

export interface AudioPlugin {
  title: string;
  meta: string;
  body: string[];
  chips: string[];
  downloads: { label: string; href: string }[];
  links: { label: string; href: string }[];
  image: { src: string; alt: string; caption: string };
}

// Each plugin repo's CI publishes <Name>-<platform>.zip on every release, so these always point at the newest one.
function releaseDownloads(repo: string, name: string) {
  const base = `https://github.com/ColemanSWE/${repo}/releases/latest/download`;
  return [
    { label: 'Windows', href: `${base}/${name}-windows.zip` },
    { label: 'macOS', href: `${base}/${name}-macos.zip` },
    { label: 'Linux', href: `${base}/${name}-linux.zip` },
  ];
}

const kielo: AudioPlugin = {
  title: 'Kielo',
  meta: 'Vocal pitch editor · 2026',
  body: [
    "Pitch correction by hand. Capture a vocal and Kielo lays it out as notes on a piano roll: drag them to pitch, stretch and split them, draw the curve you want, and set the vibrato, drift, formant and sibilants note by note. The edits play back in time with the song, and save as a WAV, or as MIDI to double the vocal with an instrument.",
    "Kielo is Finnish for lily of the valley. Every note is one of its white bells, ripening through amber to red berries the further it is from the key, and a small leaf marks the ones you've edited.",
  ],
  chips: ['pitch correction', 'piano roll', 'vibrato', 'formant', 'quantize', 'MIDI export'],
  downloads: releaseDownloads('kielo', 'Kielo'),
  links: [{ label: 'Source on GitHub', href: 'https://github.com/ColemanSWE/kielo' }],
  image: {
    src: '/textures/kielo-selected.jpg',
    caption: 'Kielo · Editing a note',
    alt: "Kielo's window: white bell-shaped notes with their pitch curves on a leaf-green piano roll, some turning amber and red where they're off the key, with one note selected",
  },
};

const rainchoir: AudioPlugin = {
  title: 'Rainchoir',
  meta: 'Vocal harmonizer · 2026',
  body: [
    'Sing one line and get up to four harmonies. Rainchoir follows your pitch, picks harmony notes from the key, a chord or notes held on MIDI, and shifts your own voice to sing them, so your vibrato and timing carry into every voice.',
    'The window is a late-90s raytraced landscape. Your voice falls into a glass prism as sunlight and leaves as one coloured beam per harmony: the colour is the interval, the brightness the level, and the beams ripple as the voices drift apart.',
  ],
  chips: ['harmony', 'pitch correction', 'formant', 'MIDI chords', 'raytraced'],
  downloads: releaseDownloads('rainchoir', 'Rainchoir'),
  links: [{ label: 'Source on GitHub', href: 'https://github.com/ColemanSWE/rainchoir' }],
  image: {
    src: '/textures/rainchoir-scale.jpg',
    caption: 'Rainchoir · Scale mode',
    alt: "Rainchoir's window: a glass prism in a chrome ring on a checkered causeway over a lagoon, splitting sunlight into four coloured beams, with rain on the window",
  },
};

const formalin: AudioPlugin = {
  title: 'Formalin',
  meta: 'Tape effect · 2026',
  body: [
    'A tape-effect plugin you play by hand. The window is a specimen tank: hold the glass orb and the tape slows to a stop under your grip, spin it to scrub backwards, let go and it rushes back to live.',
    'Whatever the effect does to the sound happens to the picture too. Wow sways it, the reverb bleeds ink into the water, and a full stop fixes the specimen in clouded formalin.',
  ],
  chips: ['tape stop', 'wow & flutter', 'saturation', 'pitch', 'reverb', 'raymarched'],
  downloads: releaseDownloads('formalin', 'Formalin'),
  links: [{ label: 'Source on GitHub', href: 'https://github.com/ColemanSWE/formalin' }],
  image: {
    src: '/textures/formalin-held.jpg',
    caption: 'Formalin · Tape hold',
    alt: "Formalin's window: a glass orb with a creature inside, held like a magnet, with particles pulled into field lines around it",
  },
};

// Newest first. A new plugin is one more entry here.
export const audioPlugins = {
  num: '003',
  title: 'Audio plugins',
  meta: 'VST3 + CLAP · Windows, macOS, Linux · free and open source',
  intro: 'Effects for music production, each with a window you can watch or play: the picture moves with what the plugin is doing to the sound.',
  tech: 'Rust · nih-plug · egui · OpenGL / GLSL · GPL-3.0',
  plugins: [kielo, rainchoir, formalin],
};

export const testimonial = {
  quote: 'Pappa codes better than he gives belly rubs. He deserves treats... I mean, a job.',
  by: 'Lulu, professional cat',
  photos: [
    { src: '/lulu/IMG_0790.jpg', alt: 'Lulu the cat' },
    { src: '/lulu/IMG_1215.jpg', alt: 'Lulu the cat again' },
  ],
};

export function generatePortfolioMetadata(): { title: string; description: string; keywords: string } {
  const years = yearsOfExperience();
  return {
    title: 'Coleman Rose · Senior Software Engineer',
    description: `Senior software engineer in Helsinki with ${years} years of experience. VFX pipeline tools and AI workflows at 255 PIX Studio, Erosion Studio, and Absolution Engine, a horror game in Godot.`,
    keywords:
      'Coleman Rose, Senior Software Engineer, Staff Engineer, Helsinki, Finland, VFX pipeline, Nuke, DaVinci Resolve, ComfyUI, Python, TypeScript, React, Next.js, Three.js, Godot, Rust, audio plugins, VST3, CLAP, Absolution Engine, Erosion Studio, Unikaupunki, Kielo, Rainchoir, Formalin',
  };
}
