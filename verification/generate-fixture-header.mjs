import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {fixtureBytes} from './onnx-reshape-fixture.mjs';
assert.equal(process.argv.length,3);
const bytes=fixtureBytes();
assert.equal(createHash('sha256').update(bytes).digest('hex'),'c38b1af101681cd780b06debeac95aaa8db8ae86c00cab6fa489d7d7001ff0d9');
writeFileSync(process.argv[2],'static const unsigned char fixture_model[] = {'+[...bytes].join(',')+'};\n',{flag:'wx'});
