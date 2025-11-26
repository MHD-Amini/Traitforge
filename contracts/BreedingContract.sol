// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./TraitNFT.sol";
import "./AIOracle.sol";

/**
 * @title BreedingContract
 * @dev Handles NFT breeding logic, accepts two parent token IDs,
 * burns a breeding fee (ETH), and calls the AI Oracle for offspring traits
 */
contract BreedingContract is Ownable, ReentrancyGuard {
    
    // ============== State Variables ==============
    
    TraitNFT public traitNFT;
    AIOracle public aiOracle;
    
    // Breeding fee in wei
    uint256 public baseFee = 0.01 ether;
    
    // Fee multiplier per generation (in basis points, 10000 = 100%)
    uint256 public generationFeeMultiplier = 2000; // 20% per generation
    
    // Breeding cooldown in seconds
    uint256 public breedingCooldown = 7 days;
    
    // Staking duration for reduced fees
    uint256 public stakingDuration = 7 days;
    
    // Staking discount in basis points
    uint256 public stakingDiscount = 5000; // 50%
    
    // NFT staking info
    struct StakeInfo {
        uint256 stakedAt;
        bool isStaked;
    }
    mapping(uint256 => StakeInfo) public stakes;
    
    // Last breeding time per NFT
    mapping(uint256 => uint256) public lastBreedingTime;
    
    // Breeding credits per address
    mapping(address => uint256) public breedingCredits;
    
    // Pending breeding requests
    struct BreedingRequest {
        address requester;
        uint256 parent1Id;
        uint256 parent2Id;
        uint256 feePaid;
        uint256 requestTime;
        bool fulfilled;
    }
    mapping(bytes32 => BreedingRequest) public breedingRequests;
    
    // ============== Events ==============
    
    event BreedingRequested(
        bytes32 indexed requestId,
        address indexed requester,
        uint256 parent1Id,
        uint256 parent2Id,
        uint256 feePaid
    );
    
    event BreedingFulfilled(
        bytes32 indexed requestId,
        uint256 offspringId,
        uint256[] genome
    );
    
    event NFTStaked(uint256 indexed tokenId, address indexed owner);
    event NFTUnstaked(uint256 indexed tokenId, address indexed owner, uint256 creditsEarned);
    event CreditsUsed(address indexed user, uint256 amount);
    
    // ============== Constructor ==============
    
    constructor(address _traitNFT, address _aiOracle) Ownable(msg.sender) {
        traitNFT = TraitNFT(_traitNFT);
        aiOracle = AIOracle(_aiOracle);
    }
    
    // ============== Breeding Functions ==============
    
    /**
     * @dev Request breeding between two NFTs
     * @param parent1Id First parent token ID
     * @param parent2Id Second parent token ID
     */
    function requestBreeding(uint256 parent1Id, uint256 parent2Id) 
        external 
        payable 
        nonReentrant 
        returns (bytes32) 
    {
        require(parent1Id != parent2Id, "Breeding: cannot breed with self");
        require(traitNFT.ownerOf(parent1Id) == msg.sender, "Breeding: not owner of parent1");
        require(traitNFT.ownerOf(parent2Id) == msg.sender, "Breeding: not owner of parent2");
        
        // Check cooldowns
        require(
            block.timestamp >= lastBreedingTime[parent1Id] + breedingCooldown,
            "Breeding: parent1 on cooldown"
        );
        require(
            block.timestamp >= lastBreedingTime[parent2Id] + breedingCooldown,
            "Breeding: parent2 on cooldown"
        );
        
        // Calculate fee
        uint256 fee = calculateBreedingFee(parent1Id, parent2Id, msg.sender);
        require(msg.value >= fee, "Breeding: insufficient fee");
        
        // Create request ID
        bytes32 requestId = keccak256(abi.encodePacked(
            msg.sender,
            parent1Id,
            parent2Id,
            block.timestamp
        ));
        
        // Store request
        breedingRequests[requestId] = BreedingRequest({
            requester: msg.sender,
            parent1Id: parent1Id,
            parent2Id: parent2Id,
            feePaid: fee,
            requestTime: block.timestamp,
            fulfilled: false
        });
        
        // Update cooldowns
        lastBreedingTime[parent1Id] = block.timestamp;
        lastBreedingTime[parent2Id] = block.timestamp;
        
        // Get parent genomes
        uint256[] memory parent1Genome = traitNFT.getGenome(parent1Id);
        uint256[] memory parent2Genome = traitNFT.getGenome(parent2Id);
        
        // Request AI prediction
        aiOracle.requestPrediction(requestId, parent1Genome, parent2Genome);
        
        // Refund excess payment
        if (msg.value > fee) {
            payable(msg.sender).transfer(msg.value - fee);
        }
        
        emit BreedingRequested(requestId, msg.sender, parent1Id, parent2Id, fee);
        
        return requestId;
    }
    
    /**
     * @dev Fulfill breeding request (called by oracle)
     * @param requestId Breeding request ID
     * @param offspringGenome Offspring genome from AI prediction
     */
    function fulfillBreeding(bytes32 requestId, uint256[] memory offspringGenome) external {
        require(msg.sender == address(aiOracle), "Breeding: only oracle can fulfill");
        
        BreedingRequest storage request = breedingRequests[requestId];
        require(!request.fulfilled, "Breeding: already fulfilled");
        require(request.requester != address(0), "Breeding: invalid request");
        
        request.fulfilled = true;
        
        // Mint offspring
        uint256 offspringId = traitNFT.mintOffspring(
            request.requester,
            offspringGenome,
            request.parent1Id,
            request.parent2Id
        );
        
        emit BreedingFulfilled(requestId, offspringId, offspringGenome);
    }
    
    // ============== Staking Functions ==============
    
    /**
     * @dev Stake an NFT to earn breeding credits
     */
    function stakeNFT(uint256 tokenId) external {
        require(traitNFT.ownerOf(tokenId) == msg.sender, "Staking: not owner");
        require(!stakes[tokenId].isStaked, "Staking: already staked");
        
        stakes[tokenId] = StakeInfo({
            stakedAt: block.timestamp,
            isStaked: true
        });
        
        // Transfer NFT to this contract for staking
        traitNFT.transferFrom(msg.sender, address(this), tokenId);
        
        emit NFTStaked(tokenId, msg.sender);
    }
    
    /**
     * @dev Unstake an NFT and claim breeding credits
     */
    function unstakeNFT(uint256 tokenId) external {
        require(stakes[tokenId].isStaked, "Staking: not staked");
        
        // Calculate credits earned (1 credit per day staked)
        uint256 timeStaked = block.timestamp - stakes[tokenId].stakedAt;
        uint256 creditsEarned = timeStaked / 1 days;
        
        stakes[tokenId].isStaked = false;
        breedingCredits[msg.sender] += creditsEarned;
        
        // Return NFT
        traitNFT.transferFrom(address(this), msg.sender, tokenId);
        
        emit NFTUnstaked(tokenId, msg.sender, creditsEarned);
    }
    
    // ============== View Functions ==============
    
    /**
     * @dev Calculate breeding fee for two parents
     */
    function calculateBreedingFee(
        uint256 parent1Id, 
        uint256 parent2Id,
        address breeder
    ) public view returns (uint256) {
        uint256 gen1 = traitNFT.getGeneration(parent1Id);
        uint256 gen2 = traitNFT.getGeneration(parent2Id);
        uint256 maxGen = gen1 > gen2 ? gen1 : gen2;
        
        // Base fee + generation multiplier
        uint256 fee = baseFee + (baseFee * maxGen * generationFeeMultiplier / 10000);
        
        // Apply staking discount
        bool hasStakedNFT = stakes[parent1Id].isStaked && 
            block.timestamp >= stakes[parent1Id].stakedAt + stakingDuration;
        
        if (hasStakedNFT) {
            fee = fee * (10000 - stakingDiscount) / 10000;
        }
        
        // Apply breeding credits
        uint256 credits = breedingCredits[breeder];
        if (credits > 0) {
            uint256 creditDiscount = credits * 0.001 ether;
            if (creditDiscount > fee / 2) {
                creditDiscount = fee / 2; // Max 50% discount from credits
            }
            fee -= creditDiscount;
        }
        
        return fee;
    }
    
    /**
     * @dev Check if NFTs can breed
     */
    function canBreed(uint256 parent1Id, uint256 parent2Id) external view returns (bool, string memory) {
        if (parent1Id == parent2Id) {
            return (false, "Cannot breed with self");
        }
        
        if (block.timestamp < lastBreedingTime[parent1Id] + breedingCooldown) {
            return (false, "Parent 1 on cooldown");
        }
        
        if (block.timestamp < lastBreedingTime[parent2Id] + breedingCooldown) {
            return (false, "Parent 2 on cooldown");
        }
        
        return (true, "Can breed");
    }
    
    /**
     * @dev Get time until NFT can breed again
     */
    function getCooldownRemaining(uint256 tokenId) external view returns (uint256) {
        uint256 cooldownEnd = lastBreedingTime[tokenId] + breedingCooldown;
        if (block.timestamp >= cooldownEnd) {
            return 0;
        }
        return cooldownEnd - block.timestamp;
    }
    
    // ============== Admin Functions ==============
    
    function setBaseFee(uint256 _fee) external onlyOwner {
        baseFee = _fee;
    }
    
    function setBreedingCooldown(uint256 _cooldown) external onlyOwner {
        breedingCooldown = _cooldown;
    }
    
    function setStakingDiscount(uint256 _discount) external onlyOwner {
        require(_discount <= 10000, "Discount cannot exceed 100%");
        stakingDiscount = _discount;
    }
    
    function setTraitNFT(address _traitNFT) external onlyOwner {
        traitNFT = TraitNFT(_traitNFT);
    }
    
    function setAIOracle(address _aiOracle) external onlyOwner {
        aiOracle = AIOracle(_aiOracle);
    }
    
    function withdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
}
