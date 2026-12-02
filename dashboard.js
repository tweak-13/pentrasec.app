/* PentraSec — public reconnaissance-first assessment workspace.
   Passive discovery is open to visitors. Active testing remains permission-scoped.
   No scan is represented as running until a scanner service is connected. */
(function () {
'use strict';
var main=document.getElementById('appMain'),app=document.getElementById('app'),viewLabel=document.getElementById('appView');
if(!main||!app)return;
var state={view:'overview',mode:'passive',profile:'web',target:'',authorised:false};
var passiveTools=[
 ['Subfinder','Discover publicly indexed subdomains from passive intelligence sources.','Passive discovery'],
 ['Certificate transparency','Review publicly logged TLS certificates and related hostnames.','Public records'],
 ['DNS records','Resolve public DNS records for the submitted domain.','DNS intelligence'],
 ['RDAP / WHOIS','Review publicly available domain registration and registrar metadata.','Registry intelligence']
];
var activeTools=[
 ['Subfinder','Discover subdomains within the explicitly authorised domain scope.','Discovery'],
 ['httpx','Probe in-scope hosts and identify live HTTP services and technologies.','Fingerprinting'],
 ['Katana','Crawl in-scope web applications to map URLs, routes and API paths.','Crawling'],
 ['Nuclei','Run curated vulnerability templates against explicitly authorised targets.','Vulnerability checks']
];
var infraTools=[
 ['Nmap','Identify reachable ports and services within an explicitly authorised IP/CIDR scope.','Service discovery'],
 ['Nuclei','Run approved infrastructure templates against explicitly authorised services.','Vulnerability checks']
];
function el(tag,attrs,kids){var n=document.createElement(tag);Object.keys(attrs||{}).forEach(function(k){if(k==='text')n.textContent=attrs[k];else if(k==='class')n.className=attrs[k];else n.setAttribute(k,attrs[k]);});(kids||[]).forEach(function(c){if(c)n.appendChild(typeof c==='string'?document.createTextNode(c):c);});return n;}
function toolCard(x){return el('article',{class:'engine-card'},[el('div',{class:'engine-card__top'},[el('span',{class:'engine-card__name',text:x[0]}),el('span',{class:'engine-card__type',text:x[2]})]),el('p',{class:'engine-card__desc',text:x[1]})]);}
function status(message,kind){var n=document.getElementById('assessmentStatus');if(n){n.className='assessment-status'+(kind?' assessment-status--'+kind:'');n.textContent=message;}}
function parseTarget(raw){var v=raw.trim();if(!v)return null;if(/^https?:\/\//i.test(v)){try{var u=new URL(v);if(!u.hostname||u.username||u.password)return null;return{value:u.origin,kind:'domain'};}catch(e){return null;}}
if(/^[a-z0-9.-]+$/i.test(v)&&v.indexOf('.')>0&&!v.includes('..'))return{value:v.toLowerCase(),kind:'domain'};
if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(v)){var o=v.split('.').map(Number);if(o.every(function(x){return x>=0&&x<=255;}))return{value:v,kind:'ip'};}
if(/^[0-9a-f:]+$/i.test(v)&&v.indexOf(':')>=0)return{value:v,kind:'ip'};return null;}
function overview(){
var target=el('input',{id:'assessmentTarget',type:'text',placeholder:'example.com',autocomplete:'url',spellcheck:'false','aria-describedby':'targetHelp'});target.value=state.target;target.addEventListener('input',function(){state.target=target.value;});
var mode=el('select',{id:'assessmentMode','aria-label':'Assessment mode'},[el('option',{value:'passive',text:'Public passive reconnaissance — no account required'}),el('option',{value:'active',text:'Active security testing — authorised targets only'})]);mode.value=state.mode;mode.addEventListener('change',function(){state.mode=mode.value;render();});
var profile=el('select',{id:'assessmentProfile','aria-label':'Assessment profile'},[el('option',{value:'web',text:'Web application'}),el('option',{value:'infrastructure',text:'Infrastructure / IP'})]);profile.value=state.profile;profile.addEventListener('change',function(){state.profile=profile.value;render();});
var consentInput=el('input',{id:'scopeConsent',type:'checkbox'});consentInput.checked=state.authorised;consentInput.addEventListener('change',function(){state.authorised=consentInput.checked;});
var consent=el('label',{class:'scope-consent',for:'scopeConsent'},[consentInput,el('span',{text:'I own this target or have explicit written permission to perform active security testing within its scope.'})]);
var fields=[el('div',{class:'assessment-field assessment-field--target'},[el('label',{for:'assessmentTarget',text:'Website, domain or IP address'}),target,el('p',{id:'targetHelp',class:'view-note',text:'Examples: example.com · https://example.com · 203.0.113.10'})]),el('div',{class:'assessment-field'},[el('label',{for:'assessmentMode',text:'Discovery mode'}),mode])];
if(state.mode==='active')fields.push(el('div',{class:'assessment-field'},[el('label',{for:'assessmentProfile',text:'Assessment profile'}),profile]));
var form=el('form',{class:'assessment-form',novalidate:'novalidate'},[
el('div',{class:'assessment-form__heading'},[el('span',{class:'label',text:state.mode==='passive'?'PUBLIC RECONNAISSANCE':'ACTIVE ASSESSMENT'}),el('h3',{text:'Define your target.'}),el('p',{text:state.mode==='passive'?'Start with publicly available domain intelligence. No account is required for passive discovery.':'Run deeper checks only against systems you own or are explicitly authorised to assess.'})]),
el('div',{class:'assessment-fields'},fields),
state.mode==='active'?consent:null,
el('button',{class:'btn btn--primary assessment-submit',type:'submit',text:state.mode==='passive'?'Start public discovery':'Prepare authorised assessment'}),
el('p',{id:'assessmentStatus',class:'assessment-status',role:'status','aria-live':'polite',text:state.mode==='passive'?'Public passive discovery selected. No account is required.':'Active testing requires verified scope, explicit authorisation and an available scanner service.'})]);
form.addEventListener('submit',function(e){e.preventDefault();var parsed=parseTarget(target.value);if(!parsed){status('Enter a valid domain, URL or IP address.','error');target.focus();return;}
if(state.mode==='active'&&!state.authorised){status('Confirm that you own the target or have explicit written permission for active testing.','error');consentInput.focus();return;}
if(state.mode==='passive'){status('Target format accepted: '+parsed.value+'. Public reconnaissance is selected, but its backend service is not connected yet. No scan has been started.','warning');return;}
status('Target format accepted: '+parsed.value+'. Active assessment is not available until the target is verified, the testing scope is authorised and scanner workers are deployed. No scan has been started.','warning');});
var tools=state.mode==='passive'?passiveTools:(state.profile==='infrastructure'?infraTools:activeTools);
var engines=el('section',{class:'assessment-engines'},[el('div',{class:'assessment-section-head'},[el('div',{},[el('span',{class:'label',text:'TESTING TECHNOLOGIES'}),el('h3',{text:state.mode==='passive'?'Public intelligence sources':(state.profile==='infrastructure'?'Infrastructure assessment':'Web application assessment')}),el('p',{text:state.mode==='passive'?'Passive sources and low-impact public metadata used to build an initial picture of a domain.': 'Subfinder, httpx, Katana and Nuclei are planned for scoped, permission-based testing.'})]),el('span',{class:'engine-count',text:tools.length+' engines'})]),el('div',{class:'engine-grid'},tools.map(toolCard))]);
var note=el('div',{class:'assessment-note'},[el('strong',{text:'Execution status'}),el('p',{text:state.mode==='passive?'Public access is designed to require no account. The reconnaissance service is not connected yet, so this interface does not claim to run scans.':'Active scanner workers and the job queue are not deployed. Active testing remains limited to verified, explicitly authorised targets.'})]);
return el('div',{class:'app__main-inner assessment-layout'},[form,engines,note]);
}
function toolsView(){return el('div',{class:'app__main-inner assessment-layout'},[el('div',{class:'assessment-form__heading'},[el('span',{class:'label',text:'ENGINE CATALOGUE'}),el('h3',{text:'The testing toolchain.'}),el('p',{text:'PentraSec is being organised around passive discovery first, followed by permission-scoped active assessment.'})]),el('div',{class:'engine-grid'},passiveTools.concat(activeTools,infraTools).map(toolCard)),el('div',{class:'assessment-note'},[el('strong',{text:'Execution model'}),el('p',{text:'Passive public intelligence is intended to be open to visitors. Active crawling and vulnerability checks require explicit permission, scope enforcement, rate limits and deployed scanner workers.'})])]);}
function resultsView(){return el('div',{class:'app__main-inner assessment-empty'},[el('span',{class:'label',text:'ASSESSMENT RESULTS'}),el('h3',{text:'No assessment results yet.'}),el('p',{text:'Results will appear here after the corresponding reconnaissance or assessment service is connected and has returned real output.'})]);}
var views={overview:overview,tools:toolsView,results:resultsView};
function render(){var names={overview:'New assessment',tools:'Testing engines',results:'Results'};viewLabel.textContent=names[state.view];Array.prototype.forEach.call(app.querySelectorAll('.side-btn'),function(b){var on=b.getAttribute('data-view')===state.view;b.classList.toggle('is-active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});main.textContent='';main.appendChild(views[state.view]());}
Array.prototype.forEach.call(app.querySelectorAll('.side-btn'),function(b){b.addEventListener('click',function(){state.view=b.getAttribute('data-view');render();});});render();
})();