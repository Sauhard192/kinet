import test from 'node:test';
import assert from 'node:assert/strict';
import { initialProject, validateProject, templateSnapshot, switchTemplate } from './model.js';
import { motionLayout } from './motion/index.js';

test('Ring Orbit separates card size and radius, preserves every slot and loops', () => {
  const p = initialProject();
  const a = motionLayout(p, 0);
  const b = motionLayout({...p, settings: {...p.settings, cardSize: 100}}, 0);
  assert.equal(a.cards.length, p.count);
  assert.equal(b.cards.length, p.count);
  assert.deepEqual(a.cards.map(c => [c.i,c.x,c.y,c.z]), b.cards.map(c => [c.i,c.x,c.y,c.z]));
  assert.ok(b.cards[0].width > a.cards[0].width);
  const c = motionLayout({...p, settings: {...p.settings, ringSize: p.settings.ringSize * 2}}, 0);
  a.cards.forEach((card,i) => {
    assert.equal(c.cards[i].width, card.width);
    assert.ok(Math.abs(Math.hypot(c.cards[i].x,c.cards[i].z) - p.settings.ringSize / 10) < 1e-9);
    assert.ok(Math.abs(Math.hypot(card.x,card.z) - p.settings.ringSize / 20) < 1e-9);
  });
  assert.deepEqual(motionLayout(p,p.duration).cards,a.cards);
  assert.notDeepEqual(motionLayout(p,p.duration / 4).cards,a.cards);
});

test('both Ring Orbit tilt axes rotate the whole composition, not individual poses', () => {
 const p=initialProject(), a=motionLayout(p,1);
 // tiltY is a hidden legacy setting; Tilt X and Tilt Z are the visible axes.
 for (const key of ['tiltX','tiltZ']) {
  const b=motionLayout({...p,settings:{...p.settings,[key]:60}},1);
  assert.deepEqual(a.cards,b.cards);
  assert.notDeepEqual(a.rotation,b.rotation);
 }
});

test('legacy active and inactive Showcase Stream settings migrate without losing media', () => {
 const p=initialProject();
 const legacy={...p,template:'Showcase Stream',media:[{src:'sample',width:100,height:100}],settings:{...p.settings,opening:40,tilt:-17}};
 delete legacy.settings.tiltX; delete legacy.settings.tiltY;
 legacy.templateStates={'Showcase Stream':templateSnapshot(legacy)};
 const result=validateProject(legacy);
 assert.equal(result.template,'Ring Orbit');
 assert.equal(result.settings.tilt,-17);
 assert.ok(Math.abs(result.settings.tiltX-Math.asin(.4)*180/Math.PI)<1e-9);
 assert.deepEqual(result.media,legacy.media);
 assert.ok(result.templateStates['Ring Orbit']);
 assert.equal(result.templateStates['Showcase Stream'],undefined);
 const inactive=validateProject({...switchTemplate(p,'Film Strip'),templateStates:legacy.templateStates});
 assert.equal(switchTemplate(inactive,'Ring Orbit').settings.tilt,-17);
});
