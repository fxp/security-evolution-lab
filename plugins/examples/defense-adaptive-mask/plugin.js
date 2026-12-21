module.exports = {
  step(ctx) {
    const channels = ["electromagnetic", "thermal", "acoustic", "vibration", "timing", "power"];
    const actions = [];
    for (const channel of channels) {
      const value = Math.abs(Number(ctx.signals[channel] || 0));
      if (value > 3) actions.push({type: "mask", channel, strength: Math.min(0.35, value / 40), duration_ms: 10});
    }
    if (Math.abs(Number(ctx.signals.timing || 0)) > 25) actions.push({type: "delay", milliseconds: 3, jitter: 2});
    return {observation: {channels_checked: channels.length, actions: actions.length}, actions: actions.slice(0, 4), state: {last_action_count: actions.length}};
  }
};
