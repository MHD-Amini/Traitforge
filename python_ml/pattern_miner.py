"""
TraitForge Pattern Miner
========================
Scikit-learn Random Forest trained on simulated breed outcomes
to learn hidden epistatic interactions between genes.

This model discovers hidden gene combinations that produce rare traits,
such as gene[3] + gene[7] combo unlocking "diamond" skin.
"""

import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import pickle
from typing import List, Tuple, Dict
import json


class PatternMiner:
    """
    Discovers hidden genetic patterns through machine learning.
    Identifies epistatic interactions (gene-gene effects) that
    produce rare trait combinations.
    """
    
    def __init__(self):
        self.trait_classifier = RandomForestClassifier(
            n_estimators=200,
            max_depth=15,
            min_samples_split=5,
            random_state=42
        )
        self.rarity_predictor = RandomForestRegressor(
            n_estimators=200,
            max_depth=15,
            min_samples_split=5,
            random_state=42
        )
        self.scaler = StandardScaler()
        self.is_trained = False
        
        # Known synergy patterns (discovered through training)
        self.discovered_synergies = []
        
    def generate_synthetic_data(self, n_samples: int = 10000) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Generates synthetic breeding data for training.
        Simulates 10,000 breed outcomes with hidden patterns.
        """
        np.random.seed(42)
        
        # Parent genomes (10 genes each, values 0-255)
        parent1_genomes = np.random.randint(0, 256, (n_samples, 10))
        parent2_genomes = np.random.randint(0, 256, (n_samples, 10))
        
        # Combine parent features
        X = np.hstack([parent1_genomes, parent2_genomes])
        
        # Add interaction features
        for i in range(10):
            # Sum of genes
            X = np.column_stack([X, parent1_genomes[:, i] + parent2_genomes[:, i]])
            # Difference of genes
            X = np.column_stack([X, np.abs(parent1_genomes[:, i] - parent2_genomes[:, i])])
        
        # Generate offspring with hidden patterns
        offspring_genomes = []
        rarity_scores = []
        
        for p1, p2 in zip(parent1_genomes, parent2_genomes):
            offspring = self._simulate_breeding(p1, p2)
            offspring_genomes.append(offspring)
            rarity_scores.append(self._calculate_rarity(offspring))
        
        y_offspring = np.array(offspring_genomes)
        y_rarity = np.array(rarity_scores)
        
        return X, y_offspring, y_rarity
    
    def _simulate_breeding(self, parent1: np.ndarray, parent2: np.ndarray) -> np.ndarray:
        """
        Simulates breeding with hidden epistatic rules.
        """
        offspring = np.zeros(10, dtype=int)
        
        for i in range(10):
            # Basic Mendelian inheritance with variation
            dominance = np.random.uniform(0.2, 0.8)
            base = parent1[i] * dominance + parent2[i] * (1 - dominance)
            
            # Add mutation
            if np.random.random() < 0.15:
                base += np.random.uniform(-30, 30)
            
            # HIDDEN PATTERN 1: Diamond Skin
            # If both parents have high gene[3] (Pattern) and gene[7] (Aura),
            # boost these genes in offspring
            if i == 3 and parent1[7] > 200 and parent2[7] > 200:
                base += 30
            if i == 7 and parent1[3] > 200 and parent2[3] > 200:
                base += 30
            
            # HIDDEN PATTERN 2: Rainbow Genetics
            # High color genes (0,1,2) together boost each other
            if i in [0, 1, 2]:
                color_avg = (parent1[0:3].mean() + parent2[0:3].mean()) / 2
                if color_avg > 150:
                    base += 15
            
            # HIDDEN PATTERN 3: Ancient Power
            # High ancestry (gene 9) preserves better when health (gene 8) is high
            if i == 9:
                health_avg = (parent1[8] + parent2[8]) / 2
                if health_avg > 180:
                    base = max(parent1[9], parent2[9]) * 0.9 + base * 0.1
            
            # HIDDEN PATTERN 4: Size Synergy
            # Large parents (gene 5) with good shape (gene 4) produce larger offspring
            if i == 5 and parent1[4] > 180 and parent2[4] > 180:
                base += 20
            
            offspring[i] = int(np.clip(base, 0, 255))
        
        return offspring
    
    def _calculate_rarity(self, genome: np.ndarray) -> float:
        """
        Calculates rarity score based on genome.
        """
        score = 0
        
        # High values are rare
        score += np.sum(genome > 200) * 5
        score += np.sum(genome > 150) * 2
        
        # Very low values also rare
        score += np.sum(genome < 20) * 4
        
        # Synergy bonuses
        if genome[3] > 200 and genome[7] > 200:  # Diamond Skin
            score += 20
        if np.mean(genome[0:3]) > 150:  # Rainbow
            score += 15
        if genome[9] > 180 and genome[8] > 180:  # Ancient Power
            score += 25
        
        # Extreme contrast bonus
        if np.max(genome) > 240 and np.min(genome) < 15:
            score += 8
        
        return min(100, score)
    
    def train(self, n_samples: int = 10000):
        """
        Train the pattern miner on synthetic data.
        """
        print(f"Generating {n_samples} synthetic breeding samples...")
        X, y_offspring, y_rarity = self.generate_synthetic_data(n_samples)
        
        # Scale features
        X_scaled = self.scaler.fit_transform(X)
        
        # Train rarity predictor
        print("Training rarity predictor...")
        X_train, X_test, y_train, y_test = train_test_split(
            X_scaled, y_rarity, test_size=0.2, random_state=42
        )
        self.rarity_predictor.fit(X_train, y_train)
        
        # Evaluate
        score = self.rarity_predictor.score(X_test, y_test)
        print(f"Rarity predictor R² score: {score:.4f}")
        
        # Extract feature importances to discover synergies
        self._discover_synergies()
        
        self.is_trained = True
        print("Training complete!")
    
    def _discover_synergies(self):
        """
        Analyze feature importances to discover hidden synergies.
        """
        importances = self.rarity_predictor.feature_importances_
        
        # First 20 features are parent genes, next 20 are sums, last 20 are diffs
        gene_names = [
            'Color Primary', 'Color Secondary', 'Color Accent', 'Pattern',
            'Shape', 'Size', 'Texture', 'Aura', 'Health', 'Ancestry'
        ]
        
        # Find top interaction features
        sum_importances = importances[20:30]
        diff_importances = importances[30:40]
        
        top_sums = np.argsort(sum_importances)[::-1][:5]
        top_diffs = np.argsort(diff_importances)[::-1][:5]
        
        self.discovered_synergies = []
        
        for idx in top_sums:
            if sum_importances[idx] > 0.05:
                self.discovered_synergies.append({
                    'type': 'sum',
                    'gene': gene_names[idx],
                    'importance': float(sum_importances[idx]),
                    'description': f"High {gene_names[idx]} from both parents increases rarity"
                })
        
        print(f"Discovered {len(self.discovered_synergies)} potential synergies")
    
    def predict_rarity(self, parent1_genome: List[int], parent2_genome: List[int]) -> Dict:
        """
        Predict offspring rarity and trait probabilities.
        """
        if not self.is_trained:
            raise ValueError("Model not trained. Call train() first.")
        
        # Prepare features
        X = np.array(parent1_genome + parent2_genome)
        
        # Add interaction features
        for i in range(10):
            X = np.append(X, parent1_genome[i] + parent2_genome[i])
            X = np.append(X, abs(parent1_genome[i] - parent2_genome[i]))
        
        X_scaled = self.scaler.transform(X.reshape(1, -1))
        
        # Predict rarity
        predicted_rarity = self.rarity_predictor.predict(X_scaled)[0]
        
        # Get prediction uncertainty from tree variance
        tree_predictions = np.array([
            tree.predict(X_scaled)[0] 
            for tree in self.rarity_predictor.estimators_
        ])
        uncertainty = np.std(tree_predictions)
        
        return {
            'predicted_rarity': float(predicted_rarity),
            'uncertainty': float(uncertainty),
            'confidence_interval': [
                float(predicted_rarity - 2 * uncertainty),
                float(predicted_rarity + 2 * uncertainty)
            ],
            'synergy_hints': self._get_synergy_hints(parent1_genome, parent2_genome)
        }
    
    def _get_synergy_hints(self, p1: List[int], p2: List[int]) -> List[Dict]:
        """
        Provide hints about potential synergies based on parent genomes.
        """
        hints = []
        
        # Diamond Skin potential
        if (p1[3] > 150 or p2[3] > 150) and (p1[7] > 150 or p2[7] > 150):
            strength = 'HIGH' if (p1[3] > 200 or p2[3] > 200) and (p1[7] > 200 or p2[7] > 200) else 'MEDIUM'
            hints.append({
                'name': 'Diamond Skin',
                'potential': strength,
                'genes_involved': ['Pattern', 'Aura'],
                'tip': 'Both parents need high Pattern AND Aura genes'
            })
        
        # Rainbow Genetics potential
        color_avg1 = np.mean(p1[0:3])
        color_avg2 = np.mean(p2[0:3])
        if color_avg1 > 120 and color_avg2 > 120:
            strength = 'HIGH' if color_avg1 > 150 and color_avg2 > 150 else 'MEDIUM'
            hints.append({
                'name': 'Rainbow Genetics',
                'potential': strength,
                'genes_involved': ['Color Primary', 'Color Secondary', 'Color Accent'],
                'tip': 'All color genes should average above 150'
            })
        
        # Ancient Power potential
        if (p1[9] > 150 or p2[9] > 150) and (p1[8] > 150 or p2[8] > 150):
            hints.append({
                'name': 'Ancient Power',
                'potential': 'HIGH' if max(p1[9], p2[9]) > 200 else 'MEDIUM',
                'genes_involved': ['Health', 'Ancestry'],
                'tip': 'High Ancestry combined with good Health preserves ancient traits'
            })
        
        return hints
    
    def save_model(self, path: str):
        """Save trained model to disk."""
        with open(path, 'wb') as f:
            pickle.dump({
                'rarity_predictor': self.rarity_predictor,
                'scaler': self.scaler,
                'discovered_synergies': self.discovered_synergies,
                'is_trained': self.is_trained
            }, f)
        print(f"Model saved to {path}")
    
    def load_model(self, path: str):
        """Load trained model from disk."""
        with open(path, 'rb') as f:
            data = pickle.load(f)
            self.rarity_predictor = data['rarity_predictor']
            self.scaler = data['scaler']
            self.discovered_synergies = data['discovered_synergies']
            self.is_trained = data['is_trained']
        print(f"Model loaded from {path}")


# Training script
if __name__ == '__main__':
    miner = PatternMiner()
    miner.train(n_samples=10000)
    miner.save_model('pattern_miner_model.pkl')
    
    # Test prediction
    test_p1 = [180, 150, 160, 210, 130, 140, 120, 220, 190, 200]
    test_p2 = [170, 160, 155, 205, 125, 145, 125, 215, 185, 195]
    
    result = miner.predict_rarity(test_p1, test_p2)
    print("\nTest Prediction:")
    print(json.dumps(result, indent=2))
