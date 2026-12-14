// Focused regression: actual frontend functions, no live data or browser calls.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8');
const fn=name=>{let a=src.indexOf('function '+name+'(');assert(a>=0);let b=src.indexOf('function ',a+9);return src.slice(a,b<0?undefined:b).trim().replace(/\s+async$/,'')};
let fields,submitted,messages,body;
const context={ $:s=>fields[s],toast:s=>messages.push(s),action:(...x)=>submitted.push(x),E:String,bookCar:()=>'',placePicker:()=>'',odometerField:()=>'',keyReturnFields:()=>'',modal:(t,h)=>body=h,S:{bookings:[{id:'b',vehicle:'1'}],places:[]},vby:()=>({id:'1',mileage_required:true}),placeValues:el=>el.values,placeName:v=>v};
vm.createContext(context);
for(const n of ['keyReturnChange','submitReturn','ret','syncReturnMileage','placeRender']) vm.runInContext(fn(n),context);
function reset(){fields={'#tripKm':{value:'',focus(){}},'#keyWhere':{value:'柜1'},'#keyOther':{value:''},'#keyReason':{value:''},'#parking':{value:'@place:a'},'#returnConfirm':{}};submitted=[];messages=[];}
reset();context.ret('b');assert(!body.includes('id="keys"'));assert(body.includes('确认还车及归还钥匙'));
context.submitReturn('b');assert.equal(submitted.length,0);assert(messages.length);
fields['#tripKm'].value='12345';context.syncReturnMileage();assert.equal(fields['#returnConfirm'].disabled,false);context.submitReturn('b');assert.equal(submitted.length,1);assert.equal(submitted[0][2].keys,true);assert.equal(submitted[0][2].key_location,'柜1');
reset();fields['#tripKm'].value='12345';fields['#keyWhere'].value='__missing';context.keyReturnChange();assert.equal(fields['#returnConfirm'].textContent,'确认停车并上报钥匙异常');context.submitReturn('b');assert.equal(submitted.length,0);fields['#keyReason'].value='钥匙待找回';context.submitReturn('b');assert.equal(submitted[0][2].keys,false);assert.equal(submitted[0][2].key_missing,true);
reset();fields['#tripKm'].value='12345';fields['#keyWhere'].value='__other';context.submitReturn('b');assert.equal(submitted.length,0);
let nodes={};const el={dataset:{multiple:'0',picker:'parking'},values:['旧停车位置'],querySelector:s=>nodes[s]??=( {})};context.placeRender(el);assert.equal(nodes['.place-expand'].hidden,true);assert(nodes['.place-chosen'].innerHTML.includes('修改'));el.values=[];context.placeRender(el);assert.equal(nodes['.place-expand'].hidden,false);
console.log('PASS: no duplicate checkbox, blank mileage rejected, normal return, missing-key reporting, custom location required, single parking edit');
