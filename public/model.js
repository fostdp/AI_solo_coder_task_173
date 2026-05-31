class BiochemicalReaction {
    constructor(name, params = {}) {
        this.name = name;
        this.params = params;
        this.rate = 0;
        this.enabled = true;
    }

    calculateRate(state, environment) {
        return 0;
    }

    applyRate(state, dt) {
        return state;
    }

    getRate() {
        return this.rate;
    }

    setParams(params) {
        this.params = { ...this.params, ...params };
    }
}

class SwitchFunction {
    static monod(substrate, halfSat) {
        if (substrate <= 0) return 0;
        return substrate / (halfSat + substrate);
    }

    static exponentialSwitch(value, threshold) {
        if (value <= 0) return 0;
        return 1 - Math.exp(-value / threshold);
    }

    static inhibition(substrate, Ki) {
        return Ki / (Ki + substrate);
    }

    static temperatureCorrection(temp, refTemp = 20, theta = 1.07) {
        return Math.pow(theta, temp - refTemp);
    }
}

class GrowthReaction extends BiochemicalReaction {
    constructor(name, params) {
        super(name, params);
    }

    calculateRate(state, environment) {
        const { μ_max, K_S, K_O, K_NH, Y } = this.params;
        const tempFactor = environment.temperature 
            ? SwitchFunction.temperatureCorrection(environment.temperature, 20, this.params.theta || 1.07)
            : 1;

        const substrateSwitch = this.params.substrateSwitch 
            ? this.params.substrateSwitch(state)
            : SwitchFunction.monod(state.S_S, K_S);
        
        const oxygenSwitch = this.params.oxygenSwitch
            ? this.params.oxygenSwitch(state)
            : SwitchFunction.exponentialSwitch(state.S_O, K_O);

        const ammoniaSwitch = K_NH 
            ? SwitchFunction.monod(state.S_NH, K_NH)
            : 1;

        this.rate = μ_max * substrateSwitch * oxygenSwitch * ammoniaSwitch * tempFactor;
        return this.rate;
    }

    applyRate(state, dt, biomassName) {
        const { Y, substrateName } = this.params;
        const growth = this.rate * state[biomassName] * dt;
        const substrateConsumption = growth / Y;

        const newState = { ...state };
        newState[biomassName] = state[biomassName] + growth;
        
        if (substrateName) {
            newState[substrateName] = Math.max(0, state[substrateName] - substrateConsumption);
        }

        return newState;
    }
}

class DecayReaction extends BiochemicalReaction {
    constructor(name, params) {
        super(name, params);
    }

    calculateRate(state, environment) {
        const { b } = this.params;
        const tempFactor = environment.temperature
            ? SwitchFunction.temperatureCorrection(environment.temperature, 20, this.params.theta || 1.02)
            : 1;

        this.rate = b * tempFactor;
        return this.rate;
    }

    applyRate(state, dt, biomassName) {
        const decay = this.rate * state[biomassName] * dt;
        const newState = { ...state };
        newState[biomassName] = Math.max(0, state[biomassName] - decay);
        newState.X_I = (newState.X_I || 0) + decay * 0.5;
        return newState;
    }
}

class OURReaction extends BiochemicalReaction {
    constructor(name, params) {
        super(name, params);
    }

    calculateRate(state, environment) {
        const { growthReactions, biomassNames } = this.params;
        let our = 0;

        biomassNames.forEach((name, i) => {
            if (growthReactions[i]) {
                our += (growthReactions[i].getRate() / this.params.Y[i]) * state[name] * 0.5;
            }
        });

        this.rate = our;
        return this.rate;
    }
}

class HeterotrophicGrowth extends GrowthReaction {
    constructor(params = {}) {
        super('heterotrophic_growth', {
            μ_max: 6.0,
            K_S: 20.0,
            K_O: 0.2,
            K_NH: null,
            Y: 0.67,
            theta: 1.07,
            ...params
        });
    }

    applyRate(state, dt) {
        const newState = super.applyRate(state, dt, 'X_H');
        newState.S_O = Math.max(0, newState.S_O - this.rate * state.X_H * 0.5 * 0.001 * dt);
        return newState;
    }
}

class AutotrophicGrowth extends GrowthReaction {
    constructor(params = {}) {
        super('autotrophic_growth', {
            μ_max: 0.8,
            K_S: 1e9,
            K_O: 0.5,
            K_NH: 1.0,
            Y: 0.24,
            theta: 1.12,
            K_O_SWITCH: 0.5,
            ...params
        });
    }

    calculateRate(state, environment) {
        const { μ_max, K_O, K_NH, Y, theta, K_O_SWITCH } = this.params;
        const tempFactor = environment.temperature
            ? SwitchFunction.temperatureCorrection(environment.temperature, 20, theta)
            : 1;

        const oxygenSwitch = SwitchFunction.exponentialSwitch(state.S_O, K_O_SWITCH);
        const ammoniaSwitch = SwitchFunction.monod(state.S_NH, K_NH);

        this.rate = μ_max * ammoniaSwitch * oxygenSwitch * tempFactor;
        return this.rate;
    }

    applyRate(state, dt) {
        const newState = super.applyRate(state, dt, 'X_A');
        newState.S_O = Math.max(0, newState.S_O - this.rate * state.X_A * 0.5 * 0.001 * dt);
        newState.S_NO = (newState.S_NO || 0) + this.rate * state.X_A * 0.8 * 0.001 * dt;
        return newState;
    }
}

class FilamentousGrowth extends GrowthReaction {
    constructor(params = {}) {
        super('filamentous_growth', {
            μ_max: 4.8,
            K_S: 30.0,
            K_O: 0.1,
            K_NH: null,
            Y: 0.55,
            theta: 1.06,
            ...params
        });
    }

    applyRate(state, dt) {
        const newState = super.applyRate(state, dt, 'X_F');
        newState.S_O = Math.max(0, newState.S_O - this.rate * state.X_F * 0.5 * 0.001 * dt);
        return newState;
    }
}

class SettlingModel {
    constructor(params = {}) {
        this.params = {
            base_settling: 0.85,
            SVI_threshold: 150,
            SVI_max_effect: 350,
            effect_strength: 0.6,
            ...params
        };
    }

    calculateSVI(X_F, totalBiomass) {
        const filRatio = X_F / Math.max(1, totalBiomass);
        const SVI = 80 + filRatio * 400;
        return Math.min(500, SVI);
    }

    calculateSettlingEfficiency(SVI) {
        const { base_settling, SVI_threshold, SVI_max_effect, effect_strength } = this.params;
        const sviEffect = Math.max(0, (SVI - SVI_threshold) / SVI_max_effect);
        return base_settling * (1 - sviEffect * effect_strength);
    }

    calculateEffluent(state, settlingEfficiency) {
        const effluentSS = state.S_S * (1 - settlingEfficiency * 0.3) + 
                          state.MLSS * 0.001 * (1 - settlingEfficiency);
        const effluentNH3 = state.S_NH * (1 - settlingEfficiency * 0.2);
        
        return {
            effluentCod: effluentSS,
            effluentNh3: effluentNH3,
            codRemoval: Math.max(0, Math.min(99, ((state.influentCod - effluentSS) / state.influentCod) * 100)),
            nh3Removal: Math.max(0, Math.min(99, ((state.influentNh3 - effluentNH3) / state.influentNh3) * 100))
        };
    }

    process(state) {
        const totalBiomass = state.X_H + state.X_A + state.X_F;
        const SVI = this.calculateSVI(state.X_F, totalBiomass);
        const settlingEfficiency = this.calculateSettlingEfficiency(SVI);
        const effluent = this.calculateEffluent(state, settlingEfficiency);

        return {
            SVI,
            settlingEfficiency,
            ...effluent
        };
    }
}

class SRTManager {
    constructor(params = {}) {
        this.params = {
            wastageRateBase: 0.02,
            targetSRT: 10,
            minSRT: 1,
            maxSRT: 30,
            ...params
        };
        this.history = [];
    }

    calculateSRT(totalBiomass, wastageRate) {
        const wastage = wastageRate * totalBiomass;
        if (wastage <= 0) return this.params.maxSRT;
        
        const srt = totalBiomass / wastage;
        return Math.max(this.params.minSRT, Math.min(this.params.maxSRT, srt));
    }

    calculateWastage(totalBiomass) {
        return this.params.wastageRateBase * totalBiomass;
    }

    applyWastage(state, dt) {
        const totalBiomass = state.X_H + state.X_A + state.X_F;
        const wastage = this.calculateWastage(totalBiomass);
        const wastageFraction = wastage / Math.max(1, totalBiomass) * dt;

        const newState = { ...state };
        newState.X_H = Math.max(100, state.X_H * (1 - wastageFraction));
        newState.X_A = Math.max(10, state.X_A * (1 - wastageFraction));
        newState.X_F = Math.max(5, state.X_F * (1 - wastageFraction));

        newState.SRT = this.calculateSRT(totalBiomass, this.params.wastageRateBase);
        
        return newState;
    }

    recordSnapshot(state, timestamp) {
        const snapshot = {
            timestamp: timestamp || Date.now(),
            SRT: state.SRT,
            MLSS: state.MLSS,
            X_H: state.X_H,
            X_A: state.X_A,
            X_F: state.X_F,
            SVI: state.SVI,
            temperature: state.temperature,
            DO: state.S_O,
            codRemoval: state.codRemoval,
            nh3Removal: state.nh3Removal
        };
        
        this.history.push(snapshot);
        if (this.history.length > 100) {
            this.history.shift();
        }
        
        return snapshot;
    }

    getHistory() {
        return this.history;
    }

    getSRTAverage(days = 7) {
        const now = Date.now();
        const cutoff = now - days * 24 * 60 * 60 * 1000;
        const recent = this.history.filter(h => h.timestamp > cutoff);
        
        if (recent.length === 0) return null;
        
        return {
            avgSRT: recent.reduce((sum, h) => sum + h.SRT, 0) / recent.length,
            avgMLSS: recent.reduce((sum, h) => sum + h.MLSS, 0) / recent.length,
            avgSVI: recent.reduce((sum, h) => sum + h.SVI, 0) / recent.length,
            dataPoints: recent.length
        };
    }
}

class AerationModel {
    constructor(params = {}) {
        this.params = {
            KLa_factor: 0.001,
            S_O_sat: 9.0,
            aerationMultiplier: 50,
            ...params
        };
    }

    calculateKLa(aerationRate) {
        return this.params.KLa_factor * aerationRate * this.params.aerationMultiplier;
    }

    calculateOxygenTransfer(state, dt) {
        const { S_O_sat } = this.params;
        const KLa = this.calculateKLa(state.aerationRate);
        const transfer = KLa * (S_O_sat - state.S_O) * dt;
        return transfer;
    }

    applyOxygenTransfer(state, dt) {
        const transfer = this.calculateOxygenTransfer(state, dt);
        const newState = { ...state };
        newState.S_O = Math.max(0, Math.min(this.params.S_O_sat, state.S_O + transfer));
        return newState;
    }
}

class InfluentModel {
    constructor(params = {}) {
        this.params = {
            Q: 100,
            V_aeration: 1000,
            XBOD_fraction: 0.5,
            ...params
        };
    }

    calculateLoading(state) {
        const { Q, V_aeration, XBOD_fraction } = this.params;
        const bodLoading = state.influentCod * 0.6;
        const solubleBOD = bodLoading * (1 - XBOD_fraction);
        const particulateBOD = bodLoading * XBOD_fraction;

        return {
            solubleCOD: solubleBOD * Q / V_aeration * 0.01,
            particulateCOD: particulateBOD * Q / V_aeration * 0.01,
            ammonia: state.influentNh3 * Q / V_aeration * 0.01
        };
    }

    applyInfluent(state, dt) {
        const loading = this.calculateLoading(state);
        const newState = { ...state };
        newState.S_S = Math.max(0, state.S_S + loading.solubleCOD * dt);
        newState.X_H = Math.max(0, state.X_H + loading.particulateCOD * dt);
        newState.S_NH = Math.max(0, state.S_NH + loading.ammonia * dt);
        return newState;
    }
}

class ActivatedSludgeModel {
    constructor(config = {}) {
        this.config = {
            temperature: 20,
            enableTemperature: true,
            ...config
        };

        this.heterotrophicGrowth = new HeterotrophicGrowth();
        this.autotrophicGrowth = new AutotrophicGrowth();
        this.filamentousGrowth = new FilamentousGrowth();
        this.heterotrophicDecay = new DecayReaction('heterotrophic_decay', { b: 0.62, theta: 1.02 });
        this.autotrophicDecay = new DecayReaction('autotrophic_decay', { b: 0.20, theta: 1.03 });
        this.filamentousDecay = new DecayReaction('filamentous_decay', { b: 0.40, theta: 1.02 });

        this.settling = new SettlingModel();
        this.srtManager = new SRTManager();
        this.aeration = new AerationModel();
        this.influent = new InfluentModel();

        this.reactions = [
            this.heterotrophicGrowth,
            this.autotrophicGrowth,
            this.filamentousGrowth,
            this.heterotrophicDecay,
            this.autotrophicDecay,
            this.filamentousDecay
        ];
    }

    getEnvironment(state) {
        return {
            temperature: this.config.enableTemperature ? state.temperature || this.config.temperature : 20
        };
    }

    step(state, dt) {
        const environment = this.getEnvironment(state);
        let newState = { ...state };

        this.heterotrophicGrowth.calculateRate(newState, environment);
        this.autotrophicGrowth.calculateRate(newState, environment);
        this.filamentousGrowth.calculateRate(newState, environment);

        newState = this.heterotrophicGrowth.applyRate(newState, dt);
        newState = this.autotrophicGrowth.applyRate(newState, dt);
        newState = this.filamentousGrowth.applyRate(newState, dt);

        this.heterotrophicDecay.calculateRate(newState, environment);
        this.autotrophicDecay.calculateRate(newState, environment);
        this.filamentousDecay.calculateRate(newState, environment);

        newState = this.heterotrophicDecay.applyRate(newState, dt, 'X_H');
        newState = this.autotrophicDecay.applyRate(newState, dt, 'X_A');
        newState = this.filamentousDecay.applyRate(newState, dt, 'X_F');

        newState = this.influent.applyInfluent(newState, dt);
        newState = this.aeration.applyOxygenTransfer(newState, dt);
        newState = this.srtManager.applyWastage(newState, dt);

        newState.MLSS = newState.X_H + newState.X_A + newState.X_F;

        const settlingResult = this.settling.process(newState);
        newState = { ...newState, ...settlingResult };

        if (this.config.enableTemperature) {
            newState.temperature = state.temperature || this.config.temperature;
        }

        return newState;
    }

    setTemperature(temp) {
        this.config.temperature = temp;
    }

    getSRTManager() {
        return this.srtManager;
    }

    getReactionRates() {
        return {
            heterotrophicGrowth: this.heterotrophicGrowth.getRate(),
            autotrophicGrowth: this.autotrophicGrowth.getRate(),
            filamentousGrowth: this.filamentousGrowth.getRate(),
            heterotrophicDecay: this.heterotrophicDecay.getRate(),
            autotrophicDecay: this.autotrophicDecay.getRate(),
            filamentousDecay: this.filamentousDecay.getRate()
        };
    }

    getDiagnostics() {
        return {
            temperature: this.config.temperature,
            tempCorrection_H: SwitchFunction.temperatureCorrection(this.config.temperature, 20, 1.07),
            tempCorrection_A: SwitchFunction.temperatureCorrection(this.config.temperature, 20, 1.12),
            reactions: this.getReactionRates()
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        BiochemicalReaction,
        SwitchFunction,
        GrowthReaction,
        DecayReaction,
        HeterotrophicGrowth,
        AutotrophicGrowth,
        FilamentousGrowth,
        SettlingModel,
        SRTManager,
        AerationModel,
        InfluentModel,
        ActivatedSludgeModel
    };
}
