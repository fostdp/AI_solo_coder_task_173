const canvas = document.getElementById('simulationCanvas');
const ctx = canvas.getContext('2d');
const historyCanvas = document.getElementById('historyChart');
const historyCtx = historyCanvas.getContext('2d');

const codGaugeCanvas = document.getElementById('codGauge');
const codGaugeCtx = codGaugeCanvas.getContext('2d');
const nh3GaugeCanvas = document.getElementById('nh3Gauge');
const nh3GaugeCtx = nh3GaugeCanvas.getContext('2d');
const doGaugeCanvas = document.getElementById('doGauge');
const doGaugeCtx = doGaugeCanvas.getContext('2d');
const sviGaugeCanvas = document.getElementById('sviGauge');
const sviGaugeCtx = sviGaugeCanvas.getContext('2d');

const trendCanvas = document.getElementById('trendChart');
const trendCtx = trendCanvas.getContext('2d');

let currentTrendMetric = 'cod_removal';
let serverHistory = [];

const model = new ActivatedSludgeModel({
    temperature: 20,
    enableTemperature: true
});

let state = {
    running: false,
    time: 0,
    refluxRatio: 0.5,
    aerationRate: 2.0,
    influentCod: 300,
    influentNh3: 30,
    temperature: 20,
    S_S: 200,
    X_H: 2000,
    X_A: 100,
    X_F: 50,
    X_I: 0,
    S_NH: 25,
    S_NO: 5,
    S_O: 2.0,
    MLSS: 3000,
    SRT: 10,
    SVI: 100,
    settlingEfficiency: 0.85,
    codRemoval: 0,
    nh3Removal: 0,
    effluentCod: 0,
    effluentNh3: 0,
    history: [],
    bubbles: [],
    microbes: [],
    substrates: [],
    waterParticles: []
};

const AERATION_TANK = { x: 50, y: 80, width: 500, height: 300 };
const SETTLER = { x: 600, y: 100, width: 250, height: 280 };

function initParticles() {
    state.bubbles = [];
    state.microbes = [];
    state.substrates = [];
    state.waterParticles = [];

    for (let i = 0; i < 50; i++) {
        let type = 'H';
        const rand = Math.random();
        if (rand > 0.9) type = 'A';
        else if (rand > 0.8) type = 'F';
        state.microbes.push({
            x: AERATION_TANK.x + Math.random() * AERATION_TANK.width,
            y: AERATION_TANK.y + Math.random() * AERATION_TANK.height,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            size: type === 'F' ? 2 + Math.random() * 2 : 3 + Math.random() * 3,
            type: type
        });
    }

    for (let i = 0; i < 30; i++) {
        state.substrates.push({
            x: AERATION_TANK.x + Math.random() * AERATION_TANK.width,
            y: AERATION_TANK.y + Math.random() * AERATION_TANK.height,
            size: 2 + Math.random() * 2
        });
    }

    for (let i = 0; i < 20; i++) {
        state.waterParticles.push({
            x: 0,
            y: AERATION_TANK.y + 50 + Math.random() * 100,
            speed: 0.5 + Math.random() * 0.5
        });
    }
}

function calculateModel(dt) {
    const modelState = {
        ...state,
        temperature: state.temperature
    };

    const result = model.step(modelState, dt);

    state.S_S = result.S_S;
    state.X_H = result.X_H;
    state.X_A = result.X_A;
    state.X_F = result.X_F;
    state.X_I = result.X_I || state.X_I;
    state.S_NH = result.S_NH;
    state.S_NO = result.S_NO;
    state.S_O = result.S_O;
    state.MLSS = result.MLSS;
    state.SRT = result.SRT;
    state.SVI = result.SVI;
    state.settlingEfficiency = result.settlingEfficiency;
    state.codRemoval = result.codRemoval;
    state.nh3Removal = result.nh3Removal;
    state.effluentCod = result.effluentCod;
    state.effluentNh3 = result.effluentNh3;
}

function updateDisplay() {
    document.getElementById('effluentCod').textContent = state.effluentCod?.toFixed(1) || '0';
    document.getElementById('codRemoval').textContent = state.codRemoval?.toFixed(1) || '0';
    document.getElementById('effluentNh3').textContent = state.effluentNh3?.toFixed(1) || '0';
    document.getElementById('nh3Removal').textContent = state.nh3Removal?.toFixed(1) || '0';
    document.getElementById('mlss').textContent = state.MLSS?.toFixed(0) || '0';
    document.getElementById('do').textContent = state.S_O?.toFixed(2) || '0';
    
    document.getElementById('srt').textContent = state.SRT?.toFixed(1) || '0';
    document.getElementById('svi').textContent = state.SVI?.toFixed(0) || '0';
    document.getElementById('xH').textContent = state.X_H?.toFixed(0) || '0';
    document.getElementById('xA').textContent = state.X_A?.toFixed(0) || '0';
    document.getElementById('xF').textContent = state.X_F?.toFixed(0) || '0';
    
    const fmRatio = (state.influentCod * 100 / 24) / (state.MLSS * 1000 / 1000) || 0;
    document.getElementById('fmRatio').textContent = fmRatio.toFixed(2);
    
    document.getElementById('tempDisplay').textContent = state.temperature || '20';
    
    const diagnostics = model.getDiagnostics();
    document.getElementById('tempFactorH').textContent = diagnostics.tempCorrection_H.toFixed(2);
    document.getElementById('tempFactorA').textContent = diagnostics.tempCorrection_A.toFixed(2);

    updateGauges();
}

function drawGauge(ctx, canvas, value, max, label, unit, colorRanges) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2 + 10;
    const radius = 55;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, Math.PI * 0.8, Math.PI * 0.2);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineCap = 'round';
    ctx.stroke();
    
    const clampedValue = Math.min(Math.max(value, 0), max);
    const percentage = clampedValue / max;
    const endAngle = Math.PI * 0.8 + percentage * (Math.PI * 1.4);
    
    let color = '#4CAF50';
    for (const range of colorRanges) {
        if (value >= range.min && value <= range.max) {
            color = range.color;
            break;
        }
    }
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, Math.PI * 0.8, endAngle);
    ctx.lineWidth = 12;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.stroke();
    
    ctx.beginPath();
    const needleAngle = Math.PI * 0.8 + percentage * (Math.PI * 1.4);
    const needleLength = radius - 10;
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(
        centerX + Math.cos(needleAngle) * needleLength,
        centerY + Math.sin(needleAngle) * needleLength
    );
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#333';
    ctx.stroke();
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#333';
    ctx.fill();
    
    ctx.fillStyle = '#333';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(value.toFixed(0), centerX, centerY - 15);
    
    ctx.font = '12px Arial';
    ctx.fillStyle = '#666';
    ctx.fillText(unit, centerX, centerY + 5);
    
    ctx.font = '11px Arial';
    ctx.fillStyle = '#888';
    ctx.fillText(label, centerX, centerY + radius + 15);
}

function updateGauges() {
    drawGauge(codGaugeCtx, codGaugeCanvas, state.codRemoval || 0, 100, 'COD去除率', '%', [
        { min: 0, max: 70, color: '#f44336' },
        { min: 70, max: 90, color: '#FF9800' },
        { min: 90, max: 100, color: '#4CAF50' }
    ]);
    
    drawGauge(nh3GaugeCtx, nh3GaugeCanvas, state.nh3Removal || 0, 100, '氨氮去除率', '%', [
        { min: 0, max: 60, color: '#f44336' },
        { min: 60, max: 85, color: '#FF9800' },
        { min: 85, max: 100, color: '#4CAF50' }
    ]);
    
    drawGauge(doGaugeCtx, doGaugeCanvas, state.S_O || 0, 8, '溶解氧', 'mg/L', [
        { min: 0, max: 1, color: '#f44336' },
        { min: 1, max: 2, color: '#FF9800' },
        { min: 2, max: 8, color: '#4CAF50' }
    ]);
    
    drawGauge(sviGaugeCtx, sviGaugeCanvas, state.SVI || 0, 300, 'SVI', 'mL/g', [
        { min: 0, max: 150, color: '#4CAF50' },
        { min: 150, max: 200, color: '#FF9800' },
        { min: 200, max: 300, color: '#f44336' }
    ]);
}

function drawTrendChart() {
    trendCtx.clearRect(0, 0, trendCanvas.width, trendCanvas.height);
    
    if (serverHistory.length < 2) {
        trendCtx.fillStyle = '#999';
        trendCtx.font = '14px Arial';
        trendCtx.textAlign = 'center';
        trendCtx.fillText('保存快照后显示趋势图', trendCanvas.width / 2, trendCanvas.height / 2);
        return;
    }
    
    const padding = { top: 30, right: 30, bottom: 40, left: 60 };
    const chartWidth = trendCanvas.width - padding.left - padding.right;
    const chartHeight = trendCanvas.height - padding.top - padding.bottom;
    
    trendCtx.strokeStyle = '#e0e0e0';
    trendCtx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = padding.top + (chartHeight / 4) * i;
        trendCtx.beginPath();
        trendCtx.moveTo(padding.left, y);
        trendCtx.lineTo(trendCanvas.width - padding.right, y);
        trendCtx.stroke();
    }
    
    const data = serverHistory.slice(-20);
    const values = data.map(d => d[currentTrendMetric] || 0);
    const maxVal = Math.max(...values, 1);
    const minVal = Math.min(...values, 0);
    
    const valueRange = maxVal - minVal || 1;
    
    trendCtx.strokeStyle = '#2196F3';
    trendCtx.lineWidth = 2;
    trendCtx.beginPath();
    data.forEach((d, i) => {
        const x = padding.left + (i / (data.length - 1)) * chartWidth;
        const val = d[currentTrendMetric] || 0;
        const y = padding.top + chartHeight - ((val - minVal) / valueRange) * chartHeight;
        if (i === 0) trendCtx.moveTo(x, y);
        else trendCtx.lineTo(x, y);
    });
    trendCtx.stroke();
    
    trendCtx.fillStyle = 'rgba(33, 150, 243, 0.1)';
    trendCtx.beginPath();
    data.forEach((d, i) => {
        const x = padding.left + (i / (data.length - 1)) * chartWidth;
        const val = d[currentTrendMetric] || 0;
        const y = padding.top + chartHeight - ((val - minVal) / valueRange) * chartHeight;
        if (i === 0) trendCtx.moveTo(x, y);
        else trendCtx.lineTo(x, y);
    });
    trendCtx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
    trendCtx.lineTo(padding.left, padding.top + chartHeight);
    trendCtx.closePath();
    trendCtx.fill();
    
    trendCtx.fillStyle = '#666';
    trendCtx.font = '11px Arial';
    trendCtx.textAlign = 'left';
    trendCtx.fillText(maxVal.toFixed(1), 5, padding.top);
    trendCtx.fillText(minVal.toFixed(1), 5, padding.top + chartHeight);
    
    const labels = ['COD去除率(%)', '氨氮去除率(%)', 'MLSS(mg/L)', 'SVI(mL/g)', 'DO(mg/L)'];
    const metricLabels = ['cod_removal', 'nh3_removal', 'mlss', 'svi', 'do_concentration'];
    const labelIndex = metricLabels.indexOf(currentTrendMetric);
    trendCtx.textAlign = 'center';
    trendCtx.fillStyle = '#333';
    trendCtx.font = 'bold 12px Arial';
    trendCtx.fillText(labels[labelIndex], trendCanvas.width / 2, trendCanvas.height - 10);
    
    updateTrendStats(values);
}

function updateTrendStats(values) {
    if (values.length === 0) return;
    
    const current = values[values.length - 1];
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    const max = Math.max(...values);
    const min = Math.min(...values);
    
    const units = {
        'cod_removal': '%',
        'nh3_removal': '%',
        'mlss': ' mg/L',
        'svi': ' mL/g',
        'do_concentration': ' mg/L'
    };
    
    const unit = units[currentTrendMetric] || '';
    
    document.getElementById('trendCurrent').textContent = current.toFixed(1) + unit;
    document.getElementById('trendAverage').textContent = average.toFixed(1) + unit;
    document.getElementById('trendMax').textContent = max.toFixed(1) + unit;
    document.getElementById('trendMin').textContent = min.toFixed(1) + unit;
    
    if (values.length >= 5) {
        const recent = values.slice(-3).reduce((a, b) => a + b, 0) / 3;
        const older = values.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
        const diff = recent - older;
        const trendEl = document.getElementById('trendDirection');
        
        if (Math.abs(diff) < 0.5) {
            trendEl.textContent = '→ 稳定';
            trendEl.className = 'stat-value';
        } else if (diff > 0) {
            trendEl.textContent = '↑ 上升';
            trendEl.className = 'stat-value trend-up';
        } else {
            trendEl.textContent = '↓ 下降';
            trendEl.className = 'stat-value trend-down';
        }
    }
}

function drawTank(x, y, width, height, label, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
    
    ctx.fillStyle = '#333';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + width / 2, y + 25);
}

function drawAerationTank() {
    const gradient = ctx.createLinearGradient(0, AERATION_TANK.y, 0, AERATION_TANK.y + AERATION_TANK.height);
    gradient.addColorStop(0, 'rgba(173, 216, 230, 0.8)');
    gradient.addColorStop(1, 'rgba(70, 130, 180, 0.6)');
    drawTank(AERATION_TANK.x, AERATION_TANK.y, AERATION_TANK.width, AERATION_TANK.height, '曝气池', gradient);

    for (let i = 0; i < 5; i++) {
        const x = AERATION_TANK.x + 50 + i * 100;
        ctx.fillStyle = '#666';
        ctx.fillRect(x - 5, AERATION_TANK.y + AERATION_TANK.height - 20, 10, 20);
    }
}

function drawSettler() {
    const gradient = ctx.createLinearGradient(0, SETTLER.y, 0, SETTLER.y + SETTLER.height);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.7, 'rgba(173, 216, 230, 0.7)');
    gradient.addColorStop(1, 'rgba(101, 67, 33, 0.8)');
    drawTank(SETTLER.x, SETTLER.y, SETTLER.width, SETTLER.height, '二沉池', gradient);

    ctx.beginPath();
    ctx.arc(SETTLER.x + SETTLER.width / 2, SETTLER.y + SETTLER.height / 2, 60, 0, Math.PI * 2);
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    const sludgeHeight = 40 + (1 - state.refluxRatio / 1.5) * 100;
    ctx.fillStyle = 'rgba(101, 67, 33, 0.6)';
    ctx.fillRect(SETTLER.x + 20, SETTLER.y + SETTLER.height - sludgeHeight, SETTLER.width - 40, sludgeHeight);
}

function drawPipes() {
    ctx.strokeStyle = '#2196F3';
    ctx.lineWidth = 8;

    ctx.beginPath();
    ctx.moveTo(0, AERATION_TANK.y + 150);
    ctx.lineTo(AERATION_TANK.x, AERATION_TANK.y + 150);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(AERATION_TANK.x + AERATION_TANK.width, AERATION_TANK.y + 150);
    ctx.lineTo(SETTLER.x, SETTLER.y + 150);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(SETTLER.x + SETTLER.width, SETTLER.y + 100);
    ctx.lineTo(900, SETTLER.y + 100);
    ctx.stroke();

    ctx.strokeStyle = '#8B4513';
    ctx.beginPath();
    ctx.moveTo(SETTLER.x + 30, SETTLER.y + SETTLER.height - 20);
    ctx.lineTo(SETTLER.x + 30, SETTLER.y + SETTLER.height + 30);
    ctx.lineTo(AERATION_TANK.x + 30, SETTLER.y + SETTLER.height + 30);
    ctx.lineTo(AERATION_TANK.x + 30, AERATION_TANK.y + AERATION_TANK.height);
    ctx.stroke();

    ctx.fillStyle = '#333';
    ctx.font = '12px Arial';
    ctx.fillText('进水', 20, AERATION_TANK.y + 130);
    ctx.fillText('出水', 870, SETTLER.y + 80);
    ctx.fillText('回流污泥', AERATION_TANK.x + 100, SETTLER.y + SETTLER.height + 50);
}

function drawBubbles() {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    state.bubbles.forEach(bubble => {
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawMicrobes() {
    state.microbes.forEach(m => {
        if (m.type === 'F') {
            ctx.fillStyle = '#9C27B0';
            ctx.fillRect(m.x - m.size * 2, m.y - 1, m.size * 4, 2);
        } else {
            ctx.fillStyle = m.type === 'H' ? '#4CAF50' : '#8BC34A';
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function drawSubstrates() {
    ctx.fillStyle = 'rgba(244, 67, 54, 0.7)';
    state.substrates.forEach(s => {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawWaterParticles() {
    ctx.fillStyle = 'rgba(33, 150, 243, 0.6)';
    state.waterParticles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
    });
}

function updateParticles() {
    if (Math.random() < state.aerationRate * 0.1) {
        state.bubbles.push({
            x: AERATION_TANK.x + 50 + Math.random() * (AERATION_TANK.width - 100),
            y: AERATION_TANK.y + AERATION_TANK.height,
            size: 2 + Math.random() * 4,
            speed: 1 + Math.random() * 2
        });
    }

    state.bubbles = state.bubbles.filter(b => {
        b.y -= b.speed;
        b.x += (Math.random() - 0.5) * 0.5;
        return b.y > AERATION_TANK.y;
    });

    state.microbes.forEach(m => {
        m.x += m.vx;
        m.y += m.vy;

        if (m.x < AERATION_TANK.x + 10 || m.x > AERATION_TANK.x + AERATION_TANK.width - 10) m.vx *= -1;
        if (m.y < AERATION_TANK.y + 30 || m.y > AERATION_TANK.y + AERATION_TANK.height - 10) m.vy *= -1;

        const activity = state.S_O > 0.5 ? 1 : 0.3;
        m.vx += (Math.random() - 0.5) * 0.1 * activity;
        m.vy += (Math.random() - 0.5) * 0.1 * activity;
        m.vx *= 0.98;
        m.vy *= 0.98;
    });

    state.substrates.forEach(s => {
        s.x += (Math.random() - 0.5) * 0.5;
        s.y += (Math.random() - 0.5) * 0.5;

        if (s.x < AERATION_TANK.x) s.x = AERATION_TANK.x;
        if (s.x > AERATION_TANK.x + AERATION_TANK.width) s.x = AERATION_TANK.x + AERATION_TANK.width;
        if (s.y < AERATION_TANK.y) s.y = AERATION_TANK.y;
        if (s.y > AERATION_TANK.y + AERATION_TANK.height) s.y = AERATION_TANK.y + AERATION_TANK.height;
    });

    const substrateFactor = state.S_S / 300;
    const targetCount = Math.max(5, Math.floor(substrateFactor * 30));
    while (state.substrates.length < targetCount) {
        state.substrates.push({
            x: AERATION_TANK.x + Math.random() * AERATION_TANK.width,
            y: AERATION_TANK.y + Math.random() * AERATION_TANK.height,
            size: 2 + Math.random() * 2
        });
    }
    while (state.substrates.length > targetCount) {
        state.substrates.pop();
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    drawPipes();
    drawAerationTank();
    drawSettler();
    drawWaterParticles();
    drawSubstrates();
    drawMicrobes();
    drawBubbles();
    drawInfoPanel();
}

function drawInfoPanel() {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(550, 390, 300, 95);
    ctx.strokeStyle = '#ccc';
    ctx.strokeRect(550, 390, 300, 95);

    ctx.fillStyle = '#333';
    ctx.font = '11px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`DO: ${state.S_O?.toFixed(2)} mg/L | MLSS: ${state.MLSS?.toFixed(0)} mg/L`, 560, 410);
    ctx.fillText(`COD去除率: ${state.codRemoval?.toFixed(1)}% | NH3去除率: ${state.nh3Removal?.toFixed(1)}%`, 560, 428);
    ctx.fillText(`SRT: ${state.SRT?.toFixed(1)}天 | SVI: ${state.SVI?.toFixed(0)} mL/g`, 560, 446);
    ctx.fillText(`X_F: ${state.X_F?.toFixed(0)} mg/L | X_H: ${state.X_H?.toFixed(0)} mg/L`, 560, 464);
    ctx.fillText(`温度: ${state.temperature}°C | 回流比: ${state.refluxRatio.toFixed(2)}`, 560, 482);
    
    const sviWarning = state.SVI > 150 ? ' ⚠污泥膨胀风险' : '';
    const doWarning = state.S_O < 0.5 ? ' ⚠低氧' : '';
    if (sviWarning || doWarning) {
        ctx.fillStyle = '#d32f2f';
        ctx.fillText(sviWarning + doWarning, 560, 478);
    }
}

function drawHistoryChart() {
    historyCtx.clearRect(0, 0, historyCanvas.width, historyCanvas.height);

    if (state.history.length < 2) return;

    const padding = 30;
    const chartWidth = historyCanvas.width - padding * 2;
    const chartHeight = historyCanvas.height - padding * 2;

    historyCtx.strokeStyle = '#e0e0e0';
    historyCtx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = padding + (chartHeight / 4) * i;
        historyCtx.beginPath();
        historyCtx.moveTo(padding, y);
        historyCtx.lineTo(historyCanvas.width - padding, y);
        historyCtx.stroke();
    }

    const maxPoints = Math.min(50, state.history.length);
    const startIdx = state.history.length - maxPoints;
    const data = state.history.slice(startIdx);

    historyCtx.strokeStyle = '#f44336';
    historyCtx.lineWidth = 2;
    historyCtx.beginPath();
    data.forEach((d, i) => {
        const x = padding + (i / (data.length - 1)) * chartWidth;
        const y = padding + chartHeight - (d.codRemoval / 100) * chartHeight;
        if (i === 0) historyCtx.moveTo(x, y);
        else historyCtx.lineTo(x, y);
    });
    historyCtx.stroke();

    historyCtx.strokeStyle = '#2196F3';
    historyCtx.beginPath();
    data.forEach((d, i) => {
        const x = padding + (i / (data.length - 1)) * chartWidth;
        const y = padding + chartHeight - (d.nh3Removal / 100) * chartHeight;
        if (i === 0) historyCtx.moveTo(x, y);
        else historyCtx.lineTo(x, y);
    });
    historyCtx.stroke();

    historyCtx.fillStyle = '#333';
    historyCtx.font = '10px Arial';
    historyCtx.fillText('COD去除率', 100, 15);
    historyCtx.fillStyle = '#f44336';
    historyCtx.fillRect(80, 8, 15, 3);
    historyCtx.fillStyle = '#333';
    historyCtx.fillText('NH3去除率', 200, 15);
    historyCtx.fillStyle = '#2196F3';
    historyCtx.fillRect(180, 8, 15, 3);
}

async function updateDiagnostics() {
    try {
        const response = await fetch('/api/diagnose/auto');
        const diagnosis = await response.json();
        
        if (diagnosis.message) {
            document.getElementById('diagnosticsContent').innerHTML = 
                `<p class="no-data">${diagnosis.message}</p>`;
            return;
        }
        
        const score = diagnosis.healthScore || 0;
        const scoreEl = document.getElementById('healthScore');
        scoreEl.textContent = score;
        scoreEl.className = 'score-value';
        if (score < 50) scoreEl.classList.add('score-low');
        else if (score < 80) scoreEl.classList.add('score-medium');
        
        let html = '';
        diagnosis.issues.forEach(issue => {
            html += `<div class="diagnostic-issue ${issue.type}">
                <div class="issue-category">[${issue.category}]</div>
                <div class="issue-message">${issue.message}</div>
            </div>`;
        });
        
        if (diagnosis.suggestions && diagnosis.suggestions.length > 0) {
            html += '<div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #ddd;">';
            html += '<strong style="color: #1976D2;">操作建议:</strong><ul style="margin: 5px 0 0 20px; padding: 0;">';
            diagnosis.suggestions.forEach(s => {
                html += `<li style="font-size: 0.85em; color: #666; margin-bottom: 5px;">${s.action}</li>`;
            });
            html += '</ul></div>';
        }
        
        if (diagnosis.trendAnalysis) {
            html += `<div style="margin-top: 10px; padding: 8px; background: #e3f2fd; border-radius: 4px;">
                <strong>趋势分析:</strong> ${diagnosis.trendAnalysis.message}
            </div>`;
        }
        
        if (diagnosis.instanceId) {
            html += `<div style="margin-top: 10px; font-size: 0.8em; color: #999; text-align: right;">
                诊断实例: ${diagnosis.instanceId}
            </div>`;
        }
        
        document.getElementById('diagnosticsContent').innerHTML = html;
        
        if (diagnosis.summary) {
            document.getElementById('instanceBadge').textContent = diagnosis.summary;
            document.getElementById('instanceBadge').className = 
                score < 50 ? 'badge badge-warning' : 'badge badge-info';
        }
    } catch (err) {
        console.error('诊断获取失败:', err);
        document.getElementById('diagnosticsContent').innerHTML = 
            '<p class="no-data">诊断服务暂时不可用</p>';
    }
}

async function loadServerHistory() {
    try {
        const res = await fetch('/api/water-quality/history?limit=20');
        serverHistory = await res.json();
        drawTrendChart();
    } catch (err) {
        console.log('无法加载历史数据');
    }
}

let lastTime = 0;
function animate(timestamp) {
    if (!state.running) return;

    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    if (state.running) {
        calculateModel(dt * 5);
        updateParticles();
        updateDisplay();
        draw();
        drawHistoryChart();

        state.time += dt;

        if (Math.floor(state.time) % 5 === 0 && Math.floor(state.time) !== Math.floor(state.time - dt)) {
            state.history.push({
                codRemoval: state.codRemoval || 0,
                nh3Removal: state.nh3Removal || 0
            });
            if (state.history.length > 100) state.history.shift();
        }
    }

    requestAnimationFrame(animate);
}

function showMessage(text, type = 'success') {
    const msg = document.getElementById('statusMessage');
    msg.textContent = text;
    msg.className = `status-message ${type}`;
    setTimeout(() => {
        msg.className = 'status-message';
    }, 3000);
}

document.getElementById('refluxRatio').addEventListener('input', (e) => {
    state.refluxRatio = parseFloat(e.target.value);
    document.getElementById('refluxValue').textContent = state.refluxRatio.toFixed(2);
});

document.getElementById('aerationRate').addEventListener('input', (e) => {
    state.aerationRate = parseFloat(e.target.value);
    document.getElementById('aerationValue').textContent = state.aerationRate.toFixed(2);
});

document.getElementById('influentCod').addEventListener('input', (e) => {
    state.influentCod = parseFloat(e.target.value);
    document.getElementById('influentCodValue').textContent = state.influentCod;
});

document.getElementById('influentNh3').addEventListener('input', (e) => {
    state.influentNh3 = parseFloat(e.target.value);
    document.getElementById('influentNh3Value').textContent = state.influentNh3;
});

document.getElementById('temperature').addEventListener('input', (e) => {
    state.temperature = parseFloat(e.target.value);
    model.setTemperature(state.temperature);
    document.getElementById('temperatureValue').textContent = state.temperature;
    updateDisplay();
});

document.getElementById('startBtn').addEventListener('click', () => {
    if (!state.running) {
        state.running = true;
        lastTime = performance.now();
        requestAnimationFrame(animate);
        showMessage('模拟已开始');
    }
});

document.getElementById('pauseBtn').addEventListener('click', () => {
    state.running = false;
    showMessage('模拟已暂停');
});

document.getElementById('resetBtn').addEventListener('click', () => {
    state.running = false;
    state.time = 0;
    state.S_S = 200;
    state.X_H = 2000;
    state.X_A = 100;
    state.X_F = 50;
    state.X_I = 0;
    state.S_NH = 25;
    state.S_NO = 5;
    state.S_O = 2.0;
    state.MLSS = 3000;
    state.SRT = 10;
    state.SVI = 100;
    state.codRemoval = 0;
    state.nh3Removal = 0;
    state.effluentCod = 0;
    state.effluentNh3 = 0;
    state.history = [];
    initParticles();
    draw();
    drawHistoryChart();
    updateDisplay();
    showMessage('系统已重置');
});

document.getElementById('saveBtn').addEventListener('click', async () => {
    try {
        await fetch('/api/parameters', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                reflux_ratio: state.refluxRatio,
                aeration_rate: state.aerationRate
            })
        });

        const srtManager = model.getSRTManager();
        const snapshot = srtManager.recordSnapshot(state);

        await fetch('/api/water-quality', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                influent_cod: state.influentCod,
                effluent_cod: state.effluentCod,
                influent_nh3: state.influentNh3,
                effluent_nh3: state.effluentNh3,
                cod_removal: state.codRemoval,
                nh3_removal: state.nh3Removal,
                mlss: state.MLSS,
                srt: state.SRT,
                svi: state.SVI,
                x_h: state.X_H,
                x_a: state.X_A,
                x_f: state.X_F,
                do_concentration: state.S_O,
                temperature: state.temperature,
                settling_efficiency: state.settlingEfficiency
            })
        });

        showMessage('快照已保存（含温度、污泥龄等结构化工艺参数）');
        await loadServerHistory();
        updateDiagnostics();
    } catch (err) {
        showMessage('保存失败: ' + err.message, 'error');
    }
});

document.getElementById('refreshDiagnostics').addEventListener('click', updateDiagnostics);

document.querySelectorAll('.trend-controls .btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.trend-controls .btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentTrendMetric = e.target.dataset.metric;
        drawTrendChart();
    });
});

async function loadHistory() {
    try {
        const res = await fetch('/api/parameters/latest');
        const params = await res.json();
        if (params.reflux_ratio) {
            state.refluxRatio = params.reflux_ratio;
            state.aerationRate = params.aeration_rate;
            document.getElementById('refluxRatio').value = state.refluxRatio;
            document.getElementById('aerationRate').value = state.aerationRate;
            document.getElementById('refluxValue').textContent = state.refluxRatio.toFixed(2);
            document.getElementById('aerationValue').textContent = state.aerationRate.toFixed(2);
        }
    } catch (e) {
        console.log('No saved parameters found');
    }
}

async function checkServerHealth() {
    try {
        const res = await fetch('/health');
        const health = await res.json();
        
        if (health.instanceId) {
            document.getElementById('instanceBadge').textContent = 
                `实例: ${health.instanceId}`;
        }
    } catch (e) {
        console.log('Health check failed');
    }
}

initParticles();
draw();
loadHistory();
loadServerHistory();
updateDisplay();
updateGauges();
checkServerHealth();

setInterval(updateDiagnostics, 30000);
