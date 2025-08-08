const { Keypair } = require('@solana/web3.js');
const Database = require('better-sqlite3');
const { Worker } = require('worker_threads');
const os = require('os');
const cluster = require('cluster');

const TARGETS = ['pump', 'bonk', 'bags', 'jups', 'moon'];
const NUM_THREADS = Math.min(os.cpus().length, 8);
const BATCH_SIZE = 1000;

let totalGenerated = 0;
let foundCount = 0;
let startTime = Date.now();

if (cluster.isMaster) {
    // Master process
    const db = new Database('vanity_keys.db');
    
    // Create table
    db.exec(`
        CREATE TABLE IF NOT EXISTS keypairs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            suffix TEXT NOT NULL,
            public_key TEXT NOT NULL,
            private_key TEXT NOT NULL,
            timestamp INTEGER NOT NULL
        )
    `);
    
    const insertStmt = db.prepare(
        'INSERT INTO keypairs (suffix, public_key, private_key, timestamp) VALUES (?, ?, ?, ?)'
    );
    
    console.log(`Starting Solana vanity address generator with ${NUM_THREADS} threads...`);
    
    // Fork workers
    for (let i = 0; i < NUM_THREADS; i++) {
        const worker = cluster.fork();
        worker.on('message', (msg) => {
            if (msg.type === 'found') {
                insertStmt.run(msg.suffix, msg.publicKey, msg.privateKey, Date.now());
                foundCount++;
                console.log(`[Worker ${msg.workerId}] Found match! Suffix: ${msg.suffix}, Public: ${msg.publicKey}`);
            } else if (msg.type === 'progress') {
                totalGenerated += msg.count;
                
                if (totalGenerated % 1000000 === 0) {
                    const elapsed = (Date.now() - startTime) / 1000;
                    const rate = totalGenerated / elapsed;
                    console.log(`Generated: ${totalGenerated} | Found: ${foundCount} | Rate: ${rate.toFixed(0)} keys/sec`);
                    
                    if (totalGenerated % 100000000 === 0) {
                        console.log(`100M milestone: ${elapsed.toFixed(2)} seconds`);
                    }
                }
            }
        });
    }
    
    cluster.on('exit', (worker, code, signal) => {
        console.log(`Worker ${worker.process.pid} died`);
        cluster.fork();
    });
    
} else {
    // Worker process
    const workerId = cluster.worker.id;
    let localCount = 0;
    
    function checkSuffix(address) {
        if (address.length < 4) return null;
        const suffix = address.slice(-4);
        return TARGETS.find(target => suffix === target) || null;
    }
    
    function generateBatch() {
        for (let i = 0; i < BATCH_SIZE; i++) {
            const keypair = Keypair.generate();
            const publicKey = keypair.publicKey.toBase58();
            
            const suffix = checkSuffix(publicKey);
            if (suffix) {
                const privateKey = Buffer.from(keypair.secretKey).toString('base64');
                process.send({
                    type: 'found',
                    workerId,
                    suffix,
                    publicKey,
                    privateKey
                });
            }
            
            localCount++;
            if (localCount % 10000 === 0) {
                process.send({
                    type: 'progress',
                    count: 10000
                });
                localCount = 0;
            }
        }
        
        setImmediate(generateBatch);
    }
    
    generateBatch();
}
