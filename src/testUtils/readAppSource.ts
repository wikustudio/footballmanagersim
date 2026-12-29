import fs from 'node:fs';
import path from 'node:path';

/**
 * Reads `src/App.tsx` concatenated with all extracted domain hooks under `src/hooks/`
 * so architectural source-contract tests continue verifying live handlers after modular decomposition.
 */
export function readAppWithHooksSource(rootDir: string = process.cwd()): string {
  const appPath = path.resolve(rootDir, 'src/App.tsx');
  const hooksDir = path.resolve(rootDir, 'src/hooks');
  const parts: string[] = [fs.readFileSync(appPath, 'utf-8')];
  if (fs.existsSync(hooksDir)) {
    for (const file of fs.readdirSync(hooksDir).sort()) {
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        parts.push(fs.readFileSync(path.join(hooksDir, file), 'utf-8'));
      }
    }
  }
  return parts.join('\n');
}
