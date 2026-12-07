// Counts the inline `self.__next_f.push([1,"…"])` scripts in the HTML of the prerendered route
// and of the dynamic route. Run `npm run build` first.
//
// Starts `next start` on PORT (default 3000), fetches both routes, prints a table, stops the server.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const port = process.env.PORT ?? '3000';
const origin = `http://localhost:${port}`;
const ROUTES = [
    ['/static-page', 'prerendered at build time'],
    ['/dynamic-page', 'rendered per request (force-dynamic)'],
];

function countInlineFlightScripts(html) {
    const payloads = [...html.matchAll(/<script>self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)<\/script>/g)].map(
        (match) => match[1].length,
    );
    payloads.sort((a, b) => a - b);
    return {
        'inline flight scripts': payloads.length,
        'payload (KB)': Math.round(payloads.reduce((sum, length) => sum + length, 0) / 1024),
        'median script payload (chars)': payloads[Math.floor(payloads.length / 2)] ?? 0,
        'HTML (KB)': Math.round(Buffer.byteLength(html) / 1024),
    };
}

const server = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '-p', port], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
});

try {
    let ready = false;
    for (let attempt = 0; attempt < 60 && !ready; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        ready = await fetch(origin + ROUTES[0][0]).then(
            (response) => response.ok,
            () => false,
        );
    }
    if (!ready) throw new Error(`next start did not answer on ${origin} — did you run "npm run build"?`);

    const table = {};
    for (const [route, label] of ROUTES) {
        const html = await (await fetch(origin + route)).text();
        table[`${route} — ${label}`] = countInlineFlightScripts(html);
    }
    console.log(`next ${require('next/package.json').version}, react ${require('react/package.json').version}`);
    console.table(table);
} finally {
    server.kill();
}
