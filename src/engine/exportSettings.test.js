import test from 'node:test';
import assert from 'node:assert/strict';
import {exportDimensions,exportSummary,validExportSettings,exportDefaults,recordingType} from './exportSettings.js';
import {initialProject,ratios} from './model.js';
test('export resolutions follow the shorter-edge convention and use even pixel dimensions',()=>{
 assert.deepEqual(exportDimensions('16:9',1080),{width:1920,height:1080});
 assert.deepEqual(exportDimensions('9:16',1080),{width:1080,height:1920});
 assert.deepEqual(exportDimensions('1:1',2160),{width:2160,height:2160});
 assert.deepEqual(exportDimensions('16:9',1440),{width:2560,height:1440});
 for(const ratio of Object.keys(ratios))for(const size of [720,1080,1440,2160]){
  const d=exportDimensions(ratio,size);assert.equal(d.width%2,0);assert.equal(d.height%2,0);assert.equal(Math.min(d.width,d.height),size);
 }
});
test('remembered export preferences accept only supported choices',()=>{
 assert.deepEqual(validExportSettings(null),exportDefaults);
 assert.deepEqual(validExportSettings({format:'PNG',resolution:999,fps:120,loops:0}),exportDefaults);
 const choices={format:'WebM',resolution:2160,fps:60,loops:4};assert.deepEqual(validExportSettings(choices),choices);
});
test('loop duration, file estimate and empty-slot count use active project slots',()=>{
 const p={...initialProject(),duration:7.5,count:3,media:[{src:'image'},null,{src:''},{src:'hidden'}]};
 const a=exportSummary(p,{...exportDefaults,loops:1}),b=exportSummary(p,{...exportDefaults,loops:4});
 assert.equal(a.emptySlots,2);assert.equal(b.duration,30);assert.ok(Math.abs(b.estimatedBytes-a.estimatedBytes*4)<=3);
 assert.ok(exportSummary(p,{...exportDefaults,fps:60}).bitrate>a.bitrate);
});
test('MP4 selects native encoding or WebM conversion without disguising unsupported formats',()=>{
 assert.equal(recordingType('MP4',t=>t==='video/mp4').convert,false);
 assert.deepEqual(recordingType('MP4',t=>t==='video/webm'),{mimeType:'video/webm',convert:true});
 assert.deepEqual(recordingType('WebM',t=>t==='video/webm'),{mimeType:'video/webm',convert:false});
 assert.throws(()=>recordingType('WebM',t=>t==='video/mp4'),/unavailable/);
});
