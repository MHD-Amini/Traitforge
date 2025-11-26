// =====================================================
// TraitForge Genetics Engine
// Simulates AI/ML predictions for NFT breeding
// In production, this would call a Python FastAPI backend
// =====================================================

export const GENE_NAMES = [
  'Color Primary',    // 0: Main body color
  'Color Secondary',  // 1: Accent color  
  'Color Accent',     // 2: Highlight color
  'Pattern',          // 3: Skin pattern type
  'Shape',            // 4: Body shape
  'Size',             // 5: Overall size
  'Texture',          // 6: Surface texture
  'Aura',             // 7: Magical aura type
  'Health',           // 8: Genetic health/vitality
  'Ancestry'          // 9: Ancient bloodline marker
]

export const RARITY_TIERS = {
  'Common': { min: 0, max: 49, color: '#9CA3AF' },
  'Uncommon': { min: 50, max: 69, color: '#22C55E' },
  'Rare': { min: 70, max: 84, color: '#3B82F6' },
  'Epic': { min: 85, max: 94, color: '#A855F7' },
  'Legendary': { min: 95, max: 100, color: '#F59E0B' }
}

// Gene descriptions based on value ranges
const GENE_DESCRIPTIONS: Record<number, { threshold: number, description: string }[]> = {
  0: [ // Color Primary
    { threshold: 50, description: 'Muted earth tones' },
    { threshold: 100, description: 'Vibrant warm colors' },
    { threshold: 150, description: 'Deep jewel tones' },
    { threshold: 200, description: 'Rare iridescent hue' },
    { threshold: 255, description: 'Legendary prismatic glow' }
  ],
  1: [ // Color Secondary
    { threshold: 50, description: 'Subtle highlights' },
    { threshold: 100, description: 'Complementary accents' },
    { threshold: 150, description: 'Contrasting patterns' },
    { threshold: 200, description: 'Bioluminescent marks' },
    { threshold: 255, description: 'Aurora-like shimmer' }
  ],
  2: [ // Color Accent
    { threshold: 50, description: 'Faint detail marks' },
    { threshold: 100, description: 'Clear accent lines' },
    { threshold: 150, description: 'Glowing highlights' },
    { threshold: 200, description: 'Ethereal wisps' },
    { threshold: 255, description: 'Cosmic star patterns' }
  ],
  3: [ // Pattern
    { threshold: 50, description: 'Solid coloring' },
    { threshold: 100, description: 'Simple stripes' },
    { threshold: 150, description: 'Complex fractals' },
    { threshold: 200, description: 'Diamond lattice' },
    { threshold: 255, description: 'Living constellation map' }
  ],
  4: [ // Shape
    { threshold: 50, description: 'Compact build' },
    { threshold: 100, description: 'Balanced form' },
    { threshold: 150, description: 'Elegant elongated' },
    { threshold: 200, description: 'Majestic winged' },
    { threshold: 255, description: 'Legendary dragon form' }
  ],
  5: [ // Size
    { threshold: 50, description: 'Tiny companion' },
    { threshold: 100, description: 'Medium stature' },
    { threshold: 150, description: 'Large presence' },
    { threshold: 200, description: 'Giant guardian' },
    { threshold: 255, description: 'Titan colossus' }
  ],
  6: [ // Texture
    { threshold: 50, description: 'Smooth skin' },
    { threshold: 100, description: 'Light scales' },
    { threshold: 150, description: 'Crystal armor' },
    { threshold: 200, description: 'Obsidian plates' },
    { threshold: 255, description: 'Living gemstone surface' }
  ],
  7: [ // Aura
    { threshold: 50, description: 'Faint energy' },
    { threshold: 100, description: 'Visible glow' },
    { threshold: 150, description: 'Elemental flames' },
    { threshold: 200, description: 'Divine radiance' },
    { threshold: 255, description: 'Cosmic void essence' }
  ],
  8: [ // Health
    { threshold: 50, description: 'Fragile constitution' },
    { threshold: 100, description: 'Average vitality' },
    { threshold: 150, description: 'Robust health' },
    { threshold: 200, description: 'Superior genetics' },
    { threshold: 255, description: 'Immortal bloodline' }
  ],
  9: [ // Ancestry
    { threshold: 50, description: 'Common lineage' },
    { threshold: 100, description: 'Notable heritage' },
    { threshold: 150, description: 'Royal bloodline' },
    { threshold: 200, description: 'Ancient dragon descent' },
    { threshold: 255, description: 'Primordial god-touched' }
  ]
}

// Hidden synergy combinations (discovered through breeding patterns)
const HIDDEN_SYNERGIES = [
  {
    name: 'Diamond Skin',
    genes: [3, 7], // Pattern + Aura
    threshold: 200,
    rarityBoost: 20,
    description: 'Unlocks crystalline diamond skin texture'
  },
  {
    name: 'Rainbow Blessing',
    genes: [0, 1, 2], // All color genes
    threshold: 150,
    avgRequired: true,
    rarityBoost: 15,
    description: 'Creates rainbow prismatic coloring'
  },
  {
    name: 'Ancient Power',
    genes: [9, 8], // Ancestry + Health
    threshold: 180,
    rarityBoost: 25,
    description: 'Awakens dormant ancestral abilities'
  },
  {
    name: 'Titan Form',
    genes: [4, 5], // Shape + Size
    threshold: 200,
    rarityBoost: 18,
    description: 'Triggers massive growth mutation'
  },
  {
    name: 'Void Walker',
    genes: [7, 6, 3], // Aura + Texture + Pattern
    threshold: 180,
    avgRequired: true,
    rarityBoost: 30,
    description: 'Enables interdimensional abilities'
  }
]

/**
 * Generates a random genome for a new NFT
 * Uses weighted distribution favoring middle values
 */
export function generateGenome(): number[] {
  const genome: number[] = []
  for (let i = 0; i < 10; i++) {
    // Normal distribution centered at 128
    const u1 = Math.random()
    const u2 = Math.random()
    const normal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    let value = Math.round(128 + normal * 50)
    value = Math.max(0, Math.min(255, value))
    genome.push(value)
  }
  return genome
}

/**
 * ML-simulated offspring prediction
 * Simulates what a trained Random Forest would predict
 */
export function predictOffspring(
  parent1Genome: number[], 
  parent2Genome: number[],
  inbreedingPenalty: number = 0
): { offspring: number[], traitProbabilities: number[] } {
  const offspring: number[] = []
  const traitProbabilities: number[] = []
  
  for (let i = 0; i < 10; i++) {
    const p1 = parent1Genome[i]
    const p2 = parent2Genome[i]
    
    // Base inheritance: weighted average with variation
    const dominance = Math.random() * 0.6 + 0.2 // 0.2 to 0.8
    let baseValue = p1 * dominance + p2 * (1 - dominance)
    
    // Add genetic variation (mutation)
    const mutationChance = 0.15
    if (Math.random() < mutationChance) {
      // Mutation: random shift
      const mutationStrength = Math.random() * 60 - 30
      baseValue += mutationStrength
    }
    
    // Epistatic interactions (gene-gene effects)
    // Gene 3 (Pattern) and Gene 7 (Aura) interaction
    if (i === 3 && parent1Genome[7] > 200 && parent2Genome[7] > 200) {
      baseValue += 20 // Boost pattern when both parents have high aura
    }
    if (i === 7 && parent1Genome[3] > 200 && parent2Genome[3] > 200) {
      baseValue += 20 // Boost aura when both parents have high pattern
    }
    
    // Health gene (8) degradation from inbreeding
    if (i === 8 && inbreedingPenalty > 0) {
      baseValue -= inbreedingPenalty * 10
    }
    
    // Ancestry (9) inheritance - tends to preserve high values
    if (i === 9) {
      const maxAncestry = Math.max(p1, p2)
      baseValue = baseValue * 0.7 + maxAncestry * 0.3
    }
    
    // Clamp to valid range
    const finalValue = Math.round(Math.max(0, Math.min(255, baseValue)))
    offspring.push(finalValue)
    
    // Calculate probability distribution for UI
    const midpoint = (p1 + p2) / 2
    const variance = Math.abs(p1 - p2) / 2 + 20
    const probabilityOfHigh = 1 / (1 + Math.exp(-(finalValue - midpoint) / variance))
    traitProbabilities.push(Math.round(probabilityOfHigh * 100))
  }
  
  return { offspring, traitProbabilities }
}

/**
 * Calculates rarity score based on genome
 * Considers individual genes, synergies, and hidden combos
 */
export function calculateRarity(genome: number[]): number {
  let score = 0
  
  // Base score from individual genes (0-50 points)
  for (let i = 0; i < genome.length; i++) {
    const value = genome[i]
    // Higher values are rarer
    if (value > 200) score += 5
    else if (value > 150) score += 3
    else if (value > 100) score += 1
    // Very low values also rare
    if (value < 20) score += 4
  }
  
  // Synergy bonuses (0-30 points)
  for (const synergy of HIDDEN_SYNERGIES) {
    if (synergy.avgRequired) {
      const avg = synergy.genes.reduce((sum, gi) => sum + genome[gi], 0) / synergy.genes.length
      if (avg >= synergy.threshold) {
        score += synergy.rarityBoost
      }
    } else {
      const allMeetThreshold = synergy.genes.every(gi => genome[gi] >= synergy.threshold)
      if (allMeetThreshold) {
        score += synergy.rarityBoost
      }
    }
  }
  
  // Perfect gene bonus (gene value exactly 255)
  const perfectCount = genome.filter(v => v === 255).length
  score += perfectCount * 5
  
  // Extreme contrast bonus (very high and very low genes together)
  const hasHigh = genome.some(v => v > 240)
  const hasLow = genome.some(v => v < 15)
  if (hasHigh && hasLow) score += 8
  
  // Normalize to 0-100
  return Math.min(100, Math.round(score))
}

/**
 * Checks for inbreeding penalty
 * Returns penalty level (0 = none, 1-3 = increasing severity)
 */
export function checkInbreeding(
  parent1: any, 
  parent2: any, 
  breedingHistory: any[],
  allNFTs: Map<number, any>
): number {
  // Same NFT check
  if (parent1.id === parent2.id) return 3
  
  // Direct parent-child check
  if (parent1.parentIds?.includes(parent2.id) || parent2.parentIds?.includes(parent1.id)) {
    return 2
  }
  
  // Sibling check (same parents)
  if (parent1.parentIds && parent2.parentIds) {
    const sameParents = parent1.parentIds.every((id: number) => parent2.parentIds.includes(id))
    if (sameParents) return 2
    
    // Half-sibling check
    const sharedParent = parent1.parentIds.some((id: number) => parent2.parentIds.includes(id))
    if (sharedParent) return 1
  }
  
  // Check recent common ancestors (within 3 generations)
  const getAncestors = (nftId: number, depth: number): Set<number> => {
    const ancestors = new Set<number>()
    if (depth > 3) return ancestors
    
    const nft = allNFTs.get(nftId)
    if (!nft || !nft.parentIds) return ancestors
    
    for (const parentId of nft.parentIds) {
      ancestors.add(parentId)
      const parentAncestors = getAncestors(parentId, depth + 1)
      parentAncestors.forEach(a => ancestors.add(a))
    }
    return ancestors
  }
  
  const ancestors1 = getAncestors(parent1.id, 0)
  const ancestors2 = getAncestors(parent2.id, 0)
  
  // Check for common ancestors
  for (const a of ancestors1) {
    if (ancestors2.has(a)) return 1
  }
  
  return 0
}

/**
 * Gets human-readable description for a gene value
 */
export function getGeneDescription(geneIndex: number, value: number): string {
  const descriptions = GENE_DESCRIPTIONS[geneIndex]
  if (!descriptions) return 'Unknown gene'
  
  for (const desc of descriptions) {
    if (value <= desc.threshold) {
      return desc.description
    }
  }
  return descriptions[descriptions.length - 1].description
}

/**
 * Calculates breeding cost based on generation
 */
export function calculateBreedingCost(gen1: number, gen2: number): string {
  const maxGen = Math.max(gen1, gen2)
  const baseCost = 0.01 // ETH
  const genMultiplier = 1 + (maxGen * 0.2)
  const cost = baseCost * genMultiplier
  return cost.toFixed(4)
}

/**
 * Generates visual representation data for genome
 */
export function genomeToVisual(genome: number[]): {
  primaryColor: string
  secondaryColor: string
  accentColor: string
  pattern: string
  size: string
  auraColor: string
} {
  const toHex = (val: number) => val.toString(16).padStart(2, '0')
  
  return {
    primaryColor: `#${toHex(genome[0])}${toHex(genome[1] / 2)}${toHex(genome[2] / 2)}`,
    secondaryColor: `#${toHex(genome[1])}${toHex(genome[2])}${toHex(genome[0] / 2)}`,
    accentColor: `#${toHex(genome[2])}${toHex(genome[0] / 2)}${toHex(genome[1])}`,
    pattern: genome[3] > 200 ? 'diamond' : genome[3] > 150 ? 'fractal' : genome[3] > 100 ? 'stripes' : 'solid',
    size: genome[5] > 200 ? 'titan' : genome[5] > 150 ? 'large' : genome[5] > 100 ? 'medium' : 'small',
    auraColor: `rgba(${genome[7]}, ${255 - genome[7]}, ${genome[7] / 2}, 0.5)`
  }
}

/**
 * Detects active synergies in a genome
 */
export function detectSynergies(genome: number[]): { name: string, description: string, active: boolean }[] {
  return HIDDEN_SYNERGIES.map(synergy => {
    let active = false
    if (synergy.avgRequired) {
      const avg = synergy.genes.reduce((sum, gi) => sum + genome[gi], 0) / synergy.genes.length
      active = avg >= synergy.threshold
    } else {
      active = synergy.genes.every(gi => genome[gi] >= synergy.threshold)
    }
    return {
      name: synergy.name,
      description: synergy.description,
      active
    }
  })
}
