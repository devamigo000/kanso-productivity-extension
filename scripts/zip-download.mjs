// Builds the zips offered for download on the website: Chrome and Edge with Kanso's fixed
// extension ID (see DOWNLOAD_KEY in wxt.config.ts), and Firefox. Output: .output/kanso-<version>-<browser>-download.zip
import { execSync } from 'node:child_process';

const env = { ...process.env, KANSO_DOWNLOAD: '1' };
for (const args of ['', '-b edge', '-b firefox --mv3']) {
  execSync(`npx wxt zip ${args}`, { stdio: 'inherit', env });
}
