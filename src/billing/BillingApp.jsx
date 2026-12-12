import {useEffect, useRef, useState} from 'react';
import './BillingApp.css';
const money = minor => new Intl.NumberFormat('en-AE', {style:'currency',currency:'AED'}).format(minor / 100);
const date = seconds => seconds ? new Date(seconds * 1000).toLocaleDateString('en-AE', {day:'numeric',month:'short',year:'numeric'}) : '—';
const label = status => status.replaceAll('_',' ');
async function api(path, options = {}) {
  const response = await fetch(path, {...options, headers:{'Content-Type':'application/json',...options.headers}});
  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) throw new Error('The payment server is unavailable on this host. Open the hosted Power Gym site.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to complete this request.');
  return result;
}
const post = (path, data = {}) => api(path,{method:'POST',body:JSON.stringify(data)});
function Frame({children,staff = false}) {
  return <div className="billing-app"><header className="billing-header"><a href="/" aria-label="Power Gym home"><img src="/assets/powergym/logo.svg" alt="Power Gym"/></a><span>{staff ? 'MEMBERSHIP DESK' : 'YOUR MEMBERSHIP'}</span><a href="/">Back to gym</a></header><main className="billing-main">{children}</main><footer className="billing-footer">Power Gym, Al Karama · <a href="mailto:info@powergymuae.com">info@powergymuae.com</a> · <a href="tel:+971566631355">+971 56 663 1355</a></footer></div>;
}
function Notice({children,error=false}) {return <div role={error?'alert':'status'} className={`billing-notice ${error?'is-error':''}`}>{children}</div>;}
function Staff() {
  const [config,setConfig]=useState(null),[offers,setOffers]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[detail,setDetail]=useState(null),[created,setCreated]=useState(null),[copied,setCopied]=useState('');
  const [amount,setAmount]=useState(''),[months,setMonths]=useState('3');
  const requestId=useRef(crypto.randomUUID());
  async function refresh() {
    const [settings,records]=await Promise.all([api('/api/staff/config'),api('/api/staff/offers')]);
    setConfig(settings);setOffers(records.offers);setLoading(false);
  }
  useEffect(()=>{refresh().catch(e=>{setError(e.message);setLoading(false);});},[]);
  async function create(event) {
    event.preventDefault();setBusy(true);setError('');setCopied('');
    const values=Object.fromEntries(new FormData(event.currentTarget));
    try {const result=await post('/api/staff/offers',{...values,requestId:requestId.current});setCreated(result.offer);requestId.current=crypto.randomUUID();await refresh();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function show(id){setError('');try{setDetail(await api(`/api/staff/offers/${id}`));}catch(e){setError(e.message);}}
  async function action(id,verb){setBusy(true);setError('');try{await post(`/api/staff/offers/${id}/${verb}`);await refresh();await show(id);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function copy(offer) {
    try {await navigator.clipboard.writeText(`${location.origin}/join/${offer.token}`);setCopied(offer.id);}catch{setError('Copy is unavailable. Select and copy the link shown below.');}
  }
  const total=Number(amount)*Number(months);
  return <Frame staff><div className="billing-title"><p className="billing-eyebrow">POWER GYM / STAFF</p><h1>Membership payments</h1><p>Create a fixed-term plan. Share the link. Follow every payment.</p></div>
    {error&&<Notice error>{error}</Notice>}
    {loading&&<Notice>Loading your membership desk…</Notice>}
    {!loading&&!config&&<div className="billing-card"><h2>Staff sign-in required</h2><p>Use vignesh.teach01@gmail.com to access this desk.</p><a className="billing-button" href="/signin-with-chatgpt?return_to=%2Fstaff%2Fmemberships" target="_top">Sign in</a></div>}
    {config&&<><div className="billing-mode"><strong>{config.mode==='test'?'TEST MODE':'LIVE MODE'}</strong><span>{config.ready?'Stripe checkout is available.':'Payment collection is disabled.'}</span></div>
      {!config.ready&&<Notice>Setup is incomplete. You can prepare membership drafts, but customers cannot pay yet. {(!config.checks.stripeKey||!config.checks.webhookSecret)&&'Stripe credentials and webhook verification are required. '} {!config.checks.publicEndpoint&&'A publicly reachable checkout and webhook endpoint is required.'}</Notice>}
      <div className="billing-columns"><section className="billing-card"><h2>Create membership link</h2><p className="billing-muted">Enter the final monthly price, including any applicable tax. Links expire after 7 days; an opened Stripe checkout lasts up to 24 hours.</p>
        <form onSubmit={create} onChange={()=>{requestId.current=crypto.randomUUID();}}>
          <label>Customer name<input name="name" required maxLength={100} autoComplete="name" placeholder="Full name"/></label>
          <label>Customer email<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="customer@example.com"/></label>
          <div className="billing-form-row"><label>Monthly amount (AED)<input name="monthlyAmount" type="number" min="2" max="10000" step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label>
          <label>Membership term<select name="months" value={months} onChange={e=>setMonths(e.target.value)}><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></label></div>
          <div className="billing-total"><span>Total commitment</span><strong>{Number.isFinite(total)&&total>0?money(Math.round(total*100)):'AED —'}</strong><small>One payment at checkout, then {Number(months)-1} monthly payments. No automatic renewal.</small></div>
          <button className="billing-button" disabled={busy}>{busy?'Saving…':config.ready?'Create payment link':'Create membership draft'}</button>
        </form>
      </section><section className="billing-card billing-how"><h2>Clear terms. Fixed finish.</h2><ol><li><strong>Set the plan</strong><span>Choose the agreed AED amount and 3, 6 or 12 months.</span></li><li><strong>Share the personal link</strong><span>The customer reviews the total and authorises monthly card payments through Stripe.</span></li><li><strong>Track the payments</strong><span>The first payment is taken at checkout. Stripe schedules the remaining payments and stops at the end of the term.</span></li></ol><p className="billing-muted">Failed payments remain visible for follow-up. Retrying an unpaid invoice does not extend the membership term.</p></section></div>
      {created&&<section className="billing-card billing-created" aria-live="polite"><h2>{config.ready?'Membership link ready':'Membership draft ready'}</h2><p>{created.name} · {money(created.amount_minor)} × {created.months} payments</p><input aria-label="Membership link" readOnly value={`${location.origin}/join/${created.token}`} onFocus={e=>e.target.select()}/><div className="billing-actions"><button className="billing-button" onClick={()=>copy(created)} disabled={!config.ready}>{copied===created.id?'Copied':'Copy payment link'}</button><a href={`/join/${created.token}`} target="_blank" rel="noreferrer">Preview customer page</a></div></section>}
      <section className="billing-card billing-records"><div className="billing-section-title"><h2>Membership records</h2><button onClick={()=>refresh().catch(e=>setError(e.message))}>Refresh list</button></div>
        {!offers.length?<p className="billing-empty">No memberships yet. Create the first plan above.</p>:<div className="billing-table-wrap"><table><thead><tr><th>Customer</th><th>Plan</th><th>Payments</th><th>Status</th><th>Created</th><th>Details</th></tr></thead><tbody>{offers.map(o=><tr key={o.id}><td><strong>{o.name}</strong><small>{o.email}</small></td><td>{money(o.amount_minor)} / month<small>{o.months} months · {o.mode}</small></td><td>{o.paid_count} / {o.months} paid{Number(o.failed_count)>0&&<small className="billing-failed">{o.failed_count} needs attention</small>}</td><td><span className="billing-badge">{label(o.status)}</span>{o.last_error&&<small className="billing-failed">Setup needs attention</small>}</td><td>{date(o.created_at)}</td><td><button onClick={()=>show(o.id)}>View</button></td></tr>)}</tbody></table></div>}
      </section>
      {detail&&<section className="billing-card" aria-label="Membership details"><div className="billing-section-title"><h2>{detail.offer.name}</h2><button onClick={()=>setDetail(null)}>Close details</button></div><p>{detail.offer.email} · {money(detail.offer.amount_minor)} monthly for {detail.offer.months} months</p>
        {detail.offer.last_error&&<Notice error>{detail.offer.last_error}</Notice>}
        <dl className="billing-details"><div><dt>Status</dt><dd>{label(detail.offer.status)}</dd></div><div><dt>Next billing date</dt><dd>{date(detail.offer.next_payment_at)}</dd></div><div><dt>Term ends</dt><dd>{date(detail.offer.term_end)}</dd></div><div><dt>Payment authorisation</dt><dd>{date(detail.offer.consent_at)}</dd></div></dl>
        <div className="billing-actions"><button disabled={busy||!config.checks.stripeKey} onClick={()=>action(detail.offer.id,'refresh')}>Refresh Stripe status</button>{!detail.offer.checkout_started_at&&detail.offer.status!=='revoked'&&<button disabled={busy} onClick={()=>action(detail.offer.id,'revoke')}>Revoke unused link</button>}<button disabled={!config.ready||detail.offer.status==='revoked'} onClick={()=>copy(detail.offer)}>{copied===detail.offer.id?'Copied':'Copy link'}</button></div>
        {detail.payments.length?<ul className="billing-payment-list">{detail.payments.map(p=><li key={p.id}><div><strong>{money(p.amount_minor)} · {label(p.status)}</strong><small>{p.kind==='initial'?'First payment':'Monthly renewal'} · {date(p.occurred_at)}</small></div>{p.invoice_url&&<a href={p.invoice_url} target="_blank" rel="noreferrer">View invoice</a>}</li>)}</ul>:<p className="billing-muted">No confirmed payments recorded yet.</p>}
      </section>}
    </>}
  </Frame>;
}
function Customer({token}) {
  const [offer,setOffer]=useState(null),[error,setError]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false);
  const returned = new URLSearchParams(location.search).get('checkout');
  useEffect(()=>{
    let canceled=false, timer, attempts=0;
    const load=async()=>{try{const data=await api(`/api/membership/${token}`);if(canceled)return;setOffer(data);if(returned==='complete'&&['checkout_open','paid'].includes(data.status)&&attempts++<12)timer=setTimeout(load,5000);}catch(e){if(!canceled)setError(e.message);}};
    load();return()=>{canceled=true;clearTimeout(timer);};
  },[token,returned]);
  async function checkout(event){event.preventDefault();setBusy(true);setError('');try{const result=await post(`/api/membership/${token}/checkout`,{consent});if(!result.url?.startsWith('https://checkout.stripe.com/'))throw new Error('Invalid checkout destination.');location.assign(result.url);}catch(e){setError(e.message);setBusy(false);}}
  const paid=offer&&['paid','scheduled','active','past_due','unpaid','completed','canceled','released','aborted'].includes(offer.status);
  const expired=offer&&(['revoked','expired'].includes(offer.status)||offer.expiresAt<Date.now()/1000);
  return <Frame><div className="billing-customer"><div className="billing-title"><p className="billing-eyebrow">YOUR NEXT CHAPTER</p><h1>Make progress.<br/>Month by month.</h1><p>Your Power Gym membership, with a clear finish date.</p></div>{error&&<Notice error>{error}</Notice>}{!offer&&!error&&<Notice>Loading your membership…</Notice>}
    {offer&&<section className="billing-card"><div className="billing-section-title"><h2>{offer.months}-month membership</h2>{offer.mode==='test'&&<span className="billing-badge">TEST · No real payments</span>}</div><div className="billing-price">{money(offer.amountMinor)}<span>per month</span></div><dl className="billing-details"><div><dt>Number of payments</dt><dd>{offer.months}</dd></div><div><dt>Total commitment</dt><dd>{money(offer.totalMinor)}</dd></div><div><dt>Renewal after the term</dt><dd>None</dd></div></dl>
      {paid?<><Notice>{offer.status==='paid'?'Your first payment is confirmed. Your monthly schedule is being finalised.':`Membership status: ${label(offer.status)}.`}</Notice><p>Next billing date: {date(offer.nextPaymentAt)}<br/>Term ends: {date(offer.termEnd)}</p><p>Contact our team if you need help with your membership or a payment.</p></>:expired?<Notice error>This link is no longer available. Please ask Power Gym for a new membership link.</Notice>:!offer.ready?<Notice>Online payments are not available yet. Contact Power Gym to arrange your membership.</Notice>:<form onSubmit={checkout}>
        {returned==='complete'&&<Notice>Stripe checkout has finished. Payment confirmation is still being processed; please wait before trying again.</Notice>}
        {returned==='cancelled'&&<Notice>You returned from checkout. You can continue when you are ready.</Notice>}
        <p className="billing-agreement">{offer.agreement}</p><label className="billing-consent"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I agree to the fixed-term payment plan above and authorise the scheduled card payments.</span></label>
        <button className="billing-button" disabled={!consent||busy||returned==='complete'}>{busy?'Opening secure checkout…':`Continue to Stripe · ${money(offer.amountMinor)}`}</button><p className="billing-muted">Card details are entered securely on Stripe. Power Gym does not store your card number.</p>
      </form>}
      <p className="billing-merchant">Payments are processed by Body Perfect Holistic Dieting &amp; Weight Control Services LLC. Your card statement may show BODYPERFECT CLINIC.</p>
    </section>}</div></Frame>;
}
export default function BillingApp(){const match=location.pathname.match(/^\/join\/([0-9a-f]{64})$/);return match?<Customer token={match[1]}/>:<Staff/>;}
