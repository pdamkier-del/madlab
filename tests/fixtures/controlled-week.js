import {blank} from '../../src/storage.js';
import {applyCommand} from '../../src/household.js';
import {dish,dateOffset} from '../../src/domain.js';
import {requiredEquipment,equipmentNames} from '../../src/recipe-eligibility.js';
import {constructWeekPlan,validateWeekPlan} from '../../src/week-planner.js';
import {runtimePlanningContext} from '../../src/week-planning-adapter.js';
export const date='2026-12-12',recipe='ml-ratatouille-beans',item='passata';
export const command=(s,id,kind,payload)=>({id,kind,date,expectedRevision:s.revision,payload});
export function controlledFixture(manual=undefined,shortage=500){let state=blank();state.equipment=requiredEquipment(recipe).map(k=>equipmentNames[k]);state=applyCommand(state,command(state,'approve','recipe-approval',{id:recipe,status:'approved'}));state.offers=[{item,pack:500,price:20,store:'Synthetic',from:date,to:dateOffset(date,10),member:false}];state.lots=Object.entries(dish(recipe,4).need).flatMap(([key,q],i)=>{const quantity=key===item?q-shortage:q;return quantity>0?[{id:'lot'+i,item:key,quantity,zone:'skab',acquired:date,useBy:dateOffset(date,10),unitPrice:1,litresPerUnit:0}]:[]});if(manual!==undefined)state=applyCommand(state,command(state,'manual','manual-set',{item,quantity:manual,note:'Synthetic manual note',store:'Synthetic manual store'}));const request={version:1,start:date,revision:state.revision,eligibleRecipeIds:[recipe],approvals:{[recipe]:'approved'},slots:[{id:'slot',portions:4}],purchaseFacts:{passata:{zone:'skab',useBy:dateOffset(date,10),litresPerUnit:0,source:'Synthetic measurement'}},budgetOre:10000};const plan=constructWeekPlan(state,request,[recipe]);return {state,request,plan,validation:validateWeekPlan(state,request,plan,runtimePlanningContext(state))};}
