const { spawn } = require('child_process');
const path = require('path');

const instances = [
    { id: 'node-1', port: 3001 },
    { id: 'node-2', port: 3002 },
    { id: 'node-3', port: 3003 }
];

const processes = [];

console.log('============================================');
console.log('  活性污泥模拟系统 - 多实例启动');
console.log('============================================\n');

instances.forEach(instance => {
    const env = {
        ...process.env,
        INSTANCE_ID: instance.id,
        PORT: instance.port.toString()
    };

    const child = spawn('node', ['server.js'], {
        env,
        stdio: 'inherit'
    });

    child.on('error', (err) => {
        console.error(`[${instance.id}] 启动失败:`, err);
    });

    child.on('exit', (code) => {
        console.log(`[${instance.id}] 进程退出, 退出码: ${code}`);
    });

    processes.push(child);
    console.log(`  ✓ ${instance.id} 启动中 (端口: ${instance.port})`);
});

console.log('\n============================================');
console.log('  所有实例已启动!');
console.log('============================================');
console.log('  访问地址:');
console.log('    - http://localhost:3001');
console.log('    - http://localhost:3002');
console.log('    - http://localhost:3003');
console.log('');
console.log('  Nginx配置: nginx.conf (端口80)');
console.log('============================================\n');

function cleanup() {
    console.log('\n正在关闭所有实例...');
    processes.forEach((child, index) => {
        console.log(`  关闭 ${instances[index].id}...`);
        child.kill();
    });
    process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
