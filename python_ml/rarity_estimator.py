"""
TraitForge Rarity Estimator
===========================
Secondary model that forecasts the market rarity percentile of offspring
to help users decide if breeding is worth the fee.
"""

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.preprocessing import StandardScaler
from typing import List, Dict, Tuple
import pickle


class RarityEstimator:
    """
    Estimates market rarity percentile based on genome and market conditions.
    Helps users make informed decisions about breeding investments.
    """
    
    def __init__(self):
        self.market_model = GradientBoostingRegressor(
            n_estimators=100,
            max_depth=5,
            learning_rate=0.1,
            random_state=42
        )
        self.scaler = StandardScaler()
        self.is_trained = False
        
        # Market statistics (updated periodically)
        self.market_stats = {
            'total_nfts': 1000,
            'average_rarity': 45.0,
            'legendary_count': 10,
            'epic_count': 50,
            'rare_count': 150,
            'uncommon_count': 300,
            'common_count': 490,
            'gene_distributions': {},  # Average values per gene
            'recent_breeds': 100,
            'market_trend': 'stable'  # 'rising', 'falling', 'stable'
        }
    
    def calculate_base_rarity(self, genome: List[int]) -> float:
        """Calculate intrinsic rarity score of genome."""
        score = 0
        
        # Individual gene scores
        for val in genome:
            if val > 200:
                score += 5
            elif val > 150:
                score += 3
            elif val > 100:
                score += 1
            if val < 20:
                score += 4
        
        # Synergy detection
        if genome[3] > 200 and genome[7] > 200:  # Diamond Skin
            score += 20
        if np.mean(genome[0:3]) > 150:  # Rainbow
            score += 15
        if genome[9] > 180 and genome[8] > 180:  # Ancient Power
            score += 25
        if genome[4] > 200 and genome[5] > 200:  # Titan
            score += 18
        if np.mean([genome[7], genome[6], genome[3]]) > 180:  # Void Walker
            score += 30
        
        # Perfect genes
        score += sum(1 for v in genome if v == 255) * 5
        
        return min(100.0, float(score))
    
    def estimate_market_percentile(self, genome: List[int]) -> Dict:
        """
        Estimate where this genome would rank in the current market.
        Returns percentile and detailed breakdown.
        """
        base_rarity = self.calculate_base_rarity(genome)
        
        # Simulate market percentile based on distribution
        # In production, this would query actual market data
        if base_rarity >= 95:
            percentile = 99.0 + (base_rarity - 95) * 0.1
            tier_rank = int(self.market_stats['legendary_count'] * (100 - base_rarity) / 5)
        elif base_rarity >= 85:
            percentile = 95.0 + (base_rarity - 85) * 0.4
            tier_rank = int(self.market_stats['epic_count'] * (95 - base_rarity) / 10)
        elif base_rarity >= 70:
            percentile = 80.0 + (base_rarity - 70) * 1.0
            tier_rank = int(self.market_stats['rare_count'] * (85 - base_rarity) / 15)
        elif base_rarity >= 50:
            percentile = 50.0 + (base_rarity - 50) * 1.5
            tier_rank = int(self.market_stats['uncommon_count'] * (70 - base_rarity) / 20)
        else:
            percentile = base_rarity
            tier_rank = int(self.market_stats['common_count'] * (50 - base_rarity) / 50)
        
        percentile = min(99.9, max(0.1, percentile))
        
        # Estimate market value (in ETH, placeholder)
        base_value = 0.01  # Floor price
        value_multiplier = 1 + (percentile / 100) ** 2 * 10
        estimated_value = base_value * value_multiplier
        
        # Calculate rarity of individual genes
        gene_rarities = []
        for i, val in enumerate(genome):
            # Assume normal distribution centered at 128
            z_score = abs(val - 128) / 50
            gene_percentile = min(99, 50 + z_score * 30)
            gene_rarities.append({
                'gene_index': i,
                'value': val,
                'percentile': round(gene_percentile, 1)
            })
        
        return {
            'base_rarity_score': round(base_rarity, 2),
            'market_percentile': round(percentile, 2),
            'tier_rank': max(1, tier_rank),
            'estimated_value_eth': round(estimated_value, 4),
            'rarity_tier': self._get_tier(base_rarity),
            'gene_rarities': gene_rarities,
            'market_summary': self._get_market_summary(base_rarity, percentile)
        }
    
    def _get_tier(self, score: float) -> str:
        if score >= 95:
            return 'Legendary'
        elif score >= 85:
            return 'Epic'
        elif score >= 70:
            return 'Rare'
        elif score >= 50:
            return 'Uncommon'
        return 'Common'
    
    def _get_market_summary(self, rarity: float, percentile: float) -> str:
        """Generate human-readable market summary."""
        if percentile >= 99:
            return "Extremely rare! Top 1% of all NFTs. High collector demand expected."
        elif percentile >= 95:
            return "Very rare. Top 5% of collection. Strong market value."
        elif percentile >= 85:
            return "Above average rarity. Good investment potential."
        elif percentile >= 70:
            return "Moderately rare. Decent market value."
        elif percentile >= 50:
            return "Average rarity. Market value at floor price range."
        else:
            return "Common traits. Best used for breeding experiments."
    
    def calculate_breeding_roi(
        self, 
        parent1_genome: List[int],
        parent2_genome: List[int],
        breeding_cost_eth: float,
        predicted_offspring: List[List[int]]
    ) -> Dict:
        """
        Calculate expected ROI for breeding decision.
        Compares breeding cost against potential offspring value.
        """
        parent1_value = self.estimate_market_percentile(parent1_genome)['estimated_value_eth']
        parent2_value = self.estimate_market_percentile(parent2_genome)['estimated_value_eth']
        
        # Estimate offspring values
        offspring_values = [
            self.estimate_market_percentile(genome)['estimated_value_eth']
            for genome in predicted_offspring
        ]
        
        avg_offspring_value = np.mean(offspring_values)
        best_offspring_value = max(offspring_values)
        worst_offspring_value = min(offspring_values)
        
        # Calculate ROI scenarios
        avg_roi = ((avg_offspring_value - breeding_cost_eth) / breeding_cost_eth) * 100
        best_roi = ((best_offspring_value - breeding_cost_eth) / breeding_cost_eth) * 100
        worst_roi = ((worst_offspring_value - breeding_cost_eth) / breeding_cost_eth) * 100
        
        # Generate recommendation
        if avg_roi > 100:
            recommendation = "STRONGLY RECOMMENDED - High expected return on investment."
        elif avg_roi > 50:
            recommendation = "RECOMMENDED - Good expected return, moderate risk."
        elif avg_roi > 0:
            recommendation = "NEUTRAL - Marginal expected return. Consider gene synergies."
        elif avg_roi > -30:
            recommendation = "CAUTION - Slight expected loss. Only breed for specific traits."
        else:
            recommendation = "NOT RECOMMENDED - High risk of value loss."
        
        return {
            'breeding_cost_eth': breeding_cost_eth,
            'parent1_value': round(parent1_value, 4),
            'parent2_value': round(parent2_value, 4),
            'expected_offspring_value': round(avg_offspring_value, 4),
            'best_case_value': round(best_offspring_value, 4),
            'worst_case_value': round(worst_offspring_value, 4),
            'expected_roi_percent': round(avg_roi, 1),
            'best_case_roi_percent': round(best_roi, 1),
            'worst_case_roi_percent': round(worst_roi, 1),
            'recommendation': recommendation,
            'risk_level': 'LOW' if avg_roi > 50 else 'MEDIUM' if avg_roi > 0 else 'HIGH'
        }
    
    def update_market_stats(self, stats: Dict):
        """Update market statistics from blockchain/API data."""
        self.market_stats.update(stats)
    
    def get_optimal_breeding_partners(
        self, 
        target_genome: List[int],
        candidate_genomes: List[Tuple[int, List[int]]],  # List of (nft_id, genome)
        top_k: int = 5
    ) -> List[Dict]:
        """
        Find optimal breeding partners for a given NFT.
        Returns top K candidates ranked by expected offspring quality.
        """
        results = []
        
        for nft_id, candidate in candidate_genomes:
            # Simulate potential offspring
            offspring_predictions = []
            for _ in range(10):
                offspring = self._simulate_offspring(target_genome, candidate)
                offspring_predictions.append(offspring)
            
            avg_rarity = np.mean([self.calculate_base_rarity(o) for o in offspring_predictions])
            max_rarity = max([self.calculate_base_rarity(o) for o in offspring_predictions])
            
            # Check for synergy potential
            synergy_score = self._calculate_synergy_potential(target_genome, candidate)
            
            results.append({
                'nft_id': nft_id,
                'candidate_genome': candidate,
                'expected_rarity': round(avg_rarity, 2),
                'best_case_rarity': round(max_rarity, 2),
                'synergy_score': synergy_score,
                'combined_score': round(avg_rarity * 0.6 + max_rarity * 0.2 + synergy_score * 0.2, 2)
            })
        
        # Sort by combined score
        results.sort(key=lambda x: x['combined_score'], reverse=True)
        
        return results[:top_k]
    
    def _simulate_offspring(self, p1: List[int], p2: List[int]) -> List[int]:
        """Quick offspring simulation for partner matching."""
        offspring = []
        for i in range(10):
            dom = np.random.uniform(0.3, 0.7)
            val = p1[i] * dom + p2[i] * (1 - dom)
            val += np.random.normal(0, 15)  # Variance
            offspring.append(int(np.clip(val, 0, 255)))
        return offspring
    
    def _calculate_synergy_potential(self, p1: List[int], p2: List[int]) -> float:
        """Calculate synergy potential between two genomes."""
        score = 0
        
        # Diamond Skin potential
        if (p1[3] > 150 or p2[3] > 150) and (p1[7] > 150 or p2[7] > 150):
            score += 20
        
        # Rainbow potential
        if np.mean(p1[0:3]) > 120 and np.mean(p2[0:3]) > 120:
            score += 15
        
        # Ancient Power potential
        if (p1[9] > 150 or p2[9] > 150) and (p1[8] > 150 or p2[8] > 150):
            score += 25
        
        # Complementary extremes (genetic diversity)
        extremes = sum(1 for i in range(10) if abs(p1[i] - p2[i]) > 100)
        score += extremes * 5
        
        return min(100, score)


# Usage example
if __name__ == '__main__':
    estimator = RarityEstimator()
    
    # Test genome
    test_genome = [180, 160, 170, 210, 145, 155, 130, 220, 190, 195]
    
    result = estimator.estimate_market_percentile(test_genome)
    print("Market Percentile Estimation:")
    for key, value in result.items():
        if key != 'gene_rarities':
            print(f"  {key}: {value}")
    
    # Test ROI calculation
    parent1 = [150, 140, 145, 180, 130, 140, 120, 190, 170, 175]
    parent2 = [170, 165, 160, 200, 135, 145, 125, 210, 180, 185]
    predicted_offspring = [
        [165, 155, 150, 195, 130, 140, 125, 205, 175, 180],
        [155, 145, 155, 185, 135, 145, 120, 195, 170, 175],
    ]
    
    roi = estimator.calculate_breeding_roi(parent1, parent2, 0.02, predicted_offspring)
    print("\nBreeding ROI Analysis:")
    for key, value in roi.items():
        print(f"  {key}: {value}")
