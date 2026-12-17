import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = process.cwd();

function loadTs(filePath, cache = new Map()) {
  const absPath = path.isAbsolute(filePath) ? filePath : path.join(root, filePath);
  if (cache.has(absPath)) return cache.get(absPath);
  const source = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: absPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      strict: true,
    },
  });
  const moduleObj = { exports: {} };
  cache.set(absPath, moduleObj.exports);
  const localRequire = (spec) => {
    if (spec.startsWith('@/')) {
      const p = path.join(root, spec.slice(2));
      return loadTs(`${p}.ts`, cache);
    }
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const p = path.resolve(path.dirname(absPath), spec);
      return loadTs(fs.existsSync(p) ? p : `${p}.ts`, cache);
    }
    return require(spec);
  };
  const fn = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
    { filename: absPath },
  );
  fn(moduleObj.exports, localRequire, moduleObj, absPath, path.dirname(absPath));
  return moduleObj.exports;
}

loadTs('scripts/pop-bot.ts');
