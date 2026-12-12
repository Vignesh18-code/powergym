import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createLocalDatabase} from './sqlite-d1.mjs';
import worker,{handleApi,fulfilCheckout,processEvent,requireStaff,checkOrigin,configuration} from '../server/index.js';
import {parseOffer,addCalendarMonth,checkoutParameters,scheduleParameters,verifyWebhook,nowSeconds,TERMS_VERSION} from '../server/billing.js';
const id='00000000-0000-4000-8000-000000000001';
const token='a'.repeat(64);
const envBase={BILLING_MODE:'test',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture'};
const req=(path,body,staff=true)=>new Request('https://gym.test'+path,{method:body?'POST':'GET',headers:{Origin:'https://gym.test','Content-Type':'application/json',...(staff?{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'vignesh.teach01@gmail.com'}:{})},...(body?{body:JSON.stringify(body)}:{})});
async function fixture(months=3) {
 const db=createLocalDatabase(), now=nowSeconds();
 await db.prepare(`INSERT INTO membership_offers (id,token,name,email,amount_minor,months,mode,created_at,expires_at,created_by,terms_version,updated_at,checkout_id,checkout_started_at,consent_at) VALUES (?,?,?,?,?,?,'test',?,?,?,?,?,'cs_test_fixture',?,?)`).bind(id,token,'Test Member','member@example.com',25000,months,now,now+86400,'owner',TERMS_VERSION,now,now,now).run();
 const get=()=>db.prepare('SELECT * FROM membership_offers WHERE id=?').bind(id).first();
 const session={id:'cs_test_fixture',mode:'payment',status:'complete',payment_status:'paid',amount_total:25000,currency:'aed',livemode:false,customer:'cus_fixture',payment_intent:'pi_fixture',metadata:{application:'powergym',offer_id:id}};
 const intent={id:'pi_fixture',status:'succeeded',customer:'cus_fixture',payment_method:'pm_fixture',amount_received:25000,latest_charge:{created:now}};
 let schedule=null, invoice={id:'in_fixture',parent:{subscription_details:{subscription:'sub_fixture'}},customer:'cus_fixture',currency:'aed',amount_paid:25000,amount_due:25000,status:'paid',created:now,status_transitions:{paid_at:now},attempt_count:1};
 const calls=[];
 const api=async(path,data,key)=>{calls.push({path,data,key});
  if(path.startsWith('checkout/sessions/'))return session;
  if(path.startsWith('payment_intents/'))return intent;
  if(path.startsWith('subscription_schedules?'))return {data:schedule?[schedule]:[],has_more:false};
  if(path==='prices')return {id:'price_fixture'};
  if(path==='subscription_schedules'){schedule={id:'sub_sched_fixture',end_behavior:'cancel',status:'not_started',subscription:null,metadata:{application:'powergym',offer_id:id},phases:[{start_date:data.start_date,end_date:data.start_date+months*30*86400}]};return schedule;}
  if(path.startsWith('subscription_schedules/'))return schedule;
  if(path.startsWith('subscriptions/'))return {id:'sub_fixture',schedule:'sub_sched_fixture',status:invoice.status==='paid'?'active':'past_due',items:{data:[{current_period_end:now+86400}]}};
  if(path.startsWith('invoices/'))return invoice;
  throw new Error(`Unexpected Stripe path ${path}`);
 };
 return {db,get,api,calls,session,intent,setInvoice(v){invoice={...invoice,...v};},setSchedule(v){schedule={...schedule,...v};}};
}
test('fixed-term amounts use integer fils and reject unsupported terms or malformed values',()=>{
 assert.equal(parseOffer({monthlyAmount:'199.99',months:12,name:'A',email:'a@example.com'}).amountMinor,19999);
 for(const value of ['-1','1e3','2.005','10001','Infinity','1']) assert.throws(()=>parseOffer({monthlyAmount:value,months:3,name:'A',email:'a@example.com'}));
 for(const months of [1,2,4,0]) assert.throws(()=>parseOffer({monthlyAmount:'100',months,name:'A',email:'a@example.com'}));
});
test('calendar-month renewal dates handle month ends and leap years',()=>{
 const next=s=>new Date(addCalendarMonth(Date.parse(s)/1000)*1000).toISOString();
 assert.equal(next('2028-01-31T10:30:00Z'),'2028-02-29T10:30:00.000Z');
 assert.equal(next('2027-01-31T10:30:00Z'),'2027-02-28T10:30:00.000Z');
 assert.equal(next('2026-12-15T00:00:00Z'),'2027-01-15T00:00:00.000Z');
});
test('Checkout displays the commitment, saves the card for off-session payments, and charges only one instalment',async()=>{
 const f=await fixture(6),o=await f.get(),p=checkoutParameters(o,'https://gym.test');
 assert.equal(p.mode,'payment');assert.equal(p.line_items[0].price_data.unit_amount,25000);
 assert.equal(p.payment_intent_data.setup_future_usage,'off_session');assert.match(p.custom_text.submit.message,/5 monthly payments/);assert.match(p.custom_text.submit.message,/1500.00/);
 assert.equal(p.metadata.terms_version,TERMS_VERSION);f.db.close();
});
for(const months of [3,6,12])test(`${months}-month membership schedules exactly ${months-1} renewals and cancels automatically`,async()=>{
 const f=await fixture(months);await fulfilCheckout(f.db,envBase,'cs_test_fixture',f.api);
 const create=f.calls.find(c=>c.path==='subscription_schedules');assert.equal(create.data.end_behavior,'cancel');assert.equal(create.data.phases[0].duration.interval_count,months-1);assert.equal(create.data.phases[0].proration_behavior,'none');
 assert.equal((await f.get()).status,'scheduled');assert.equal((await f.db.prepare('SELECT COUNT(*) n FROM billing_payments').first()).n,1);
 await fulfilCheckout(f.db,envBase,'cs_test_fixture',f.api);assert.equal(f.calls.filter(c=>c.path==='subscription_schedules').length,1);f.db.close();
});
test('unsigned, modified, malformed and stale webhooks are rejected; key rotation signatures work',async()=>{
 const raw=JSON.stringify({id:'evt_1'}),t=nowSeconds(),sig=createHmac('sha256','whsec_fixture').update(`${t}.${raw}`).digest('hex');
 assert.equal((await verifyWebhook(raw,`t=${t},v1=${'0'.repeat(64)},v1=${sig}`,'whsec_fixture')).id,'evt_1');
 await assert.rejects(verifyWebhook(raw+' ',`t=${t},v1=${sig}`,'whsec_fixture'));
 await assert.rejects(verifyWebhook(raw,`t=${t},v1=${sig}`,'whsec_fixture',t+301));
 await assert.rejects(verifyWebhook(raw,null,'whsec_fixture'));
});
test('staff authorisation, CSRF and missing configuration fail closed',async()=>{
 assert.throws(()=>requireStaff(req('/api/staff/offers',null,false),{}));
 assert.throws(()=>requireStaff(new Request('https://gym.test',{headers:{'oai-authenticated-user-id':'x','oai-authenticated-user-email':'other@example.com'}}),{}));
 assert.throws(()=>checkOrigin(new Request('https://gym.test',{headers:{Origin:'https://evil.test','Content-Type':'application/json'}})));
 assert.equal(configuration(envBase).ready,false);
 const f=await fixture();const r=await worker.fetch(req(`/api/membership/${token}/checkout`,{consent:true},false),{...envBase,DB:f.db});assert.equal(r.status,503);f.db.close();
});
test('staff can create an idempotent draft but another payload cannot reuse its request ID',async()=>{
 const db=createLocalDatabase(),env={DB:db},data={requestId:id,name:'Test Member',email:'member@example.com',monthlyAmount:'250',months:3};
 assert.equal((await handleApi(req('/api/staff/offers',data),env)).status,201);
 assert.equal((await handleApi(req('/api/staff/offers',data),env)).status,200);
 await assert.rejects(handleApi(req('/api/staff/offers',{...data,monthlyAmount:'500'}),env));
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM membership_offers').first()).n,1);db.close();
});
test('a schedule API failure is not acknowledged, and retry records only one initial payment',async()=>{
 const f=await fixture(),event={id:'evt_retry',type:'checkout.session.completed',livemode:false,created:nowSeconds(),data:{object:{id:'cs_test_fixture'}}};
 await assert.rejects(processEvent(f.db,envBase,event,async(...args)=>{if(args[0]==='subscription_schedules')throw new Error('temporary outage');return f.api(...args);}));
 assert.equal(await f.db.prepare('SELECT id FROM stripe_events').first(),null);
 await processEvent(f.db,envBase,event,f.api);await processEvent(f.db,envBase,event,f.api);
 assert.equal((await f.db.prepare('SELECT COUNT(*) n FROM billing_payments').first()).n,1);
 assert.equal((await f.db.prepare('SELECT COUNT(*) n FROM stripe_events').first()).n,1);f.db.close();
});
test('a lost schedule response recovers by metadata without creating another schedule',async()=>{
 const f=await fixture();let fail=true;
 const api=async(...args)=>{const result=await f.api(...args);if(args[0]==='subscription_schedules'&&fail){fail=false;throw new Error('response lost');}return result;};
 await assert.rejects(fulfilCheckout(f.db,envBase,'cs_test_fixture',api));await fulfilCheckout(f.db,envBase,'cs_test_fixture',api);
 assert.equal(f.calls.filter(c=>c.path==='subscription_schedules').length,1);assert.equal((await f.get()).schedule_id,'sub_sched_fixture');f.db.close();
});
test('failed invoices are tracked and a delayed failure cannot downgrade a paid invoice',async()=>{
 const f=await fixture();await fulfilCheckout(f.db,envBase,'cs_test_fixture',f.api);f.setSchedule({status:'active',subscription:'sub_fixture'});f.setInvoice({status:'open',attempted:true});
 const event=(id,type)=>({id,type,created:nowSeconds(),livemode:false,data:{object:{id:'in_fixture'}}});
 await processEvent(f.db,envBase,event('evt_fail','invoice.payment_failed'),f.api);
 assert.equal((await f.db.prepare("SELECT status FROM billing_payments WHERE id='in_fixture'").first()).status,'failed');
 f.setInvoice({status:'paid'});await processEvent(f.db,envBase,event('evt_paid','invoice.paid'),f.api);await processEvent(f.db,envBase,event('evt_old','invoice.payment_failed'),f.api);
 assert.equal((await f.db.prepare("SELECT status FROM billing_payments WHERE id='in_fixture'").first()).status,'paid');f.db.close();
});
test('unpaid, wrong-amount and wrong-mode sessions never create schedules',async()=>{
 for(const change of [{payment_status:'unpaid'},{amount_total:1},{livemode:true}]){
  const f=await fixture();Object.assign(f.session,change);try{await fulfilCheckout(f.db,envBase,'cs_test_fixture',f.api);}catch{}
  assert.equal(f.calls.filter(c=>c.path==='subscription_schedules').length,0);f.db.close();
 }
});
test('late setup after the first renewal date requires review and never back-charges automatically',async()=>{
 const f=await fixture();f.intent.latest_charge.created=nowSeconds()-65*86400;
 await assert.rejects(fulfilCheckout(f.db,envBase,'cs_test_fixture',f.api));assert.equal(f.calls.filter(c=>c.path==='subscription_schedules').length,0);f.db.close();
});
test('checkout endpoint ignores client pricing and reuses the same Stripe session',async()=>{
 const f=await fixture();await f.db.prepare('UPDATE membership_offers SET checkout_id=NULL,checkout_started_at=NULL,consent_at=NULL').run();
 const env={...envBase,DB:f.db,APP_ORIGIN:'https://gym.test',BILLING_ENABLED:'true',BILLING_PUBLIC_ENDPOINT_READY:'true'};
 const originalFetch=globalThis.fetch,calls=[];
 globalThis.fetch=async(url,options)=>{
  calls.push({url,options});
  if(url.endsWith('/account'))return Response.json({id:'acct_1TPQXqCgrIH1pyKg'});
  if(url.endsWith('/checkout/sessions'))return Response.json({id:'cs_created',url:'https://checkout.stripe.com/c/test',livemode:false,status:'open'});
  if(url.endsWith('/checkout/sessions/cs_created'))return Response.json({id:'cs_created',url:'https://checkout.stripe.com/c/test',livemode:false,status:'open'});
  throw new Error('Unexpected API call');
 };
 try{
  assert.equal((await worker.fetch(req(`/api/membership/${token}/checkout`,{consent:false},false),env)).status,400);
  const first=await worker.fetch(req(`/api/membership/${token}/checkout`,{consent:true,amount_minor:1,months:999},false),env);assert.equal(first.status,200);
  const second=await worker.fetch(req(`/api/membership/${token}/checkout`,{consent:true},false),env);assert.equal(second.status,200);
  const create=calls.filter(c=>c.url.endsWith('/checkout/sessions'));assert.equal(create.length,1);
  assert.equal(create[0].options.body.get('line_items[0][price_data][unit_amount]'),'25000');
  assert.match(create[0].options.body.get('custom_text[submit][message]'),/2 monthly payments/);
  assert.equal((await f.get()).status,'checkout_open');
 }finally{globalThis.fetch=originalFetch;f.db.close();}
});
test('public membership summary omits customer PII and internal Stripe identifiers',async()=>{
 const f=await fixture();const response=await handleApi(req(`/api/membership/${token}`,null,false),{...envBase,DB:f.db});const data=await response.json();
 assert.equal(data.amountMinor,25000);assert.equal(data.months,3);
 for(const key of ['email','name','customer_id','checkout_id','token','id'])assert.equal(data[key],undefined);f.db.close();
});
test('staff and customer deep links serve the root shell without asset canonical redirects',async()=>{
 for(const path of ['/staff/memberships',`/join/${token}`]){
  let assetPath;const response=await worker.fetch(new Request('https://gym.test'+path),{ASSETS:{fetch:async request=>{assetPath=new URL(request.url).pathname;return new Response('<html>app</html>');}}});
  assert.equal(assetPath,'/');assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');
 }
});
