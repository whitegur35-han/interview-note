import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'e2e',fullyParallel:false,workers:1,timeout:30000,use:{baseURL:process.env.APP_URL||'http://127.0.0.1:5174/',viewport:{width:1280,height:900},trace:'retain-on-failure'},reporter:'list'});
