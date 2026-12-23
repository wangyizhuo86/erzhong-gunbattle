export class RenderBudget {
  constructor(renderer, { targetFps = 75, maxDevicePixelRatio = 1.3, minScale = 0.72 } = {}) {
    this.renderer = renderer;
    this.targetFps = targetFps;
    this.maxDevicePixelRatio = maxDevicePixelRatio;
    this.minScale = minScale;
    this.scale = 1;
    this.fps = targetFps;
    this.lastRender = 0;
    this.sampleStart = 0;
    this.sampleFrames = 0;
    this.highWindows = 0;
  }

  shouldRender(now) {
    const interval = 1000 / this.targetFps;
    if (this.lastRender && now - this.lastRender < interval * 0.94) return false;
    this.lastRender = now;
    if (!this.sampleStart) this.sampleStart = now;
    this.sampleFrames++;
    const elapsed = now - this.sampleStart;
    if (elapsed < 1800) return true;

    this.fps = this.sampleFrames * 1000 / elapsed;
    this.sampleStart = now;
    this.sampleFrames = 0;
    if (this.fps < 48 && this.scale > this.minScale) {
      this.highWindows = 0;
      this.setScale(Math.max(this.minScale, this.scale - 0.08));
    } else if (this.fps > 58 && this.scale < 1) {
      this.highWindows++;
      if (this.highWindows >= 2) {
        this.highWindows = 0;
        this.setScale(Math.min(1, this.scale + 0.04));
      }
    } else {
      this.highWindows = 0;
    }
    return true;
  }

  setScale(scale) {
    this.scale = Math.max(this.minScale, Math.min(1, scale));
    this.applyPixelRatio();
  }

  applyPixelRatio() {
    const base = Math.min(window.devicePixelRatio || 1, this.maxDevicePixelRatio);
    this.renderer.setPixelRatio(base * this.scale);
  }

  resize(width, height) {
    this.applyPixelRatio();
    this.renderer.setSize(width, height, false);
  }

  snapshot() {
    return {
      fps: Number(this.fps.toFixed(1)),
      scale: Number(this.scale.toFixed(2)),
      targetFps: this.targetFps,
      pixelRatio: Number(this.renderer.getPixelRatio().toFixed(3)),
    };
  }
}
