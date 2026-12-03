import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const css=read('css/style.css');
const js=['js/music.js','js/audio.js','js/guide.js','js/arrangement.js','js/export.js','js/app.js'].map(p=>read(p).replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
const html=read('index.html').replace('<link rel="stylesheet" href="css/style.css">','<style>'+css+'</style>').replace('<script type="module" src="js/app.js"></script>','<script type="module">'+js+'</script>');
writeFileSync(new URL('../BRICKTONICA-preview.html',import.meta.url),html);
