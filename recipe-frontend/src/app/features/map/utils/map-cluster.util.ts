import { ClusterTier, MapRecipeCluster, RecipeMapItem } from '../models/recipe-map.model';

export const DETAIL_ZOOM_THRESHOLD = 8;
const CLUSTER_RADIUS_PX = 58;

export interface ProjectedPoint {
  x: number;
  y: number;
}

interface MutableCluster {
  recipes: RecipeMapItem[];
  latSum: number;
  lonSum: number;
  centerPx: ProjectedPoint;
}

function resolveClusterTier(count: number): ClusterTier {
  if (count <= 1) {
    return 'single';
  }
  if (count <= 3) {
    return 'small';
  }
  if (count <= 7) {
    return 'medium';
  }
  return 'large';
}

export function clusterRecipesByZoom(
  recipes: RecipeMapItem[],
  zoom: number,
  projectFn: (latitude: number, longitude: number) => ProjectedPoint
): MapRecipeCluster[] {
  if (recipes.length === 0) {
    return [];
  }

  if (zoom >= DETAIL_ZOOM_THRESHOLD) {
    return recipes.map((recipe) => ({
      id: `single-${recipe.id}`,
      recipes: [recipe],
      latitude: recipe.latitude,
      longitude: recipe.longitude,
      tier: 'single',
    }));
  }

  const clusters: MutableCluster[] = [];

  for (const recipe of recipes) {
    const point = projectFn(recipe.latitude, recipe.longitude);
    let matchedCluster: MutableCluster | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const cluster of clusters) {
      const dx = cluster.centerPx.x - point.x;
      const dy = cluster.centerPx.y - point.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= CLUSTER_RADIUS_PX && distance < bestDistance) {
        bestDistance = distance;
        matchedCluster = cluster;
      }
    }

    if (matchedCluster) {
      const prevCount = matchedCluster.recipes.length;
      matchedCluster.recipes.push(recipe);
      matchedCluster.latSum += recipe.latitude;
      matchedCluster.lonSum += recipe.longitude;
      matchedCluster.centerPx = {
        x: (matchedCluster.centerPx.x * prevCount + point.x) / (prevCount + 1),
        y: (matchedCluster.centerPx.y * prevCount + point.y) / (prevCount + 1),
      };
    } else {
      clusters.push({
        recipes: [recipe],
        latSum: recipe.latitude,
        lonSum: recipe.longitude,
        centerPx: point,
      });
    }
  }

  return clusters.map((cluster, index) => {
    const count = cluster.recipes.length;
    const latitude = cluster.latSum / count;
    const longitude = cluster.lonSum / count;
    return {
      id: `cluster-${index}-${cluster.recipes[0].id}`,
      recipes: cluster.recipes,
      latitude,
      longitude,
      tier: resolveClusterTier(count),
    };
  });
}