const servicesOf = (job) => Array.isArray(job.services) && job.services.length ? job.services : [job.service || "gem_farm"];

export function hasJobReachedCompletion(job) {
  const services = servicesOf(job);
  const updates = job.updates || [];
  return services.every((service) => {
    if (service === "gem_farm") {
      const earned = updates.reduce((sum, entry) => sum + (Number(entry.gemsEarned) || 0), 0);
      return Number(job.targetGems) > 0 && earned >= Number(job.targetGems);
    }
    if (service === "ore_farm") {
      const totals = {};
      for (const entry of updates) for (const log of entry.oreLogs || []) totals[log.oreType] = (totals[log.oreType] || 0) + (Number(log.earned) || 0);
      return job.oreTypes?.length > 0 && job.oreTypes.every((type) => Number(job.oreTargets?.[type]) > 0 && (totals[type] || 0) >= Number(job.oreTargets[type]));
    }
    if (service === "oculus_farm") {
      const totals = {};
      for (const entry of updates) for (const log of entry.oculusLogs || []) totals[log.oculusType] = (totals[log.oculusType] || 0) + (Number(log.earned) || 0);
      return job.oculusTypes?.length > 0 && job.oculusTypes.every((type) => Number(job.oculusTargets?.[type]) > 0 && (totals[type] || 0) >= Number(job.oculusTargets[type]));
    }
    if (service === "shrine_upgrade") {
      const levels = {};
      for (const entry of updates) for (const log of entry.shrineLogs || []) levels[log.shrineType] = Math.max(levels[log.shrineType] || 0, Number(log.end) || 0);
      return job.shrineTypes?.length > 0 && job.shrineTypes.every((type) => Number(job.shrineTargets?.[type]) > 0 && (levels[type] || 0) >= Number(job.shrineTargets[type]));
    }
    if (service === "material_farm" || service === "monster_farm") {
      const [types, targets, key, typeKey] = service === "material_farm" ? [job.materialTypes, job.materialTargets, "materialLogs", "materialType"] : [job.monsterTypes, job.monsterTargets, "monsterLogs", "monsterType"];
      const totals = {};
      for (const entry of updates) for (const log of entry[key] || []) totals[log[typeKey]] = (totals[log[typeKey]] || 0) + (Number(log.earned) || 0);
      return types?.length > 0 && types.every((type) => Number(targets?.[type]) > 0 && (totals[type] || 0) >= Number(targets[type]));
    }
    if (service === "world_quest" || service === "story_quest") {
      const count = updates.reduce((sum, entry) => sum + (Number(entry.questsCompleted) || 0), 0);
      return Number(job.targetQuests) > 0 && count >= Number(job.targetQuests);
    }
    if (service === "account_care") {
      const days = new Set(updates.map((entry) => entry.date).filter(Boolean)).size;
      return Number(job.durationDays) > 0 && days >= Number(job.durationDays);
    }
    return false;
  });
}
