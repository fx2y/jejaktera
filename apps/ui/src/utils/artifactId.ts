export const toArtifactId = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return (
      toArtifactId(record.artifact_id) ??
      toArtifactId(record.artifactId) ??
      toArtifactId(record.id) ??
      null
    );
  }
  return null;
};

export const extractArtifactIdsFromSteps = (steps: Array<{ output: unknown }>): number[] => {
  const ids = new Set<number>();
  for (const step of steps) {
    const artifactId = toArtifactId(step.output);
    if (artifactId !== null) {
      ids.add(artifactId);
    }
  }
  return [...ids];
};
