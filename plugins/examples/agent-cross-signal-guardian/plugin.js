module.exports = {
  step(ctx) {
    const values = Object.values(ctx.signals).map(Number).filter(Number.isFinite);
    const energy = values.reduce((sum, value) => sum + Math.abs(value), 0) / Math.max(1, values.length);
    if (energy > 8) return {observation: {risk: "high", energy}, actions: [{type: "rate_limit", channel: "multimodal", per_second: 2}, {type: "route", path: "isolated", ttl: 2}], state: {risk: "high"}};
    if (energy > 3) return {observation: {risk: "medium", energy}, actions: [{type: "mask", channel: "multimodal", strength: 0.15, duration_ms: 8}], state: {risk: "medium"}};
    return {observation: {risk: "low", energy}, actions: [], state: {risk: "low"}};
  }
};
