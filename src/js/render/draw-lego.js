export function drawLegoBrick(ctx, x, y, w, h, legoColor, style, cellsW = 1, cellsH = 1) {
    const { r, g, b } = legoColor;
    const rgbStr = `rgb(${r}, ${g}, ${b})`;

    ctx.fillStyle = rgbStr;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = "rgba(0, 0, 0, 0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
    ctx.fillRect(x, y, w, Math.max(1, h * 0.05));
    ctx.fillRect(x, y, Math.max(1, w * 0.05), h);

    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.fillRect(x, y + h - Math.max(1, h * 0.05), w, Math.max(1, h * 0.05));
    ctx.fillRect(x + w - Math.max(1, w * 0.05), y, Math.max(1, w * 0.05), h);

    if (style === "flat") {
        return;
    }

    const stepW = w / cellsW;
    const stepH = h / cellsH;

    for (let col = 0; col < cellsW; col += 1) {
        for (let row = 0; row < cellsH; row += 1) {
            drawIndividualStud(ctx, x + col * stepW, y + row * stepH, stepW, stepH, r, g, b, rgbStr, style);
        }
    }
}

export function drawIndividualStud(ctx, x, y, w, h, r, g, b, rgbStr, style) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const size = Math.min(w, h);
    const radius = size * 0.35;
    const shadowOffset = size * 0.06;

    ctx.beginPath();
    ctx.arc(cx + shadowOffset, cy + shadowOffset, radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fill();

    if (style === "classic") {
        const cylDepth = size * 0.08;
        ctx.beginPath();
        ctx.arc(cx, cy + cylDepth, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${Math.max(0, r - 45)}, ${Math.max(0, g - 45)}, ${Math.max(0, b - 45)})`;
        ctx.fill();

        const topGrad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, radius * 0.1, cx, cy, radius);
        topGrad.addColorStop(0, `rgb(${Math.min(255, r + 55)}, ${Math.min(255, g + 55)}, ${Math.min(255, b + 55)})`);
        topGrad.addColorStop(0.5, rgbStr);
        topGrad.addColorStop(1, `rgb(${Math.max(0, r - 30)}, ${Math.max(0, g - 30)}, ${Math.max(0, b - 30)})`);

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = topGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)}, 0.45)`;
        ctx.lineWidth = size * 0.04;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx + size * 0.02, cy + size * 0.02, radius * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${Math.max(0, r - 50)}, ${Math.max(0, g - 50)}, ${Math.max(0, b - 50)}, 0.45)`;
        ctx.lineWidth = size * 0.04;
        ctx.stroke();
        return;
    }

    if (style === "shiny") {
        const cylDepth = size * 0.08;
        ctx.beginPath();
        ctx.arc(cx, cy + cylDepth, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${Math.max(0, r - 60)}, ${Math.max(0, g - 60)}, ${Math.max(0, b - 60)})`;
        ctx.fill();

        const topGrad = ctx.createRadialGradient(cx - radius * 0.4, cy - radius * 0.4, radius * 0.05, cx, cy, radius);
        topGrad.addColorStop(0, `rgb(${Math.min(255, r + 85)}, ${Math.min(255, g + 85)}, ${Math.min(255, b + 85)})`);
        topGrad.addColorStop(0.3, rgbStr);
        topGrad.addColorStop(1, `rgb(${Math.max(0, r - 40)}, ${Math.max(0, g - 40)}, ${Math.max(0, b - 40)})`);

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = topGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(cx - radius * 0.4, cy - radius * 0.4, radius * 0.3, radius * 0.15, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx + radius * 0.45, cy + radius * 0.45, radius * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        ctx.fill();
        return;
    }

    if (style === "technic") {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${Math.max(0, r - 45)}, ${Math.max(0, g - 45)}, ${Math.max(0, b - 45)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.48, 0, Math.PI * 2);
        ctx.fillStyle = "#111";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.48, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${Math.min(255, r + 50)}, ${Math.min(255, g + 50)}, ${Math.min(255, b + 50)}, 0.4)`;
        ctx.lineWidth = size * 0.03;
        ctx.stroke();
    }
}
