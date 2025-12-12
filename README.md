# TraitForge - AI-Assisted NFT Breeding Game

A collection of generative NFTs, each with "genetic" traits stored on the blockchain. Users can breed two NFTs to make new ones, and an AI/ML model looks for hidden patterns in the "genome" to predict what new traits will show up. This makes it possible to find rare combinations through careful breeding.

## Live Demo

**Sandbox URL**: https://3000-iqzov9hsr5zekds867jb0-8f57ffe2.sandbox.novita.ai

## Features

### Currently Implemented

#### Frontend (TypeScript/Next.js-style with Hono)
- **Breeding Studio**: Drag-and-drop interface to select two NFTs and breed them
- **AI Prediction**: See predicted trait probabilities before breeding
- **Gene Viewer**: Visual breakdown of each NFT's genome with synergy detection
- **Marketplace**: Filter NFTs by gene values and rarity tiers
- **Leaderboard**: Top breeders ranked by rarest offspring with "Geneticist" badges
- **MetaMask Integration**: Connect wallet to mint and breed NFTs

#### Backend API (Hono/Cloudflare Pages)
- `GET /api/nfts` - Get all NFTs
- `GET /api/nfts/:id` - Get single NFT with gene details
- `GET /api/user/:address/nfts` - Get user's NFT collection
- `POST /api/mint` - Mint a new NFT to user's wallet
- `POST /api/predict` - AI prediction for breeding outcome
- `POST /api/breed` - Breed two NFTs to create offspring
- `POST /api/splice` - Burn 3 NFTs to create spliced creature
- `GET /api/marketplace` - Search NFTs by gene values
- `GET /api/leaderboard` - Top breeders ranking
- `GET /api/nfts/:id/family-tree` - Get NFT ancestry tree

#### AI/ML Engine (TypeScript - simulated; Python reference implementations included)
- **Pattern Miner**: Random Forest model for discovering hidden gene synergies
- **Offspring Predictor**: Predicts offspring genome based on parent genetics
- **Rarity Estimator**: Forecasts market rarity percentile
- **Genealogy Indexer**: Tracks breeding history and prevents inbreeding

#### Solidity Smart Contracts (Reference - not deployed)
- **TraitNFT.sol**: ERC-721 with on-chain DNA storage
- **BreedingContract.sol**: Handles breeding logic and staking
- **AIOracle.sol**: Bridges on-chain requests to off-chain ML
- **TraitRegistry.sol**: Maps gene values to visual assets

### Hidden Gene Synergies (Discoverable through breeding)
| Synergy | Requirements | Rarity Boost |
|---------|-------------|--------------|
| Diamond Skin | Pattern > 200 AND Aura > 200 | +20% |
| Rainbow Genetics | Avg(Color genes) > 150 | +15% |
| Ancient Power | Ancestry > 180 AND Health > 180 | +25% |
| Titan Form | Shape > 200 AND Size > 200 | +18% |
| Void Walker | Avg(Aura, Texture, Pattern) > 180 | +30% |

## Tech Stack

- **Frontend**: Hono (TypeScript), TailwindCSS, FontAwesome
- **Backend**: Hono on Cloudflare Workers/Pages
- **Smart Contracts**: Solidity 0.8.20 with OpenZeppelin
- **ML Models**: Scikit-learn (Python reference implementations)
- **Blockchain**: EVM-compatible (Ethereum, Polygon, etc.)

## Project Structure

```
webapp/
├── src/
│   ├── index.tsx        # Main Hono application with all routes
│   ├── renderer.tsx     # HTML layout templates
│   └── genetics.ts      # Genetics engine (AI/ML simulation)
├── public/static/
│   ├── app.js           # Frontend JavaScript
│   └── style.css        # Custom styles
├── python_ml/           # Python ML implementations (reference)
│   ├── pattern_miner.py
│   ├── offspring_predictor.py
│   ├── rarity_estimator.py
│   └── genealogy_indexer.py
├── contracts/           # Solidity smart contracts (reference)
│   ├── TraitNFT.sol
│   ├── BreedingContract.sol
│   ├── AIOracle.sol
│   └── TraitRegistry.sol
├── ecosystem.config.cjs # PM2 configuration
├── package.json
└── wrangler.jsonc
```

## Gene System

Each NFT has 10 genes (0-255 values):

| Index | Gene Name | Description |
|-------|-----------|-------------|
| 0 | Color Primary | Main body color |
| 1 | Color Secondary | Accent color |
| 2 | Color Accent | Highlight color |
| 3 | Pattern | Skin pattern type |
| 4 | Shape | Body shape |
| 5 | Size | Overall size |
| 6 | Texture | Surface texture |
| 7 | Aura | Magical aura |
| 8 | Health | Genetic vitality (affected by inbreeding) |
| 9 | Ancestry | Ancient bloodline marker |

## Rarity Tiers

| Tier | Score Range | Color |
|------|------------|-------|
| Common | 0-49 | Gray |
| Uncommon | 50-69 | Green |
| Rare | 70-84 | Blue |
| Epic | 85-94 | Purple |
| Legendary | 95-100 | Gold |

## Local Development

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Start development server
npm run dev:sandbox

# Or use PM2
pm2 start ecosystem.config.cjs
```

## Deployment

### Cloudflare Pages
```bash
npm run build
npx wrangler pages deploy dist --project-name traitforge
```

### Smart Contracts (separate deployment)
```bash
cd contracts
npx hardhat deploy --network polygon
```

### Python ML API (separate deployment)
```bash
cd python_ml
pip install -r requirements.txt
uvicorn offspring_predictor:app --host 0.0.0.0 --port 8000
```

## Future Enhancements

- [ ] Deploy smart contracts to testnet
- [ ] Integrate Chainlink Functions for AI Oracle
- [ ] Train ML models on real breeding data
- [ ] Add IPFS metadata storage
- [ ] Implement breeding staking mechanism
- [ ] Create animated NFT visuals
- [ ] Add auction/marketplace functionality

## Architecture Notes

The current implementation uses in-memory storage and simulated AI predictions suitable for demonstration. For production:

1. **Smart Contracts**: Deploy to Ethereum/Polygon for true NFT ownership
2. **Python ML**: Host on AWS Lambda or dedicated server for predictions
3. **Database**: Use Cloudflare D1 or external DB for persistence
4. **IPFS**: Store NFT images and metadata on IPFS/Filecoin

## License

MIT
