// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title AIOracle
 * @dev Oracle contract that bridges on-chain breeding requests to off-chain ML model
 * Uses Chainlink Functions or custom oracle for trait predictions
 * Stores offspring genome hash on-chain before minting
 */
contract AIOracle is Ownable {
    
    // ============== State Variables ==============
    
    // Authorized breeding contract
    address public breedingContract;
    
    // Authorized oracle operators
    mapping(address => bool) public authorizedOperators;
    
    // Prediction requests
    struct PredictionRequest {
        bytes32 requestId;
        uint256[] parent1Genome;
        uint256[] parent2Genome;
        uint256 requestTime;
        bool fulfilled;
        bytes32 genomeHash;
    }
    mapping(bytes32 => PredictionRequest) public requests;
    
    // Request queue
    bytes32[] public pendingRequests;
    
    // Genome verification hashes
    mapping(bytes32 => bool) public verifiedGenomes;
    
    // Oracle configuration
    uint256 public requestTimeout = 1 hours;
    uint256 public minConfirmations = 1;
    
    // Statistics
    uint256 public totalRequests;
    uint256 public totalFulfilled;
    
    // ============== Events ==============
    
    event PredictionRequested(
        bytes32 indexed requestId,
        uint256[] parent1Genome,
        uint256[] parent2Genome,
        uint256 timestamp
    );
    
    event PredictionFulfilled(
        bytes32 indexed requestId,
        uint256[] offspringGenome,
        bytes32 genomeHash,
        address operator
    );
    
    event OperatorAdded(address indexed operator);
    event OperatorRemoved(address indexed operator);
    event RequestTimeout(bytes32 indexed requestId);
    
    // ============== Constructor ==============
    
    constructor() Ownable(msg.sender) {
        // Owner is first authorized operator
        authorizedOperators[msg.sender] = true;
    }
    
    // ============== Modifiers ==============
    
    modifier onlyBreedingContract() {
        require(msg.sender == breedingContract, "AIOracle: caller is not breeding contract");
        _;
    }
    
    modifier onlyOperator() {
        require(authorizedOperators[msg.sender], "AIOracle: caller is not authorized operator");
        _;
    }
    
    // ============== Oracle Functions ==============
    
    /**
     * @dev Request AI prediction for breeding (called by BreedingContract)
     * @param requestId Unique request identifier
     * @param parent1Genome First parent's genome
     * @param parent2Genome Second parent's genome
     */
    function requestPrediction(
        bytes32 requestId,
        uint256[] memory parent1Genome,
        uint256[] memory parent2Genome
    ) external onlyBreedingContract {
        require(requests[requestId].requestTime == 0, "AIOracle: request already exists");
        require(parent1Genome.length == 10, "AIOracle: invalid parent1 genome length");
        require(parent2Genome.length == 10, "AIOracle: invalid parent2 genome length");
        
        requests[requestId] = PredictionRequest({
            requestId: requestId,
            parent1Genome: parent1Genome,
            parent2Genome: parent2Genome,
            requestTime: block.timestamp,
            fulfilled: false,
            genomeHash: bytes32(0)
        });
        
        pendingRequests.push(requestId);
        totalRequests++;
        
        emit PredictionRequested(requestId, parent1Genome, parent2Genome, block.timestamp);
    }
    
    /**
     * @dev Fulfill prediction request with AI-generated offspring genome
     * @param requestId Request to fulfill
     * @param offspringGenome AI-predicted offspring genome
     */
    function fulfillPrediction(
        bytes32 requestId,
        uint256[] memory offspringGenome
    ) external onlyOperator {
        PredictionRequest storage request = requests[requestId];
        
        require(request.requestTime > 0, "AIOracle: request does not exist");
        require(!request.fulfilled, "AIOracle: request already fulfilled");
        require(block.timestamp <= request.requestTime + requestTimeout, "AIOracle: request expired");
        require(offspringGenome.length == 10, "AIOracle: invalid genome length");
        
        // Validate genome values
        for (uint256 i = 0; i < offspringGenome.length; i++) {
            require(offspringGenome[i] <= 255, "AIOracle: gene value exceeds max");
        }
        
        // Calculate genome hash for verification
        bytes32 genomeHash = keccak256(abi.encodePacked(offspringGenome));
        
        // Store verification
        request.fulfilled = true;
        request.genomeHash = genomeHash;
        verifiedGenomes[genomeHash] = true;
        
        totalFulfilled++;
        
        // Remove from pending
        _removePendingRequest(requestId);
        
        emit PredictionFulfilled(requestId, offspringGenome, genomeHash, msg.sender);
        
        // Call breeding contract to complete the breeding
        IBreedingContract(breedingContract).fulfillBreeding(requestId, offspringGenome);
    }
    
    /**
     * @dev Batch fulfill multiple predictions
     */
    function batchFulfillPredictions(
        bytes32[] memory requestIds,
        uint256[][] memory offspringGenomes
    ) external onlyOperator {
        require(requestIds.length == offspringGenomes.length, "AIOracle: array length mismatch");
        require(requestIds.length <= 10, "AIOracle: max 10 per batch");
        
        for (uint256 i = 0; i < requestIds.length; i++) {
            PredictionRequest storage request = requests[requestIds[i]];
            
            if (request.requestTime == 0 || request.fulfilled) continue;
            if (block.timestamp > request.requestTime + requestTimeout) continue;
            if (offspringGenomes[i].length != 10) continue;
            
            bytes32 genomeHash = keccak256(abi.encodePacked(offspringGenomes[i]));
            
            request.fulfilled = true;
            request.genomeHash = genomeHash;
            verifiedGenomes[genomeHash] = true;
            totalFulfilled++;
            
            _removePendingRequest(requestIds[i]);
            
            emit PredictionFulfilled(requestIds[i], offspringGenomes[i], genomeHash, msg.sender);
            
            IBreedingContract(breedingContract).fulfillBreeding(requestIds[i], offspringGenomes[i]);
        }
    }
    
    /**
     * @dev Cancel expired requests
     */
    function cancelExpiredRequests() external {
        uint256 i = 0;
        while (i < pendingRequests.length) {
            bytes32 requestId = pendingRequests[i];
            PredictionRequest storage request = requests[requestId];
            
            if (block.timestamp > request.requestTime + requestTimeout && !request.fulfilled) {
                emit RequestTimeout(requestId);
                
                // Remove from array by swapping with last element
                pendingRequests[i] = pendingRequests[pendingRequests.length - 1];
                pendingRequests.pop();
                // Don't increment i, check the swapped element
            } else {
                i++;
            }
        }
    }
    
    // ============== View Functions ==============
    
    /**
     * @dev Get pending request count
     */
    function getPendingRequestCount() external view returns (uint256) {
        return pendingRequests.length;
    }
    
    /**
     * @dev Get all pending requests
     */
    function getPendingRequests() external view returns (bytes32[] memory) {
        return pendingRequests;
    }
    
    /**
     * @dev Get request details
     */
    function getRequest(bytes32 requestId) external view returns (
        uint256[] memory parent1Genome,
        uint256[] memory parent2Genome,
        uint256 requestTime,
        bool fulfilled,
        bytes32 genomeHash
    ) {
        PredictionRequest storage request = requests[requestId];
        return (
            request.parent1Genome,
            request.parent2Genome,
            request.requestTime,
            request.fulfilled,
            request.genomeHash
        );
    }
    
    /**
     * @dev Verify a genome was generated by this oracle
     */
    function verifyGenome(uint256[] memory genome) external view returns (bool) {
        bytes32 genomeHash = keccak256(abi.encodePacked(genome));
        return verifiedGenomes[genomeHash];
    }
    
    /**
     * @dev Get oracle statistics
     */
    function getStats() external view returns (
        uint256 _totalRequests,
        uint256 _totalFulfilled,
        uint256 _pendingCount,
        uint256 _fulfillmentRate
    ) {
        uint256 rate = totalRequests > 0 ? (totalFulfilled * 10000) / totalRequests : 0;
        return (
            totalRequests,
            totalFulfilled,
            pendingRequests.length,
            rate // In basis points
        );
    }
    
    // ============== Admin Functions ==============
    
    function setBreedingContract(address _breedingContract) external onlyOwner {
        breedingContract = _breedingContract;
    }
    
    function addOperator(address operator) external onlyOwner {
        authorizedOperators[operator] = true;
        emit OperatorAdded(operator);
    }
    
    function removeOperator(address operator) external onlyOwner {
        authorizedOperators[operator] = false;
        emit OperatorRemoved(operator);
    }
    
    function setRequestTimeout(uint256 _timeout) external onlyOwner {
        requestTimeout = _timeout;
    }
    
    // ============== Internal Functions ==============
    
    function _removePendingRequest(bytes32 requestId) internal {
        for (uint256 i = 0; i < pendingRequests.length; i++) {
            if (pendingRequests[i] == requestId) {
                pendingRequests[i] = pendingRequests[pendingRequests.length - 1];
                pendingRequests.pop();
                break;
            }
        }
    }
}

// Interface for callback
interface IBreedingContract {
    function fulfillBreeding(bytes32 requestId, uint256[] memory offspringGenome) external;
}
