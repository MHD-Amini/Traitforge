"""
TraitForge Genealogy Indexer
============================
Tracks breeding history to prevent inbreeding penalties.
Offspring health gene degrades if parents share recent ancestors.
"""

from typing import Dict, List, Set, Optional, Tuple
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
import json


@dataclass
class NFTRecord:
    """Record of a single NFT's genetic history."""
    nft_id: int
    genome: List[int]
    generation: int
    parent_ids: Optional[Tuple[int, int]]
    created_at: datetime
    owner: str
    rarity_score: float
    rarity_tier: str
    
    def to_dict(self) -> Dict:
        return {
            'nft_id': self.nft_id,
            'genome': self.genome,
            'generation': self.generation,
            'parent_ids': self.parent_ids,
            'created_at': self.created_at.isoformat(),
            'owner': self.owner,
            'rarity_score': self.rarity_score,
            'rarity_tier': self.rarity_tier
        }


@dataclass
class BreedingRecord:
    """Record of a breeding event."""
    breeding_id: int
    parent1_id: int
    parent2_id: int
    offspring_id: int
    timestamp: datetime
    breeder: str
    inbreeding_penalty_applied: int
    
    def to_dict(self) -> Dict:
        return {
            'breeding_id': self.breeding_id,
            'parent1_id': self.parent1_id,
            'parent2_id': self.parent2_id,
            'offspring_id': self.offspring_id,
            'timestamp': self.timestamp.isoformat(),
            'breeder': self.breeder,
            'inbreeding_penalty_applied': self.inbreeding_penalty_applied
        }


class GenealogyIndexer:
    """
    Manages NFT family trees and detects inbreeding.
    
    Inbreeding Penalty Levels:
    - Level 0: No penalty (unrelated parents)
    - Level 1: Half-siblings or share common ancestor within 3 generations
    - Level 2: Full siblings or parent-child pairing
    - Level 3: Same NFT used for both parents (invalid)
    
    Health Gene Degradation:
    - Level 1: -10% to health gene
    - Level 2: -20% to health gene
    - Level 3: Breeding not allowed
    """
    
    def __init__(self):
        self.nfts: Dict[int, NFTRecord] = {}
        self.breeding_history: List[BreedingRecord] = []
        self.ancestry_cache: Dict[int, Set[int]] = {}  # nft_id -> set of ancestor ids
        self.children_index: Dict[int, List[int]] = defaultdict(list)  # parent_id -> [child_ids]
        
    def register_nft(self, nft: NFTRecord) -> None:
        """Register a new NFT in the genealogy system."""
        self.nfts[nft.nft_id] = nft
        
        # Update children index
        if nft.parent_ids:
            self.children_index[nft.parent_ids[0]].append(nft.nft_id)
            self.children_index[nft.parent_ids[1]].append(nft.nft_id)
        
        # Invalidate ancestry cache for descendants
        self._invalidate_ancestry_cache(nft.nft_id)
    
    def record_breeding(self, record: BreedingRecord) -> None:
        """Record a breeding event."""
        self.breeding_history.append(record)
    
    def check_inbreeding(self, parent1_id: int, parent2_id: int) -> Dict:
        """
        Check for inbreeding between two potential parents.
        Returns penalty level and explanation.
        """
        # Same NFT check
        if parent1_id == parent2_id:
            return {
                'penalty_level': 3,
                'can_breed': False,
                'reason': 'Cannot breed NFT with itself',
                'health_penalty_percent': 100
            }
        
        parent1 = self.nfts.get(parent1_id)
        parent2 = self.nfts.get(parent2_id)
        
        if not parent1 or not parent2:
            return {
                'penalty_level': 0,
                'can_breed': True,
                'reason': 'NFT not found in genealogy (assuming unrelated)',
                'health_penalty_percent': 0
            }
        
        # Direct parent-child check
        if parent1.parent_ids and parent2_id in parent1.parent_ids:
            return {
                'penalty_level': 2,
                'can_breed': True,
                'reason': f'NFT #{parent2_id} is a parent of NFT #{parent1_id}',
                'health_penalty_percent': 20,
                'warning': 'Parent-child breeding will significantly reduce offspring health'
            }
        if parent2.parent_ids and parent1_id in parent2.parent_ids:
            return {
                'penalty_level': 2,
                'can_breed': True,
                'reason': f'NFT #{parent1_id} is a parent of NFT #{parent2_id}',
                'health_penalty_percent': 20,
                'warning': 'Parent-child breeding will significantly reduce offspring health'
            }
        
        # Full sibling check
        if parent1.parent_ids and parent2.parent_ids:
            if set(parent1.parent_ids) == set(parent2.parent_ids):
                return {
                    'penalty_level': 2,
                    'can_breed': True,
                    'reason': 'NFTs are full siblings (same parents)',
                    'health_penalty_percent': 20,
                    'warning': 'Sibling breeding will significantly reduce offspring health'
                }
            
            # Half-sibling check
            shared_parents = set(parent1.parent_ids) & set(parent2.parent_ids)
            if shared_parents:
                return {
                    'penalty_level': 1,
                    'can_breed': True,
                    'reason': f'NFTs share parent(s): {list(shared_parents)}',
                    'health_penalty_percent': 10,
                    'warning': 'Half-sibling breeding will slightly reduce offspring health'
                }
        
        # Check for common ancestors within 3 generations
        ancestors1 = self._get_ancestors(parent1_id, max_depth=3)
        ancestors2 = self._get_ancestors(parent2_id, max_depth=3)
        
        common_ancestors = ancestors1 & ancestors2
        if common_ancestors:
            return {
                'penalty_level': 1,
                'can_breed': True,
                'reason': f'NFTs share {len(common_ancestors)} common ancestor(s) within 3 generations',
                'common_ancestors': list(common_ancestors),
                'health_penalty_percent': 10,
                'warning': 'Related NFTs will produce offspring with reduced health'
            }
        
        # No inbreeding detected
        return {
            'penalty_level': 0,
            'can_breed': True,
            'reason': 'No inbreeding detected',
            'health_penalty_percent': 0
        }
    
    def _get_ancestors(self, nft_id: int, max_depth: int = 3) -> Set[int]:
        """Get all ancestors up to max_depth generations."""
        # Check cache first
        cache_key = nft_id
        if cache_key in self.ancestry_cache:
            return self.ancestry_cache[cache_key]
        
        ancestors = set()
        self._collect_ancestors(nft_id, 0, max_depth, ancestors)
        
        # Cache result
        self.ancestry_cache[cache_key] = ancestors
        return ancestors
    
    def _collect_ancestors(self, nft_id: int, current_depth: int, max_depth: int, ancestors: Set[int]) -> None:
        """Recursively collect ancestors."""
        if current_depth >= max_depth:
            return
        
        nft = self.nfts.get(nft_id)
        if not nft or not nft.parent_ids:
            return
        
        for parent_id in nft.parent_ids:
            ancestors.add(parent_id)
            self._collect_ancestors(parent_id, current_depth + 1, max_depth, ancestors)
    
    def _invalidate_ancestry_cache(self, nft_id: int) -> None:
        """Invalidate cache for an NFT and all its descendants."""
        if nft_id in self.ancestry_cache:
            del self.ancestry_cache[nft_id]
        
        for child_id in self.children_index.get(nft_id, []):
            self._invalidate_ancestry_cache(child_id)
    
    def get_family_tree(self, nft_id: int, depth: int = 5) -> Dict:
        """
        Get the full family tree for an NFT.
        Returns hierarchical structure of ancestors.
        """
        def build_tree(current_id: int, current_depth: int) -> Optional[Dict]:
            if current_depth > depth:
                return None
            
            nft = self.nfts.get(current_id)
            if not nft:
                return {'id': current_id, 'status': 'not_found'}
            
            tree = {
                'id': nft.nft_id,
                'generation': nft.generation,
                'rarity_tier': nft.rarity_tier,
                'rarity_score': nft.rarity_score,
                'parents': []
            }
            
            if nft.parent_ids:
                for parent_id in nft.parent_ids:
                    parent_tree = build_tree(parent_id, current_depth + 1)
                    if parent_tree:
                        tree['parents'].append(parent_tree)
            
            return tree
        
        return build_tree(nft_id, 0)
    
    def get_descendants(self, nft_id: int) -> List[Dict]:
        """Get all descendants of an NFT."""
        descendants = []
        
        def collect_descendants(current_id: int, depth: int):
            children = self.children_index.get(current_id, [])
            for child_id in children:
                child = self.nfts.get(child_id)
                if child:
                    descendants.append({
                        'nft_id': child_id,
                        'generation': child.generation,
                        'depth_from_ancestor': depth,
                        'rarity_tier': child.rarity_tier
                    })
                    collect_descendants(child_id, depth + 1)
        
        collect_descendants(nft_id, 1)
        return descendants
    
    def get_lineage_purity(self, nft_id: int) -> Dict:
        """
        Calculate lineage purity score.
        Pure lineages (no inbreeding) have higher collector value.
        """
        nft = self.nfts.get(nft_id)
        if not nft:
            return {'purity_score': 0, 'status': 'not_found'}
        
        # Check breeding history for any inbreeding events in lineage
        inbreeding_events = 0
        total_ancestors = 0
        
        ancestors = self._get_ancestors(nft_id, max_depth=10)
        total_ancestors = len(ancestors)
        
        # Check each breeding event that created ancestors
        for record in self.breeding_history:
            if record.offspring_id in ancestors or record.offspring_id == nft_id:
                if record.inbreeding_penalty_applied > 0:
                    inbreeding_events += 1
        
        # Calculate purity (100 = pure, 0 = heavily inbred)
        if total_ancestors == 0:
            purity = 100.0  # Genesis NFT
        else:
            purity = max(0, 100 - (inbreeding_events / max(1, total_ancestors)) * 100)
        
        return {
            'purity_score': round(purity, 1),
            'total_ancestors': total_ancestors,
            'inbreeding_events': inbreeding_events,
            'lineage_status': 'Pure' if purity >= 95 else 'Clean' if purity >= 80 else 'Mixed' if purity >= 50 else 'Inbred',
            'collector_bonus': f"+{int(purity / 10)}%" if purity >= 80 else "None"
        }
    
    def get_breeding_stats(self, address: str) -> Dict:
        """Get breeding statistics for a user."""
        user_breedings = [r for r in self.breeding_history if r.breeder.lower() == address.lower()]
        
        if not user_breedings:
            return {
                'total_breedings': 0,
                'legendary_offspring': 0,
                'epic_offspring': 0,
                'average_rarity': 0,
                'geneticist_level': 'Novice'
            }
        
        offspring_rarities = []
        legendary_count = 0
        epic_count = 0
        
        for record in user_breedings:
            offspring = self.nfts.get(record.offspring_id)
            if offspring:
                offspring_rarities.append(offspring.rarity_score)
                if offspring.rarity_tier == 'Legendary':
                    legendary_count += 1
                elif offspring.rarity_tier == 'Epic':
                    epic_count += 1
        
        avg_rarity = sum(offspring_rarities) / len(offspring_rarities) if offspring_rarities else 0
        
        # Determine geneticist level
        total = len(user_breedings)
        if legendary_count >= 5 or total >= 100:
            level = 'Master Geneticist'
        elif legendary_count >= 1 or epic_count >= 10 or total >= 50:
            level = 'Expert Geneticist'
        elif epic_count >= 3 or total >= 20:
            level = 'Advanced Breeder'
        elif total >= 10:
            level = 'Apprentice Breeder'
        else:
            level = 'Novice'
        
        return {
            'total_breedings': total,
            'legendary_offspring': legendary_count,
            'epic_offspring': epic_count,
            'average_rarity': round(avg_rarity, 1),
            'geneticist_level': level,
            'badges_earned': self._calculate_badges(total, legendary_count, epic_count, avg_rarity)
        }
    
    def _calculate_badges(self, total: int, legendary: int, epic: int, avg_rarity: float) -> List[str]:
        """Calculate achievement badges."""
        badges = []
        
        if total >= 1:
            badges.append('First Breed')
        if total >= 10:
            badges.append('Breeder')
        if total >= 50:
            badges.append('Prolific Breeder')
        if total >= 100:
            badges.append('Breeding Master')
        
        if legendary >= 1:
            badges.append('Lucky Strike')
        if legendary >= 5:
            badges.append('Golden Touch')
        
        if epic >= 5:
            badges.append('Epic Maker')
        
        if avg_rarity >= 70:
            badges.append('Quality Breeder')
        if avg_rarity >= 85:
            badges.append('Elite Geneticist')
        
        return badges
    
    def export_genealogy(self) -> Dict:
        """Export full genealogy data for backup/analysis."""
        return {
            'nfts': {nft_id: nft.to_dict() for nft_id, nft in self.nfts.items()},
            'breeding_history': [r.to_dict() for r in self.breeding_history],
            'total_nfts': len(self.nfts),
            'total_breedings': len(self.breeding_history),
            'exported_at': datetime.now().isoformat()
        }


# Usage example
if __name__ == '__main__':
    indexer = GenealogyIndexer()
    
    # Register some test NFTs
    genesis1 = NFTRecord(
        nft_id=1,
        genome=[150, 140, 145, 180, 130, 140, 120, 190, 170, 175],
        generation=0,
        parent_ids=None,
        created_at=datetime.now(),
        owner='0x1234',
        rarity_score=45.0,
        rarity_tier='Common'
    )
    
    genesis2 = NFTRecord(
        nft_id=2,
        genome=[160, 155, 150, 185, 135, 145, 125, 195, 175, 180],
        generation=0,
        parent_ids=None,
        created_at=datetime.now(),
        owner='0x1234',
        rarity_score=50.0,
        rarity_tier='Uncommon'
    )
    
    child1 = NFTRecord(
        nft_id=3,
        genome=[155, 148, 147, 183, 132, 142, 122, 192, 172, 177],
        generation=1,
        parent_ids=(1, 2),
        created_at=datetime.now(),
        owner='0x1234',
        rarity_score=55.0,
        rarity_tier='Uncommon'
    )
    
    indexer.register_nft(genesis1)
    indexer.register_nft(genesis2)
    indexer.register_nft(child1)
    
    # Check inbreeding
    print("Inbreeding check (1, 2):", indexer.check_inbreeding(1, 2))
    print("Inbreeding check (1, 3):", indexer.check_inbreeding(1, 3))  # Parent-child
    
    # Get family tree
    print("\nFamily tree for NFT #3:")
    print(json.dumps(indexer.get_family_tree(3), indent=2))
