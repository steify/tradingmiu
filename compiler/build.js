'use strict';

const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const configPath = path.join(__dirname, 'tsconfig.json');
const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
if (configFile.error) {
  console.error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'));
  process.exit(1);
}

const config = ts.parseJsonConfigFileContent(configFile.config, ts.sys, __dirname);
const outDir = path.resolve(__dirname, config.options.outDir || 'dist');
fs.rmSync(outDir, { recursive: true, force: true });

const program = ts.createProgram(config.fileNames, config.options);
const diagnostics = ts.getPreEmitDiagnostics(program);
if (diagnostics.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    getCanonicalFileName: (fileName) => fileName,
    getNewLine: () => ts.sys.newLine,
  }));
  process.exit(1);
}

const result = program.emit();
if (result.emitSkipped) {
  console.error('TypeScript não gerou os arquivos do compilador.');
  process.exit(1);
}
