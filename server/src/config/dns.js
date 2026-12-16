const dns = require('node:dns');

// Retain the development workaround for Atlas SRV lookups. Production uses its own resolver.
const defaults = process.env.NODE_ENV === 'production' ? '' : '1.1.1.1,8.8.8.8';
const servers = (process.env.DNS_SERVERS ?? defaults).split(',').map(s => s.trim()).filter(Boolean);
if (servers.length) dns.setServers(servers);
