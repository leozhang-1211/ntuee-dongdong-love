// 精緻 2.5D 俯視角台大電機校園繪圖器（支援無限模式大地圖、客串角色、瓶蓋棒球與紫微聖人幻影）
window.NTUEE_RENDERER = (function () {
  const C = window.NTUEE_CONSTANTS;

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawShadow(ctx, x, y, rx, ry, alpha = 0.22) {
    ctx.save();
    ctx.fillStyle = `rgba(15, 23, 42, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGround(ctx, stage, time, worldW, worldH) {
    const g = ctx.createLinearGradient(0, 0, 0, worldH);
    g.addColorStop(0, stage.groundTop);
    g.addColorStop(1, stage.groundBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, worldW, worldH);

    // 先繪製草坪、石板廣場、林蔭步道與柔和水彩感分區（取消全圖刺眼網格）
    for (let i = 0; i < stage.zones.length; i++) {
      const z = stage.zones[i];
      if (z.type === "lawn") {
        roundRectPath(ctx, z.x, z.y, z.w, z.h, z.r);
        ctx.fillStyle = stage.lawnColor;
        ctx.fill();
        ctx.strokeStyle = stage.lawnBorder;
        ctx.lineWidth = 4;
        ctx.stroke();
        // 柔和草皮紋理點綴
        ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
        const tufts = Math.min(18, Math.floor((z.w * z.h) / 68000));
        for (let k = 0; k < tufts; k++) {
          const gx = z.x + 54 + ((k * 197 + 41) % Math.max(60, z.w - 108));
          const gy = z.y + 48 + ((k * 131 + 29) % Math.max(60, z.h - 96));
          ctx.beginPath();
          ctx.ellipse(gx, gy, 10, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (z.type === "plaza") {
        roundRectPath(ctx, z.x, z.y, z.w, z.h, z.r);
        ctx.fillStyle = stage.pathColor;
        ctx.fill();
        // 僅在石板廣場內繪製細緻柔和的磚縫
        ctx.save();
        roundRectPath(ctx, z.x, z.y, z.w, z.h, z.r);
        ctx.clip();
        ctx.strokeStyle = "rgba(148, 132, 108, 0.11)";
        ctx.lineWidth = 1.2;
        const step = 80;
        ctx.beginPath();
        for (let x = z.x; x <= z.x + z.w; x += step) {
          ctx.moveTo(x, z.y);
          ctx.lineTo(x, z.y + z.h);
        }
        for (let y = z.y; y <= z.y + z.h; y += step) {
          ctx.moveTo(z.x, y);
          ctx.lineTo(z.x + z.w, y);
        }
        ctx.stroke();
        ctx.restore();
        roundRectPath(ctx, z.x, z.y, z.w, z.h, z.r);
        ctx.strokeStyle = "rgba(160, 143, 118, 0.34)";
        ctx.lineWidth = 3.5;
        ctx.stroke();
      } else if (z.type === "walkway") {
        roundRectPath(ctx, z.x, z.y, z.w, z.h, z.r || 10);
        ctx.fillStyle = stage.theme === "sunset" ? "#f5e8dd" : "#f7f1e5";
        ctx.fill();
        ctx.strokeStyle = "rgba(168, 152, 128, 0.28)";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (z.type === "carpet") {
        roundRectPath(ctx, z.x, z.y, z.w, z.h, z.r);
        ctx.fillStyle = stage.theme === "sunset" ? "rgba(244, 114, 182, 0.14)" : "rgba(59, 130, 246, 0.065)";
        ctx.fill();
        ctx.strokeStyle = stage.theme === "sunset" ? "rgba(219, 39, 119, 0.22)" : "rgba(37, 99, 235, 0.14)";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (z.label) {
          ctx.fillStyle = stage.theme === "sunset" ? "rgba(157, 23, 77, 0.50)" : "rgba(51, 78, 120, 0.42)";
          ctx.font = '800 18px "Noto Sans TC", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(z.label, z.x + z.w / 2, z.y + z.h / 2);
        }
      }
    }

    const m = C.WALL_MARGIN;
    ctx.strokeStyle = stage.theme === "sunset" ? "#7a5c4e" : "#627d57";
    ctx.lineWidth = m * 2;
    ctx.strokeRect(0, 0, worldW, worldH);
    ctx.strokeStyle = stage.theme === "sunset" ? "#c98b6f" : "#516b46";
    ctx.lineWidth = 4;
    ctx.strokeRect(m, m, worldW - m * 2, worldH - m * 2);

    for (let i = 0; i < stage.decor.length; i++) {
      const d = stage.decor[i];
      if (d.type === "lamp") {
        const glow = stage.theme === "afternoon" ? 0.10 : stage.theme === "golden" ? 0.22 : 0.30;
        const rad = ctx.createRadialGradient(d.x, d.y, 4, d.x, d.y, 68);
        rad.addColorStop(0, `rgba(254, 240, 138, ${glow + Math.sin(time * 2 + i) * 0.02})`);
        rad.addColorStop(1, "rgba(254, 240, 138, 0)");
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 68, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.arc(d.x, d.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.type === "flower") {
        const colors = stage.theme === "sunset"
          ? ["#fda4af", "#fbcfe8", "#fde68a", "#f9a8d4"]
          : ["#fda4af", "#fde047", "#f9a8d4", "#bae6fd"];
        for (let k = 0; k < 5; k++) {
          const ang = k * 1.25 + i;
          ctx.fillStyle = colors[(k + i) % colors.length];
          ctx.beginPath();
          ctx.arc(d.x + Math.cos(ang) * 14, d.y + Math.sin(ang) * 11, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawObstacle(ctx, ob, stage, time) {
    ctx.save();
    if (ob.type === "building") {
      ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
      roundRectPath(ctx, ob.x + 10, ob.y + 16, ob.w, ob.h, 16);
      ctx.fill();
      ctx.fillStyle = ob.color || "#cbd5e1";
      roundRectPath(ctx, ob.x, ob.y + 14, ob.w, ob.h - 14, 12);
      ctx.fill();
      ctx.fillStyle = stage.theme === "sunset" ? "#fde68a" : "#7dd3fc";
      const winCount = Math.floor((ob.w - 40) / 48);
      for (let i = 0; i < winCount; i++) {
        ctx.fillRect(ob.x + 28 + i * 48, ob.y + ob.h - 24, 30, 14);
      }
      const rg = ctx.createLinearGradient(ob.x, ob.y, ob.x, ob.y + ob.h - 22);
      rg.addColorStop(0, ob.roof || "#4270b8");
      rg.addColorStop(1, ob.roofDark || "#24437a");
      ctx.fillStyle = rg;
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h - 24, 14);
      ctx.fill();
      // 柔和屋頂天窗高光條
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      roundRectPath(ctx, ob.x + 24, ob.y + 12, ob.w - 48, 12, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.40)";
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h - 24, 14);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = '900 22px "Noto Sans TC", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ob.label, ob.x + ob.w / 2, ob.y + (ob.h - 24) / 2);
    } else if (ob.type === "bikerack") {
      drawShadow(ctx, ob.x + ob.w / 2 + 5, ob.y + ob.h / 2 + 8, ob.w * 0.52, ob.h * 0.52, 0.16);
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 12);
      ctx.fillStyle = "#d6d3d1";
      ctx.fill();
      ctx.strokeStyle = "#78716c";
      ctx.lineWidth = 3;
      ctx.stroke();
      const bikes = ob.w > ob.h ? Math.floor(ob.w / 26) : Math.floor(ob.h / 26);
      const bikeColors = ["#2563eb", "#dc2626", "#16a34a", "#f59e0b", "#64748b", "#ec4899"];
      for (let i = 0; i < bikes; i++) {
        ctx.strokeStyle = bikeColors[i % bikeColors.length];
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (ob.w > ob.h) {
          const bx = ob.x + 18 + i * 24;
          ctx.moveTo(bx, ob.y + 18);
          ctx.lineTo(bx, ob.y + ob.h - 18);
        } else {
          const by = ob.y + 18 + i * 24;
          ctx.moveTo(ob.x + 18, by);
          ctx.lineTo(ob.x + ob.w - 18, by);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(30,41,59,0.75)";
      ctx.font = '800 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(ob.label, ob.x + ob.w / 2, ob.y + ob.h + 15);
    } else if (ob.type === "bench") {
      ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
      roundRectPath(ctx, ob.x + 5, ob.y + 9, ob.w, ob.h, 12);
      ctx.fill();
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 12);
      ctx.fillStyle = "#b45309";
      ctx.fill();
      ctx.fillStyle = "#d97706";
      for (let y = ob.y + 8; y < ob.y + ob.h - 10; y += 16) {
        ctx.fillRect(ob.x + 10, y, ob.w - 20, 10);
      }
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 12);
      ctx.stroke();
      ctx.fillStyle = "rgba(120,53,15,0.85)";
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(ob.label, ob.x + ob.w / 2, ob.y + ob.h + 15);
    } else if (ob.type === "fountain") {
      ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
      roundRectPath(ctx, ob.x + 5, ob.y + 8, ob.w, ob.h, 20);
      ctx.fill();
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 20);
      ctx.fillStyle = "#94a3b8";
      ctx.fill();
      roundRectPath(ctx, ob.x + 8, ob.y + 8, ob.w - 16, ob.h - 16, 14);
      ctx.fillStyle = ob.label.includes("示波器") ? "#0f172a" : "#22c55e";
      ctx.fill();
      if (ob.label.includes("示波器")) {
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let px = ob.x + 18; px <= ob.x + ob.w - 18; px += 4) {
          const t = (px - ob.x) * 0.08 - time * 5;
          const py = ob.y + ob.h / 2 + Math.sin(t) * 20;
          if (px === ob.x + 18) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = "#fb7185";
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.arc(ob.x + 28 + k * 22, ob.y + ob.h / 2 + (k % 2 ? -8 : 8), 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = "rgba(30,41,59,0.8)";
      ctx.font = '800 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(ob.label, ob.x + ob.w / 2, ob.y + ob.h + 15);
    } else if (ob.type === "tree") {
      const cx = ob.x + ob.w / 2;
      const cy = ob.y + ob.h / 2;
      const sway = Math.sin(time * 1.4 + cx * 0.02) * 3;
      const isSakura = ob.label.includes("櫻");
      drawShadow(ctx, cx + 10, cy + 14, ob.w * 0.56, ob.h * 0.52, 0.2);
      ctx.fillStyle = "#7c4a2d";
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 14, 0, Math.PI * 2);
      ctx.fill();
      const c1 = isSakura ? "#f9a8d4" : "#2e7d32";
      const c2 = isSakura ? "#fbcfe8" : "#43a047";
      const c3 = isSakura ? "#fce7f3" : "#66bb6a";
      const puffs = [
        [-18, -10, 30, c1], [20, -8, 28, c1], [0, 18, 30, c1],
        [-10, -18, 28, c2], [12, 8, 26, c2], [0, -2, 26, c3],
      ];
      for (const [dx, dy, r, col] of puffs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx + dx + sway, cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ob.type === "lake") {
      // 柔和淡石岸邊，取代原本厚重深咖啡色外框
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      roundRectPath(ctx, ob.x - 10, ob.y - 6, ob.w + 24, ob.h + 24, 118);
      ctx.fill();
      ctx.fillStyle = "#e5d5bc";
      ctx.strokeStyle = "#c4b092";
      ctx.lineWidth = 3;
      roundRectPath(ctx, ob.x - 11, ob.y - 11, ob.w + 22, ob.h + 22, 112);
      ctx.fill();
      ctx.stroke();
      const wg = ctx.createLinearGradient(ob.x, ob.y, ob.x + ob.w, ob.y + ob.h);
      wg.addColorStop(0, "#56b7e6");
      wg.addColorStop(0.55, "#2b8ec2");
      wg.addColorStop(1, "#5c7bc9");
      roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 102);
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 244, 214, 0.35)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const wy = ob.y + 42 + i * 33;
        const wx = ob.x + 80 + ((i * 77) % Math.max(80, ob.w - 220)) + Math.sin(time * 1.6 + i) * 16;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 52, wy);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = '900 22px "Noto Sans TC", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ob.label, ob.x + ob.w / 2, ob.y + ob.h / 2 - 42);

      for (let i = 0; i < stage.decor.length; i++) {
        const d = stage.decor[i];
        if (d.type !== "goose") continue;
        const gx = d.x + Math.sin(time * 0.7 + i * 2.1) * 38;
        const gy = d.y + Math.cos(time * 0.9 + i * 1.8) * 14;
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath();
        ctx.ellipse(gx, gy + 5, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(gx, gy, 13, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(gx + 10, gy - 8, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(gx + 15, gy - 8);
        ctx.lineTo(gx + 21, gy - 6);
        ctx.lineTo(gx + 15, gy - 4);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSightCone(ctx, xc, sightBonus = 0) {
    if (xc.state === "stun" || xc.state === "decoy") return;
    const range = C.XIAOCEN.sightRange + sightBonus;
    ctx.save();
    ctx.translate(xc.x, xc.y);
    ctx.rotate(xc.angle);
    if (xc.state === "lunge_prep") {
      ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
      ctx.fillRect(0, -18, 290, 36);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(0, -18, 290, 36);
      ctx.setLineDash([]);
    } else {
      const grad = ctx.createRadialGradient(0, 0, 14, 0, 0, range);
      if (xc.state === "chase" || xc.state === "lunge") {
        grad.addColorStop(0, "rgba(239, 68, 68, 0.30)");
        grad.addColorStop(1, "rgba(239, 68, 68, 0.0)");
      } else if (xc.state === "suspicious") {
        grad.addColorStop(0, "rgba(245, 158, 11, 0.32)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0.0)");
      } else {
        const col = xc.variant === "yuxiang"
          ? "rgba(220, 38, 38, 0.22)"
          : xc.isPhantom
            ? "rgba(192, 132, 252, 0.20)"
            : "rgba(124, 58, 237, 0.20)";
        grad.addColorStop(0, col);
        grad.addColorStop(1, "rgba(124, 58, 237, 0.0)");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, range, -C.XIAOCEN.sightHalfAngle, C.XIAOCEN.sightHalfAngle);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawItem(ctx, item, time, wishGift) {
    const def = C.ITEMS[item.type];
    if (!def) return;
    if (item.ttl !== undefined && item.ttl < 5 && Math.floor(time * 7) % 2 === 0) return;
    const isWish = Boolean(wishGift && item.type === wishGift);
    const bob = Math.sin(time * 4.2 + item.phase) * 4.5;
    const pulse = 1 + Math.sin(time * (isWish ? 7 : 5) + item.phase) * (isWish ? 0.14 : 0.08);
    drawShadow(ctx, item.x, item.y + 15, isWish ? 18 : 15, 7, 0.18);

    ctx.save();
    ctx.translate(item.x, item.y + bob);
    if (isWish) {
      ctx.strokeStyle = "#ec4899";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 31 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    } else if (def.special) {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 27 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (def.isGift) {
      ctx.strokeStyle = def.color;
      ctx.globalAlpha = 0.35 + Math.sin(time * 6 + item.phase) * 0.15;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 25 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = isWish ? "#fff1f2" : def.bg;
    ctx.strokeStyle = isWish ? "#db2777" : def.color;
    ctx.lineWidth = isWish ? 3.8 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, isWish ? 22 : 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = `${isWish ? 23 : 20}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(def.icon, 0, 1);

    ctx.font = '800 11.5px "Noto Sans TC", sans-serif';
    ctx.fillStyle = isWish ? "#be185d" : def.color;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 3;
    const lbl = isWish ? `★${def.short}` : def.short;
    ctx.strokeText(lbl, 0, 31);
    ctx.fillText(lbl, 0, 31);
    ctx.restore();
  }

  function drawDecoy(ctx, dc, time) {
    const pulse = 1 + Math.sin(time * 10) * 0.1;
    ctx.save();
    ctx.translate(dc.x, dc.y);
    ctx.strokeStyle = "rgba(15, 118, 110, 0.55)";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 40 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#ecfdf5";
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, -18, -18, 36, 36, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '18px "Segoe UI Emoji", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🀄", 0, 1);

    ctx.font = '800 11px "Noto Sans TC", sans-serif';
    ctx.fillStyle = "#0f766e";
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 3;
    ctx.strokeText("maj? 誘餌", 0, -28);
    ctx.fillText("maj? 誘餌", 0, -28);
    ctx.restore();
  }

  function drawMahjongTable(ctx, ev, time) {
    if (!ev || !ev.active) return;
    const pulse = 1 + Math.sin(time * 4.5) * 0.05;
    ctx.save();
    ctx.translate(ev.x, ev.y);

    // 溫馨金色彩蛋光圈
    ctx.strokeStyle = ev.claimed ? "rgba(20, 184, 166, 0.38)" : "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 74 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // 木質桌框與綠呢絨麻將桌面
    drawShadow(ctx, 4, 10, 44, 26, 0.22);
    ctx.fillStyle = "#92400e";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 3;
    roundRectPath(ctx, -38, -38, 76, 76, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#15803d";
    roundRectPath(ctx, -31, -31, 62, 62, 8);
    ctx.fill();

    // 四邊白色牌牆
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-19, -24, 38, 6);
    ctx.fillRect(-19, 18, 38, 6);
    ctx.fillRect(-24, -19, 6, 38);
    ctx.fillRect(18, -19, 6, 38);

    // 桌面跳動的 🀄 麻將圖案
    ctx.save();
    ctx.rotate(Math.sin(time * 6) * 0.08);
    ctx.font = '24px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🀄", 0, 1);
    ctx.restore();

    ctx.font = '900 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ev.claimed ? "#0f766e" : "#b45309";
    ctx.strokeStyle = "rgba(255,255,255,0.96)";
    ctx.lineWidth = 3.5;
    const label = ev.claimed ? "彩蛋 · 系 K 開桌中" : "彩蛋！湊一腳 +300";
    ctx.strokeText(label, 0, -52);
    ctx.fillText(label, 0, -52);
    ctx.restore();
  }

  function drawLocker(ctx, locker, lockerCd, time) {
    if (!locker) return;
    const ready = lockerCd <= 0;
    const ratio = ready ? 1 : Math.max(0, 1 - lockerCd / C.PLAYER.lockerCooldown);
    drawShadow(ctx, locker.x + 3, locker.y + 20, 26, 9, 0.22);

    ctx.save();
    ctx.translate(locker.x, locker.y);
    if (ready) {
      const pulse = 1 + Math.sin(time * 5.2) * 0.1;
      ctx.strokeStyle = "rgba(29, 78, 216, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Jerry 藍黃金屬置物櫃
    ctx.fillStyle = ready ? "#1d4ed8" : "#64748b";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.8;
    roundRectPath(ctx, -20, -24, 40, 44, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ready ? "#fde047" : "#cbd5e1";
    ctx.fillRect(-13, -15, 26, 5);
    ctx.fillRect(-13, -6, 26, 5);
    ctx.fillStyle = "#fff";
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚾", 0, 9);

    if (!ready) {
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -34, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(0, -34, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
    }

    ctx.font = '800 11.5px "Noto Sans TC", sans-serif';
    ctx.fillStyle = ready ? "#1e3a8a" : "#475569";
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 3;
    ctx.strokeText(ready ? "Jerry 櫃子 +2⚾" : "補貨中…", 0, 32);
    ctx.fillText(ready ? "Jerry 櫃子 +2⚾" : "補貨中…", 0, 32);
    ctx.restore();
  }

  function drawProjectiles(ctx, projectiles, enemyProjectiles, time) {
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const cap = C.CAP_TYPES[pr.capType] || C.CAP_TYPES.straight;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.capType === "homerun") {
        ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-pr.vx * 0.04, -pr.vy * 0.04);
        ctx.stroke();
      } else if (pr.capType === "curve") {
        ctx.strokeStyle = "rgba(14, 165, 233, 0.45)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-pr.vx * 0.03, -pr.vy * 0.03);
        ctx.stroke();
      }
      ctx.rotate(time * 24);
      ctx.fillStyle = cap.fill;
      ctx.strokeStyle = cap.rim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = cap.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.65, 0.2, 1.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.65, 3.3, 4.9);
      ctx.stroke();
      ctx.restore();
    }

    if (enemyProjectiles) {
      for (let i = 0; i < enemyProjectiles.length; i++) {
        const ep = enemyProjectiles[i];
        ctx.save();
        ctx.translate(ep.x, ep.y);
        if (ep.owner === "xiaoqiu") {
          ctx.rotate(time * 24);
          ctx.fillStyle = ep.reflected ? "#fef08a" : "#fff7ed";
          ctx.strokeStyle = ep.reflected ? "#f59e0b" : "#ea580c";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ep.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, ep.radius * 0.62, 0.2, 1.8);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, ep.radius * 0.62, 3.3, 4.9);
          ctx.stroke();
        } else {
          ctx.rotate(ep.reflected ? time * 26 : -time * 12);
          ctx.fillStyle = ep.reflected ? "#fef08a" : "#ede9fe";
          ctx.strokeStyle = ep.reflected ? "#f59e0b" : "#9333ea";
          ctx.lineWidth = 3;
          roundRectPath(ctx, -11, -13, 22, 26, 4);
          ctx.fill();
          ctx.stroke();
          ctx.font = "13px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(ep.reflected ? "💥" : "🀄", 0, 1);
        }
        ctx.restore();
      }
    }
  }

  function drawBubble(ctx, x, y, text, borderColor = "#ec4899") {
    ctx.save();
    ctx.font = '700 13px "Noto Sans TC", sans-serif';
    const w = Math.max(60, ctx.measureText(text).width + 20);
    const h = 28;
    const bx = x - w / 2;
    const by = y - h;
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, bx, by, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 6, by + h - 1);
    ctx.lineTo(x, by + h + 7);
    ctx.lineTo(x + 6, by + h - 1);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, by + h / 2 + 0.5);
    ctx.restore();
  }

  // 阿正熊：戴圓框眼鏡、一頭捲髮的搖擺小熊（前搖冒汗、咬人吐舌、暈眩眼鏡歪掉轉星星、吃飽睡覺、閒晃冒洗衣泡泡）
  function drawBear(ctx, bear, time, bob) {
    const st = bear.bearState;
    const angry = st === "windup" || st === "lunge";
    const stunned = bear.stunTimer > 0;
    const zoom = bear.zoomTimer > 0;
    const sc = 1.12 + (st === "windup" ? Math.sin(time * 40) * 0.04 : 0);
    const wob = Math.sin(bear.walkPhase || 0) * (zoom ? 0.16 : 0.09);
    const lookX = Math.cos(bear.angle || 0) * 2.4;
    ctx.save();
    ctx.translate(bear.x, bear.y - bob);
    ctx.scale(sc, sc);
    ctx.rotate(wob);
    ctx.lineJoin = "round";

    // 耳朵（被捲髮蓋住一半）
    ctx.fillStyle = "#78350f";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 2.4;
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx * 15, -27, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fbbf8a";
      ctx.beginPath(); ctx.arc(sx * 15, -27, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#78350f";
    }

    // 身體＋肚肚（走路會晃）＋腳掌
    ctx.fillStyle = "#92400e";
    roundRectPath(ctx, -17, -4, 34, 27, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath(); ctx.ellipse(0, 11 + Math.sin(time * 6) * 0.8, 8.5, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#78350f";
    ctx.beginPath(); ctx.arc(-16, 14, 5.2, 0, Math.PI * 2); ctx.arc(16, 14, 5.2, 0, Math.PI * 2); ctx.fill();

    // 頭
    ctx.fillStyle = "#a16207";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -14, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 一頭捲髮（會彈跳的捲捲毛）
    ctx.fillStyle = "#3b2314";
    ctx.strokeStyle = "#1c0f07";
    ctx.lineWidth = 1.8;
    const curls = 9;
    for (let i = 0; i < curls; i++) {
      const a = Math.PI * (1.02 + (0.96 * i) / (curls - 1));
      const bounce = Math.sin(time * 6 + i * 1.3 + (bear.walkPhase || 0) * 0.3) * (zoom ? 2.2 : 1.1);
      const cx = Math.cos(a) * 17.5;
      const cy = -15 + Math.sin(a) * 18 + bounce;
      ctx.beginPath(); ctx.arc(cx, cy, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, -35 + Math.sin(time * 6) * 1.1, 8.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 捲毛螺旋紋
    ctx.strokeStyle = "#7c5a3a";
    ctx.lineWidth = 1.3;
    for (let i = 1; i < curls - 1; i += 2) {
      const a = Math.PI * (1.02 + (0.96 * i) / (curls - 1));
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 17.5, -15 + Math.sin(a) * 18, 2.6, 0.4, Math.PI * 1.6);
      ctx.stroke();
    }

    // 嘴巴區＋鼻子
    ctx.fillStyle = "#fde68a";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, -7, 9.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1c1917";
    ctx.beginPath(); ctx.ellipse(0, -10, 3.6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    // 腮紅
    ctx.fillStyle = "rgba(244, 114, 182, 0.5)";
    ctx.beginPath(); ctx.ellipse(-13, -9, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.ellipse(13, -9, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();

    // 圓框眼鏡（被打暈或撲咬時會歪掉）
    ctx.save();
    ctx.translate(0, -20);
    ctx.rotate(stunned ? -0.26 : st === "lunge" ? 0.16 : 0);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#1f2937";
    ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx * 8.2, 0, 6.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-1.8, -1); ctx.lineTo(1.8, -1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14.6, -1); ctx.lineTo(-18, -5); ctx.moveTo(14.6, -1); ctx.lineTo(18, -5); ctx.stroke();
    // 鏡片反光
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.6;
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx * 8.2, 0, 4.4, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    }
    // 眼睛
    ctx.fillStyle = "#1c1917";
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 2;
    if (stunned) {
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.arc(sx * 8.2, 0, 3.6, 0, Math.PI * 1.7); ctx.stroke();
        ctx.beginPath(); ctx.arc(sx * 8.2, 0, 1.6, 0, Math.PI * 1.7); ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(-8.2 + lookX * 0.6, 0.4, angry ? 2.9 : 2.3, 0, Math.PI * 2);
      ctx.arc(8.2 + lookX * 0.6, 0.4, angry ? 2.9 : 2.3, 0, Math.PI * 2);
      ctx.fill();
      if (angry) {
        ctx.strokeStyle = "#7f1d1d";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-15, -9); ctx.lineTo(-3, -5);
        ctx.moveTo(15, -9); ctx.lineTo(3, -5);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 張嘴：撲咬露牙、暈眩吐舌頭
    if (st === "lunge") {
      ctx.fillStyle = "#7f1d1d";
      ctx.beginPath(); ctx.ellipse(0, -3, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(-5, -6); ctx.lineTo(-3, -1); ctx.lineTo(-1, -6);
      ctx.moveTo(1, -6); ctx.lineTo(3, -1); ctx.lineTo(5, -6);
      ctx.fill();
      ctx.fillStyle = "#f472b6";
      ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    } else if (stunned) {
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-4, -3.5); ctx.lineTo(4, -3.5); ctx.stroke();
      ctx.fillStyle = "#f472b6";
      ctx.beginPath(); ctx.ellipse(3.5, -0.5, 3, 4.2, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, -6, 4, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    }

    // 狀態符號與搞笑特效
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (stunned) {
      for (let s = 0; s < 3; s++) {
        const a = time * 6 + s * ((Math.PI * 2) / 3);
        ctx.font = "14px sans-serif";
        ctx.fillText("⭐", Math.cos(a) * 22, -46 + Math.sin(a) * 6);
      }
    } else if (angry || st === "hunt") {
      ctx.fillStyle = "#ef4444";
      ctx.font = '900 22px "Outfit", sans-serif';
      ctx.fillText(angry ? "!!" : "!", 0, -52);
      if (st === "windup") {
        ctx.font = "13px sans-serif";
        ctx.fillText("💦", 20, -26);
      }
    } else if (bear.fullTimer > 0) {
      ctx.fillStyle = "#64748b";
      ctx.font = '800 13px "Outfit", sans-serif';
      ctx.fillText("z z", 16, -46 + Math.sin(time * 3) * 2);
    } else {
      // 閒晃時身邊冒洗衣泡泡
      const bp = (time * 0.9 + (bear.uid || 0) * 0.37) % 1;
      ctx.globalAlpha = 1 - bp;
      ctx.font = "13px sans-serif";
      ctx.fillText("🫧", 20 + Math.sin(time * 4) * 3, -30 - bp * 22);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 名牌
    ctx.save();
    ctx.translate(bear.x, bear.y - bob);
    ctx.font = '800 11.5px "Noto Sans TC", sans-serif';
    const label = "👓阿正熊";
    const nw = ctx.measureText(label).width + 13;
    ctx.fillStyle = "#92400e";
    roundRectPath(ctx, -nw / 2, 26, nw, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 35);
    ctx.restore();
  }

  function drawCharacter(ctx, actor, role, time) {
    const isPhantom = role === "xiaocen" && actor.isPhantom;
    if (role === "dong" && actor.invulnTimer > 0 && Math.floor(actor.invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    } else if (isPhantom) {
      ctx.globalAlpha = 0.78;
    }

    const bob = Math.abs(Math.sin(actor.walkPhase || 0)) * 4;
    const facingX = Math.cos(actor.angle || 0);

    if (role === "cl") {
      const isConfess = Boolean(actor.confessSpotlight);
      const aura = 1 + Math.sin(time * (isConfess ? 8 : 4.5)) * (isConfess ? 0.14 : 0.06);
      const rad = (isConfess ? C.CL.confessRadius + 24 : C.CL.auraRadius) * aura;
      const ag = ctx.createRadialGradient(actor.x, actor.y, 12, actor.x, actor.y, rad);
      ag.addColorStop(0, isConfess ? "rgba(236, 72, 153, 0.42)" : "rgba(236, 72, 153, 0.24)");
      ag.addColorStop(0.7, isConfess ? "rgba(251, 113, 133, 0.24)" : "rgba(244, 114, 182, 0.14)");
      ag.addColorStop(1, "rgba(244, 114, 182, 0)");
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(actor.x, actor.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isConfess ? "#db2777" : "rgba(236, 72, 153, 0.42)";
      ctx.lineWidth = isConfess ? 3.5 : 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(actor.x, actor.y, isConfess ? C.CL.confessRadius : C.CL.auraRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawShadow(ctx, actor.x, actor.y + 18, 18, 8, 0.22);

    if (role === "npc" && actor.isBear) {
      drawBear(ctx, actor, time, bob);
      ctx.globalAlpha = 1;
      if (actor.bubbleTimer > 0 && actor.bubble) {
        drawBubble(ctx, actor.x, actor.y - bob - 58, actor.bubble, "#92400e");
      }
      return;
    }

    ctx.save();
    ctx.translate(actor.x, actor.y - bob);

    if (role === "dong" && actor.shield) {
      ctx.strokeStyle = "#0ea5e9";
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 30 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    let bodyColor = "#1d4ed8";
    let accentColor = "#60a5fa";
    let hairColor = "#1e293b";
    let labelText = "董董";
    let pillCol = "#1d4ed8";

    if (role === "cl") {
      bodyColor = "#f472b6"; accentColor = "#fff1f2"; hairColor = "#3b2314";
      labelText = "CL"; pillCol = "#db2777";
    } else if (role === "xiaocen") {
      if (actor.variant === "yuxiang") {
        bodyColor = "#b91c1c"; accentColor = "#fde047"; hairColor = "#111827";
        labelText = "黃昱翔"; pillCol = "#991b1b";
      } else {
        bodyColor = isPhantom ? "#a855f7" : "#6d28d9"; accentColor = "#ef4444"; hairColor = "#18181b";
        labelText = isPhantom ? "紫微聖人" : "小岑"; pillCol = isPhantom ? "#9333ea" : "#6d28d9";
      }
    } else if (role === "npc") {
      const def = C.NPCS[actor.id];
      bodyColor = def.color; accentColor = def.accent; hairColor = def.hair;
      labelText = def.name; pillCol = def.color;
    }

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, -14, -2, 28, 22, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accentColor;
    if (role === "cl") {
      ctx.beginPath(); ctx.arc(0, 7, 5, 0, Math.PI * 2); ctx.fill();
    } else if (role === "xiaocen") {
      ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(0, 10); ctx.lineTo(8, -2); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(-10, -2, 20, 6);
    }

    const lookX = facingX * 3;
    const isHoodie = role === "npc" && actor.id === "xiaoqiu";
    const skinColor = isHoodie ? (C.NPCS.xiaoqiu.skin || "#b98258") : "#ffe5cf";

    if (role === "cl") {
      ctx.fillStyle = hairColor;
      ctx.beginPath(); ctx.ellipse(0, -10, 18, 20, 0, 0, Math.PI * 2); ctx.fill();
    } else if (isHoodie) {
      // 小邱連帽帽踢外罩
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, -13, 19.5, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 白色帽踢抽繩
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(-5, 11);
      ctx.moveTo(4, 0); ctx.lineTo(5, 11);
      ctx.stroke();
    }

    ctx.fillStyle = skinColor;
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(0, -13, 15.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (role === "dong") {
      ctx.fillStyle = hairColor;
      ctx.beginPath(); ctx.arc(0, -17, 15.5, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hairColor; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.quadraticCurveTo(6, -39, 10, -33); ctx.stroke();
    } else if (role === "cl") {
      ctx.fillStyle = hairColor;
      ctx.beginPath(); ctx.arc(0, -16, 15.5, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
      ctx.fillStyle = "#ec4899";
      ctx.beginPath(); ctx.arc(-11, -24, 4.5, 0, Math.PI * 2); ctx.arc(-6, -26, 3.8, 0, Math.PI * 2); ctx.fill();
    } else if (role === "xiaocen") {
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(-16, -15); ctx.lineTo(-12, -31); ctx.lineTo(-4, -24);
      ctx.lineTo(1, -34); ctx.lineTo(7, -24); ctx.lineTo(14, -30); ctx.lineTo(16, -15);
      ctx.closePath(); ctx.fill();
    } else if (isHoodie) {
      // 帽踢帽緣壓在額頭上方，露出一點微黑皮膚與俐落眉眼
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 16.5, Math.PI * 0.96, Math.PI * 2.04);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = hairColor;
      ctx.beginPath(); ctx.arc(0, -17, 15.4, Math.PI, Math.PI * 2); ctx.fill();
    }

    if (role === "xiaocen") {
      ctx.fillStyle = "#09090b";
      roundRectPath(ctx, lookX - 11, -17, 9, 6, 2); ctx.fill();
      roundRectPath(ctx, lookX + 2, -17, 9, 6, 2); ctx.fill();
      ctx.fillRect(lookX - 2, -15, 4, 2);
      ctx.strokeStyle = "#7f1d1d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(lookX, -9, 5, 0.1 * Math.PI, 0.78 * Math.PI); ctx.stroke();
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath(); ctx.arc(lookX - 5.2, -13, 2.2, 0, Math.PI * 2); ctx.arc(lookX + 5.2, -13, 2.2, 0, Math.PI * 2); ctx.fill();
      if (role === "dong") {
        ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 1.6;
        ctx.strokeRect(lookX - 9.5, -17, 7.5, 7.5);
        ctx.strokeRect(lookX + 2, -17, 7.5, 7.5);
        ctx.beginPath(); ctx.moveTo(lookX - 2, -13.5); ctx.lineTo(lookX + 2, -13.5); ctx.stroke();
      }
      if (role === "cl") {
        ctx.fillStyle = "rgba(244, 114, 182, 0.55)";
        ctx.beginPath(); ctx.ellipse(lookX - 8.5, -9, 3.2, 1.9, 0, 0, Math.PI * 2);
        ctx.ellipse(lookX + 8.5, -9, 3.2, 1.9, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = role === "cl" ? "#be185d" : "#7c2d12"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(lookX, -9.5, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }

    if (role === "dong" && actor.swingTimer > 0) {
      ctx.save();
      ctx.rotate(actor.angle || 0);
      ctx.strokeStyle = "rgba(250, 204, 21, 0.9)";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(10, 0, 52, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(10, 0, 44, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
    }

    if (role === "dong" && actor.holdingGift) {
      const gift = C.ITEMS[actor.holdingGift];
      ctx.font = '18px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(gift.icon, 21, -2 + Math.sin(time * 7) * 2);
    }

    // NPC 小道具圖示提示
    if (role === "npc") {
      const iconMap = { yuan: "🍗", zixiang: "🀄", haoyu: "⚡", luoyi: "📹", xiaoqiu: "⚾" };
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(iconMap[actor.id] || "", 19, -8);
    }

    // CL 心願禮物氣泡（放大＋粉紅光環，讓玩家一眼看出必須拿這份道具才加分！）
    if (role === "cl" && actor.wishGift && !actor.confessSpotlight) {
      const wg = C.ITEMS[actor.wishGift];
      if (wg) {
        const wy = -28 + Math.sin(time * 5.2) * 3;
        const pulse = 1 + Math.sin(time * 6) * 0.14;
        ctx.strokeStyle = "rgba(236, 72, 153, 0.55)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(27, wy, 17 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.97)";
        ctx.strokeStyle = "#db2777";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(27, wy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "16px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(wg.icon, 27, wy + 1);
      }
    }

    if (role === "xiaocen" && actor.state === "stun") {
      for (let s = 0; s < 3; s++) {
        const a = time * 6 + s * ((Math.PI * 2) / 3);
        ctx.font = "14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("⭐", Math.cos(a) * 18, -38 + Math.sin(a) * 6);
      }
    } else if (role === "xiaocen" && actor.state === "suspicious") {
      ctx.fillStyle = "#f59e0b";
      ctx.font = '900 22px "Outfit", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("?", 0, -40);
    } else if (role === "xiaocen" && (actor.state === "chase" || actor.state === "lunge_prep")) {
      ctx.fillStyle = "#ef4444";
      ctx.font = '900 22px "Outfit", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("!", 0, -40);
    }

    ctx.font = '800 11.5px "Noto Sans TC", sans-serif';
    const nw = ctx.measureText(labelText).width + 13;
    ctx.fillStyle = pillCol;
    roundRectPath(ctx, -nw / 2, 22, nw, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, 0, 31);

    ctx.restore();
    ctx.globalAlpha = 1;

    if (actor.bubbleTimer > 0 && actor.bubble) {
      drawBubble(ctx, actor.x, actor.y - bob - 46, actor.bubble, pillCol);
    }
  }

  function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === "heart") {
        ctx.font = `${Math.round(p.size)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("❤", p.x, p.y);
      } else if (p.kind === "star") {
        ctx.font = `${Math.round(p.size)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✦", p.x, p.y);
      } else if (p.kind === "petal") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "ribbon") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.24, p.size * 2, p.size * 0.48);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFloatingTexts(ctx, floats) {
    for (let i = 0; i < floats.length; i++) {
      const f = floats[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = '900 18px "Noto Sans TC", sans-serif';
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(255,255,255,0.96)";
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function drawCLPointer(ctx, vw, vh, cam, cl, holdingGift, hudTop = 0, hudBottom = 0) {
    const sx = (cl.x - cam.x) * cam.scale + vw / 2;
    const sy = (cl.y - cam.y) * cam.scale + vh / 2;
    const pad = 48;
    const topLim = Math.max(pad + 58, hudTop + 28);
    const botLim = vh - Math.max(pad, hudBottom + 26);
    if (sx > pad && sx < vw - pad && sy > topLim - 23 && sy < botLim) return;

    const ang = Math.atan2(sy - vh / 2, sx - vw / 2);
    const ex = Math.max(pad, Math.min(vw - pad, vw / 2 + Math.cos(ang) * (vw * 0.43)));
    const ey = Math.max(topLim, Math.min(botLim, vh / 2 + Math.sin(ang) * (vh * 0.39)));

    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = holdingGift ? "#e11d48" : "#ec4899";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(18, -7);
    ctx.lineTo(18, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.font = '800 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CL", 0, 1);
    ctx.restore();
  }

  function drawEdgePointers(ctx, vw, vh, cam, state) {
    const { xiaocens, dong, stage, lockerCd } = state;
    const pad = 34;
    const topLim = Math.max(82, (state.hudTop || 0) + 22);
    const botLim = vh - Math.max(38, (state.hudBottom || 0) + 22);

    // 離屏小岑警戒標記（手機直向特別有用！）
    for (let i = 0; i < xiaocens.length; i++) {
      const xc = xiaocens[i];
      const sx = (xc.x - cam.x) * cam.scale + vw / 2;
      const sy = (xc.y - cam.y) * cam.scale + vh / 2;
      if (sx > pad && sx < vw - pad && sy > pad + 44 && sy < vh - pad) continue;
      if (Math.hypot(xc.x - dong.x, xc.y - dong.y) > 950) continue;
      const ang = Math.atan2(sy - vh / 2, sx - vw / 2);
      const ex = Math.max(26, Math.min(vw - 26, vw / 2 + Math.cos(ang) * (vw * 0.45)));
      const ey = Math.max(topLim, Math.min(botLim, vh / 2 + Math.sin(ang) * (vh * 0.40)));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = xc.variant === "yuxiang" ? "#dc2626" : xc.isPhantom ? "#c084fc" : "#7c3aed";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-9, -8);
      ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 離屏心願道具方向提示（手機玩家不用亂找！）
    if (state.cl && state.cl.wishGift && dong.holdingGift !== state.cl.wishGift && !state.confessPhase) {
      const wishItem = state.items.find((it) => it.type === state.cl.wishGift);
      if (wishItem) {
        const wx = (wishItem.x - cam.x) * cam.scale + vw / 2;
        const wy = (wishItem.y - cam.y) * cam.scale + vh / 2;
        if (!(wx > pad && wx < vw - pad && wy > pad + 44 && wy < vh - pad)) {
          const ang = Math.atan2(wy - vh / 2, wx - vw / 2);
          const ex = Math.max(32, Math.min(vw - 32, vw / 2 + Math.cos(ang) * (vw * 0.42)));
          const ey = Math.max(topLim + 24, Math.min(botLim - 40, vh / 2 + Math.sin(ang) * (vh * 0.36)));
          ctx.save();
          ctx.translate(ex, ey);
          ctx.fillStyle = "#fff1f2";
          ctx.strokeStyle = "#ec4899";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "15px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(C.ITEMS[wishItem.type].icon, 0, 1);
          ctx.restore();
        }
      }
    }

    // 瓶蓋歸零時提示 Jerry 櫃子方向
    if (dong.caps <= 0 && stage.locker && lockerCd <= 0) {
      const lx = (stage.locker.x - cam.x) * cam.scale + vw / 2;
      const ly = (stage.locker.y - cam.y) * cam.scale + vh / 2;
      if (!(lx > pad && lx < vw - pad && ly > pad + 44 && ly < vh - pad)) {
        const ang = Math.atan2(ly - vh / 2, lx - vw / 2);
        const ex = Math.max(36, Math.min(vw - 36, vw / 2 + Math.cos(ang) * (vw * 0.41)));
        const ey = Math.max(topLim + 10, Math.min(botLim - 10, vh / 2 + Math.sin(ang) * (vh * 0.37)));
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = "#1d4ed8";
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⚾", 0, 1);
        ctx.restore();
      }
    }
  }

  function drawMinimap(ctx, vw, vh, state) {
    const isNarrow = vw < 580;
    const worldW = state.worldW;
    const worldH = state.worldH;
    const mw = isNarrow ? 104 : vw < 820 ? 132 : 186;
    const mh = Math.round(mw * (worldH / worldW));
    const mx = vw - mw - (isNarrow ? 10 : 16);
    const my = state.isMobile || isNarrow
      ? (state.hudTop ? state.hudTop + 8 : (isNarrow ? 114 : 96))
      : vh - mh - 18;
    const sx = mw / worldW;
    const sy = mh / worldH;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.74)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    roundRectPath(ctx, mx + 2, my + 2, mw - 4, mh - 4, 12);
    ctx.clip();

    for (const ob of state.stage.obstacles) {
      ctx.fillStyle = ob.type === "lake" ? "rgba(56, 189, 248, 0.65)" : "rgba(226, 232, 240, 0.35)";
      ctx.fillRect(mx + ob.x * sx, my + ob.y * sy, Math.max(2, ob.w * sx), Math.max(2, ob.h * sy));
    }
    if (state.stage.locker) {
      ctx.fillStyle = state.lockerCd <= 0 ? "#60a5fa" : "#64748b";
      ctx.fillRect(mx + state.stage.locker.x * sx - 3, my + state.stage.locker.y * sy - 3, 6, 6);
    }
    for (const item of state.items) {
      const isWish = state.cl.wishGift && item.type === state.cl.wishGift;
      const isGift = C.ITEMS[item.type] && C.ITEMS[item.type].isGift;
      ctx.fillStyle = isWish ? "#fde047" : isGift ? "#fbbf24" : "rgba(255,255,255,0.48)";
      ctx.beginPath();
      ctx.arc(mx + item.x * sx, my + item.y * sy, isWish ? 4.0 : isGift ? 2.6 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const dc of state.decoys) {
      if (!dc.active) continue;
      ctx.fillStyle = "#14b8a6";
      ctx.fillRect(mx + dc.x * sx - 2, my + dc.y * sy - 2, 4, 4);
    }
    for (const npc of state.npcs) {
      ctx.fillStyle = npc.id === "yuxiang" ? "#f87171" : npc.isBear ? "#f97316" : "#a3e635";
      ctx.beginPath();
      ctx.arc(mx + npc.x * sx, my + npc.y * sy, npc.isBear ? 4.4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const xc of state.xiaocens) {
      ctx.fillStyle = xc.variant === "yuxiang" ? "#ef4444" : xc.isPhantom ? "#c084fc" : "#a855f7";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(mx + xc.x * sx, my + xc.y * sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#f472b6";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx + state.cl.x * sx, my + state.cl.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(mx + state.dong.x * sx, my + state.dong.y * sy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  // ---------- 靜態地板快取：草坪、步道、建築、車棚、長椅只畫一次，大幅減輕手機 GPU 負擔 ----------
  const STATIC_OBSTACLES = { building: true, bikerack: true, bench: true };
  const CACHE_PAD = 40;
  let groundCache = null;
  if (typeof document !== "undefined" && document.fonts) {
    // 網頁字型載入完成後重建，避免快取到備用字型
    if (document.fonts.ready) document.fonts.ready.then(() => { groundCache = null; });
    if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => { groundCache = null; });
  }

  function getGroundCache(stage, worldW, worldH, wantScale, isMobile) {
    const pxBudget = isMobile ? 4.2e6 : 8.5e6;
    const fullW = worldW + CACHE_PAD * 2;
    const fullH = worldH + CACHE_PAD * 2;
    const maxQ = Math.min(2, Math.sqrt(pxBudget / (fullW * fullH)));
    let q = Math.ceil(Math.max(0.5, wantScale) * 4) / 4;
    q = Math.max(0.5, Math.min(q, Math.floor(maxQ * 4) / 4 || 0.5));
    const key = `${stage.id}|${stage.theme}|${worldW}x${worldH}|${q}`;
    if (groundCache && groundCache.key === key) return groundCache;
    try {
      const cv = document.createElement("canvas");
      cv.width = Math.ceil(fullW * q);
      cv.height = Math.ceil(fullH * q);
      const g = cv.getContext("2d");
      if (!g) return null;
      g.scale(q, q);
      g.translate(CACHE_PAD, CACHE_PAD);
      drawGround(g, stage, 0, worldW, worldH);
      for (let i = 0; i < stage.obstacles.length; i++) {
        const ob = stage.obstacles[i];
        if (STATIC_OBSTACLES[ob.type]) drawObstacle(g, ob, stage, 0);
      }
      groundCache = { key, canvas: cv, q };
      return groundCache;
    } catch (_) {
      groundCache = null;
      return null;
    }
  }

  function drawGroundLayer(ctx, state, vw, vh, dpr) {
    const { stage, cam, worldW, worldH, time } = state;
    const want = (state.camTarget || cam.scale) * dpr;
    const cache = getGroundCache(stage, worldW, worldH, want, state.isMobile);
    if (!cache) {
      drawGround(ctx, stage, time, worldW, worldH);
      return false;
    }
    const halfW = vw / 2 / cam.scale + 30;
    const halfH = vh / 2 / cam.scale + 30;
    const x0 = Math.max(-CACHE_PAD, cam.x - halfW);
    const y0 = Math.max(-CACHE_PAD, cam.y - halfH);
    const x1 = Math.min(worldW + CACHE_PAD, cam.x + halfW);
    const y1 = Math.min(worldH + CACHE_PAD, cam.y + halfH);
    if (x1 <= x0 || y1 <= y0) return true;
    const q = cache.q;
    ctx.drawImage(
      cache.canvas,
      (x0 + CACHE_PAD) * q, (y0 + CACHE_PAD) * q, (x1 - x0) * q, (y1 - y0) * q,
      x0, y0, x1 - x0, y1 - y0,
    );
    return true;
  }

  function render(ctx, vw, vh, state) {
    const {
      stage, cam, time, dong, cl, xiaocens, npcs, items, decoys,
      projectiles, enemyProjectiles, particles, floats, worldW, worldH,
      lockerCd, combo, confessPhase, mahjongEvent,
    } = state;
    cl.confessSpotlight = Boolean(confessPhase);
    const baseT = ctx.getTransform ? ctx.getTransform() : null;
    const dpr = baseT ? baseT.a || 1 : 1;
    const hudTop = state.hudTop || 0;
    const hudBottom = state.hudBottom || 0;

    ctx.save();
    ctx.clearRect(0, 0, vw, vh);

    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;
    ctx.translate(vw / 2 + shakeX, vh / 2 + shakeY);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);

    const cachedGround = drawGroundLayer(ctx, state, vw, vh, dpr);
    drawMahjongTable(ctx, mahjongEvent, time);
    drawLocker(ctx, stage.locker, lockerCd || 0, time);
    for (let i = 0; i < stage.obstacles.length; i++) {
      const ob = stage.obstacles[i];
      if (cachedGround && STATIC_OBSTACLES[ob.type]) continue;
      drawObstacle(ctx, ob, stage, time);
    }
    for (let i = 0; i < xiaocens.length; i++) {
      drawSightCone(ctx, xiaocens[i], state.sightBonus || 0);
    }
    for (let i = 0; i < decoys.length; i++) {
      if (decoys[i].active) drawDecoy(ctx, decoys[i], time);
    }
    for (let i = 0; i < items.length; i++) {
      drawItem(ctx, items[i], time, cl.wishGift);
    }

    const actors = [
      { ent: cl, role: "cl" },
      { ent: dong, role: "dong" },
      ...xiaocens.map((xc) => ({ ent: xc, role: "xiaocen" })),
      ...npcs.map((n) => ({ ent: n, role: "npc" })),
    ].sort((a, b) => a.ent.y - b.ent.y);
    for (const a of actors) {
      drawCharacter(ctx, a.ent, a.role, time);
    }

    drawProjectiles(ctx, projectiles, enemyProjectiles, time);
    drawParticles(ctx, particles);
    drawFloatingTexts(ctx, floats);

    ctx.restore();

    if (stage.theme === "sunset") {
      const tint = ctx.createLinearGradient(0, 0, 0, vh);
      tint.addColorStop(0, "rgba(251, 146, 60, 0.14)");
      tint.addColorStop(1, "rgba(192, 132, 252, 0.10)");
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, vw, vh);
    } else if (stage.theme === "golden") {
      ctx.fillStyle = "rgba(251, 191, 36, 0.06)";
      ctx.fillRect(0, 0, vw, vh);
    }

    // 連擊 FEVER 黃色彩帶光暈
    if (state.mode === "playing" && (combo || 0) >= 5) {
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + Math.sin(time * 8) * 0.14})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, vw - 10, vh - 10);
      ctx.restore();
    }

    // 告白最終階段提示橫幅（手機改放在觸控鈕上方，不擋雷達與 HUD）
    if (state.mode === "playing" && confessPhase) {
      ctx.save();
      const bw = Math.min(vw - 24, 390);
      const by = state.isMobile && hudBottom > 0 ? vh - hudBottom - 58 : Math.max(108, hudTop + 10);
      const pulse = 0.88 + Math.sin(time * 7) * 0.12;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(190, 24, 93, 0.92)";
      roundRectPath(ctx, vw / 2 - bw / 2, by, bw, 46, 23);
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = `900 ${vw < 500 ? 15 : 18}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("💖 心動滿點！快衝去跟 CL 當面告白！", vw / 2, by + 23);
      ctx.restore();
    }

    // 無限模式 Wave 橫幅動畫
    if (state.waveBannerTimer > 0 && state.waveBannerText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.waveBannerTimer);
      const bw = Math.min(vw - 28, 430);
      const wy = state.isMobile ? Math.max(hudTop + 112, vh * 0.3) : vh * 0.24;
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      roundRectPath(ctx, vw / 2 - bw / 2, wy - 28, bw, 56, 20);
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.font = `900 ${vw < 500 ? 16 : 21}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.waveBannerText, vw / 2, wy);
      ctx.restore();
    }

    if (state.mode === "playing") {
      drawCLPointer(ctx, vw, vh, cam, cl, Boolean(dong.holdingGift), hudTop, hudBottom);
      drawEdgePointers(ctx, vw, vh, cam, state);
      drawMinimap(ctx, vw, vh, state);
    }
  }

  return { render };
})();
