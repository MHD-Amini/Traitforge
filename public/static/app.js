// =====================================================
// TraitForge - Frontend Application
// AI-Assisted NFT Breeding Game
// =====================================================

// Global state
let walletAddress = null;
let userNFTs = [];
let selectedParent1 = null;
let selectedParent2 = null;
let spliceNFTs = [null, null, null];
let currentPrediction = null;

// Gene configuration
const GENE_NAMES = [
  'Color Primary', 'Color Secondary', 'Color Accent', 'Pattern',
  'Shape', 'Size', 'Texture', 'Aura', 'Health', 'Ancestry'
];

const GENE_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
  '#BB8FCE', '#85C1E9'
];

// =====================================================
// Wallet Connection (MetaMask)
// =====================================================

async function connectWallet() {
  if (typeof window.ethereum === 'undefined') {
    alert('MetaMask is not installed! Please install MetaMask to use this app.');
    return;
  }

  try {
    const accounts = await window.ethereum.request({ 
      method: 'eth_requestAccounts' 
    });
    
    walletAddress = accounts[0];
    updateWalletUI();
    
    // Listen for account changes
    window.ethereum.on('accountsChanged', (accounts) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        walletAddress = accounts[0];
        updateWalletUI();
      }
    });
    
    // Load user's NFTs
    await loadUserNFTs();
    
  } catch (error) {
    console.error('Failed to connect wallet:', error);
    alert('Failed to connect wallet. Please try again.');
  }
}

function disconnectWallet() {
  walletAddress = null;
  userNFTs = [];
  updateWalletUI();
}

function updateWalletUI() {
  const walletStatus = document.getElementById('walletStatus');
  const connectPrompt = document.getElementById('connectPrompt');
  const breedingStudio = document.getElementById('breedingStudio');
  
  if (walletAddress) {
    const shortAddress = `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
    if (walletStatus) walletStatus.textContent = shortAddress;
    if (connectPrompt) connectPrompt.classList.add('hidden');
    if (breedingStudio) breedingStudio.classList.remove('hidden');
  } else {
    if (walletStatus) walletStatus.textContent = 'Connect Wallet';
    if (connectPrompt) connectPrompt.classList.remove('hidden');
    if (breedingStudio) breedingStudio.classList.add('hidden');
  }
}

// Check if already connected
async function checkWalletConnection() {
  if (typeof window.ethereum !== 'undefined') {
    try {
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      if (accounts.length > 0) {
        walletAddress = accounts[0];
        updateWalletUI();
        await loadUserNFTs();
      }
    } catch (error) {
      console.error('Error checking wallet connection:', error);
    }
  }
}

// =====================================================
// NFT Operations
// =====================================================

async function loadUserNFTs() {
  if (!walletAddress) return;
  
  try {
    const response = await fetch(`/api/user/${walletAddress}/nfts`);
    const data = await response.json();
    
    if (data.success) {
      userNFTs = data.nfts;
      renderUserNFTs();
    }
  } catch (error) {
    console.error('Failed to load NFTs:', error);
  }
}

async function mintNFT() {
  if (!walletAddress) {
    alert('Please connect your wallet first!');
    return;
  }
  
  try {
    const response = await fetch('/api/mint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: walletAddress })
    });
    
    const data = await response.json();
    
    if (data.success) {
      userNFTs.push(data.nft);
      renderUserNFTs();
      showNotification(`Minted ${data.nft.name}!`, 'success');
    } else {
      showNotification(data.error || 'Failed to mint', 'error');
    }
  } catch (error) {
    console.error('Failed to mint:', error);
    showNotification('Failed to mint NFT', 'error');
  }
}

function renderUserNFTs() {
  const container = document.getElementById('userNFTs');
  if (!container) return;
  
  if (userNFTs.length === 0) {
    container.innerHTML = `
      <div class="col-span-full text-center py-8 text-gray-500">
        <div class="text-4xl mb-2">📦</div>
        <p>No NFTs yet. Mint your first one!</p>
      </div>
    `;
    return;
  }
  
  container.innerHTML = userNFTs.map(nft => createNFTCard(nft)).join('');
}

function createNFTCard(nft, draggable = true) {
  const rarityClass = `rarity-${nft.rarityTier.toLowerCase()}`;
  const visual = genomeToVisual(nft.genome);
  
  return `
    <div class="nft-card bg-gray-800 rounded-xl overflow-hidden cursor-pointer border border-gray-700 hover:border-indigo-500"
         ${draggable ? `draggable="true" ondragstart="dragStart(event, ${nft.id})"` : ''}
         onclick="showGeneViewer(${nft.id})">
      <div class="nft-visual h-32 relative" style="background: linear-gradient(135deg, ${visual.primaryColor}, ${visual.secondaryColor})">
        <div class="aura-glow" style="background: ${visual.auraColor}"></div>
        <div class="absolute inset-0 flex items-center justify-center">
          ${renderNFTPattern(nft.genome)}
        </div>
        <div class="absolute top-2 right-2 bg-black/50 px-2 py-1 rounded text-xs">
          Gen ${nft.generation}
        </div>
      </div>
      <div class="p-3">
        <h3 class="font-bold text-sm truncate">${nft.name}</h3>
        <div class="flex justify-between items-center mt-1">
          <span class="text-xs ${rarityClass} font-bold">${nft.rarityTier}</span>
          <span class="text-xs text-gray-400">${nft.rarityScore}%</span>
        </div>
        <div class="mt-2 flex gap-1">
          ${nft.genome.slice(0, 5).map((g, i) => `
            <div class="w-4 h-1 rounded" style="background: ${GENE_COLORS[i]}; opacity: ${g / 255}"></div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderNFTPattern(genome) {
  const pattern = genome[3];
  const size = genome[5] > 150 ? 60 : genome[5] > 100 ? 50 : 40;
  
  if (pattern > 200) {
    // Diamond pattern
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="opacity-80">
      <polygon points="50,5 95,50 50,95 5,50" fill="rgba(255,255,255,0.3)" stroke="rgba(255,255,255,0.5)" stroke-width="2"/>
      <polygon points="50,20 80,50 50,80 20,50" fill="rgba(255,255,255,0.2)"/>
    </svg>`;
  } else if (pattern > 150) {
    // Fractal/star pattern
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="opacity-80">
      <polygon points="50,5 61,40 95,40 67,60 78,95 50,73 22,95 33,60 5,40 39,40" fill="rgba(255,255,255,0.3)" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>
    </svg>`;
  } else if (pattern > 100) {
    // Stripes
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="opacity-80">
      <rect x="10" y="20" width="80" height="10" fill="rgba(255,255,255,0.3)" rx="5"/>
      <rect x="10" y="40" width="80" height="10" fill="rgba(255,255,255,0.2)" rx="5"/>
      <rect x="10" y="60" width="80" height="10" fill="rgba(255,255,255,0.3)" rx="5"/>
    </svg>`;
  } else {
    // Simple circle
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="opacity-80">
      <circle cx="50" cy="50" r="40" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
    </svg>`;
  }
}

function genomeToVisual(genome) {
  const toHex = (val) => Math.round(val).toString(16).padStart(2, '0');
  return {
    primaryColor: `#${toHex(genome[0])}${toHex(genome[1] / 2)}${toHex(genome[2] / 2)}`,
    secondaryColor: `#${toHex(genome[1])}${toHex(genome[2])}${toHex(genome[0] / 2)}`,
    accentColor: `#${toHex(genome[2])}${toHex(genome[0] / 2)}${toHex(genome[1])}`,
    auraColor: `rgba(${genome[7]}, ${255 - genome[7]}, ${Math.round(genome[7] / 2)}, 0.5)`
  };
}

// =====================================================
// Drag and Drop for Breeding
// =====================================================

function dragStart(event, nftId) {
  event.dataTransfer.setData('text/plain', nftId.toString());
  event.target.classList.add('opacity-50');
}

function allowDrop(event) {
  event.preventDefault();
  event.target.closest('[ondrop]').classList.add('drag-over');
}

function dragLeave(event) {
  event.target.closest('[ondrop]')?.classList.remove('drag-over');
}

function dropParent(event, parentSlot) {
  event.preventDefault();
  event.target.closest('[ondrop]').classList.remove('drag-over');
  
  const nftId = parseInt(event.dataTransfer.getData('text/plain'));
  const nft = userNFTs.find(n => n.id === nftId);
  
  if (!nft) return;
  
  if (parentSlot === 1) {
    selectedParent1 = nft;
    renderParentSlot(1, nft);
  } else {
    selectedParent2 = nft;
    renderParentSlot(2, nft);
  }
  
  updateBreedingButtons();
}

function renderParentSlot(slot, nft) {
  const slotEl = document.getElementById(`parent${slot}Slot`);
  if (!slotEl) return;
  
  const visual = genomeToVisual(nft.genome);
  const rarityClass = `rarity-${nft.rarityTier.toLowerCase()}`;
  
  slotEl.innerHTML = `
    <div class="text-center w-full">
      <div class="nft-visual h-40 mb-3 rounded-lg relative" style="background: linear-gradient(135deg, ${visual.primaryColor}, ${visual.secondaryColor})">
        <div class="aura-glow" style="background: ${visual.auraColor}"></div>
        <div class="absolute inset-0 flex items-center justify-center">
          ${renderNFTPattern(nft.genome)}
        </div>
      </div>
      <h3 class="font-bold">${nft.name}</h3>
      <span class="${rarityClass} font-bold">${nft.rarityTier}</span>
      <button onclick="clearParent(${slot})" class="block mx-auto mt-2 text-red-400 text-sm hover:text-red-300">
        ✕ Remove
      </button>
    </div>
  `;
  slotEl.classList.add('has-nft');
}

function clearParent(slot) {
  if (slot === 1) {
    selectedParent1 = null;
    document.getElementById('parent1Slot').innerHTML = `
      <div class="text-center text-gray-500">
        <div class="text-4xl mb-2">👆</div>
        <p>Drag Parent 1 Here</p>
      </div>
    `;
    document.getElementById('parent1Slot').classList.remove('has-nft');
  } else {
    selectedParent2 = null;
    document.getElementById('parent2Slot').innerHTML = `
      <div class="text-center text-gray-500">
        <div class="text-4xl mb-2">👆</div>
        <p>Drag Parent 2 Here</p>
      </div>
    `;
    document.getElementById('parent2Slot').classList.remove('has-nft');
  }
  updateBreedingButtons();
  hidePredictions();
}

function updateBreedingButtons() {
  const predictBtn = document.getElementById('predictBtn');
  const breedBtn = document.getElementById('breedBtn');
  const costEl = document.getElementById('breedingCost');
  
  const canBreed = selectedParent1 && selectedParent2 && selectedParent1.id !== selectedParent2.id;
  
  if (predictBtn) predictBtn.disabled = !canBreed;
  if (breedBtn) breedBtn.disabled = !canBreed;
  
  if (canBreed && costEl) {
    const maxGen = Math.max(selectedParent1.generation, selectedParent2.generation);
    const cost = (0.01 * (1 + maxGen * 0.2)).toFixed(4);
    costEl.textContent = `Breeding Cost: ${cost} ETH`;
  } else if (costEl) {
    costEl.textContent = '';
  }
}

// =====================================================
// Gene Splicing (Burn 3 NFTs)
// =====================================================

function dropSplice(event, slot) {
  event.preventDefault();
  event.target.closest('[ondrop]').classList.remove('drag-over');
  
  const nftId = parseInt(event.dataTransfer.getData('text/plain'));
  const nft = userNFTs.find(n => n.id === nftId);
  
  if (!nft) return;
  
  // Check if NFT is already in another splice slot
  if (spliceNFTs.some(n => n && n.id === nftId)) {
    showNotification('NFT already selected for splicing', 'error');
    return;
  }
  
  spliceNFTs[slot - 1] = nft;
  renderSpliceSlot(slot, nft);
  updateSpliceButton();
}

function renderSpliceSlot(slot, nft) {
  const slotEl = document.getElementById(`spliceSlot${slot}`);
  if (!slotEl) return;
  
  const visual = genomeToVisual(nft.genome);
  
  slotEl.innerHTML = `
    <div class="text-center w-full">
      <div class="w-16 h-16 mx-auto rounded-lg mb-2" style="background: linear-gradient(135deg, ${visual.primaryColor}, ${visual.secondaryColor})"></div>
      <p class="text-xs truncate">${nft.name}</p>
      <button onclick="clearSplice(${slot})" class="text-red-400 text-xs hover:text-red-300">✕</button>
    </div>
  `;
}

function clearSplice(slot) {
  spliceNFTs[slot - 1] = null;
  const slotEl = document.getElementById(`spliceSlot${slot}`);
  if (slotEl) {
    slotEl.innerHTML = `<span class="text-gray-500">NFT ${slot}</span>`;
  }
  updateSpliceButton();
}

function updateSpliceButton() {
  const spliceBtn = document.getElementById('spliceBtn');
  if (spliceBtn) {
    spliceBtn.disabled = !spliceNFTs.every(n => n !== null);
  }
}

async function splice() {
  if (!spliceNFTs.every(n => n !== null)) return;
  
  if (!confirm('⚠️ WARNING: This will PERMANENTLY BURN all 3 NFTs! Are you sure?')) {
    return;
  }
  
  try {
    const response = await fetch('/api/splice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nftIds: spliceNFTs.map(n => n.id),
        address: walletAddress
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      // Remove burned NFTs from local state
      userNFTs = userNFTs.filter(n => !spliceNFTs.some(s => s.id === n.id));
      // Add new spliced NFT
      userNFTs.push(data.splicedNFT);
      renderUserNFTs();
      
      // Clear splice slots
      spliceNFTs = [null, null, null];
      for (let i = 1; i <= 3; i++) {
        const slotEl = document.getElementById(`spliceSlot${i}`);
        if (slotEl) slotEl.innerHTML = `<span class="text-gray-500">NFT ${i}</span>`;
      }
      updateSpliceButton();
      
      showNotification(`Created ${data.splicedNFT.name} (${data.splicedNFT.rarityTier})!`, 'success');
    } else {
      showNotification(data.error || 'Splice failed', 'error');
    }
  } catch (error) {
    console.error('Splice error:', error);
    showNotification('Failed to splice NFTs', 'error');
  }
}

// =====================================================
// Breeding Prediction & Execution
// =====================================================

async function predictBreeding() {
  if (!selectedParent1 || !selectedParent2) return;
  
  try {
    const response = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent1Id: selectedParent1.id,
        parent2Id: selectedParent2.id
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      currentPrediction = data;
      renderPredictions(data);
    } else {
      showNotification(data.error || 'Prediction failed', 'error');
    }
  } catch (error) {
    console.error('Prediction error:', error);
    showNotification('Failed to predict breeding outcome', 'error');
  }
}

function renderPredictions(data) {
  const container = document.getElementById('predictionResults');
  const synergiesEl = document.getElementById('synergies');
  const predictionsEl = document.getElementById('predictions');
  
  if (!container || !predictionsEl) return;
  
  container.classList.remove('hidden');
  
  // Render synergies
  if (synergiesEl && data.synergies && data.synergies.length > 0) {
    synergiesEl.innerHTML = `
      <div class="flex flex-wrap gap-2 mb-4">
        ${data.synergies.map(s => `
          <div class="synergy-badge bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/50 rounded-lg px-3 py-2">
            <div class="font-bold text-yellow-400">${s.name}</div>
            <div class="text-xs text-gray-300">${s.description}</div>
            <div class="text-xs text-yellow-500 mt-1">Chance: ${s.chance}</div>
          </div>
        `).join('')}
      </div>
    `;
  } else if (synergiesEl) {
    synergiesEl.innerHTML = '';
  }
  
  // Render inbreeding warning
  if (data.inbreedingPenalty > 0) {
    synergiesEl.innerHTML += `
      <div class="bg-red-500/20 border border-red-500/50 rounded-lg px-4 py-2 mb-4">
        <span class="text-red-400 font-bold">⚠️ Inbreeding Detected!</span>
        <span class="text-red-300 text-sm ml-2">Health gene may be reduced (Penalty Level: ${data.inbreedingPenalty})</span>
      </div>
    `;
  }
  
  // Render predictions
  predictionsEl.innerHTML = data.predictions.map((pred, i) => {
    const visual = genomeToVisual(pred.genome);
    const rarityClass = `rarity-${pred.rarityTier.toLowerCase()}`;
    
    return `
      <div class="bg-gray-700/50 rounded-lg p-3 text-center">
        <div class="text-xs text-gray-400 mb-2">Outcome ${i + 1}</div>
        <div class="w-20 h-20 mx-auto rounded-lg mb-2 relative" style="background: linear-gradient(135deg, ${visual.primaryColor}, ${visual.secondaryColor})">
          ${renderNFTPattern(pred.genome)}
        </div>
        <div class="${rarityClass} font-bold text-sm">${pred.rarityTier}</div>
        <div class="text-xs text-gray-400">${pred.rarityScore}% Rarity</div>
      </div>
    `;
  }).join('');
}

function hidePredictions() {
  const container = document.getElementById('predictionResults');
  if (container) container.classList.add('hidden');
  currentPrediction = null;
}

async function breed() {
  if (!selectedParent1 || !selectedParent2 || !walletAddress) return;
  
  try {
    const response = await fetch('/api/breed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent1Id: selectedParent1.id,
        parent2Id: selectedParent2.id,
        address: walletAddress
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      userNFTs.push(data.offspring);
      renderUserNFTs();
      
      // Clear breeding slots
      clearParent(1);
      clearParent(2);
      
      showNotification(`Bred ${data.offspring.name} (${data.offspring.rarityTier})!`, 'success');
      
      // Show the new NFT details
      setTimeout(() => showGeneViewer(data.offspring.id), 500);
    } else {
      showNotification(data.error || 'Breeding failed', 'error');
    }
  } catch (error) {
    console.error('Breeding error:', error);
    showNotification('Failed to breed NFTs', 'error');
  }
}

// =====================================================
// Gene Viewer Modal
// =====================================================

async function showGeneViewer(nftId) {
  try {
    const response = await fetch(`/api/nfts/${nftId}`);
    const data = await response.json();
    
    if (!data.success) {
      showNotification('Failed to load NFT details', 'error');
      return;
    }
    
    const nft = data.nft;
    const visual = genomeToVisual(nft.genome);
    const rarityClass = `rarity-${nft.rarityTier.toLowerCase()}`;
    
    const modal = document.getElementById('geneModal');
    const content = document.getElementById('geneModalContent');
    
    if (!modal || !content) return;
    
    content.innerHTML = `
      <div class="grid md:grid-cols-2 gap-6">
        <!-- NFT Visual -->
        <div>
          <div class="nft-visual h-64 rounded-xl relative mb-4" style="background: linear-gradient(135deg, ${visual.primaryColor}, ${visual.secondaryColor})">
            <div class="aura-glow" style="background: ${visual.auraColor}"></div>
            <div class="absolute inset-0 flex items-center justify-center">
              ${renderNFTPattern(nft.genome)}
            </div>
          </div>
          <h2 class="text-xl font-bold">${nft.name}</h2>
          <div class="flex items-center gap-4 mt-2">
            <span class="${rarityClass} font-bold">${nft.rarityTier}</span>
            <span class="text-gray-400">Rarity Score: ${nft.rarityScore}%</span>
            <span class="text-gray-400">Gen ${nft.generation}</span>
          </div>
          ${nft.parentIds ? `
            <div class="mt-2 text-sm text-gray-400">
              Parents: #${nft.parentIds[0]} x #${nft.parentIds[1]}
            </div>
          ` : '<div class="mt-2 text-sm text-purple-400">Genesis NFT</div>'}
        </div>
        
        <!-- Gene Details -->
        <div>
          <h3 class="font-bold mb-3">Genome Analysis</h3>
          <div class="space-y-3">
            ${nft.geneDetails.map((gene, i) => `
              <div>
                <div class="flex justify-between text-sm mb-1">
                  <span class="text-gray-300">${gene.name}</span>
                  <span class="text-gray-400">${gene.value}/255</span>
                </div>
                <div class="h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div class="gene-bar h-full rounded-full" style="width: ${(gene.value / 255) * 100}%; background: ${GENE_COLORS[i]}"></div>
                </div>
                <div class="text-xs text-gray-500 mt-1">${gene.description}</div>
              </div>
            `).join('')}
          </div>
          
          <!-- Active Synergies -->
          <div class="mt-4">
            <h4 class="font-bold text-sm mb-2">Gene Synergies</h4>
            <div class="text-sm text-gray-400">
              ${detectSynergies(nft.genome)}
            </div>
          </div>
        </div>
      </div>
    `;
    
    modal.classList.remove('hidden');
    
  } catch (error) {
    console.error('Error loading NFT:', error);
    showNotification('Failed to load NFT details', 'error');
  }
}

function detectSynergies(genome) {
  const synergies = [];
  
  // Diamond Skin: gene[3] + gene[7] > 200
  if (genome[3] > 200 && genome[7] > 200) {
    synergies.push('💎 Diamond Skin ACTIVE');
  } else if (genome[3] > 150 || genome[7] > 150) {
    synergies.push(`💎 Diamond Skin potential (${genome[3] > 150 ? 'Pattern' : 'Aura'} ready)`);
  }
  
  // Rainbow: color genes avg > 150
  const colorAvg = (genome[0] + genome[1] + genome[2]) / 3;
  if (colorAvg > 150) {
    synergies.push('🌈 Rainbow Genetics ACTIVE');
  }
  
  // Ancient Power: gene[9] + gene[8] > 180
  if (genome[9] > 180 && genome[8] > 180) {
    synergies.push('⚡ Ancient Power ACTIVE');
  }
  
  // Void Walker
  const voidAvg = (genome[7] + genome[6] + genome[3]) / 3;
  if (voidAvg > 180) {
    synergies.push('🌀 Void Walker ACTIVE');
  }
  
  return synergies.length > 0 
    ? synergies.map(s => `<div class="text-green-400">${s}</div>`).join('')
    : '<div class="text-gray-500">No active synergies</div>';
}

function closeGeneModal() {
  const modal = document.getElementById('geneModal');
  if (modal) modal.classList.add('hidden');
}

function closeModal(event) {
  if (event.target.id === 'geneModal') {
    closeGeneModal();
  }
}

// =====================================================
// Marketplace
// =====================================================

async function searchMarketplace() {
  const geneIndex = document.getElementById('geneFilter')?.value;
  const minValue = document.getElementById('minValue')?.value;
  const rarityTier = document.getElementById('rarityFilter')?.value;
  
  let url = '/api/marketplace?';
  if (geneIndex) url += `geneIndex=${geneIndex}&`;
  if (minValue) url += `minValue=${minValue}&`;
  if (rarityTier) url += `rarityTier=${rarityTier}&`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.success) {
      const container = document.getElementById('marketplaceResults');
      if (!container) return;
      
      if (data.nfts.length === 0) {
        container.innerHTML = `
          <div class="col-span-full text-center py-12 text-gray-500">
            <div class="text-4xl mb-2">🔍</div>
            <p>No NFTs match your criteria</p>
          </div>
        `;
        return;
      }
      
      container.innerHTML = data.nfts.map(nft => createNFTCard(nft, false)).join('');
    }
  } catch (error) {
    console.error('Marketplace search error:', error);
  }
}

// =====================================================
// Leaderboard
// =====================================================

async function loadLeaderboard() {
  try {
    const response = await fetch('/api/leaderboard');
    const data = await response.json();
    
    const tbody = document.getElementById('leaderboardBody');
    const noData = document.getElementById('noLeaderboard');
    
    if (!tbody) return;
    
    if (data.leaderboard.length === 0) {
      tbody.innerHTML = '';
      if (noData) noData.classList.remove('hidden');
      return;
    }
    
    if (noData) noData.classList.add('hidden');
    
    tbody.innerHTML = data.leaderboard.map((entry, index) => {
      const rank = index + 1;
      const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}`;
      const shortAddr = `${entry.address.slice(0, 6)}...${entry.address.slice(-4)}`;
      
      return `
        <tr class="border-t border-gray-700 hover:bg-gray-700/30">
          <td class="px-4 py-3 text-2xl">${rankEmoji}</td>
          <td class="px-4 py-3 font-mono">${shortAddr}</td>
          <td class="px-4 py-3 text-center">${entry.totalBreeds}</td>
          <td class="px-4 py-3 text-center">
            <span class="${entry.rarestOffspring >= 95 ? 'rarity-legendary' : entry.rarestOffspring >= 85 ? 'rarity-epic' : 'text-white'}">
              ${entry.rarestOffspring}%
            </span>
          </td>
          <td class="px-4 py-3 text-center text-yellow-400">${entry.legendaryCount}</td>
          <td class="px-4 py-3 text-center">
            ${entry.geneticistBadge ? '🧬' : '-'}
          </td>
        </tr>
      `;
    }).join('');
    
  } catch (error) {
    console.error('Leaderboard error:', error);
  }
}

// =====================================================
// Notifications
// =====================================================

function showNotification(message, type = 'info') {
  const colors = {
    success: 'bg-green-600',
    error: 'bg-red-600',
    info: 'bg-blue-600'
  };
  
  const notification = document.createElement('div');
  notification.className = `fixed top-4 right-4 ${colors[type]} text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-pulse`;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.remove();
  }, 3000);
}

// =====================================================
// Initialization
// =====================================================

document.addEventListener('DOMContentLoaded', () => {
  // Check wallet connection
  checkWalletConnection();
  
  // Setup wallet button
  const walletBtn = document.getElementById('connectWallet');
  if (walletBtn) {
    walletBtn.addEventListener('click', connectWallet);
  }
  
  // Add dragover/dragleave handlers to all drop zones
  document.querySelectorAll('[ondrop]').forEach(el => {
    el.addEventListener('dragover', allowDrop);
    el.addEventListener('dragleave', dragLeave);
  });
});

// Expose functions to global scope for inline handlers
window.connectWallet = connectWallet;
window.mintNFT = mintNFT;
window.showGeneViewer = showGeneViewer;
window.closeGeneModal = closeGeneModal;
window.closeModal = closeModal;
window.allowDrop = allowDrop;
window.dropParent = dropParent;
window.dropSplice = dropSplice;
window.clearParent = clearParent;
window.clearSplice = clearSplice;
window.predictBreeding = predictBreeding;
window.breed = breed;
window.splice = splice;
window.searchMarketplace = searchMarketplace;
window.loadLeaderboard = loadLeaderboard;
window.dragStart = dragStart;
