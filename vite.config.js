import { defineConfig } from 'vite'
export default defineConfig({
  base:'./',
  server:{host:'127.0.0.1',port:5189,strictPort:true,watch:{ignored:['**/.cache/**','**/documentation/**','**/blender/**']}},
  build:{target:'es2022',chunkSizeWarningLimit:1050,rollupOptions:{output:{manualChunks(id){if(id.includes('node_modules/three'))return 'engine'}}}}
})
