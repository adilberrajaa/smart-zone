const test = require('node:test');
const assert = require('node:assert/strict');
const campus = require('../node-red/data/campus.js');

test('Seuils inclusifs et exclusifs', () => {
  for (const [key, values] of Object.entries({
    temperature:[14,15,18,26,30,31], humidite:[29,30,40,60,70,71]
  })) assert.deepEqual(values.map(v=>campus.severity(key,v)),[2,1,0,0,1,2]);
  assert.deepEqual([799,800,1199,1200].map(v=>campus.severity('co2',v)),[0,1,1,2]);
});

test('Une alerte par transition, priorité au niveau maximal', () => {
  let previous;
  function sample(device,value) {
    const {snapshot,alert} = campus.update({room:'A101',device,value},previous);
    previous=snapshot;
    return [snapshot.level,alert];
  }
  sample('temperature',21);
  sample('humidite',65);
  assert.deepEqual(sample('co2',1200),['critique','critique']);
  assert.deepEqual(sample('co2',1230),['critique',null]);
  assert.deepEqual(sample('co2',650),['attention','Retour à la normale']);
  assert.deepEqual(sample('humidite',55),['normal','Retour à la normale']);
});

test('Régulateurs indépendants et hystérésis', () => {
  for (const room of Object.keys(campus.rooms)) {
    for (const [device,target,on,dead,off] of [
      ['co2','ventilation',1000,800,799], ['temperature','chauffage',17.9,18,21]
    ]) {
      const cmd=(value,state)=>campus.regulate({room,device,value},{[target]:state});
      assert.deepEqual(cmd(on,'OFF'),{topic:`smartzone/${room}/${target}/set`,payload:'ON'});
      assert.equal(cmd(on,'ON'),null);
      assert.equal(cmd(dead,'ON'),null);
      assert.equal(cmd(dead,'OFF'),null);
      assert.equal(cmd(off,'ON').payload,'OFF');
    }
  }
  assert.equal(campus.command('A101','co2','ON'),null);
  assert.equal(campus.command('B201','chauffage','ON'),null);
  assert.equal(campus.valid({room:'A101',device:'co2',value:900},'smartzone/B202/co2/state'),false);
});
