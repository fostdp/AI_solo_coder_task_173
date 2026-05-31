class WaterQualityDiagnostics {
    constructor() {
        this.thresholds = {
            cod_removal: { warning: 80, critical: 70, optimal: 90 },
            nh3_removal: { warning: 75, critical: 60, optimal: 85 },
            do: { low: 1.5, high: 4.0, optimal: 2.5 },
            mlss: { low: 1500, high: 5000, optimal: 3000 },
            svi: { low: 80, high: 150, bulking: 200 },
            srt: { min: 5, max: 30, optimal: 12 },
            temperature: { low: 15, high: 30, optimal: 25 },
            x_a_ratio: { min: 0.05, warning: 0.1 }
        };
    }

    diagnose(state) {
        const issues = [];
        const suggestions = [];

        if (state.codRemoval !== undefined && state.codRemoval < this.thresholds.cod_removal.critical) {
            issues.push({
                type: 'critical',
                category: 'COD去除',
                message: `COD去除率仅为${state.codRemoval.toFixed(1)}%，严重不足`
            });
            suggestions.push({
                priority: 'high',
                action: '检查进水COD负荷，考虑增加MLSS或延长HRT'
            });
        } else if (state.codRemoval !== undefined && state.codRemoval < this.thresholds.cod_removal.warning) {
            issues.push({
                type: 'warning',
                category: 'COD去除',
                message: `COD去除率为${state.codRemoval.toFixed(1)}%，需要关注`
            });
            suggestions.push({
                priority: 'medium',
                action: '监测异养菌活性，考虑适当增加曝气量'
            });
        }

        if (state.nh3Removal !== undefined && state.nh3Removal < this.thresholds.nh3_removal.critical) {
            issues.push({
                type: 'critical',
                category: '硝化反应',
                message: `氨氮去除率仅为${state.nh3Removal.toFixed(1)}%，硝化严重受抑`
            });
            suggestions.push({
                priority: 'high',
                action: '检查DO浓度和SRT，硝化菌需要较长SRT和充足溶解氧'
            });
        } else if (state.nh3Removal !== undefined && state.nh3Removal < this.thresholds.nh3_removal.warning) {
            issues.push({
                type: 'warning',
                category: '硝化反应',
                message: `氨氮去除率为${state.nh3Removal.toFixed(1)}%，需关注`
            });
            suggestions.push({
                priority: 'medium',
                action: '检查温度和DO，硝化菌对低温和低氧敏感'
            });
        }

        if (state.S_O !== undefined && state.S_O < this.thresholds.do.low) {
            issues.push({
                type: 'critical',
                category: '溶解氧',
                message: `DO仅为${state.S_O.toFixed(2)}mg/L，严重不足`
            });
            suggestions.push({
                priority: 'high',
                action: '立即增加曝气量，确保DO > 2mg/L'
            });
        } else if (state.S_O !== undefined && state.S_O < 2.0) {
            issues.push({
                type: 'warning',
                category: '溶解氧',
                message: `DO为${state.S_O.toFixed(2)}mg/L，偏低`
            });
            suggestions.push({
                priority: 'medium',
                action: '适当增加曝气量或检查曝气设备'
            });
        } else if (state.S_O !== undefined && state.S_O > this.thresholds.do.high) {
            issues.push({
                type: 'info',
                category: '溶解氧',
                message: `DO为${state.S_O.toFixed(2)}mg/L，偏高，可节能`
            });
            suggestions.push({
                priority: 'low',
                action: '适当降低曝气量，节省能耗'
            });
        }

        if (state.MLSS !== undefined && state.MLSS < this.thresholds.mlss.low) {
            issues.push({
                type: 'warning',
                category: '污泥浓度',
                message: `MLSS仅为${state.MLSS.toFixed(0)}mg/L，污泥不足`
            });
            suggestions.push({
                priority: 'medium',
                action: '减少剩余污泥排放，增加回流比'
            });
        } else if (state.MLSS !== undefined && state.MLSS > this.thresholds.mlss.high) {
            issues.push({
                type: 'warning',
                category: '污泥浓度',
                message: `MLSS为${state.MLSS.toFixed(0)}mg/L，过高`
            });
            suggestions.push({
                priority: 'medium',
                action: '增加剩余污泥排放量，降低MLSS至3000-4000mg/L'
            });
        }

        if (state.SVI !== undefined && state.SVI > this.thresholds.svi.bulking) {
            issues.push({
                type: 'critical',
                category: '沉降性能',
                message: `SVI为${state.SVI.toFixed(0)}mL/g，污泥膨胀！`
            });
            suggestions.push({
                priority: 'high',
                action: '检查DO和有机负荷，丝状菌过度增殖需控制F/M比'
            });
        } else if (state.SVI !== undefined && state.SVI > this.thresholds.svi.high) {
            issues.push({
                type: 'warning',
                category: '沉降性能',
                message: `SVI为${state.SVI.toFixed(0)}mL/g，沉降性能变差`
            });
            suggestions.push({
                priority: 'medium',
                action: '监测丝状菌生长，控制进水负荷波动'
            });
        }

        if (state.settlingEfficiency !== undefined && state.settlingEfficiency < 0.7) {
            issues.push({
                type: 'critical',
                category: '固液分离',
                message: `沉降效率仅为${(state.settlingEfficiency * 100).toFixed(0)}%`
            });
            suggestions.push({
                priority: 'high',
                action: '检查污泥沉降性能，考虑投加絮凝剂'
            });
        }

        if (state.SRT !== undefined && state.SRT < this.thresholds.srt.min) {
            issues.push({
                type: 'warning',
                category: '污泥龄',
                message: `SRT仅为${state.SRT.toFixed(1)}天，可能导致硝化菌流失`
            });
            suggestions.push({
                priority: 'medium',
                action: '减少剩余污泥排放，维持SRT > 8天（冬季>12天）'
            });
        } else if (state.SRT !== undefined && state.SRT > this.thresholds.srt.max) {
            issues.push({
                type: 'info',
                category: '污泥龄',
                message: `SRT为${state.SRT.toFixed(1)}天，偏长`
            });
            suggestions.push({
                priority: 'low',
                action: '适当增加排泥，避免污泥老化'
            });
        }

        if (state.temperature !== undefined && state.temperature < this.thresholds.temperature.low) {
            issues.push({
                type: 'warning',
                category: '温度',
                message: `水温仅为${state.temperature}°C，低温影响处理效率`
            });
            suggestions.push({
                priority: 'medium',
                action: '低温下需延长SRT，硝化速率下降约50%/10°C'
            });
        }

        if (state.X_A !== undefined && state.MLSS !== undefined) {
            const xARatio = state.X_A / state.MLSS;
            if (xARatio < this.thresholds.x_a_ratio.min && state.nh3Removal < this.thresholds.nh3_removal.optimal) {
                issues.push({
                    type: 'warning',
                    category: '菌群结构',
                    message: `硝化菌比例仅为${(xARatio * 100).toFixed(1)}%`
                });
                suggestions.push({
                    priority: 'medium',
                    action: '延长SRT以富集硝化菌'
                });
            }
        }

        if (state.X_F !== undefined && state.MLSS !== undefined) {
            const xFRatio = state.X_F / state.MLSS;
            if (xFRatio > 0.2) {
                issues.push({
                    type: 'warning',
                    category: '菌群结构',
                    message: `丝状菌比例为${(xFRatio * 100).toFixed(1)}%，偏高`
                });
                suggestions.push({
                    priority: 'medium',
                    action: '检查DO和有机负荷，丝状菌过度增殖会引发膨胀'
                });
            }
        }

        if (issues.length === 0) {
            issues.push({
                type: 'normal',
                category: '系统状态',
                message: '系统运行正常，各项指标良好'
            });
            suggestions.push({
                priority: 'low',
                action: '继续保持当前运行参数'
            });
        }

        return {
            timestamp: new Date().toISOString(),
            issues,
            suggestions,
            summary: this.generateSummary(state, issues),
            healthScore: this.calculateHealthScore(state, issues)
        };
    }

    calculateHealthScore(state, issues) {
        let score = 100;

        issues.forEach(issue => {
            switch (issue.type) {
                case 'critical':
                    score -= 15;
                    break;
                case 'warning':
                    score -= 8;
                    break;
                case 'info':
                    score -= 3;
                    break;
            }
        });

        return Math.max(0, Math.min(100, score));
    }

    generateSummary(state, issues) {
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const warningCount = issues.filter(i => i.type === 'warning').length;

        if (criticalCount > 0) {
            return `系统存在${criticalCount}个严重问题，需要立即处理`;
        } else if (warningCount > 0) {
            return `系统存在${warningCount}个警告，需要关注`;
        } else {
            return '系统运行正常';
        }
    }

    getTrendAnalysis(history) {
        if (!history || history.length < 2) {
            return { hasTrend: false, message: '数据不足，无法分析趋势' };
        }

        const recent = history.slice(-3);
        const older = history.slice(0, Math.min(3, history.length - 3));

        const avgRecent = this.averageWaterQuality(recent);
        const avgOlder = this.averageWaterQuality(older);

        const trends = {
            codRemoval: avgRecent.codRemoval - avgOlder.codRemoval,
            nh3Removal: avgRecent.nh3Removal - avgOlder.nh3Removal,
            mlss: avgRecent.mlss - avgOlder.mlss
        };

        const warnings = [];

        if (trends.codRemoval < -5) {
            warnings.push('COD去除率呈下降趋势');
        }
        if (trends.nh3Removal < -5) {
            warnings.push('氨氮去除率呈下降趋势');
        }
        if (trends.mlss > 500) {
            warnings.push('MLSS持续上升，需增加排泥');
        } else if (trends.mlss < -500) {
            warnings.push('MLSS持续下降，需减少排泥');
        }

        return {
            hasTrend: warnings.length > 0,
            trends,
            warnings,
            message: warnings.length > 0 ? warnings.join('; ') : '各项指标趋势稳定'
        };
    }

    averageWaterQuality(records) {
        if (!records || records.length === 0) {
            return { codRemoval: 0, nh3Removal: 0, mlss: 0 };
        }

        return {
            codRemoval: records.reduce((s, r) => s + (r.cod_removal || 0), 0) / records.length,
            nh3Removal: records.reduce((s, r) => s + (r.nh3_removal || 0), 0) / records.length,
            mlss: records.reduce((s, r) => s + (r.mlss || 0), 0) / records.length
        };
    }
}

module.exports = WaterQualityDiagnostics;
