import { defineConfig } from '@playwright/test';
const qaPort=process.env.PASTOR_ONE_QA_PORT||'4180';
if(!['4180','4181'].includes(qaPort))throw new Error('Porta de QA não autorizada');
const qaOrigin=`http://127.0.0.1:${qaPort}`;
export default defineConfig({
  testDir:'./tests/visual',testMatch:'**/*.spec.mjs',
  fullyParallel:false,workers:1,retries:0,timeout:30000,
  outputDir:'artifacts/test-results',reporter:[['list']],
  snapshotPathTemplate:'{testDir}/baselines/{projectName}/{arg}{ext}',
  expect:{toHaveScreenshot:{animations:'disabled',maxDiffPixelRatio:0.002}},
  use:{baseURL:qaOrigin,locale:'pt-BR',timezoneId:'America/Sao_Paulo',
    colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block',trace:'off',video:'off',screenshot:'off'},
  projects:[
    {name:'desktop',use:{browserName:'chromium',viewport:{width:1440,height:1000}}},
    {name:'mobile',use:{browserName:'chromium',viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
  ],
  webServer:{command:`node node_modules/vite/bin/vite.js --config vite.config.mjs --port ${qaPort}`,url:`${qaOrigin}/studio/`,reuseExistingServer:false,timeout:30000,gracefulShutdown:{signal:'SIGTERM',timeout:5000}},
});
