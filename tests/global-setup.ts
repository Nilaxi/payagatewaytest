import fs from 'fs';

export default function globalSetup(): void {
  fs.rmSync('screenshots', { recursive: true, force: true });
  fs.mkdirSync('screenshots', { recursive: true });
}
