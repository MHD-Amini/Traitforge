"""
TraitForge Offspring Predictor
==============================
FastAPI endpoint that receives parent genomes, runs inference,
samples from predicted trait distribution, and returns offspring genome.
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional
import numpy as np
from pattern_miner import PatternMiner
import uvicorn

app = FastAPI(
    title="TraitForge Offspring Predictor API",
    description="AI-powered NFT breeding prediction service",
    version="1.0.0"
)

# Load trained model
miner = PatternMiner()
try:
    miner.load_model('pattern_miner_model.pkl')
except FileNotFoundError:
    print("No saved model found, training new model...")
    miner.train(n_samples=10000)
    miner.save_model('pattern_miner_model.pkl')


class ParentGenomes(BaseModel):
    """Input model for breeding prediction."""
    parent1: List[int] = Field(..., min_length=10, max_length=10, description="Parent 1 genome (10 genes)")
    parent2: List[int] = Field(..., min_length=10, max_length=10, description="Parent 2 genome (10 genes)")
    inbreeding_penalty: int = Field(default=0, ge=0, le=3, description="Inbreeding penalty level")
    num_predictions: int = Field(default=5, ge=1, le=10, description="Number of offspring predictions")


class GenePrediction(BaseModel):
    """Single gene prediction with probability distribution."""
    gene_index: int
    gene_name: str
    predicted_value: int
    low_estimate: int
    high_estimate: int
    inheritance_from_parent1: float


class OffspringPrediction(BaseModel):
    """Complete offspring prediction."""
    genome: List[int]
    rarity_score: float
    rarity_tier: str
    gene_details: List[GenePrediction]
    synergies_activated: List[str]
    probability_weight: float


class PredictionResponse(BaseModel):
    """API response for breeding prediction."""
    success: bool
    predictions: List[OffspringPrediction]
    average_rarity: float
    best_case_rarity: float
    worst_case_rarity: float
    synergy_hints: List[dict]
    breeding_recommendation: str


GENE_NAMES = [
    'Color Primary', 'Color Secondary', 'Color Accent', 'Pattern',
    'Shape', 'Size', 'Texture', 'Aura', 'Health', 'Ancestry'
]


def get_rarity_tier(score: float) -> str:
    """Convert rarity score to tier name."""
    if score >= 95:
        return 'Legendary'
    elif score >= 85:
        return 'Epic'
    elif score >= 70:
        return 'Rare'
    elif score >= 50:
        return 'Uncommon'
    return 'Common'


def predict_offspring_genome(
    parent1: List[int], 
    parent2: List[int], 
    inbreeding_penalty: int = 0
) -> tuple:
    """
    Generate a single offspring genome prediction.
    Returns (genome, gene_details)
    """
    offspring = []
    gene_details = []
    
    for i in range(10):
        p1 = parent1[i]
        p2 = parent2[i]
        
        # Base inheritance with normal distribution
        dominance = np.random.uniform(0.2, 0.8)
        base_value = p1 * dominance + p2 * (1 - dominance)
        
        # Add genetic variance
        variance = abs(p1 - p2) / 4 + 15
        value = np.random.normal(base_value, variance)
        
        # Mutation chance
        if np.random.random() < 0.15:
            mutation = np.random.normal(0, 25)
            value += mutation
        
        # Epistatic interactions
        if i == 3 and parent1[7] > 200 and parent2[7] > 200:  # Pattern boost from high Aura
            value += 25
        if i == 7 and parent1[3] > 200 and parent2[3] > 200:  # Aura boost from high Pattern
            value += 25
        if i in [0, 1, 2]:  # Color synergy
            color_avg = (np.mean(parent1[0:3]) + np.mean(parent2[0:3])) / 2
            if color_avg > 150:
                value += 15
        
        # Inbreeding penalty affects Health gene
        if i == 8 and inbreeding_penalty > 0:
            value -= inbreeding_penalty * 15
        
        # Ancestry preservation
        if i == 9:
            max_ancestry = max(p1, p2)
            value = value * 0.7 + max_ancestry * 0.3
        
        # Clamp and round
        final_value = int(np.clip(round(value), 0, 255))
        offspring.append(final_value)
        
        # Calculate confidence interval
        low = int(np.clip(round(base_value - 2 * variance), 0, 255))
        high = int(np.clip(round(base_value + 2 * variance), 0, 255))
        
        gene_details.append(GenePrediction(
            gene_index=i,
            gene_name=GENE_NAMES[i],
            predicted_value=final_value,
            low_estimate=low,
            high_estimate=high,
            inheritance_from_parent1=float(dominance)
        ))
    
    return offspring, gene_details


def detect_synergies(genome: List[int]) -> List[str]:
    """Detect activated synergies in genome."""
    synergies = []
    
    if genome[3] > 200 and genome[7] > 200:
        synergies.append('Diamond Skin')
    if np.mean(genome[0:3]) > 150:
        synergies.append('Rainbow Genetics')
    if genome[9] > 180 and genome[8] > 180:
        synergies.append('Ancient Power')
    if genome[4] > 200 and genome[5] > 200:
        synergies.append('Titan Form')
    if np.mean([genome[7], genome[6], genome[3]]) > 180:
        synergies.append('Void Walker')
    
    return synergies


def calculate_rarity(genome: List[int]) -> float:
    """Calculate rarity score for genome."""
    score = 0
    
    for val in genome:
        if val > 200:
            score += 5
        elif val > 150:
            score += 3
        elif val > 100:
            score += 1
        if val < 20:
            score += 4
    
    # Synergy bonuses
    if genome[3] > 200 and genome[7] > 200:
        score += 20
    if np.mean(genome[0:3]) > 150:
        score += 15
    if genome[9] > 180 and genome[8] > 180:
        score += 25
    if genome[4] > 200 and genome[5] > 200:
        score += 18
    if np.mean([genome[7], genome[6], genome[3]]) > 180:
        score += 30
    
    # Perfect gene bonus
    score += sum(1 for v in genome if v == 255) * 5
    
    # Extreme contrast
    if max(genome) > 240 and min(genome) < 15:
        score += 8
    
    return min(100.0, float(score))


@app.post("/predict", response_model=PredictionResponse)
async def predict_breeding(request: ParentGenomes):
    """
    Predict offspring traits from parent genomes.
    Uses trained ML model with epistatic interaction rules.
    """
    try:
        predictions = []
        rarities = []
        
        for _ in range(request.num_predictions):
            genome, gene_details = predict_offspring_genome(
                request.parent1,
                request.parent2,
                request.inbreeding_penalty
            )
            
            rarity = calculate_rarity(genome)
            rarities.append(rarity)
            synergies = detect_synergies(genome)
            
            predictions.append(OffspringPrediction(
                genome=genome,
                rarity_score=round(rarity, 2),
                rarity_tier=get_rarity_tier(rarity),
                gene_details=gene_details,
                synergies_activated=synergies,
                probability_weight=1.0 / request.num_predictions
            ))
        
        # Get synergy hints from pattern miner
        synergy_hints = miner._get_synergy_hints(request.parent1, request.parent2)
        
        # Generate breeding recommendation
        avg_rarity = np.mean(rarities)
        best_rarity = max(rarities)
        
        if best_rarity >= 90:
            recommendation = "Excellent pairing! High chance of Epic or Legendary offspring."
        elif best_rarity >= 75:
            recommendation = "Good pairing. Moderate chance of Rare or better offspring."
        elif best_rarity >= 60:
            recommendation = "Average pairing. Consider finding parents with complementary high genes."
        else:
            recommendation = "Below average pairing. Look for parents with more extreme gene values."
        
        if request.inbreeding_penalty > 0:
            recommendation += f" Warning: Inbreeding detected (level {request.inbreeding_penalty}) - Health gene will be reduced."
        
        return PredictionResponse(
            success=True,
            predictions=predictions,
            average_rarity=round(avg_rarity, 2),
            best_case_rarity=round(best_rarity, 2),
            worst_case_rarity=round(min(rarities), 2),
            synergy_hints=synergy_hints,
            breeding_recommendation=recommendation
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "model_loaded": miner.is_trained,
        "version": "1.0.0"
    }


@app.get("/synergies")
async def list_synergies():
    """List all known synergies."""
    return {
        "synergies": [
            {
                "name": "Diamond Skin",
                "requirements": "Pattern > 200 AND Aura > 200",
                "rarity_boost": 20,
                "description": "Crystalline diamond skin texture"
            },
            {
                "name": "Rainbow Genetics",
                "requirements": "Average of Color genes > 150",
                "rarity_boost": 15,
                "description": "Prismatic rainbow coloring"
            },
            {
                "name": "Ancient Power",
                "requirements": "Ancestry > 180 AND Health > 180",
                "rarity_boost": 25,
                "description": "Awakened ancestral abilities"
            },
            {
                "name": "Titan Form",
                "requirements": "Shape > 200 AND Size > 200",
                "rarity_boost": 18,
                "description": "Massive growth mutation"
            },
            {
                "name": "Void Walker",
                "requirements": "Average of Aura, Texture, Pattern > 180",
                "rarity_boost": 30,
                "description": "Interdimensional abilities"
            }
        ],
        "discovered_patterns": miner.discovered_synergies if miner.is_trained else []
    }


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
