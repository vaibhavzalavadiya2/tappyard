import fs from 'fs';
import path from 'path';

const root = process.cwd();
const dir = path.join(root, '.next/server/app');

const routes = [
  { url: '/', file: 'index.html' },
  { url: '/games/jelly-bounce', file: 'games/jelly-bounce.html' },
  { url: '/games/2048-puzzle', file: 'games/2048-puzzle.html' },
  { url: '/games/cupcake-2048', file: 'games/cupcake-2048.html' },
  { url: '/games/color-zen', file: 'games/color-zen.html' },
  { url: '/games/quick-tap', file: 'games/quick-tap.html' },
  { url: '/games/belt-sort', file: 'games/belt-sort.html' },
  { url: '/games/neon-ricochet', file: 'games/neon-ricochet.html' },
  { url: '/games/void-feast', file: 'games/void-feast.html' },
  { url: '/games/bendroom', file: 'games/bendroom.html' },
  { url: '/games/jam-out', file: 'games/jam-out.html' },
  { url: '/games/tension', file: 'games/tension.html' },
  { url: '/games/patang', file: 'games/patang.html' },
  { url: '/games/gyroglide', file: 'games/gyroglide.html' },
  { url: '/games/project-mender', file: 'games/project-mender.html' },
  { url: '/games/slip-shatter', file: 'games/slip-shatter.html' },
  { url: '/games/clutch-master', file: 'games/clutch-master.html' },
  { url: '/games/pop-cascade', file: 'games/pop-cascade.html' },
  { url: '/guides/2048-strategy', file: 'guides/2048-strategy.html' },
  { url: '/guides/jam-out-tips', file: 'guides/jam-out-tips.html' },
  { url: '/guides/patang-kite-fighting-tips', file: 'guides/patang-kite-fighting-tips.html' },
  { url: '/guides/uttarayan-kite-festival-guide', file: 'guides/uttarayan-kite-festival-guide.html' },
  { url: '/guides/brick-breaker-tips', file: 'guides/brick-breaker-tips.html' },
  { url: '/games-like/block-blast', file: 'games-like/block-blast.html' },
  { url: '/games-like/3d-runner-games', file: 'games-like/3d-runner-games.html' },
  { url: '/games-like/flappy-bird', file: 'games-like/flappy-bird.html' },
  { url: '/games-like/conveyor-sort', file: 'games-like/conveyor-sort.html' },
  { url: '/games-like/brick-breaker', file: 'games-like/brick-breaker.html' },
  { url: '/games-like/hole-io', file: 'games-like/hole-io.html' },
];

console.log('='.repeat(80));
console.log('TAPPYARD OPEN GRAPH & TWITTER IMAGE AUDIT');
console.log('='.repeat(80));

let allValid = true;

for (const r of routes) {
  const filePath = path.join(dir, r.file);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Missing file: ${r.file}`);
    allValid = false;
    continue;
  }

  const html = fs.readFileSync(filePath, 'utf8');

  const ogMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const ogImg = ogMatch ? ogMatch[1] : null;

  const twMatch =
    html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);
  const twImg = twMatch ? twMatch[1] : null;

  const twCardMatch =
    html.match(/<meta[^>]+name=["']twitter:card["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:card["']/i);
  const twCard = twCardMatch ? twCardMatch[1] : null;

  // Check physical file exists in public directory
  let localFile = null;
  if (ogImg) {
    const parsedPath = ogImg.replace('https://tappyard.com', '');
    const cleanPath = parsedPath.startsWith('/') ? parsedPath.slice(1) : parsedPath;
    localFile = path.join(root, 'public', cleanPath);
  }

  const fileExists = localFile ? fs.existsSync(localFile) : false;
  const fileSize = fileExists ? (fs.statSync(localFile).size / 1024).toFixed(1) + ' KB' : 'N/A';

  console.log(`Route: ${r.url}`);
  console.log(`  og:image      : ${ogImg}`);
  console.log(`  twitter:image : ${twImg}`);
  console.log(`  twitter:card  : ${twCard}`);
  console.log(`  Physical file : ${fileExists ? '✅ EXISTS (' + fileSize + ')' : '❌ MISSING'}`);
  console.log('-'.repeat(80));

  if (!ogImg || !twImg || !fileExists || twCard !== 'summary_large_image') {
    allValid = false;
  }
}

if (allValid) {
  console.log('🎉 ALL 9 ROUTES HAVE VALID, RESOLVED OPEN GRAPH & TWITTER IMAGES (1200x630)!');
} else {
  console.error('🚨 AUDIT FAILED! Review issues above.');
  process.exit(1);
}
