const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function generateIcon(size, outputPath) {
  // Create SVG with blue gradient background + sun emoji
  const svg = `
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bgGrad" cx="45%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#1A3A6E"/>
      <stop offset="55%" stop-color="#0D1F4A"/>
      <stop offset="100%" stop-color="#060D1E"/>
    </radialGradient>
    <radialGradient id="glowGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#3D8EFF" stop-opacity="0.45"/>
      <stop offset="60%" stop-color="#3D8EFF" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#3D8EFF" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="rounded">
      <rect width="${size}" height="${size}" rx="${size * 0.22}" ry="${size * 0.22}"/>
    </clipPath>
  </defs>
  <g clip-path="url(#rounded)">
    <rect width="${size}" height="${size}" fill="url(#bgGrad)"/>
    <rect width="${size}" height="${size}" fill="url(#glowGrad)"/>
    <!-- Sun rays -->
    ${Array.from({ length: 8 }).map((_, i) => {
      const angle = (i * 45) * Math.PI / 180;
      const cx = size / 2;
      const cy = size / 2;
      const r1 = size * 0.26;
      const r2 = size * 0.36;
      const x1 = cx + Math.cos(angle) * r1;
      const y1 = cy + Math.sin(angle) * r1;
      const x2 = cx + Math.cos(angle) * r2;
      const y2 = cy + Math.sin(angle) * r2;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#FFD700" stroke-width="${size * 0.04}" stroke-linecap="round" opacity="0.9"/>`;
    }).join('\n    ')}
    <!-- Sun circle -->
    <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.22}" fill="#FBBF24"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.19}" fill="#FDE68A"/>
    <circle cx="${size / 2 - size * 0.04}" cy="${size / 2 - size * 0.04}" r="${size * 0.09}" fill="#FEF3C7" opacity="0.6"/>
    <!-- Sparkle dots -->
    <circle cx="${size * 0.72}" cy="${size * 0.28}" r="${size * 0.025}" fill="#93C5FD" opacity="0.8"/>
    <circle cx="${size * 0.78}" cy="${size * 0.42}" r="${size * 0.015}" fill="#93C5FD" opacity="0.6"/>
    <circle cx="${size * 0.25}" cy="${size * 0.72}" r="${size * 0.018}" fill="#93C5FD" opacity="0.6"/>
    <circle cx="${size * 0.3}" cy="${size * 0.3}" r="${size * 0.02}" fill="#FBBF24" opacity="0.7"/>
  </g>
</svg>`;

  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toFile(outputPath);

  console.log(`✅ Generated ${path.basename(outputPath)} (${size}x${size})`);
}

async function main() {
  const assetsDir = path.join(__dirname, '..', 'assets');
  await generateIcon(1024, path.join(assetsDir, 'icon.png'));
  await generateIcon(1024, path.join(assetsDir, 'adaptive-icon.png'));
  await generateIcon(512, path.join(assetsDir, 'splash-icon.png'));
  await generateIcon(32, path.join(assetsDir, 'favicon.png'));
  console.log('\n🎉 All icons generated!');
}

main().catch(console.error);
