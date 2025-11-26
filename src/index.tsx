import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { renderer, mainLayout } from './renderer'
import { 
  generateGenome, 
  predictOffspring, 
  calculateRarity, 
  checkInbreeding,
  getGeneDescription,
  GENE_NAMES,
  RARITY_TIERS,
  calculateBreedingCost
} from './genetics'

// Type definitions
type Bindings = {
  // Add KV or D1 bindings here if needed
}

type NFT = {
  id: number
  name: string
  genome: number[]
  generation: number
  parentIds: [number, number] | null
  rarityScore: number
  rarityTier: string
  createdAt: number
  owner: string
}

type BreedingRecord = {
  id: number
  parent1Id: number
  parent2Id: number
  offspringId: number
  timestamp: number
  breeder: string
}

type LeaderboardEntry = {
  address: string
  totalBreeds: number
  rarestOffspring: number
  legendaryCount: number
  geneticistBadge: boolean
}

// In-memory storage (would use D1/KV in production)
const nfts: Map<number, NFT> = new Map()
const breedingHistory: BreedingRecord[] = []
const userNFTs: Map<string, number[]> = new Map()
let nextNFTId = 1

// Initialize genesis NFTs
function initializeGenesisNFTs() {
  if (nfts.size === 0) {
    for (let i = 0; i < 50; i++) {
      const genome = generateGenome()
      const rarityScore = calculateRarity(genome)
      const rarityTier = getRarityTier(rarityScore)
      
      const nft: NFT = {
        id: nextNFTId++,
        name: `Genesis #${i + 1}`,
        genome,
        generation: 0,
        parentIds: null,
        rarityScore,
        rarityTier,
        createdAt: Date.now(),
        owner: '0x0000000000000000000000000000000000000000'
      }
      nfts.set(nft.id, nft)
    }
  }
}

function getRarityTier(score: number): string {
  if (score >= 95) return 'Legendary'
  if (score >= 85) return 'Epic'
  if (score >= 70) return 'Rare'
  if (score >= 50) return 'Uncommon'
  return 'Common'
}

initializeGenesisNFTs()

const app = new Hono<{ Bindings: Bindings }>()

// Enable CORS
app.use('/api/*', cors())
app.use(renderer)

// ============== API Routes ==============

// Get all NFTs
app.get('/api/nfts', (c) => {
  const allNFTs = Array.from(nfts.values())
  return c.json({ success: true, nfts: allNFTs })
})

// Get single NFT
app.get('/api/nfts/:id', (c) => {
  const id = parseInt(c.req.param('id'))
  const nft = nfts.get(id)
  if (!nft) {
    return c.json({ success: false, error: 'NFT not found' }, 404)
  }
  
  // Add gene descriptions
  const geneDetails = nft.genome.map((value, index) => ({
    name: GENE_NAMES[index],
    value,
    description: getGeneDescription(index, value)
  }))
  
  return c.json({ success: true, nft: { ...nft, geneDetails } })
})

// Get user's NFTs
app.get('/api/user/:address/nfts', (c) => {
  const address = c.req.param('address').toLowerCase()
  const userNFTIds = userNFTs.get(address) || []
  const userOwnedNFTs = userNFTIds.map(id => nfts.get(id)).filter(Boolean)
  return c.json({ success: true, nfts: userOwnedNFTs })
})

// Mint genesis NFT to user
app.post('/api/mint', async (c) => {
  const { address } = await c.req.json<{ address: string }>()
  const normalizedAddress = address.toLowerCase()
  
  // Find unclaimed genesis NFT
  const unclaimedNFT = Array.from(nfts.values()).find(
    nft => nft.owner === '0x0000000000000000000000000000000000000000'
  )
  
  if (!unclaimedNFT) {
    // Create new NFT if all genesis claimed
    const genome = generateGenome()
    const rarityScore = calculateRarity(genome)
    const newNFT: NFT = {
      id: nextNFTId++,
      name: `TraitForge #${nextNFTId}`,
      genome,
      generation: 0,
      parentIds: null,
      rarityScore,
      rarityTier: getRarityTier(rarityScore),
      createdAt: Date.now(),
      owner: normalizedAddress
    }
    nfts.set(newNFT.id, newNFT)
    
    const userNFTList = userNFTs.get(normalizedAddress) || []
    userNFTList.push(newNFT.id)
    userNFTs.set(normalizedAddress, userNFTList)
    
    return c.json({ success: true, nft: newNFT })
  }
  
  // Transfer unclaimed to user
  unclaimedNFT.owner = normalizedAddress
  const userNFTList = userNFTs.get(normalizedAddress) || []
  userNFTList.push(unclaimedNFT.id)
  userNFTs.set(normalizedAddress, userNFTList)
  
  return c.json({ success: true, nft: unclaimedNFT })
})

// Predict breeding outcome
app.post('/api/predict', async (c) => {
  const { parent1Id, parent2Id } = await c.req.json<{ parent1Id: number, parent2Id: number }>()
  
  const parent1 = nfts.get(parent1Id)
  const parent2 = nfts.get(parent2Id)
  
  if (!parent1 || !parent2) {
    return c.json({ success: false, error: 'Parent NFT not found' }, 404)
  }
  
  // Check inbreeding
  const inbreedingPenalty = checkInbreeding(parent1, parent2, breedingHistory, nfts)
  
  // Predict multiple possible outcomes
  const predictions = []
  for (let i = 0; i < 5; i++) {
    const { offspring, traitProbabilities } = predictOffspring(parent1.genome, parent2.genome, inbreedingPenalty)
    const rarityScore = calculateRarity(offspring)
    predictions.push({
      genome: offspring,
      rarityScore,
      rarityTier: getRarityTier(rarityScore),
      probability: traitProbabilities
    })
  }
  
  // Calculate breeding cost
  const breedingCost = calculateBreedingCost(parent1.generation, parent2.generation)
  
  return c.json({
    success: true,
    parent1: { id: parent1.id, genome: parent1.genome, rarityScore: parent1.rarityScore },
    parent2: { id: parent2.id, genome: parent2.genome, rarityScore: parent2.rarityScore },
    predictions,
    inbreedingPenalty,
    breedingCost,
    synergies: findSynergies(parent1.genome, parent2.genome)
  })
})

// Breed NFTs
app.post('/api/breed', async (c) => {
  const { parent1Id, parent2Id, address } = await c.req.json<{ 
    parent1Id: number, 
    parent2Id: number,
    address: string 
  }>()
  
  const normalizedAddress = address.toLowerCase()
  const parent1 = nfts.get(parent1Id)
  const parent2 = nfts.get(parent2Id)
  
  if (!parent1 || !parent2) {
    return c.json({ success: false, error: 'Parent NFT not found' }, 404)
  }
  
  // Verify ownership
  if (parent1.owner !== normalizedAddress || parent2.owner !== normalizedAddress) {
    return c.json({ success: false, error: 'You must own both NFTs to breed' }, 403)
  }
  
  // Check inbreeding
  const inbreedingPenalty = checkInbreeding(parent1, parent2, breedingHistory, nfts)
  
  // Generate offspring
  const { offspring } = predictOffspring(parent1.genome, parent2.genome, inbreedingPenalty)
  const rarityScore = calculateRarity(offspring)
  
  const newNFT: NFT = {
    id: nextNFTId++,
    name: `TraitForge #${nextNFTId}`,
    genome: offspring,
    generation: Math.max(parent1.generation, parent2.generation) + 1,
    parentIds: [parent1Id, parent2Id],
    rarityScore,
    rarityTier: getRarityTier(rarityScore),
    createdAt: Date.now(),
    owner: normalizedAddress
  }
  
  nfts.set(newNFT.id, newNFT)
  
  // Record breeding
  breedingHistory.push({
    id: breedingHistory.length + 1,
    parent1Id,
    parent2Id,
    offspringId: newNFT.id,
    timestamp: Date.now(),
    breeder: normalizedAddress
  })
  
  // Add to user's collection
  const userNFTList = userNFTs.get(normalizedAddress) || []
  userNFTList.push(newNFT.id)
  userNFTs.set(normalizedAddress, userNFTList)
  
  return c.json({ 
    success: true, 
    offspring: newNFT,
    breedingRecord: breedingHistory[breedingHistory.length - 1]
  })
})

// Gene Splicing (burn 3 NFTs)
app.post('/api/splice', async (c) => {
  const { nftIds, address } = await c.req.json<{ nftIds: number[], address: string }>()
  
  if (nftIds.length !== 3) {
    return c.json({ success: false, error: 'Must provide exactly 3 NFTs for splicing' }, 400)
  }
  
  const normalizedAddress = address.toLowerCase()
  const nftsToSplice = nftIds.map(id => nfts.get(id)).filter(Boolean) as NFT[]
  
  if (nftsToSplice.length !== 3) {
    return c.json({ success: false, error: 'One or more NFTs not found' }, 404)
  }
  
  // Verify ownership
  if (!nftsToSplice.every(nft => nft.owner === normalizedAddress)) {
    return c.json({ success: false, error: 'You must own all NFTs to splice' }, 403)
  }
  
  // Create spliced genome with higher variance
  const splicedGenome: number[] = []
  for (let i = 0; i < 10; i++) {
    const values = nftsToSplice.map(nft => nft.genome[i])
    const baseValue = values[Math.floor(Math.random() * 3)]
    // Higher variance for splicing
    const variance = Math.floor(Math.random() * 100) - 50
    splicedGenome.push(Math.max(0, Math.min(255, baseValue + variance)))
  }
  
  const rarityScore = calculateRarity(splicedGenome)
  
  const newNFT: NFT = {
    id: nextNFTId++,
    name: `Spliced #${nextNFTId}`,
    genome: splicedGenome,
    generation: Math.max(...nftsToSplice.map(n => n.generation)) + 1,
    parentIds: null, // Spliced NFTs don't track parents normally
    rarityScore,
    rarityTier: getRarityTier(rarityScore),
    createdAt: Date.now(),
    owner: normalizedAddress
  }
  
  // "Burn" the original NFTs
  nftIds.forEach(id => {
    nfts.delete(id)
    const userList = userNFTs.get(normalizedAddress) || []
    const index = userList.indexOf(id)
    if (index > -1) userList.splice(index, 1)
    userNFTs.set(normalizedAddress, userList)
  })
  
  nfts.set(newNFT.id, newNFT)
  const userNFTList = userNFTs.get(normalizedAddress) || []
  userNFTList.push(newNFT.id)
  userNFTs.set(normalizedAddress, userNFTList)
  
  return c.json({ success: true, splicedNFT: newNFT })
})

// Marketplace - search by gene values
app.get('/api/marketplace', (c) => {
  const geneIndex = c.req.query('geneIndex')
  const minValue = c.req.query('minValue')
  const maxValue = c.req.query('maxValue')
  const rarityTier = c.req.query('rarityTier')
  
  let results = Array.from(nfts.values())
  
  if (geneIndex !== undefined && minValue !== undefined) {
    const idx = parseInt(geneIndex)
    const min = parseInt(minValue)
    const max = maxValue ? parseInt(maxValue) : 255
    results = results.filter(nft => 
      nft.genome[idx] >= min && nft.genome[idx] <= max
    )
  }
  
  if (rarityTier) {
    results = results.filter(nft => nft.rarityTier === rarityTier)
  }
  
  return c.json({ 
    success: true, 
    nfts: results,
    total: results.length
  })
})

// Leaderboard
app.get('/api/leaderboard', (c) => {
  const breederStats: Map<string, LeaderboardEntry> = new Map()
  
  breedingHistory.forEach(record => {
    const stats = breederStats.get(record.breeder) || {
      address: record.breeder,
      totalBreeds: 0,
      rarestOffspring: 0,
      legendaryCount: 0,
      geneticistBadge: false
    }
    
    stats.totalBreeds++
    const offspring = nfts.get(record.offspringId)
    if (offspring) {
      if (offspring.rarityScore > stats.rarestOffspring) {
        stats.rarestOffspring = offspring.rarityScore
      }
      if (offspring.rarityTier === 'Legendary') {
        stats.legendaryCount++
      }
    }
    
    // Award geneticist badge for 10+ breeds or any legendary
    stats.geneticistBadge = stats.totalBreeds >= 10 || stats.legendaryCount > 0
    
    breederStats.set(record.breeder, stats)
  })
  
  const leaderboard = Array.from(breederStats.values())
    .sort((a, b) => b.rarestOffspring - a.rarestOffspring)
    .slice(0, 100)
  
  return c.json({ success: true, leaderboard })
})

// Family tree for an NFT
app.get('/api/nfts/:id/family-tree', (c) => {
  const id = parseInt(c.req.param('id'))
  const nft = nfts.get(id)
  
  if (!nft) {
    return c.json({ success: false, error: 'NFT not found' }, 404)
  }
  
  function buildTree(nftId: number, depth: number = 0): any {
    if (depth > 5) return null
    const current = nfts.get(nftId)
    if (!current) return null
    
    return {
      id: current.id,
      name: current.name,
      generation: current.generation,
      rarityTier: current.rarityTier,
      parents: current.parentIds 
        ? current.parentIds.map(pid => buildTree(pid, depth + 1)).filter(Boolean)
        : []
    }
  }
  
  return c.json({ success: true, familyTree: buildTree(id) })
})

// Gene synergies helper
function findSynergies(genome1: number[], genome2: number[]): any[] {
  const synergies = []
  
  // Diamond skin combo: gene[3] + gene[7] both > 200
  if ((genome1[3] > 200 || genome2[3] > 200) && (genome1[7] > 200 || genome2[7] > 200)) {
    synergies.push({
      name: 'Diamond Skin Potential',
      chance: '15%',
      description: 'Both parents have high Pattern and Aura genes - offspring may unlock Diamond Skin!'
    })
  }
  
  // Rainbow combo: gene[0] + gene[1] + gene[2] averaging > 150
  const colorAvg1 = (genome1[0] + genome1[1] + genome1[2]) / 3
  const colorAvg2 = (genome2[0] + genome2[1] + genome2[2]) / 3
  if (colorAvg1 > 150 && colorAvg2 > 150) {
    synergies.push({
      name: 'Rainbow Genetics',
      chance: '10%',
      description: 'Strong color genes from both parents could produce Rainbow trait!'
    })
  }
  
  // Ancient lineage: high gene[9]
  if (genome1[9] > 220 || genome2[9] > 220) {
    synergies.push({
      name: 'Ancient Bloodline',
      chance: '20%',
      description: 'Ancient gene detected - offspring may inherit legendary ancestry markers'
    })
  }
  
  // Mutation chance: opposite extremes
  const hasExtremes = genome1.some((v, i) => Math.abs(v - genome2[i]) > 150)
  if (hasExtremes) {
    synergies.push({
      name: 'Mutation Potential',
      chance: '8%',
      description: 'Extreme genetic differences may trigger beneficial mutations!'
    })
  }
  
  return synergies
}

// ============== Page Routes ==============

// Main page - Breeding Studio
app.get('/', (c) => {
  return c.html(mainLayout('TraitForge - AI NFT Breeding', `
    <div id="app" class="min-h-screen">
      <!-- Header -->
      <header class="bg-gradient-to-r from-purple-900 via-indigo-900 to-blue-900 text-white shadow-2xl">
        <div class="max-w-7xl mx-auto px-4 py-4">
          <div class="flex justify-between items-center">
            <div class="flex items-center space-x-3">
              <div class="text-3xl">🧬</div>
              <div>
                <h1 class="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-400">
                  TraitForge
                </h1>
                <p class="text-xs text-gray-300">AI-Powered NFT Breeding</p>
              </div>
            </div>
            <nav class="flex items-center space-x-6">
              <a href="/" class="hover:text-cyan-400 transition font-medium">Breeding Studio</a>
              <a href="/marketplace" class="hover:text-cyan-400 transition">Marketplace</a>
              <a href="/leaderboard" class="hover:text-cyan-400 transition">Leaderboard</a>
              <button id="connectWallet" class="bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 px-4 py-2 rounded-lg font-medium transition transform hover:scale-105">
                <span id="walletStatus">Connect Wallet</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <!-- Main Content -->
      <main class="max-w-7xl mx-auto px-4 py-8">
        <!-- Wallet Connection Required Message -->
        <div id="connectPrompt" class="text-center py-20">
          <div class="bg-gray-800/50 backdrop-blur rounded-2xl p-12 max-w-lg mx-auto border border-gray-700">
            <div class="text-6xl mb-4">🦊</div>
            <h2 class="text-2xl font-bold text-white mb-4">Connect Your Wallet</h2>
            <p class="text-gray-400 mb-6">Connect your MetaMask wallet to start breeding NFTs</p>
            <button onclick="connectWallet()" class="bg-gradient-to-r from-orange-500 to-yellow-500 hover:from-orange-600 hover:to-yellow-600 text-white px-8 py-3 rounded-lg font-bold transition transform hover:scale-105">
              Connect MetaMask
            </button>
          </div>
        </div>

        <!-- Breeding Studio (hidden until wallet connected) -->
        <div id="breedingStudio" class="hidden">
          <!-- User's NFTs -->
          <div class="mb-8">
            <div class="flex justify-between items-center mb-4">
              <h2 class="text-xl font-bold text-white">Your NFT Collection</h2>
              <button onclick="mintNFT()" class="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition">
                + Mint New NFT
              </button>
            </div>
            <div id="userNFTs" class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              <!-- NFTs will be loaded here -->
            </div>
          </div>

          <!-- Breeding Arena -->
          <div class="bg-gray-800/50 backdrop-blur rounded-2xl p-6 border border-gray-700 mb-8">
            <h2 class="text-xl font-bold text-white mb-6 text-center">🧪 Breeding Arena</h2>
            
            <div class="grid grid-cols-3 gap-8 items-center">
              <!-- Parent 1 -->
              <div id="parent1Slot" class="border-2 border-dashed border-purple-500/50 rounded-xl p-4 min-h-64 flex items-center justify-center cursor-pointer hover:border-purple-400 transition"
                   ondragover="allowDrop(event)" ondrop="dropParent(event, 1)">
                <div class="text-center text-gray-500">
                  <div class="text-4xl mb-2">👆</div>
                  <p>Drag Parent 1 Here</p>
                </div>
              </div>

              <!-- Breeding Controls -->
              <div class="text-center">
                <div class="text-6xl mb-4">💕</div>
                <button id="predictBtn" onclick="predictBreeding()" disabled
                        class="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-3 rounded-lg font-bold mb-3 transition w-full">
                  🔮 Predict Outcome
                </button>
                <button id="breedBtn" onclick="breed()" disabled
                        class="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-3 rounded-lg font-bold transition w-full">
                  🧬 Breed NFTs
                </button>
                <p id="breedingCost" class="text-gray-400 mt-2 text-sm"></p>
              </div>

              <!-- Parent 2 -->
              <div id="parent2Slot" class="border-2 border-dashed border-cyan-500/50 rounded-xl p-4 min-h-64 flex items-center justify-center cursor-pointer hover:border-cyan-400 transition"
                   ondragover="allowDrop(event)" ondrop="dropParent(event, 2)">
                <div class="text-center text-gray-500">
                  <div class="text-4xl mb-2">👆</div>
                  <p>Drag Parent 2 Here</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Prediction Results -->
          <div id="predictionResults" class="hidden bg-gray-800/50 backdrop-blur rounded-2xl p-6 border border-gray-700 mb-8">
            <h3 class="text-lg font-bold text-white mb-4">🔮 AI Prediction Results</h3>
            <div id="synergies" class="mb-4"></div>
            <div id="predictions" class="grid grid-cols-1 md:grid-cols-5 gap-4"></div>
          </div>

          <!-- Gene Splicing -->
          <div class="bg-gray-800/50 backdrop-blur rounded-2xl p-6 border border-gray-700">
            <h2 class="text-xl font-bold text-white mb-4">⚗️ Gene Splicing Lab</h2>
            <p class="text-gray-400 mb-4">Burn 3 NFTs to create a spliced creature with higher variance and ultra-rare trait potential</p>
            <div class="grid grid-cols-3 gap-4 mb-4">
              <div id="spliceSlot1" class="border-2 border-dashed border-red-500/50 rounded-xl p-4 min-h-32 flex items-center justify-center"
                   ondragover="allowDrop(event)" ondrop="dropSplice(event, 1)">
                <span class="text-gray-500">NFT 1</span>
              </div>
              <div id="spliceSlot2" class="border-2 border-dashed border-red-500/50 rounded-xl p-4 min-h-32 flex items-center justify-center"
                   ondragover="allowDrop(event)" ondrop="dropSplice(event, 2)">
                <span class="text-gray-500">NFT 2</span>
              </div>
              <div id="spliceSlot3" class="border-2 border-dashed border-red-500/50 rounded-xl p-4 min-h-32 flex items-center justify-center"
                   ondragover="allowDrop(event)" ondrop="dropSplice(event, 3)">
                <span class="text-gray-500">NFT 3</span>
              </div>
            </div>
            <button id="spliceBtn" onclick="splice()" disabled
                    class="bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-3 rounded-lg font-bold transition">
              🔥 Splice (Burns 3 NFTs)
            </button>
          </div>
        </div>
      </main>

      <!-- Gene Viewer Modal -->
      <div id="geneModal" class="hidden fixed inset-0 bg-black/80 backdrop-blur flex items-center justify-center z-50" onclick="closeModal(event)">
        <div class="bg-gray-800 rounded-2xl p-6 max-w-2xl w-full mx-4 border border-gray-700" onclick="event.stopPropagation()">
          <div class="flex justify-between items-center mb-4">
            <h3 class="text-xl font-bold text-white">🧬 Gene Viewer</h3>
            <button onclick="closeGeneModal()" class="text-gray-400 hover:text-white text-2xl">&times;</button>
          </div>
          <div id="geneModalContent"></div>
        </div>
      </div>
    </div>

    <script src="/static/app.js"></script>
  `))
})

// Marketplace page
app.get('/marketplace', (c) => {
  return c.html(mainLayout('TraitForge - Marketplace', `
    <div class="min-h-screen">
      <!-- Header -->
      <header class="bg-gradient-to-r from-purple-900 via-indigo-900 to-blue-900 text-white shadow-2xl">
        <div class="max-w-7xl mx-auto px-4 py-4">
          <div class="flex justify-between items-center">
            <div class="flex items-center space-x-3">
              <div class="text-3xl">🧬</div>
              <div>
                <h1 class="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-400">
                  TraitForge
                </h1>
                <p class="text-xs text-gray-300">AI-Powered NFT Breeding</p>
              </div>
            </div>
            <nav class="flex items-center space-x-6">
              <a href="/" class="hover:text-cyan-400 transition">Breeding Studio</a>
              <a href="/marketplace" class="hover:text-cyan-400 transition font-medium">Marketplace</a>
              <a href="/leaderboard" class="hover:text-cyan-400 transition">Leaderboard</a>
              <button id="connectWallet" class="bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 px-4 py-2 rounded-lg font-medium transition transform hover:scale-105">
                <span id="walletStatus">Connect Wallet</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-4 py-8">
        <h2 class="text-2xl font-bold text-white mb-6">🏪 Gene Marketplace</h2>
        
        <!-- Filters -->
        <div class="bg-gray-800/50 backdrop-blur rounded-xl p-4 mb-6 border border-gray-700">
          <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label class="text-gray-400 text-sm">Gene Type</label>
              <select id="geneFilter" class="w-full bg-gray-700 text-white rounded-lg p-2 mt-1">
                <option value="">All Genes</option>
                <option value="0">Color Primary</option>
                <option value="1">Color Secondary</option>
                <option value="2">Color Accent</option>
                <option value="3">Pattern</option>
                <option value="4">Shape</option>
                <option value="5">Size</option>
                <option value="6">Texture</option>
                <option value="7">Aura</option>
                <option value="8">Health</option>
                <option value="9">Ancestry</option>
              </select>
            </div>
            <div>
              <label class="text-gray-400 text-sm">Min Gene Value</label>
              <input type="number" id="minValue" min="0" max="255" placeholder="0" class="w-full bg-gray-700 text-white rounded-lg p-2 mt-1">
            </div>
            <div>
              <label class="text-gray-400 text-sm">Rarity Tier</label>
              <select id="rarityFilter" class="w-full bg-gray-700 text-white rounded-lg p-2 mt-1">
                <option value="">All Rarities</option>
                <option value="Legendary">Legendary</option>
                <option value="Epic">Epic</option>
                <option value="Rare">Rare</option>
                <option value="Uncommon">Uncommon</option>
                <option value="Common">Common</option>
              </select>
            </div>
            <div class="flex items-end">
              <button onclick="searchMarketplace()" class="w-full bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 rounded-lg transition">
                🔍 Search
              </button>
            </div>
          </div>
        </div>

        <!-- Results -->
        <div id="marketplaceResults" class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <!-- Results loaded here -->
        </div>
      </main>

      <!-- Gene Viewer Modal -->
      <div id="geneModal" class="hidden fixed inset-0 bg-black/80 backdrop-blur flex items-center justify-center z-50" onclick="closeModal(event)">
        <div class="bg-gray-800 rounded-2xl p-6 max-w-2xl w-full mx-4 border border-gray-700" onclick="event.stopPropagation()">
          <div class="flex justify-between items-center mb-4">
            <h3 class="text-xl font-bold text-white">🧬 Gene Viewer</h3>
            <button onclick="closeGeneModal()" class="text-gray-400 hover:text-white text-2xl">&times;</button>
          </div>
          <div id="geneModalContent"></div>
        </div>
      </div>
    </div>

    <script src="/static/app.js"></script>
    <script>
      // Load marketplace on page load
      document.addEventListener('DOMContentLoaded', searchMarketplace);
    </script>
  `))
})

// Leaderboard page
app.get('/leaderboard', (c) => {
  return c.html(mainLayout('TraitForge - Leaderboard', `
    <div class="min-h-screen">
      <!-- Header -->
      <header class="bg-gradient-to-r from-purple-900 via-indigo-900 to-blue-900 text-white shadow-2xl">
        <div class="max-w-7xl mx-auto px-4 py-4">
          <div class="flex justify-between items-center">
            <div class="flex items-center space-x-3">
              <div class="text-3xl">🧬</div>
              <div>
                <h1 class="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-400">
                  TraitForge
                </h1>
                <p class="text-xs text-gray-300">AI-Powered NFT Breeding</p>
              </div>
            </div>
            <nav class="flex items-center space-x-6">
              <a href="/" class="hover:text-cyan-400 transition">Breeding Studio</a>
              <a href="/marketplace" class="hover:text-cyan-400 transition">Marketplace</a>
              <a href="/leaderboard" class="hover:text-cyan-400 transition font-medium">Leaderboard</a>
              <button id="connectWallet" class="bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 px-4 py-2 rounded-lg font-medium transition transform hover:scale-105">
                <span id="walletStatus">Connect Wallet</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main class="max-w-4xl mx-auto px-4 py-8">
        <h2 class="text-2xl font-bold text-white mb-6">🏆 Top Geneticists</h2>
        
        <div class="bg-gray-800/50 backdrop-blur rounded-2xl border border-gray-700 overflow-hidden">
          <table class="w-full">
            <thead class="bg-gray-700/50">
              <tr>
                <th class="px-4 py-3 text-left text-gray-300">Rank</th>
                <th class="px-4 py-3 text-left text-gray-300">Breeder</th>
                <th class="px-4 py-3 text-center text-gray-300">Total Breeds</th>
                <th class="px-4 py-3 text-center text-gray-300">Rarest Score</th>
                <th class="px-4 py-3 text-center text-gray-300">Legendaries</th>
                <th class="px-4 py-3 text-center text-gray-300">Badge</th>
              </tr>
            </thead>
            <tbody id="leaderboardBody">
              <!-- Leaderboard loaded here -->
            </tbody>
          </table>
          
          <div id="noLeaderboard" class="text-center py-12 text-gray-500">
            <div class="text-4xl mb-2">🧬</div>
            <p>No breeding activity yet. Be the first geneticist!</p>
          </div>
        </div>
      </main>
    </div>

    <script src="/static/app.js"></script>
    <script>
      document.addEventListener('DOMContentLoaded', loadLeaderboard);
    </script>
  `))
})

export default app
