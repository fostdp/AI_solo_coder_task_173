const http = require('http');

function request(options, postData = null) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    resolve(data);
                }
            });
        });
        req.on('error', reject);
        if (postData) req.write(postData);
        req.end();
    });
}

const SERVER_PORT = 3001;

async function test() {
    console.log('============================================');
    console.log('  工程化落地功能测试');
    console.log('============================================\n');

    let allPassed = true;

    try {
        console.log('[1] 测试健康检查接口...');
        const health = await request({
            hostname: 'localhost',
            port: SERVER_PORT,
            path: '/health',
            method: 'GET'
        });
        console.log(`  ✓ 健康状态: ${health.status}`);
        console.log(`  ✓ 实例ID: ${health.instanceId}`);
        console.log(`  ✓ 运行时间: ${health.uptime?.toFixed(0)}秒`);
    } catch (e) {
        console.log(`  ✗ 健康检查失败: ${e.message}`);
        allPassed = false;
    }

    try {
        console.log('\n[2] 测试水质诊断接口...');
        const waterData = JSON.stringify({
            influent_cod: 300,
            effluent_cod: 30,
            influent_nh3: 30,
            effluent_nh3: 3,
            cod_removal: 90,
            nh3_removal: 90,
            mlss: 3000,
            srt: 10.5,
            svi: 120,
            x_h: 2500,
            x_a: 300,
            x_f: 200,
            do_concentration: 2.5,
            temperature: 20,
            settling_efficiency: 0.85
        });

        await request({
            hostname: 'localhost',
            port: SERVER_PORT,
            path: '/api/water-quality',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, waterData);

        const diagnosis = await request({
            hostname: 'localhost',
            port: SERVER_PORT,
            path: '/api/diagnose/auto',
            method: 'GET'
        });

        console.log(`  ✓ 健康评分: ${diagnosis.healthScore}`);
        console.log(`  ✓ 问题数量: ${diagnosis.issues?.length || 0}`);
        console.log(`  ✓ 建议数量: ${diagnosis.suggestions?.length || 0}`);
        console.log(`  ✓ 摘要: ${diagnosis.summary}`);
        
        if (diagnosis.trendAnalysis) {
            console.log(`  ✓ 趋势分析: ${diagnosis.trendAnalysis.message}`);
        }
    } catch (e) {
        console.log(`  ✗ 水质诊断测试失败: ${e.message}`);
        allPassed = false;
    }

    try {
        console.log('\n[3] 测试统计接口...');
        const stats = await request({
            hostname: 'localhost',
            port: SERVER_PORT,
            path: '/api/stats/summary',
            method: 'GET'
        });
        console.log(`  ✓ 总记录数: ${stats.total_records}`);
        console.log(`  ✓ 平均COD去除率: ${stats.avg_cod_removal?.toFixed(1)}%`);
        console.log(`  ✓ 平均氨氮去除率: ${stats.avg_nh3_removal?.toFixed(1)}%`);
        console.log(`  ✓ 平均MLSS: ${stats.avg_mlss?.toFixed(0)} mg/L`);
    } catch (e) {
        console.log(`  ✗ 统计接口测试失败: ${e.message}`);
        allPassed = false;
    }

    try {
        console.log('\n[4] 测试历史数据接口...');
        const history = await request({
            hostname: 'localhost',
            port: SERVER_PORT,
            path: '/api/water-quality/history?limit=5',
            method: 'GET'
        });
        console.log(`  ✓ 返回记录数: ${history.length}`);
        if (history.length > 0) {
            console.log(`  ✓ 最新记录温度: ${history[history.length - 1].temperature}°C`);
            console.log(`  ✓ 最新记录SRT: ${history[history.length - 1].srt}天`);
            console.log(`  ✓ 最新记录沉降效率: ${history[history.length - 1].settling_efficiency}`);
        }
    } catch (e) {
        console.log(`  ✗ 历史数据接口测试失败: ${e.message}`);
        allPassed = false;
    }

    try {
        console.log('\n[5] 测试参数存储接口...');
        const paramData = JSON.stringify({
            reflux_ratio: 0.5,
            aeration_rate: 2.0
        });
        const result = await request({
            hostname: 'localhost',
            port: SERVER_PORT,
            path: '/api/parameters',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, paramData);
        console.log(`  ✓ 参数保存成功, ID: ${result.id}`);
        console.log(`  ✓ 实例ID: ${result.instanceId}`);
    } catch (e) {
        console.log(`  ✗ 参数存储测试失败: ${e.message}`);
        allPassed = false;
    }

    console.log('\n============================================');
    if (allPassed) {
        console.log('  ✓ 所有测试通过!');
    } else {
        console.log('  ✗ 部分测试失败!');
    }
    console.log('============================================');

    return allPassed ? 0 : 1;
}

test().then(exitCode => {
    process.exit(exitCode);
}).catch(() => {
    process.exit(1);
});
