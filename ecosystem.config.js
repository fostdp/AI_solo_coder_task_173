module.exports = {
    apps: [
        {
            name: 'node-1',
            script: './server.js',
            instances: 1,
            autorestart: true,
            watch: false,
            max_memory_restart: '512M',
            env: {
                PORT: 3001,
                INSTANCE_ID: 'node-1',
                NODE_ENV: 'production'
            }
        },
        {
            name: 'node-2',
            script: './server.js',
            instances: 1,
            autorestart: true,
            watch: false,
            max_memory_restart: '512M',
            env: {
                PORT: 3002,
                INSTANCE_ID: 'node-2',
                NODE_ENV: 'production'
            }
        },
        {
            name: 'node-3',
            script: './server.js',
            instances: 1,
            autorestart: true,
            watch: false,
            max_memory_restart: '512M',
            env: {
                PORT: 3003,
                INSTANCE_ID: 'node-3',
                NODE_ENV: 'production'
            }
        }
    ],

    deploy: {
        production: {
            user: 'root',
            host: 'localhost',
            ref: 'origin/master',
            repo: 'git@github.com:repo.git',
            path: '/var/www/production',
            'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production'
        }
    }
};
