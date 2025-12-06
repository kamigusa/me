export const playBootSound = (ctx: AudioContext) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  // Sci-fi rising tone
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.6);
  
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
  
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.6);
};

export const playSonarPing = (ctx: AudioContext, time: number) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.type = 'sine';
  osc.frequency.setValueAtTime(1200, time);
  osc.frequency.exponentialRampToValueAtTime(600, time + 0.1);

  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.1, time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);

  osc.start(time);
  osc.stop(time + 0.1);
};

export const createSonarLoop = (ctx: AudioContext): (() => void) => {
  let isPlaying = true;
  let nextNoteTime = ctx.currentTime;
  
  const schedule = () => {
    if (!isPlaying) return;
    
    // Lookahead
    while (nextNoteTime < ctx.currentTime + 0.1) {
      playSonarPing(ctx, nextNoteTime);
      nextNoteTime += 1.0; // Every 1 second
    }
    
    // Reschedule
    if (isPlaying) {
        requestAnimationFrame(schedule);
    }
  };
  
  requestAnimationFrame(schedule);
  
  return () => {
    isPlaying = false;
  };
};