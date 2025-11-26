import { jsxRenderer } from 'hono/jsx-renderer'

export const renderer = jsxRenderer(({ children }) => {
  return (
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>TraitForge</title>
        <link href="/static/style.css" rel="stylesheet" />
      </head>
      <body class="bg-gray-900 text-white">{children}</body>
    </html>
  )
})

export function mainLayout(title: string, content: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
  <style>
    @keyframes pulse-glow {
      0%, 100% { box-shadow: 0 0 20px rgba(99, 102, 241, 0.5); }
      50% { box-shadow: 0 0 40px rgba(99, 102, 241, 0.8); }
    }
    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-10px); }
    }
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    .nft-card {
      transition: all 0.3s ease;
    }
    .nft-card:hover {
      transform: translateY(-5px);
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
    }
    .nft-card.selected {
      animation: pulse-glow 2s ease-in-out infinite;
    }
    .rarity-legendary {
      background: linear-gradient(45deg, #FFD700, #FFA500, #FFD700);
      background-size: 200% 200%;
      animation: shimmer 3s linear infinite;
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .rarity-epic {
      color: #A855F7;
    }
    .rarity-rare {
      color: #3B82F6;
    }
    .rarity-uncommon {
      color: #22C55E;
    }
    .rarity-common {
      color: #9CA3AF;
    }
    .gene-bar {
      transition: width 0.5s ease-out;
    }
    .breeding-slot {
      transition: all 0.3s ease;
    }
    .breeding-slot.has-nft {
      border-style: solid;
      border-color: rgba(99, 102, 241, 0.8);
    }
    .drag-over {
      background: rgba(99, 102, 241, 0.2);
      border-color: rgba(99, 102, 241, 1) !important;
    }
    .synergy-badge {
      animation: float 3s ease-in-out infinite;
    }
    .modal-backdrop {
      backdrop-filter: blur(8px);
    }
    /* NFT Visual */
    .nft-visual {
      position: relative;
      overflow: hidden;
      border-radius: 0.75rem;
    }
    .nft-visual::before {
      content: '';
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: linear-gradient(
        45deg,
        transparent 40%,
        rgba(255,255,255,0.1) 50%,
        transparent 60%
      );
      animation: shimmer 3s linear infinite;
    }
    .aura-glow {
      position: absolute;
      inset: -10px;
      border-radius: 50%;
      filter: blur(20px);
      opacity: 0.5;
      z-index: -1;
    }
  </style>
</head>
<body class="bg-gray-900 text-white min-h-screen">
  ${content}
</body>
</html>
  `
}
