// Current generation checks include mandatory student/type, local PDF and API isolation.
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['node_modules/@playwright/test/cli.js','test','e2e/day2.spec.ts'],{stdio:'inherit',env:{...process.env,APP_URL:process.env.APP_URL||'http://127.0.0.1:5174/'}});
