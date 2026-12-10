import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const template = readFileSync(new URL('./kernels.atto', import.meta.url), 'utf8');
const compiler = process.argv[2];
const hostOnly = process.argv.length === 3 && compiler === '--oracle-only';
if (!compiler || process.argv.length !== 3) throw new Error('usage: node qualify.mjs /absolute/path/to/oresc (or --oracle-only)');
const executable = hostOnly ? null : resolve(compiler);
const work = mkdtempSync(join(tmpdir(), 'atto-yolo-guest-'));
const cases = [];
const filters = [[1,2,3,4],[1,-1,1,-1]];
let guestRuns = 0;
let compiledMutants = 0;
function oracle(pixels) {
  const outputs = filters.map((weights, i) => pixels.reduce((sum, pixel, j) => sum + BigInt(pixel)*BigInt(weights[j]), i === 1 ? 4n : 0n));
  return [...outputs, outputs[0]*9n+outputs[1]];
}
function successful(program, args) {
  const r = spawnSync(program, args, {encoding:'utf8', timeout:30000});
  if (r.error || r.signal || r.status !== 0) throw new Error(program + ': ' + (r.error || r.signal || r.status) + '\n' + r.stderr);
}
function runCase(source, profile, fn, p, expected) {
  const src=join(work,'guest.atto'), obj=join(work,'guest.o'), bin=join(work,'guest');
  rmSync(obj,{force:true}); rmSync(bin,{force:true});
  writeFileSync(src, source + '\npub fnc main(): int { return '+fn+'('+p.join(',')+'); }\n');
  successful(executable,[...profile,src,obj]);
  assert.deepEqual([...readFileSync(obj).subarray(0,4)],[127,69,76,70]);
  successful('cc',[obj,'-o',bin]);
  const result=spawnSync(bin,[],{encoding:'utf8',timeout:5000});
  assert(!result.error && !result.signal, String(result.error || result.signal));
  assert.equal(result.status,expected, JSON.stringify({profile,fn,p,stderr:result.stderr}));
}
try {
  const seen = new Map();
  let mutationHits = [0,0,0];
  for (let n=0; n<81; n++) {
    const p = [0,1,2,3].map(i => Math.floor(n/3**i)%3);
    const [a,b,h] = oracle(p);
    assert(a>=0n && a<=20n && b>=0n && b<=8n && h>=0n && h<=188n);
    assert.equal(h/9n,a); assert.equal(h%9n,b);
    const pair = [a,b].join(',');
    assert(!seen.has(h) || seen.get(h) === pair);
    seen.set(h,pair);
    const [x,y,z,w] = p.map(BigInt);
    assert.deepEqual([x+2n*y+3n*z+4n*w,4n+x-y+z-w], [a,b]);
    mutationHits[0] += Number(x+2n*y+4n*z+3n*w !== a);
    mutationHits[1] += Number(4n+x+y+z-w !== b);
    mutationHits[2] += Number(8n*a+b !== h);
    for (const [index, fn] of ['conv_a','conv_b','head'].entries()) {
      cases.push({fn,p,expected:Number([a,b,h][index])});
    }
  }
  assert(cases.length===243 && mutationHits.every(n=>n>0));
  const mutants = [
    ['3*c + 4*d','4*c + 3*d','conv_a',[0,0,1,0],4,0],
    ['4 + a - b + c - d','4 + a + b + c - d','conv_b',[0,1,0,0],5,1],
    ['9*conv_a','8*conv_a','head',[1,0,0,0],13,2],
  ];
  for (const [from,to,fn,p,expected,index] of mutants) {
    assert.equal(template.split(from).length,2,'mutant must replace exactly one expression');
    assert.notEqual(Number(oracle(p)[index]),expected,'mutant needs a distinguishing witness');
    assert.notEqual(template.replace(from,to),template);
  }
  if (!hostOnly) {
    for (const profile of [[], ['--strict-aot']]) {
      for (const {fn,p,expected} of cases) {
        runCase(template,profile,fn,p,expected);
        guestRuns++;
      }
      for (const [from,to,fn,p,expected] of mutants) {
        runCase(template.replace(from,to),profile,fn,p,expected);
        compiledMutants++;
      }
    }
    assert.equal(guestRuns,486);
    assert.equal(compiledMutants,6);
  }
  console.log(JSON.stringify({mode:hostOnly?'oracle-only':'native-guest',inputs:81,oracleCases:cases.length,mutationHits,guestRuns,compiledMutants,distinctOutputPairs:seen.size}));
} finally { rmSync(work,{recursive:true,force:true}); }
