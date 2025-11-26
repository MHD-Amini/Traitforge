// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title TraitRegistry
 * @dev Maps gene values to visual asset IPFS hashes and rarity scores for rendering
 * Central registry for all trait metadata
 */
contract TraitRegistry is Ownable {
    
    // ============== Structs ==============
    
    struct GeneInfo {
        string name;            // Human readable name
        string description;     // Description of what this gene affects
        uint256 maxValue;       // Maximum value (typically 255)
    }
    
    struct TraitTier {
        uint256 minValue;       // Minimum gene value for this tier
        uint256 maxValue;       // Maximum gene value for this tier
        string tierName;        // e.g., "Common", "Rare", "Legendary"
        string ipfsHash;        // IPFS hash for visual asset
        uint256 rarityWeight;   // Weight for rarity calculation
    }
    
    struct Synergy {
        string name;            // e.g., "Diamond Skin"
        uint256[] geneIndices;  // Which genes are involved
        uint256[] thresholds;   // Minimum values required
        bool requiresAverage;   // If true, average of genes must meet threshold
        uint256 rarityBonus;    // Additional rarity score when active
        string description;     // Description of the synergy effect
        string ipfsHash;        // IPFS hash for synergy visual
    }
    
    // ============== State Variables ==============
    
    // Gene definitions
    GeneInfo[10] public genes;
    
    // Trait tiers per gene: geneIndex => tiers array
    mapping(uint256 => TraitTier[]) public traitTiers;
    
    // Synergies
    Synergy[] public synergies;
    
    // Base URI for metadata
    string public baseMetadataURI;
    
    // IPFS gateway
    string public ipfsGateway = "https://ipfs.io/ipfs/";
    
    // ============== Events ==============
    
    event GeneUpdated(uint256 indexed geneIndex, string name, string description);
    event TraitTierAdded(uint256 indexed geneIndex, string tierName, string ipfsHash);
    event SynergyAdded(string name, uint256 rarityBonus);
    event BaseURIUpdated(string newURI);
    
    // ============== Constructor ==============
    
    constructor() Ownable(msg.sender) {
        // Initialize gene definitions
        _initializeGenes();
        _initializeDefaultTiers();
        _initializeDefaultSynergies();
    }
    
    // ============== Initialization ==============
    
    function _initializeGenes() internal {
        genes[0] = GeneInfo("Color Primary", "Primary body color", 255);
        genes[1] = GeneInfo("Color Secondary", "Secondary accent color", 255);
        genes[2] = GeneInfo("Color Accent", "Highlight color details", 255);
        genes[3] = GeneInfo("Pattern", "Skin pattern type", 255);
        genes[4] = GeneInfo("Shape", "Body shape and form", 255);
        genes[5] = GeneInfo("Size", "Overall size scale", 255);
        genes[6] = GeneInfo("Texture", "Surface texture type", 255);
        genes[7] = GeneInfo("Aura", "Magical aura intensity", 255);
        genes[8] = GeneInfo("Health", "Genetic health/vitality", 255);
        genes[9] = GeneInfo("Ancestry", "Ancient bloodline marker", 255);
    }
    
    function _initializeDefaultTiers() internal {
        // Initialize tiers for each gene
        for (uint256 i = 0; i < 10; i++) {
            // Common tier (0-50)
            traitTiers[i].push(TraitTier({
                minValue: 0,
                maxValue: 50,
                tierName: "Common",
                ipfsHash: "",
                rarityWeight: 1
            }));
            
            // Uncommon tier (51-100)
            traitTiers[i].push(TraitTier({
                minValue: 51,
                maxValue: 100,
                tierName: "Uncommon",
                ipfsHash: "",
                rarityWeight: 2
            }));
            
            // Rare tier (101-150)
            traitTiers[i].push(TraitTier({
                minValue: 101,
                maxValue: 150,
                tierName: "Rare",
                ipfsHash: "",
                rarityWeight: 3
            }));
            
            // Epic tier (151-200)
            traitTiers[i].push(TraitTier({
                minValue: 151,
                maxValue: 200,
                tierName: "Epic",
                ipfsHash: "",
                rarityWeight: 5
            }));
            
            // Legendary tier (201-255)
            traitTiers[i].push(TraitTier({
                minValue: 201,
                maxValue: 255,
                tierName: "Legendary",
                ipfsHash: "",
                rarityWeight: 10
            }));
        }
    }
    
    function _initializeDefaultSynergies() internal {
        // Diamond Skin synergy
        uint256[] memory diamondGenes = new uint256[](2);
        diamondGenes[0] = 3; // Pattern
        diamondGenes[1] = 7; // Aura
        
        uint256[] memory diamondThresholds = new uint256[](2);
        diamondThresholds[0] = 200;
        diamondThresholds[1] = 200;
        
        synergies.push(Synergy({
            name: "Diamond Skin",
            geneIndices: diamondGenes,
            thresholds: diamondThresholds,
            requiresAverage: false,
            rarityBonus: 20,
            description: "Crystalline diamond skin texture",
            ipfsHash: ""
        }));
        
        // Rainbow Genetics synergy
        uint256[] memory rainbowGenes = new uint256[](3);
        rainbowGenes[0] = 0; // Color Primary
        rainbowGenes[1] = 1; // Color Secondary
        rainbowGenes[2] = 2; // Color Accent
        
        uint256[] memory rainbowThresholds = new uint256[](3);
        rainbowThresholds[0] = 150;
        rainbowThresholds[1] = 150;
        rainbowThresholds[2] = 150;
        
        synergies.push(Synergy({
            name: "Rainbow Genetics",
            geneIndices: rainbowGenes,
            thresholds: rainbowThresholds,
            requiresAverage: true,
            rarityBonus: 15,
            description: "Prismatic rainbow coloring",
            ipfsHash: ""
        }));
        
        // Ancient Power synergy
        uint256[] memory ancientGenes = new uint256[](2);
        ancientGenes[0] = 8; // Health
        ancientGenes[1] = 9; // Ancestry
        
        uint256[] memory ancientThresholds = new uint256[](2);
        ancientThresholds[0] = 180;
        ancientThresholds[1] = 180;
        
        synergies.push(Synergy({
            name: "Ancient Power",
            geneIndices: ancientGenes,
            thresholds: ancientThresholds,
            requiresAverage: false,
            rarityBonus: 25,
            description: "Awakened ancestral abilities",
            ipfsHash: ""
        }));
    }
    
    // ============== View Functions ==============
    
    /**
     * @dev Get trait info for a specific gene value
     */
    function getTraitInfo(uint256 geneIndex, uint256 value) 
        external 
        view 
        returns (
            string memory geneName,
            string memory tierName,
            string memory ipfsHash,
            uint256 rarityWeight
        ) 
    {
        require(geneIndex < 10, "TraitRegistry: invalid gene index");
        require(value <= 255, "TraitRegistry: invalid value");
        
        GeneInfo memory gene = genes[geneIndex];
        TraitTier[] storage tiers = traitTiers[geneIndex];
        
        for (uint256 i = 0; i < tiers.length; i++) {
            if (value >= tiers[i].minValue && value <= tiers[i].maxValue) {
                return (
                    gene.name,
                    tiers[i].tierName,
                    tiers[i].ipfsHash,
                    tiers[i].rarityWeight
                );
            }
        }
        
        return (gene.name, "Unknown", "", 0);
    }
    
    /**
     * @dev Check which synergies are active for a genome
     */
    function getActiveSynergies(uint256[] memory genome) 
        external 
        view 
        returns (
            string[] memory activeNames,
            uint256 totalBonus
        ) 
    {
        require(genome.length == 10, "TraitRegistry: invalid genome length");
        
        uint256 activeCount = 0;
        uint256 bonus = 0;
        
        // First pass: count active synergies
        for (uint256 i = 0; i < synergies.length; i++) {
            if (_isSynergyActive(synergies[i], genome)) {
                activeCount++;
                bonus += synergies[i].rarityBonus;
            }
        }
        
        // Second pass: collect names
        string[] memory names = new string[](activeCount);
        uint256 idx = 0;
        
        for (uint256 i = 0; i < synergies.length; i++) {
            if (_isSynergyActive(synergies[i], genome)) {
                names[idx] = synergies[i].name;
                idx++;
            }
        }
        
        return (names, bonus);
    }
    
    /**
     * @dev Calculate total rarity score for a genome
     */
    function calculateRarityScore(uint256[] memory genome) 
        external 
        view 
        returns (uint256) 
    {
        require(genome.length == 10, "TraitRegistry: invalid genome length");
        
        uint256 score = 0;
        
        // Sum rarity weights from each gene
        for (uint256 i = 0; i < 10; i++) {
            TraitTier[] storage tiers = traitTiers[i];
            for (uint256 j = 0; j < tiers.length; j++) {
                if (genome[i] >= tiers[j].minValue && genome[i] <= tiers[j].maxValue) {
                    score += tiers[j].rarityWeight;
                    break;
                }
            }
        }
        
        // Add synergy bonuses
        for (uint256 i = 0; i < synergies.length; i++) {
            if (_isSynergyActive(synergies[i], genome)) {
                score += synergies[i].rarityBonus;
            }
        }
        
        return score > 100 ? 100 : score;
    }
    
    /**
     * @dev Get full trait breakdown for a genome
     */
    function getGenomeBreakdown(uint256[] memory genome) 
        external 
        view 
        returns (
            string[10] memory geneNames,
            string[10] memory tierNames,
            uint256[10] memory values,
            uint256 totalRarity
        ) 
    {
        require(genome.length == 10, "TraitRegistry: invalid genome length");
        
        uint256 score = 0;
        
        for (uint256 i = 0; i < 10; i++) {
            geneNames[i] = genes[i].name;
            values[i] = genome[i];
            
            TraitTier[] storage tiers = traitTiers[i];
            for (uint256 j = 0; j < tiers.length; j++) {
                if (genome[i] >= tiers[j].minValue && genome[i] <= tiers[j].maxValue) {
                    tierNames[i] = tiers[j].tierName;
                    score += tiers[j].rarityWeight;
                    break;
                }
            }
        }
        
        // Add synergy bonuses
        for (uint256 i = 0; i < synergies.length; i++) {
            if (_isSynergyActive(synergies[i], genome)) {
                score += synergies[i].rarityBonus;
            }
        }
        
        totalRarity = score > 100 ? 100 : score;
        
        return (geneNames, tierNames, values, totalRarity);
    }
    
    /**
     * @dev Get all synergy definitions
     */
    function getAllSynergies() external view returns (Synergy[] memory) {
        return synergies;
    }
    
    /**
     * @dev Get gene info
     */
    function getGeneInfo(uint256 geneIndex) external view returns (GeneInfo memory) {
        require(geneIndex < 10, "TraitRegistry: invalid gene index");
        return genes[geneIndex];
    }
    
    // ============== Admin Functions ==============
    
    function updateGene(uint256 geneIndex, string memory name, string memory description) external onlyOwner {
        require(geneIndex < 10, "TraitRegistry: invalid gene index");
        genes[geneIndex].name = name;
        genes[geneIndex].description = description;
        emit GeneUpdated(geneIndex, name, description);
    }
    
    function addTraitTier(
        uint256 geneIndex,
        uint256 minValue,
        uint256 maxValue,
        string memory tierName,
        string memory ipfsHash,
        uint256 rarityWeight
    ) external onlyOwner {
        require(geneIndex < 10, "TraitRegistry: invalid gene index");
        
        traitTiers[geneIndex].push(TraitTier({
            minValue: minValue,
            maxValue: maxValue,
            tierName: tierName,
            ipfsHash: ipfsHash,
            rarityWeight: rarityWeight
        }));
        
        emit TraitTierAdded(geneIndex, tierName, ipfsHash);
    }
    
    function addSynergy(
        string memory name,
        uint256[] memory geneIndices,
        uint256[] memory thresholds,
        bool requiresAverage,
        uint256 rarityBonus,
        string memory description,
        string memory ipfsHash
    ) external onlyOwner {
        synergies.push(Synergy({
            name: name,
            geneIndices: geneIndices,
            thresholds: thresholds,
            requiresAverage: requiresAverage,
            rarityBonus: rarityBonus,
            description: description,
            ipfsHash: ipfsHash
        }));
        
        emit SynergyAdded(name, rarityBonus);
    }
    
    function setBaseMetadataURI(string memory uri) external onlyOwner {
        baseMetadataURI = uri;
        emit BaseURIUpdated(uri);
    }
    
    function setIPFSGateway(string memory gateway) external onlyOwner {
        ipfsGateway = gateway;
    }
    
    // ============== Internal Functions ==============
    
    function _isSynergyActive(Synergy storage synergy, uint256[] memory genome) internal view returns (bool) {
        if (synergy.requiresAverage) {
            uint256 sum = 0;
            for (uint256 i = 0; i < synergy.geneIndices.length; i++) {
                sum += genome[synergy.geneIndices[i]];
            }
            uint256 avg = sum / synergy.geneIndices.length;
            return avg >= synergy.thresholds[0];
        } else {
            for (uint256 i = 0; i < synergy.geneIndices.length; i++) {
                if (genome[synergy.geneIndices[i]] < synergy.thresholds[i]) {
                    return false;
                }
            }
            return true;
        }
    }
}
