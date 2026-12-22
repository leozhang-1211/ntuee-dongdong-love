// 純 Web Audio API 程式合成音效與分關卡校園背景音樂（免外部音檔、零載入延遲）
(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.bgmTheme = "afternoon";
      this.bgmPlaying = false;
    }

    unlock() {
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {
        // 忽略不支援音訊的環境
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.muted) {
        this.stopBgm();
      } else if (this.bgmPlaying) {
        this._startBgmLoop();
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _note(freq, duration, type = "sine", gainPeak = 0.08, delay = 0, slideTo = null) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.015, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    playClick() {
      this._note(560, 0.06, "triangle", 0.06, 0, 740);
    }

    playDash() {
      this._note(280, 0.14, "sine", 0.08, 0, 690);
      this._note(420, 0.10, "triangle", 0.04, 0.03, 920);
    }

    playPickup(combo = 1) {
      const pitch = Math.min(1.5, 1 + (combo - 1) * 0.08);
      this._note(523 * pitch, 0.09, "triangle", 0.08, 0);
      this._note(659 * pitch, 0.11, "triangle", 0.08, 0.06);
      this._note(784 * pitch, 0.14, "sine", 0.07, 0.12);
    }

    playGiftPickup() {
      this._note(587, 0.09, "triangle", 0.09, 0);
      this._note(740, 0.10, "triangle", 0.08, 0.06);
      this._note(880, 0.13, "sine", 0.08, 0.12);
      this._note(1175, 0.22, "sine", 0.07, 0.18);
    }

    playLove(isGift = false) {
      const notes = isGift ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 988];
      notes.forEach((n, i) => {
        this._note(n, 0.22, i % 2 === 0 ? "sine" : "triangle", isGift ? 0.09 : 0.07, i * 0.065);
      });
    }

    playDecoy() {
      this._note(440, 0.08, "square", 0.04, 0, 260);
      this._note(220, 0.12, "triangle", 0.06, 0.06, 180);
    }

    playAlert() {
      this._note(660, 0.08, "sawtooth", 0.045, 0, 880);
      this._note(880, 0.10, "square", 0.035, 0.07);
    }

    playLungeWarn() {
      this._note(320, 0.12, "sawtooth", 0.04, 0, 520);
      this._note(460, 0.12, "sawtooth", 0.04, 0.18, 680);
    }

    playStun() {
      this._note(760, 0.11, "sine", 0.06, 0, 390);
      this._note(540, 0.15, "triangle", 0.05, 0.08, 280);
    }

    playNearMiss() {
      this._note(698, 0.07, "sine", 0.07, 0, 1046);
      this._note(1046, 0.14, "triangle", 0.06, 0.06);
    }

    playShieldBreak() {
      this._note(880, 0.12, "triangle", 0.09, 0, 240);
      this._note(440, 0.18, "sawtooth", 0.04, 0.05, 160);
    }

    playHit() {
      this._note(190, 0.18, "sawtooth", 0.08, 0, 72);
      this._note(125, 0.22, "square", 0.04, 0.04, 58);
    }

    playStageClear() {
      const seq = [523, 659, 784, 1047, 988, 1047];
      seq.forEach((n, i) => {
        this._note(n, i === seq.length - 1 ? 0.42 : 0.14, "triangle", 0.085, i * 0.1);
      });
    }

    playVictory() {
      const seq = [523, 659, 784, 1047, 880, 1047, 1319, 1568];
      seq.forEach((n, i) => {
        this._note(n, i === seq.length - 1 ? 0.65 : 0.16, "sine", 0.09, i * 0.11);
      });
    }

    playDefeat() {
      const seq = [392, 370, 349, 294];
      seq.forEach((n, i) => {
        this._note(n, i === 3 ? 0.45 : 0.19, "sawtooth", 0.045, i * 0.18, i === 3 ? 220 : null);
      });
    }

    playCapThrow(isCurve = false) {
      this._note(isCurve ? 620 : 520, 0.08, "triangle", 0.075, 0, isCurve ? 300 : 960);
      this._note(900, 0.05, "sine", 0.045, 0.02, 1300);
    }

    playBatCrack(isHomeRun = false) {
      this._note(isHomeRun ? 210 : 280, 0.07, "square", 0.085, 0, 860);
      this._note(isHomeRun ? 1047 : 784, 0.12, "triangle", 0.08, 0.03, isHomeRun ? 1568 : 1175);
      if (isHomeRun) {
        const fan = [523, 659, 784, 1047, 1319];
        fan.forEach((n, i) => this._note(n, 0.22, "triangle", 0.07, 0.07 + i * 0.065));
      }
    }

    playBaseStep(baseNum = 1) {
      const freqs = [523, 659, 784, 1047];
      const f = freqs[Math.min(3, Math.max(0, baseNum - 1))];
      this._note(f, 0.12, "triangle", 0.08, 0);
      this._note(f * 1.25, 0.16, "sine", 0.07, 0.06);
      if (baseNum >= 4) {
        this._note(1319, 0.28, "triangle", 0.085, 0.12);
        this._note(1568, 0.36, "sine", 0.08, 0.2);
      }
    }

    playLockerOpen() {
      this._note(440, 0.06, "square", 0.045, 0, 660);
      this._note(659, 0.08, "triangle", 0.075, 0.05);
      this._note(880, 0.13, "sine", 0.07, 0.11);
    }

    playEnemyPitch() {
      this._note(420, 0.11, "sawtooth", 0.04, 0, 210);
    }

    startBgm(theme = "afternoon") {
      this.bgmTheme = theme;
      this.bgmPlaying = true;
      this.bgmStep = 0;
      this.stopBgm();
      this.bgmPlaying = true;
      if (!this.muted) {
        this._startBgmLoop();
      }
    }

    _startBgmLoop() {
      if (this.bgmTimer) return;
      const tracks = {
        afternoon: {
          tempo: 260,
          melody: [523, 0, 659, 784, 659, 0, 587, 523, 440, 0, 523, 659, 587, 0, 392, 0],
          bass: [262, 0, 0, 0, 220, 0, 0, 0, 175, 0, 0, 0, 196, 0, 0, 0],
        },
        golden: {
          tempo: 235,
          melody: [587, 0, 740, 880, 740, 659, 587, 0, 494, 0, 659, 740, 659, 0, 440, 0],
          bass: [294, 0, 0, 0, 247, 0, 0, 0, 196, 0, 0, 0, 220, 0, 0, 0],
        },
        sunset: {
          tempo: 225,
          melody: [659, 784, 988, 0, 880, 784, 659, 0, 587, 659, 784, 0, 659, 0, 523, 0],
          bass: [262, 0, 330, 0, 220, 0, 262, 0, 175, 0, 220, 0, 196, 0, 247, 0],
        },
      };
      const t = tracks[this.bgmTheme] || tracks.afternoon;
      this.bgmTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== "running") return;
        const idx = this.bgmStep % t.melody.length;
        const m = t.melody[idx];
        const b = t.bass[idx];
        if (m) this._note(m, 0.21, "triangle", 0.025, 0);
        if (b) this._note(b, 0.34, "sine", 0.028, 0);
        this.bgmStep += 1;
      }, t.tempo);
    }

    stopBgm() {
      if (this.bgmTimer) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    pauseBgm() {
      if (this.bgmTimer) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    resumeBgm() {
      if (this.bgmPlaying && !this.muted) {
        this._startBgmLoop();
      }
    }
  }

  window.SoundEngine = SoundEngine;
})();
