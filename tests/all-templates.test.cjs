const {loadGW,parseMessage}=require('./helpers.cjs');
const realGW=loadGW();
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root=path.join(__dirname,'..');
const de=JSON.parse(fs.readFileSync(path.join(root,'i18n/de.json'),'utf8'));
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'dist/gw.js'),'utf8'),context);
const GW=context.window.GW;
assert.equal(GW.templates.length,50);
for(const name of GW.templates){
  assert.equal(GW.supports(name,'en'),true,name);
  const input={LANGUAGE:'en',SECTION_TITLE:'Titel {{PROJECT_TITLE}} <b>',MANUSCRIPT:'Noch nicht begonnen. {{t:ui.description}} <script>',TITLE:'Titel',CHAPTER_NUMBER:3,SECTION_NUMBER:'3.2'};
  const before=JSON.stringify(input);
  const html=GW.renderHtml(name,input,'en');
  assert(!/\{\{t:/.test(html),name);
  assert.equal(JSON.stringify(input),before,name);
  assert.equal(GW.renderHtml(name,input,'en-US'),html,name);
  assert.equal(GW.renderHtml(name,input,'fr'),GW.renderHtml(name,input,'de'),name);
  const source=fs.readFileSync(path.join(root,'templates',name+'.html'),'utf8');
  const script=source.match(/<script>([\s\S]*?)<\/script>/);
  if(script)new vm.Script('(function(tr){'+script[1]+'})');
}
// Die Sperre muss auch bei einem direkten Aufruf des Click-Handlers greifen.
function approval(blocked, revoke){
  const sent=[],handlers={},elements={};
  function el(){return {dataset:{},style:{},classList:{add(){}},querySelector:()=>el(),querySelectorAll:()=>[],addEventListener:(type,fn)=>{}};}
  for(const id of ['gw-freigabe','gw-save','gw-cancel','gw-icon','gw-blocked'])elements[id]=el();
  elements['gw-freigabe'].dataset={kind:'section',id:'sec-2',label:'Eigener Titel',title:'Approve section',revoke:String(revoke)};
  elements['gw-freigabe'].querySelectorAll=selector=>selector==='.gw-ck'?[{dataset:{state:blocked?'block':'ok'},querySelector:()=>el()}]:[];
  for(const id of ['gw-save','gw-cancel'])elements[id].addEventListener=(type,fn)=>handlers[id]=fn;
  const script=fs.readFileSync(path.join(root,'templates/freigabe-bestaetigen.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext('(function(tr){'+script+'})(tr)',{document:{getElementById:id=>elements[id]},GW:{withHead:(action,data)=>Object.assign({},data,{expected_head_sha:'abc123'}),message:(t,a,d)=>realGW.message(t,a,Object.assign({},d,{expected_head_sha:'abc123'}))},tr:key=>JSON.parse(fs.readFileSync(path.join(root,'i18n/en.json'),'utf8'))[key],sendPrompt:s=>sent.push(s)});
  handlers['gw-save']();
  if(blocked){assert.equal(sent.length,0);assert.equal(elements['gw-save'].disabled,true);}
  else {assert.match(sent[0],/approval.confirm/);assert.match(sent[0],/section_id=sec-2/);assert.match(sent[0],/expected_head_sha=abc123/);if(revoke)assert.match(sent[0],/revoke=true/);}
}
approval(true,false);approval(false,false);approval(false,true);
// Alle Einstellungen (GhostWriter #299): Zeilen als JSON im Attribut, maskiert, nie als HTML eingesetzt.
{
  const rows=JSON.stringify([{key:'typesetting.font','label':'','value':'<b>x</b> "q"',origin:'book',origin_text:'eigener Wert',differs:true,form_text:'Ausgabe'}]);
  const html=GW.renderHtml('einstellungen',{SETTINGS_TITLE:'Alle Einstellungen',SETTINGS_INTRO:'1',SETTINGS_KIND:'book',GROUPS:[{G_KEY:'typesetting',G_TITLE:'Buchsatz',G_ROWS:rows}]},'de');
  assert(!html.includes('<b>x</b>'));
  assert(html.includes('data-rows="'));
  const attr=html.match(/data-rows="([^"]*)"/)[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
  assert.equal(JSON.parse(attr)[0].value,'<b>x</b> "q"');
}
// Hintergrund-Warteschlange (GhostWriter #478): drei Gruppen, Argumente maskiert, Leerzustand
{
  const row={J_TITLE:'Recherche · 2.1 <b>Titel</b>',J_DETAIL:'Frage "x"',J_STATE_TEXT:'wartet',J_WHEN_TEXT:'22.11., 20:00',J_PRIORITY_TEXT:'',J_BLOCKED_TEXT:'',J_NOTE:'',J_PRIO_DISABLED:'',J_ARGS:JSON.stringify({request:'chapters/ch-01/research/s-1/request-001.yml'})};
  const html=GW.renderHtml('warteschlange',{QUEUE_BOOK:'Buch',QUEUE_COUNT_TEXT:'2 Aufträge',PENDING:[row,Object.assign({},row,{J_PRIO_DISABLED:'disabled'})],FAILED:[{J_TITLE:'Analyse',J_DETAIL:'Anbieter antwortet nicht',J_WHEN_TEXT:''}],DONE:[]},'de');
  assert(!html.includes('<b>Titel</b>'));
  assert.equal((html.match(/data-gw-send="queue.prioritize"/g)||[]).length,2);
  assert.equal((html.match(/data-gw-send="queue.cancel"/g)||[]).length,2);
  assert(html.includes('data-gw-confirm="'));
  assert(html.includes('disabled data-gw-send="queue.prioritize"'));
  const arg=html.match(/data-gw-args="([^"]*)"/)[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&');
  assert.equal(JSON.parse(arg).request,'chapters/ch-01/research/s-1/request-001.yml');
  assert(html.includes('Anbieter antwortet nicht'));
  const en=GW.renderHtml('warteschlange',{QUEUE_EMPTY:'1',QUEUE_BOOK:'Book',QUEUE_COUNT_TEXT:'no jobs'},'en');
  assert(en.includes('Background queue')&&en.includes('No jobs in the queue.'));
}
console.log('All 50 bilingual templates: compilation, fallback, immutable data and approval gates passed');
// Rückübersetzung ausschließlich der Quelltextliterale: IDs, Selektoren,
// Bedingungen, strukturierte Aktionen und Freigaberegeln müssen identisch bleiben.
const crypto=require('node:crypto');
const contracts=JSON.parse(fs.readFileSync(path.join(__dirname,'action-contracts.json'),'utf8'));
const normalize=source=>source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g,literal=>JSON.stringify(vm.runInNewContext(literal))).replace(/\s+/g,' ');
for(const [name,expected] of Object.entries(contracts)){
  const source=fs.readFileSync(path.join(root,'templates',name+'.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  const restored=source.replace(/tr\("([a-z0-9_.]+)"\)/g,(match,key)=>JSON.stringify(de[key]));
  assert.equal(crypto.createHash('sha256').update(normalize(restored)).digest('hex'),expected,'Action logic changed: '+name);
}
console.log('All 30 migrated script contracts preserve the original action logic');
// Anekdoten (GhostWriter #643): Liste und Auswahl, Daten maskiert, Einplanen nur nach zweitem Klick, kein Browser-Dialog
{
  for(const lang of ['de','en']){
    for(const mode of ['list','section']){
      const html=GW.renderHtml('anekdoten',{LANGUAGE:lang,ANEC_MODE:mode,ANEC_COUNT_TEXT:'2 Anekdoten',ANEC_SECTION_NUMBER:mode==='section'?'1.2':'',ANEC_SECTION_TITLE:mode==='section'?'Der Zaun <b>':'',
        ANECDOTES:[{A_ID:'anek-001-zaun',A_TITLE:'<i>Zaun</i> {{PROJECT_TITLE}}',A_STATE:'frei',A_STATE_TEXT:'frei',A_MATCH_TEXT:'Themen: Konflikt'}],HINTS:[{H_TEXT:'anek-002 in 2.1: Original ohne Einverständnisvermerk'}]},lang);
      assert(!html.includes('<i>Zaun</i>') && !html.includes('Der Zaun <b>') && !/\{\{t:/.test(html));
      assert(html.includes('data-mode="'+mode+'"') && html.includes('class="card"') && html.includes('class="warn"'));
      assert(lang==='de'?html.includes('Anekdoten'):html.includes('Anecdotes'));
    }
  }
  const tmpl=fs.readFileSync(path.join(root,'templates','anekdoten.html'),'utf8');
  for(const action of ['anecdote.capture','anecdote.show','anecdote.suggest','anecdote.plan','anecdote.use'])assert(tmpl.includes("'"+action+"'"),action);
  assert(tmpl.includes('armed')&&tmpl.includes('ui.anec_plan_confirm'));
  assert(!/window\.(prompt|alert|confirm)/.test(tmpl),'keine Browser-Dialoge');
  assert(GW.writes.includes('anecdote.plan'));
  const k=GW.renderHtml('kapitelansicht',{LANGUAGE:'de',SECTIONS:[{SECTION_ID:'sec-01-02',SECTION_NUMBER:'1.2',SECTION_TITLE:'Zaun',SECTION_ANECDOTE_TEXT:'Anekdote eingeplant',SECTION_ANECDOTE_HINT:'Streit am Zaun'}]},'de');
  assert(k.includes('>Anekdote eingeplant<') && k.includes('title="Streit am Zaun"'));
}
// Figurengespräch-Steuerkarte (GhostWriter #431): drei Stufen, Daten maskiert, Texte in beiden Sprachen
{
  for(const lang of ['de','en']){
    const html=GW.renderHtml('figurengespraech',{LANGUAGE:lang,TALK_PHASE:'insights',TALK_FIGURE_ID:'char-opi',TALK_FIGURE_NAME:'Opi <b>',TALK_UNTIL_TEXT:'Kapitel 2',
      FIGURES:[{F_ID:'char-opi',F_NAME:'Opi',F_PORTRAIT:''}],PLACES:[{P_VALUE:'2',P_LABEL:'bis Kapitel 2'}],
      INSIGHTS:[{I_IDX:0,I_FIELD:'traits',I_FIELD_TEXT:'Eigenschaften',I_TEXT:'<i>geduldig</i> {{PROJECT_TITLE}}',I_CURRENT:'brummig'}]},lang);
    assert(!html.includes('<i>geduldig</i>') && !html.includes('Opi <b>'));
    assert(html.includes('data-phase="insights"') && html.includes('class="ins"') && !/\{\{t:/.test(html));
    assert(!/class="on"[^>]*\schecked/.test(html),'Erkenntnisse sind nie vorangehakt');
    assert(!/id="gw-tk-save"[^>]*\schecked/.test(html)&&!/id="gw-tk-take"[^>]*\schecked/.test(html),'Schalter nie vorangehakt');
    assert(lang==='de'?html.includes('Gespräch sichern')&&html.includes('Erkenntnisse übernehmen'):html.includes('Save conversation')&&html.includes('Apply insights'));
    assert(lang==='de'?html.includes('Erkenntnisse aus dem Gespräch'):html.includes('Insights from the conversation'));
  }
  const tmpl=fs.readFileSync(path.join(root,'templates','figurengespraech.html'),'utf8');
  for(const action of ['character.talk.start','character.talk.end','character.talk.until','character.talk.switch','character.talk.apply','form.cancel'])assert(tmpl.includes("'"+action+"'"),action);
  // Ausbeute (#1508): zwei unabhängige Schalter, je Erkenntnis eine Checkbox, erst „Ausführen“ schreibt
  for(const id of ['gw-tk-save','gw-tk-take','gw-tk-apply'])assert(tmpl.includes('id="'+id+'"'),id);
  assert(tmpl.includes("'character.talk.save'"),'Gespräch sichern über character.talk.save');
  assert(tmpl.includes('(take&&take.checked)?choices():[]'),'Erkenntnisse nur mit Schalter übernehmen');
  assert(tmpl.includes('ui.talk_finish_none'),'ohne Haken wird nichts gesichert und nichts übernommen');
  // Fundstück (#1508): Inhalt maskiert, vier Entscheidungen, Anekdote über anecdote.capture, Schalter ohne Vorauswahl
  for(const lang of ['de','en']){
    const fund=GW.renderHtml('figurengespraech',{LANGUAGE:lang,TALK_PHASE:'fund',TALK_FIGURE_ID:'char-opi',TALK_FIGURE_NAME:'Opi',TALK_FUND_KIND:'anekdote',
      FUND_KIND_TEXT:'Anekdote',FUND_TARGET_TEXT:'anekdoten/',FUND_SOURCE:'Gespräch mit Opi, 17.12.2026',FUND_TEXT:'<i>Streit am Zaun</i>'},lang);
    assert(fund.includes('data-phase="fund"'),'Phase fund');
    assert(!fund.includes('<i>Streit am Zaun</i>')&&fund.includes('&lt;i&gt;Streit am Zaun&lt;/i&gt;'),'Inhalt maskiert');
    assert(fund.includes('id="gw-tk-fund-apply"')&&fund.includes('id="gw-tk-fund-keep"')&&fund.includes('id="gw-tk-fund-later"')&&fund.includes('id="gw-tk-fund-discard"'));
    assert(!/id="gw-tk-eval-on"[^>]*checked/.test(fund),'Auswerten nie vorangehakt');
    assert(lang==='de'?fund.includes('Gespräch für das Buch auswerten'):fund.includes('Evaluate this conversation for the book'));
    assert(!/\{\{t:/.test(fund));
  }
  for(const action of ['character.talk.capture','anecdote.capture','character.talk.evaluate'])assert(tmpl.includes("'"+action+"'"),action);
  assert(tmpl.includes("ds.kind==='anekdote'?'anecdote.capture':'character.talk.capture'"),'Anekdote über anecdote.capture');
}
// Gesprächsansicht (GhostWriter #431): Verlauf, Profilbild und Ausbeute ohne Vorauswahl
{
  for(const lang of ['de','en']){
    const html=GW.renderHtml('gespraechsansicht',{LANGUAGE:lang,TA_FIGURE_ID:'char-opi',TA_FIGURE_NAME:'Opi <b>',TA_UNTIL:'2.3',TA_UNTIL_TEXT:'bis 2.3',
      TA_KNOWLEDGE_TEXT:'7 Ereignisse, 5 belegt',TA_DATE_TEXT:'Gespräch vom 24.12.2026',TA_SAVED:1,
      TURNS:[{T_ROLE:'figure',T_NAME:'Opi',T_TEXT:'<i>Moin</i> {{PROJECT_TITLE}}'},{T_ROLE:'author',T_NAME:'Du',T_TEXT:'Hallo'}],
      INSIGHTS:[{I_IDX:0,I_FIELD:'traits',I_FIELD_TEXT:'Eigenschaften',I_TEXT:'<b>geduldig</b>',I_CURRENT:'brummig'}],
      FIGURES:[{F_ID:'char-opi',F_NAME:'Opi'}],PLACES:[{P_VALUE:'2',P_LABEL:'bis Kapitel 2'}]},lang);
    assert(!html.includes('Opi <b>')&&!html.includes('<i>Moin</i>')&&!html.includes('<b>geduldig</b>')&&!/\{\{t:/.test(html),lang);
    assert(html.includes('data-role="figure"')&&html.includes('data-role="author"'),'Rollen im Verlauf');
    assert(!/class="on"[^>]*\schecked/.test(html),'Erkenntnisse sind nie vorangehakt');
    assert(!/id="gw-ta-save"[^>]*\schecked/.test(html)&&!/id="gw-ta-take"[^>]*\schecked/.test(html),'Schalter nie vorangehakt');
    assert(lang==='de'?html.includes('Gesprächsansicht')&&html.includes('Gesprächsverlauf')&&html.includes('Gespräch gesichert')
      :html.includes('Conversation view')&&html.includes('Conversation transcript')&&html.includes('Conversation saved'));
  }
  const tmpl=fs.readFileSync(path.join(root,'templates','gespraechsansicht.html'),'utf8');
  for(const action of ['character.talk.start','character.talk.until','character.talk.switch','character.talk.apply','character.talk.save','form.cancel'])assert(tmpl.includes("'"+action+"'"),action);
  assert(tmpl.includes('(take&&take.checked)?choices():[]'),'Erkenntnisse nur mit Schalter übernehmen');
  assert(tmpl.includes('ui.talk_finish_none'),'ohne Haken wird nichts gesichert und nichts übernommen');
  // Verhalten: nichts wird ohne Haken ins Profil geschrieben; beide Schalter laufen getrennt.
  const en=JSON.parse(fs.readFileSync(path.join(root,'i18n/en.json'),'utf8'));
  function run(takeOn,saveOn){
    const sent=[],handlers={},els={};
    const cls=()=>({toggle(){},add(){}});
    const cards=[0,1].map(i=>({dataset:{idx:String(i),field:'traits'},querySelector:s=>s==='.on'?{checked:true,disabled:false}:s==='.txt'?{textContent:' Vorschlag '+i+' '}:null,classList:cls()}));
    const el=id=>({id,dataset:{},style:{},textContent:'',disabled:false,classList:cls(),value:'',options:[],selectedIndex:0,
      addEventListener:(t,fn)=>handlers[id]=fn,querySelector:()=>null,querySelectorAll:()=>[],appendChild(){},parentNode:null});
    for(const id of ['gw-ta','gw-ta-pic','gw-ta-save','gw-ta-take','gw-ta-apply','gw-ta-discard','gw-ta-continue','gw-ta-place','gw-ta-switch','gw-ta-pick','gw-ta-fig','gw-ta-until','gw-ta-fig-l','gw-ta-none'])els[id]=el(id);
    els['gw-ta'].querySelectorAll=s=>s==='.ins[data-idx]'?cards:[];
    els['gw-ta'].addEventListener=(t,fn)=>handlers.box=fn;
    els['gw-ta-save'].checked=saveOn;els['gw-ta-take'].checked=takeOn;
    const script=tmpl.match(/<script>([\s\S]*?)<\/script>/)[1];
    vm.runInNewContext('(function(tr){'+script+'})(tr)',{document:{getElementById:id=>els[id]||null,createElement:()=>({style:{},className:'',appendChild(){}})},
      GW:{message:(t,a,d)=>realGW.message(t,a,d)},tr:k=>en[k],sendPrompt:s=>sent.push(s)});
    handlers['gw-ta-apply']();
    return sent;
  }
  let sent=run(false,false);
  assert.equal(sent.length,1);assert.equal(parseMessage(sent[0]).action,'form.cancel','ohne Haken kein Profilschreiben');
  sent=run(true,false);
  assert.equal(sent.length,1);assert.equal(parseMessage(sent[0]).action,'character.talk.apply');
  assert.equal(parseMessage(sent[0]).choices.length,2,'nur angekreuzte Erkenntnisse');
  sent=run(true,true);
  assert.equal(sent.length,2);assert.equal(parseMessage(sent[0]).action,'character.talk.apply');assert.equal(parseMessage(sent[1]).action,'character.talk.save');
}
// Wissen einschränken in der Steuerkarte (GhostWriter #1624): Bände und gesperrte Angaben je Figur
{
  for(const lang of ['de','en']){
    const html=GW.renderHtml('figurengespraech',{LANGUAGE:lang,TALK_PHASE:'start',SK_ENABLED:1,SK_VOLUME_LIST:'1,2',SK_BLOCKED:'Ostheim',SK_SAVED:1,
      SK_VOLUMES:[{SKV_N:1,SKV_LABEL:'Band 1'},{SKV_N:2,SKV_LABEL:'Band 2'}],FIGURES:[{F_ID:'char-opi',F_NAME:'Opi'}],PLACES:[]},lang);
    assert(html.includes('data-volumes="1,2"')&&html.includes('data-saved="1"')&&html.includes('class="skv" value="2"'),lang);
    assert(!/\{\{t:/.test(html)&&!html.includes('{{SKV'),lang);
    assert(lang==='de'?html.includes('Wissen einschränken')&&html.includes('Einschränkung speichern')
      :html.includes('Restrict knowledge')&&html.includes('Save restriction'));
  }
  const tmpl=fs.readFileSync(path.join(root,'templates','figurengespraech.html'),'utf8');
  assert(tmpl.includes("'character.update'")&&tmpl.includes('series_knowledge'),'Schreiben nur über character.update');
  const sent=[],handlers={},els={},skv=[1,2].map(n=>({value:String(n),checked:n===2}));
  const cls=()=>({toggle(){},add(){}});
  const el=id=>({id,dataset:{},style:{},textContent:'',disabled:false,classList:cls(),value:'',options:[{text:'x'}],selectedIndex:0,
    addEventListener:(t,fn)=>handlers[id]=fn,querySelector:()=>null,querySelectorAll:()=>[],appendChild(){},parentNode:null,remove(){}});
  for(const id of ['gw-tk','gw-tk-pic','gw-tk-fig','gw-tk-until','gw-tk-who','gw-tk-pick','gw-tk-sk','gw-tk-hint','gw-tk-ins','gw-tk-eval','gw-tk-fund','gw-tk-start','gw-tk-end','gw-tk-place','gw-tk-switch','gw-tk-apply','gw-tk-discard','gw-tk-fig-l','gw-tk-save','gw-tk-take','gw-tk-eval-on','gw-tk-sk-blocked','gw-tk-sk-save','gw-tk-sk-saved'])els[id]=el(id);
  els['gw-tk'].dataset={phase:'start',figure:'char-opi',name:'Opi'};
  els['gw-tk'].querySelectorAll=s=>s==='.skv'?skv:[];
  els['gw-tk-sk'].dataset={volumes:'1,2',saved:''};
  els['gw-tk-sk-blocked'].value='Ostheim, Band 3';
  els['gw-tk-fig'].value='Opi';
  const script=tmpl.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext('(function(tr){'+script+'})(tr)',{document:{getElementById:id=>els[id]||null,createElement:()=>({style:{},className:'',appendChild(){}})},
    GW:{message:(t,a,d)=>realGW.message(t,a,d)},tr:k=>k,sendPrompt:s=>sent.push(s)});
  handlers['gw-tk-sk-save']();
  assert.equal(sent.length,1,'genau eine Nachricht');
  const m=parseMessage(sent[0]);
  assert.equal(m.action,'character.update');
  assert.equal(m.character_id,'char-opi');
  assert.deepEqual(m.series_knowledge,{volumes:[2],blocked:['Ostheim','Band 3']});
}
// Scheiben der Projektübersicht (GhostWriter #674): Rahmen und Kopf nur in der Kopf-Scheibe
{
  const tmpl=fs.readFileSync(path.join(root,'templates','projektuebersicht.html'),'utf8');
  assert(tmpl.includes('data-slice="{{SLICE}}"')&&tmpl.includes("sl!=='kopf'")&&(tmpl.match(/data-gw-head/g)||[]).length>=3);
  const html=GW.renderHtml('projektuebersicht',{LANGUAGE:'de',SLICE:'kapitel',CHAPTERS:[{CHAPTER_ID:'ch-1',CHAPTER_NUMBER:1,CHAPTER_TITLE:'Eins'}]},'de');
  assert(html.includes('data-slice="kapitel"')&&html.includes('Eins'));
}
// Figurenbild-Assistent (GhostWriter #540, Teil 3): Stilkarten und Variantenvergleich
{
  for(const lang of ['de','en']){
    const html=GW.renderHtml('figurenbild',{LANGUAGE:lang,FB_MODE:'varianten',FB_FIGURE_ID:'char-opi',FB_FIGURE_NAME:'Opi <b>',
      VARIANTS:[{V_ID:'bild-001',V_ART_TEXT:'Erzeugung',V_STATUS:'gewaehlt',V_STATUS_TEXT:'ausgewählt',V_KLEIDUNG:'Strickjacke',V_TOOL:'unbekannt',V_PROMPT:'<i>x</i>'}],
      MEDIA:[{M_VALUE:'foto',M_LABEL:'Foto',M_DESC:'fotorealistisch'}]},lang);
    assert(!html.includes('Opi <b>')&&!html.includes('<i>x</i>')&&!/\{\{t:/.test(html));
    assert(html.includes('data-mode="varianten"')&&html.includes('data-status="gewaehlt"'));
  }
  const tmpl=fs.readFileSync(path.join(root,'templates','figurenbild.html'),'utf8');
  for(const action of ['figurenbild.stil.save','figurenbild.pick','figurenbild.change','form.cancel'])assert(tmpl.includes("'"+action+"'"),action);
  assert(tmpl.includes('armed')&&tmpl.includes('ui.fb_save_confirm'),'Speichern erst nach eigener Bestätigung');
}
// Scheiben von Bücherregal und Kapitelansicht (GhostWriter #674, 0.78.0)
{
  for(const [name,id,vals] of [['buecherregal','gw-regal',['kopf','buch','ende']],['kapitelansicht','gw-kapitel',['kopf','abschnitt','abschnitt-weiter','ende']]]){
    const src=fs.readFileSync(path.join(root,'templates',name+'.html'),'utf8');
    assert(src.includes('data-slice="{{SLICE}}"')&&src.includes("sl!=='kopf'")&&src.includes('data-gw-head'),name);
    for(const v of vals)assert(GW.renderHtml(name,{LANGUAGE:'de',SLICE:v},'de').includes('data-slice="'+v+'"'),name+' '+v);
  }
}
