import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/data.js';
import {seasonData} from '../src/season-data.js';
import {monthKey,shiftMonth,seasonFor,validateSeasonData} from '../src/seasons.js';
import {matchesSeason,seasonCalendar} from '../src/season-ui.js';
import {today} from '../src/domain.js';
test('season candidate has49 explicit form matches,44 groups, twelve nonbinary months and evidence',()=>{
 assert.deepEqual(validateSeasonData(seasonData,catalog),{profiles:44,mapped:49});
 for(const mutate of [d=>d.profiles[0].months[0].freshHarvest=false,d=>d.profiles[0].months[0].month=13,d=>d.profiles[0].evidence[0].sourceId='unknown',d=>d.profiles.push(d.profiles[0])]){const d=structuredClone(seasonData);mutate(d);assert.throws(()=>validateSeasonData(d,catalog));}
});
test('asparagus May/December and carrot storage preserve unknown versus documented',()=>{
 const result=(id,key)=>seasonFor(seasonData,catalog,id,key);
 assert.ok(result('ing-asparges-groen','2026-05').facets.includes('freshHarvest'));
 assert.equal(result('ing-asparges-groen','2026-12').status,'unknown');
 assert.ok(result('ing-gulerod','2026-12').facets.includes('storageAvailability'));
 assert.equal(result('ing-gulerod','2026-05').status,'unknown');
 assert.deepEqual(result('tomat','2026-07').facets,['greenhouseHarvest']);
 assert.equal(result('ing-appelsin','2026-07').status,'unknown');
 assert.equal(result('ing-asparges-hvid','2026-05').profile.id,'asparges');
});
test('custom shadows, frozen/thawed/processed forms never inherit fresh calendar or actual origin',()=>{
 for(const opts of [{custom:true},{lot:{zone:'frys'}},{lot:{zone:'køl',phase:'thawed'}},{lot:{zone:'køl',phase:'cooked'}}])assert.equal(seasonFor(seasonData,catalog,'ing-gulerod','2026-12',opts).status,'not-applicable');
 assert.equal(seasonFor(seasonData,catalog,'passata','2026-07').status,'not-applicable');
 assert.equal(seasonFor(seasonData,catalog,'no-such-id','2026-07').status,'not-applicable');
 assert.equal(seasonFor(seasonData,catalog,'ing-dild','2026-07').profile.id,'dild');
 assert.equal(seasonFor(seasonData,catalog,'ing-gulerod','2026-12').origin,undefined);
});
test('calendar is year-aware, strict and independent of host timezone',()=>{
 assert.equal(shiftMonth('2026-12',1),'2027-01');assert.equal(shiftMonth('2027-01',-1),'2026-12');
 assert.equal(monthKey('2028-02-29'),'2028-02');for(const d of ['2026-02-29','2026-13-01','2026-04-31'])assert.throws(()=>monthKey(d));
 assert.equal(monthKey(today(new Date('2026-12-31T23:30:00Z'))),'2027-01');
 assert.equal(monthKey(today(new Date('2026-03-31T22:30:00Z'))),'2026-04');
 assert.equal(seasonFor(seasonData,{...catalog,'ing-gulerod':{...catalog['ing-gulerod'],family:'other'}},'ing-gulerod','2026-12').status,'unknown');
});
test('view filters are neutral for unknown data and cannot mutate stock or source evidence',()=>{
 const before=JSON.stringify(seasonData);
 assert.equal(matchesSeason('ing-gulerod','2026-12','documented',false,{zone:'køl'}),true);
 assert.equal(matchesSeason('ing-gulerod','2026-12','documented',false,{zone:'frys'}),false);
 assert.equal(matchesSeason('passata','2026-12','',false),true);
 assert.equal(matchesSeason('passata','2026-12','unknown',false),true);
 assert.match(seasonCalendar('2026-12'),/ikke varens faktiske oprindelse/);assert.equal(JSON.stringify(seasonData),before);
});
