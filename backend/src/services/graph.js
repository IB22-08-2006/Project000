// Rule 3, without the database: scenes are nodes, choices are edges.
// Returns the scenes a player can never reach from the start, and the scenes
// that are neither an ending nor have a choice to leave them.
export function checkGraph(startSceneId, scenes, choices) {
    const next = new Map(scenes.map((scene) => [scene.id, []]));
    for (const choice of choices) {
      next.get(choice.fromSceneId)?.push(choice.toSceneId);
    }
  
    // Breadth-first walk from the start scene
    const reached = new Set();
    if (next.has(startSceneId)) {
      const queue = [startSceneId];
      reached.add(startSceneId);
      while (queue.length > 0) {
        const id = queue.shift();
        for (const to of next.get(id)) {
          if (!reached.has(to)) {
            reached.add(to);
            queue.push(to);
          }
        }
      }
    }
  
    return {
      unreachable: scenes.filter((scene) => !reached.has(scene.id)),
      deadEnds: scenes.filter((scene) => !scene.isEnding && next.get(scene.id).length === 0),
    };
  }
  