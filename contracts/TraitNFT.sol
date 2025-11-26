// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title TraitNFT
 * @dev ERC-721 NFT with on-chain genetic DNA
 * Each token stores a uint256[] genome (10 genes: color, shape, rarity tier, etc.)
 */
contract TraitNFT is ERC721, ERC721Enumerable, ERC721URIStorage, Ownable {
    using Counters for Counters.Counter;

    // ============== State Variables ==============
    
    Counters.Counter private _tokenIdCounter;
    
    // Genome storage: tokenId => genome array
    mapping(uint256 => uint256[]) private _genomes;
    
    // Generation tracking: tokenId => generation number
    mapping(uint256 => uint256) private _generations;
    
    // Parent tracking: tokenId => [parent1Id, parent2Id]
    mapping(uint256 => uint256[2]) private _parents;
    
    // Rarity scores: tokenId => rarity score (0-100)
    mapping(uint256 => uint256) private _rarityScores;
    
    // Authorized breeding contract
    address public breedingContract;
    
    // Authorized oracle contract
    address public oracleContract;
    
    // Maximum supply for genesis minting
    uint256 public constant MAX_GENESIS_SUPPLY = 1000;
    uint256 public genesisMinted;
    
    // Minting price
    uint256 public mintPrice = 0.05 ether;
    
    // Gene count per genome
    uint256 public constant GENE_COUNT = 10;
    
    // ============== Events ==============
    
    event GenesisMinted(uint256 indexed tokenId, address indexed owner, uint256[] genome);
    event OffspringBorn(uint256 indexed tokenId, uint256 indexed parent1Id, uint256 indexed parent2Id, uint256[] genome);
    event GenomeUpdated(uint256 indexed tokenId, uint256[] newGenome);
    event BreedingContractUpdated(address indexed newContract);
    event OracleContractUpdated(address indexed newContract);
    
    // ============== Constructor ==============
    
    constructor() ERC721("TraitForge", "TRAIT") Ownable(msg.sender) {}
    
    // ============== Modifiers ==============
    
    modifier onlyBreedingContract() {
        require(msg.sender == breedingContract, "TraitNFT: caller is not breeding contract");
        _;
    }
    
    modifier onlyOracle() {
        require(msg.sender == oracleContract, "TraitNFT: caller is not oracle");
        _;
    }
    
    // ============== Genesis Minting ==============
    
    /**
     * @dev Mint a genesis NFT with random genome
     */
    function mintGenesis() external payable returns (uint256) {
        require(genesisMinted < MAX_GENESIS_SUPPLY, "TraitNFT: genesis supply exhausted");
        require(msg.value >= mintPrice, "TraitNFT: insufficient payment");
        
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        
        // Generate random genome
        uint256[] memory genome = _generateRandomGenome(tokenId);
        
        _safeMint(msg.sender, tokenId);
        _genomes[tokenId] = genome;
        _generations[tokenId] = 0; // Genesis generation
        _rarityScores[tokenId] = _calculateRarity(genome);
        
        genesisMinted++;
        
        emit GenesisMinted(tokenId, msg.sender, genome);
        
        return tokenId;
    }
    
    /**
     * @dev Batch mint multiple genesis NFTs
     */
    function mintGenesisMultiple(uint256 count) external payable returns (uint256[] memory) {
        require(genesisMinted + count <= MAX_GENESIS_SUPPLY, "TraitNFT: exceeds genesis supply");
        require(msg.value >= mintPrice * count, "TraitNFT: insufficient payment");
        require(count <= 10, "TraitNFT: max 10 per transaction");
        
        uint256[] memory tokenIds = new uint256[](count);
        
        for (uint256 i = 0; i < count; i++) {
            uint256 tokenId = _tokenIdCounter.current();
            _tokenIdCounter.increment();
            
            uint256[] memory genome = _generateRandomGenome(tokenId);
            
            _safeMint(msg.sender, tokenId);
            _genomes[tokenId] = genome;
            _generations[tokenId] = 0;
            _rarityScores[tokenId] = _calculateRarity(genome);
            
            genesisMinted++;
            tokenIds[i] = tokenId;
            
            emit GenesisMinted(tokenId, msg.sender, genome);
        }
        
        return tokenIds;
    }
    
    // ============== Breeding Functions ==============
    
    /**
     * @dev Mint offspring NFT (called by breeding contract)
     * @param to Address to receive the offspring
     * @param genome Offspring genome determined by AI oracle
     * @param parent1Id First parent token ID
     * @param parent2Id Second parent token ID
     */
    function mintOffspring(
        address to,
        uint256[] memory genome,
        uint256 parent1Id,
        uint256 parent2Id
    ) external onlyBreedingContract returns (uint256) {
        require(genome.length == GENE_COUNT, "TraitNFT: invalid genome length");
        require(_ownerOf(parent1Id) != address(0), "TraitNFT: parent1 does not exist");
        require(_ownerOf(parent2Id) != address(0), "TraitNFT: parent2 does not exist");
        
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        
        _safeMint(to, tokenId);
        _genomes[tokenId] = genome;
        _generations[tokenId] = _getMaxParentGeneration(parent1Id, parent2Id) + 1;
        _parents[tokenId] = [parent1Id, parent2Id];
        _rarityScores[tokenId] = _calculateRarity(genome);
        
        emit OffspringBorn(tokenId, parent1Id, parent2Id, genome);
        
        return tokenId;
    }
    
    // ============== View Functions ==============
    
    /**
     * @dev Get the genome of an NFT
     */
    function getGenome(uint256 tokenId) external view returns (uint256[] memory) {
        require(_ownerOf(tokenId) != address(0), "TraitNFT: token does not exist");
        return _genomes[tokenId];
    }
    
    /**
     * @dev Get specific gene value
     */
    function getGene(uint256 tokenId, uint256 geneIndex) external view returns (uint256) {
        require(_ownerOf(tokenId) != address(0), "TraitNFT: token does not exist");
        require(geneIndex < GENE_COUNT, "TraitNFT: invalid gene index");
        return _genomes[tokenId][geneIndex];
    }
    
    /**
     * @dev Get the generation of an NFT
     */
    function getGeneration(uint256 tokenId) external view returns (uint256) {
        require(_ownerOf(tokenId) != address(0), "TraitNFT: token does not exist");
        return _generations[tokenId];
    }
    
    /**
     * @dev Get parent IDs of an NFT
     */
    function getParents(uint256 tokenId) external view returns (uint256[2] memory) {
        require(_ownerOf(tokenId) != address(0), "TraitNFT: token does not exist");
        return _parents[tokenId];
    }
    
    /**
     * @dev Get rarity score
     */
    function getRarityScore(uint256 tokenId) external view returns (uint256) {
        require(_ownerOf(tokenId) != address(0), "TraitNFT: token does not exist");
        return _rarityScores[tokenId];
    }
    
    /**
     * @dev Get complete NFT data
     */
    function getNFTData(uint256 tokenId) external view returns (
        uint256[] memory genome,
        uint256 generation,
        uint256[2] memory parents,
        uint256 rarityScore,
        address owner
    ) {
        require(_ownerOf(tokenId) != address(0), "TraitNFT: token does not exist");
        return (
            _genomes[tokenId],
            _generations[tokenId],
            _parents[tokenId],
            _rarityScores[tokenId],
            ownerOf(tokenId)
        );
    }
    
    // ============== Admin Functions ==============
    
    function setBreedingContract(address _breedingContract) external onlyOwner {
        breedingContract = _breedingContract;
        emit BreedingContractUpdated(_breedingContract);
    }
    
    function setOracleContract(address _oracleContract) external onlyOwner {
        oracleContract = _oracleContract;
        emit OracleContractUpdated(_oracleContract);
    }
    
    function setMintPrice(uint256 _price) external onlyOwner {
        mintPrice = _price;
    }
    
    function withdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
    
    // ============== Internal Functions ==============
    
    function _generateRandomGenome(uint256 seed) internal view returns (uint256[] memory) {
        uint256[] memory genome = new uint256[](GENE_COUNT);
        
        for (uint256 i = 0; i < GENE_COUNT; i++) {
            // Generate pseudo-random value 0-255
            uint256 rand = uint256(keccak256(abi.encodePacked(
                block.timestamp,
                block.prevrandao,
                msg.sender,
                seed,
                i
            ))) % 256;
            genome[i] = rand;
        }
        
        return genome;
    }
    
    function _calculateRarity(uint256[] memory genome) internal pure returns (uint256) {
        uint256 score = 0;
        
        for (uint256 i = 0; i < genome.length; i++) {
            if (genome[i] > 200) score += 5;
            else if (genome[i] > 150) score += 3;
            else if (genome[i] > 100) score += 1;
            
            if (genome[i] < 20) score += 4;
        }
        
        // Synergy bonuses
        if (genome[3] > 200 && genome[7] > 200) score += 20; // Diamond Skin
        
        uint256 colorAvg = (genome[0] + genome[1] + genome[2]) / 3;
        if (colorAvg > 150) score += 15; // Rainbow
        
        if (genome[9] > 180 && genome[8] > 180) score += 25; // Ancient Power
        
        return score > 100 ? 100 : score;
    }
    
    function _getMaxParentGeneration(uint256 parent1Id, uint256 parent2Id) internal view returns (uint256) {
        uint256 gen1 = _generations[parent1Id];
        uint256 gen2 = _generations[parent2Id];
        return gen1 > gen2 ? gen1 : gen2;
    }
    
    // ============== Required Overrides ==============
    
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }
    
    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }
    
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
