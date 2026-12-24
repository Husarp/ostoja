// Explicit, local provisioning only. Build/release never replace or invent a signing identity.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {config, resolvePath} from './config.mjs';
const privatePath = resolvePath(config.signing.privateKey);
const publicPath = resolvePath(config.signing.publicKey);
if (process.argv[2] !== 'init') throw new Error('Usage: node scripts/keys.mjs init');
if (fs.existsSync(privatePath) || fs.existsSync(publicPath)) throw new Error('Key exists; refusing replacement. Restore the matching pair instead.');
fs.mkdirSync(path.dirname(privatePath), {recursive:true, mode:0o700});
fs.mkdirSync(path.dirname(publicPath), {recursive:true});
const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
fs.writeFileSync(privatePath, privateKey.export({type:'pkcs8',format:'pem'}), {mode:0o600,flag:'wx'});
fs.writeFileSync(publicPath, Buffer.from(publicKey.export({format:'jwk'}).x,'base64url').toString('base64')+'\n', {flag:'wx'});
console.log('Created per-app signing pair at configured paths. Back up the private key in the Vault.');
