module.exports = {
  step(ctx) {
    const em = Number(ctx.signals.electromagnetic || 0);
    const thermal = Number(ctx.signals.thermal || 0);
    const amplitude = Math.max(0.05, Math.min(0.8, Math.abs(em) * 0.04 + Math.abs(thermal) * 0.01));
    return {
      observation: {channel: "electromagnetic", score: Math.abs(em)},
      actions: [{type: "probe", channel: "electromagnetic", amplitude, duration_ms: 2}],
      state: {last_amplitude: amplitude}
    };
  }
};
