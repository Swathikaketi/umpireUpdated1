/* ═══════════════════════════════════════════════════════════════
   PRO UMPIRE — app.js
   Single file handles BOTH umpire (scorer) and audience (viewer)
   DB: umpire_scorecard | Auth: username+password | No Gmail/OTP
═══════════════════════════════════════════════════════════════ */

// Set this to your deployed backend URL (Render/Railway), e.g.
// 'https://your-app-name.onrender.com'
// While testing locally, keep it as your local backend address.
var BASE_URL = 'http://localhost:8082';

var API   = BASE_URL + '/auth';
var SCORE = BASE_URL + '/score';

/* ─── PAGE NAV ───────────────────────────────────────────────── */
function showPage(id) {
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('on'); });
  document.getElementById(id).classList.add('on');
}

/* ─── SESSION RESTORE ────────────────────────────────────────── */
var session = { loggedIn: false, displayName: '', username: '' };
(function init() {
  try {
    var s = sessionStorage.getItem('umpire_session');
    if (s) {
      session = JSON.parse(s);
      if (session.loggedIn) {
        document.getElementById('topbar-name').textContent = session.displayName;
        showPage('pg-setup');
        return;
      }
    }
  } catch(e) {}
  showPage('pg-landing');
})();

/* ═══════════════════════════════════════════════════════════════
   UMPIRE — AUTH
═══════════════════════════════════════════════════════════════ */

function doRegister() {
  var name  = document.getElementById('reg-name').value.trim();
  var user  = document.getElementById('reg-user').value.trim();
  var pass  = document.getElementById('reg-pass').value;
  var pass2 = document.getElementById('reg-pass2').value;
  var msg   = document.getElementById('reg-msg');
  hideMsg(msg);

  if (!user)           { showMsg(msg, 'Username is required', 'err'); return; }
  if (pass.length < 6) { showMsg(msg, 'Password must be at least 6 characters', 'err'); return; }
  if (pass !== pass2)  { showMsg(msg, 'Passwords do not match', 'err'); return; }

  var btn = document.getElementById('reg-btn-txt');
  btn.innerHTML = '<span class="spinner"></span>Creating…';

  fetch(API + '/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user, password: pass, displayName: name })
  })
  .then(function(r) { return r.json().then(function(d) { return { ok: r.ok, d: d }; }); })
  .then(function(res) {
    btn.textContent = 'Create Account';
    if (res.d.status === 'SUCCESS') {
      showMsg(msg, '✅ Account created! Logging in…', 'ok');
      setTimeout(function() {
        document.getElementById('login-user').value = user;
        showPage('pg-login');
      }, 1200);
    } else {
      showMsg(msg, res.d.message || 'Registration failed', 'err');
    }
  })
  .catch(function() {
    btn.textContent = 'Create Account';
    showMsg(msg, '❌ Cannot reach server. Is Spring Boot running on port 8080?', 'err');
  });
}

function doLogin() {
  var user = document.getElementById('login-user').value.trim();
  var pass = document.getElementById('login-pass').value;
  var msg  = document.getElementById('login-msg');
  hideMsg(msg);

  if (!user || !pass) { showMsg(msg, 'Enter username and password', 'err'); return; }

  var btn = document.getElementById('login-btn-txt');
  btn.innerHTML = '<span class="spinner"></span>Logging in…';
  showMsg(msg, 'Checking credentials…', 'inf');

  fetch(API + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user, password: pass })
  })
  .then(function(r) { return r.json().then(function(d) { return { ok: r.ok, d: d }; }); })
  .then(function(res) {
    btn.textContent = 'Login';
    if (res.d.status === 'SUCCESS') {
      session = { loggedIn: true, displayName: res.d.message, username: user };
      sessionStorage.setItem('umpire_session', JSON.stringify(session));
      document.getElementById('topbar-name').textContent = res.d.message;
      hideMsg(msg);
      showPage('pg-setup');
    } else {
      hideMsg(msg);
      showMsg(msg, res.d.message || 'Login failed. Check username and password.', 'err');
    }
  })
  .catch(function() {
    btn.textContent = 'Login';
    hideMsg(msg);
    showMsg(msg, '❌ Cannot reach server. Is Spring Boot running on port 8080?', 'err');
  });
}

function doLogout() {
  sessionStorage.removeItem('umpire_session');
  session = { loggedIn: false, displayName: '', username: '' };
  currentMatchCode = null;
  showPage('pg-landing');
}

/* ─── HELPERS ────────────────────────────────────────────────── */
function showMsg(el, txt, type) {
  el.textContent  = txt;
  el.className    = 'msg-box msg-' + type;
  el.style.display = 'block';
}
function hideMsg(el) { el.style.display = 'none'; }
function togglePw(id, btn) {
  var i = document.getElementById(id);
  i.type = i.type === 'password' ? 'text' : 'password';
  btn.textContent = i.type === 'password' ? '👁' : '🙈';
}

/* ═══════════════════════════════════════════════════════════════
   UMPIRE — LIVE SCORE PUSH
═══════════════════════════════════════════════════════════════ */
var currentMatchCode = null;

function createMatchOnServer() {
  fetch(SCORE + '/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: session.username })
  })
  .then(function(r) { return r.json(); })
  .then(function(data) {
    if (data.status === 'OK') {
      currentMatchCode = data.matchCode;
      document.getElementById('match-code-display').textContent = currentMatchCode;
    } else {
      toast('⚠️ Could not create match on server: ' + (data.message || ''));
    }
  })
  .catch(function() { toast('⚠️ Server offline — audience sync disabled'); });
}

function pushScore(finished) {
  if (!currentMatchCode) return;
  fetch(SCORE + (finished ? '/finish' : '/push'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matchCode: currentMatchCode,
      username:  session.username,
      state:     buildSnapshot()
    })
  }).catch(function() {});
}

function buildSnapshot() {
  return {
    battingTeam: S.battingTeam, bowlingTeam: S.bowlingTeam,
    overs: S.overs, maxBalls: S.maxBalls, score: S.score,
    overBalls: S.overBalls, ovHist: S.ovHist,
    tossWinner: S.tossWinner, tossCall: S.tossCall,
    batting: S.squadBat.map(function(p) {
      return { name:p.name, runs:p.runs, balls:p.balls, fours:p.fours, sixes:p.sixes,
               dismissed:p.dismissed, isStriker:p===S.striker, isNS:p===S.ns };
    }),
    bowling: S.squadBowl.map(function(p) {
      return { name:p.name, overs:Math.floor(p.ballsBowled/6)+'.'+p.ballsBowled%6,
               runs:p.runsCon, wkts:p.wkts, eco:fmtEco(p.runsCon,p.ballsBowled), isBowling:p===S.bowler };
    })
  };
}

/* ═══════════════════════════════════════════════════════════════
   UMPIRE — CRICKET STATE & LOGIC
═══════════════════════════════════════════════════════════════ */
var S = {
  overs:5, teamA:'Team A', teamB:'Team B',
  maxBalls:30,
  battingTeam:'', bowlingTeam:'', tossWinner:'', tossCall:'', tossResult:'',
  squadBat:[], squadBowl:[],
  score:{ runs:0, wkts:0, balls:0, wd:0, nb:0, byes:0 },
  striker:null, ns:null, bowler:null,
  overBalls:[], ovHist:[], hist:[], regStep:0
};

function snap()      { return JSON.parse(JSON.stringify(S)); }
function fmtEco(r,b) { return b===0 ? '0.00' : (r/(b/6)).toFixed(2); }
function fmtSR(r,b)  { return b===0 ? '-' : (r/b*100).toFixed(1); }

function oversToBalls(raw) {
  var t = String(raw || '').trim();
  if (!t) return null;

  if (t.indexOf('.') === -1) {
    var whole = parseInt(t, 10);
    if (isNaN(whole) || whole <= 0) return null;
    return { balls: whole * 6, label: String(whole) };
  }

  var parts = t.split('.');
  if (parts.length !== 2) return null;

  var ov = parseInt(parts[0], 10);
  var b = parseInt(parts[1], 10);
  if (isNaN(ov) || isNaN(b) || ov < 0 || b < 0 || b > 5) return null;
  if (ov === 0 && b === 0) return null;

  return { balls: (ov * 6) + b, label: ov + '.' + b };
}

function ballsToOversLabel(totalBalls) {
  var v = Math.max(0, totalBalls || 0);
  return Math.floor(v / 6) + '.' + (v % 6);
}

function getMaxBallsFromSnapshot(A) {
  if (typeof A.maxBalls === 'number' && A.maxBalls > 0) return A.maxBalls;
  var p = oversToBalls(A.overs);
  if (p) return p.balls;
  return 30;
}

/* TOSS */
function goToss() {
  if (!session.loggedIn) { showPage('pg-landing'); return; }
  var oversParsed = oversToBalls(document.getElementById('in-overs').value);
  if (!oversParsed) { toast('Enter valid overs (examples: 5 or 2.3)'); return; }

  S.teamA = document.getElementById('in-teamA').value.trim() || 'Team A';
  S.teamB = document.getElementById('in-teamB').value.trim() || 'Team B';
  S.overs = oversParsed.label;
  S.maxBalls = oversParsed.balls;
  document.getElementById('toss-btn-a').textContent = S.teamA;
  document.getElementById('toss-btn-b').textContent = S.teamB;
  document.getElementById('toss-anim').style.display      = 'none';
  document.getElementById('toss-call-btns').style.display = 'none';
  document.getElementById('toss-calling-team').textContent = '';
  showPage('pg-toss');
}
var tossTeamIdx = -1;
function setTossTeam(idx) {
  tossTeamIdx = idx;
  document.getElementById('toss-calling-team').textContent = (idx===0?S.teamA:S.teamB) + ' calls the toss';
  document.getElementById('toss-call-btns').style.display = 'block';
}
function flipCoin(call) {
  if (tossTeamIdx < 0) return;
  S.tossCall   = call;
  var result   = Math.random()<0.5 ? 'Heads' : 'Tails';
  S.tossResult = result;
  var caller   = tossTeamIdx===0 ? S.teamA : S.teamB;
  S.tossWinner = call===result ? caller : (tossTeamIdx===0 ? S.teamB : S.teamA);
  document.getElementById('toss-call-btns').style.display = 'none';
  document.getElementById('toss-anim').style.display = 'block';
  var coinEl = document.getElementById('coin-face');
  coinEl.textContent = result==='Heads' ? '🪙' : '⚫';
  coinEl.classList.remove('spin'); void coinEl.offsetWidth; coinEl.classList.add('spin');
  document.getElementById('toss-result-txt').textContent = result + '!';
  document.getElementById('toss-sub-txt').textContent    = S.tossWinner + ' won the toss';
  document.getElementById('toss-decision').style.display = 'none';
  setTimeout(function() {
    var btns = document.getElementById('toss-dec-btns').children;
    btns[0].textContent = '🏏 ' + S.tossWinner + ' bats first';
    btns[1].textContent = '🎳 ' + S.tossWinner + ' bowls first';
    document.getElementById('toss-decision').style.display = 'block';
  }, 1000);
}
function tossDec(choice) {
  if (choice==='bat') { S.battingTeam=S.tossWinner; S.bowlingTeam=S.tossWinner===S.teamA?S.teamB:S.teamA; }
  else { S.bowlingTeam=S.tossWinner; S.battingTeam=S.tossWinner===S.teamA?S.teamB:S.teamA; }
  S.regStep=0; buildRegInputs(); showPage('pg-reg');
}

/* SQUADS */
function buildRegInputs() {
  var team = S.regStep===0 ? S.battingTeam : S.bowlingTeam;
  document.getElementById('reg-title').textContent = 'Register ' + team;
  var c = document.getElementById('reg-inputs'); c.innerHTML = '';
  for (var i=1; i<=11; i++)
    c.innerHTML += '<input type="text" class="pi" placeholder="Player '+i+'" style="margin-bottom:0">';
}
function saveTeam() {
  var inputs = document.querySelectorAll('#reg-inputs .pi'); var arr = [];
  inputs.forEach(function(el,i) {
    arr.push({ name:el.value.trim()||'Player '+(i+1), runs:0, balls:0, fours:0, sixes:0,
               wkts:0, runsCon:0, ballsBowled:0, wdBowled:0, nbBowled:0, dismissed:false });
  });
  if (S.regStep===0) { S.squadBat=arr; S.regStep=1; buildRegInputs(); }
  else { S.squadBowl=arr; startMatch(); }
}

/* MATCH START */
function startMatch() {
  S.score={runs:0,wkts:0,balls:0,wd:0,nb:0,byes:0};
  S.overBalls=[]; S.ovHist=[]; S.hist=[];
  S.striker=null; S.ns=null; S.bowler=null;
  showPage('pg-match');
  document.getElementById('hdr-teams').textContent = S.battingTeam + ' innings';
  document.getElementById('btn-finish').style.display = 'none';
  populateSels(); renderUI();
  createMatchOnServer();
}
function populateSels() {
  var ss=document.getElementById('sel-s'), sn=document.getElementById('sel-ns'), sb=document.getElementById('sel-b');
  ss.innerHTML='<option value="" disabled selected>Striker</option>';
  sn.innerHTML='<option value="" disabled selected>Non-striker</option>';
  sb.innerHTML='<option value="" disabled selected>Bowler</option>';
  S.squadBat.forEach(function(p,i)  { if(!p.dismissed){ss.innerHTML+='<option value="'+i+'">'+p.name+'</option>';sn.innerHTML+='<option value="'+i+'">'+p.name+'</option>';} });
  S.squadBowl.forEach(function(p,i) { sb.innerHTML+='<option value="'+i+'">'+p.name+'</option>'; });
}
function lockPlayers() {
  var si=document.getElementById('sel-s').value, ni=document.getElementById('sel-ns').value, bi=document.getElementById('sel-b').value;
  if (si===''||ni===''||bi==='') { toast('Select all three players'); return; }
  if (si===ni) { toast('Striker and non-striker must be different'); return; }
  S.striker=S.squadBat[+si]; S.ns=S.squadBat[+ni]; S.bowler=S.squadBowl[+bi];
  renderUI(); pushScore(false);
}

/* BALL */
function addBall(type) {
  if (!S.striker) { toast('Lock players first'); return; }
  if (S.score.balls >= S.maxBalls) { toast('Innings over'); return; }
  S.hist.push(snap());
  if (type==='WD') {
    S.score.runs++; S.score.wd++; S.bowler.runsCon++; S.bowler.wdBowled++;
    S.overBalls.push('WD');
  } else if (type==='NB') {
    S.score.runs++; S.score.nb++; S.bowler.runsCon++; S.bowler.nbBowled++;
    S.overBalls.push('NB');
  } else if (type==='B') {
    S.score.runs++; S.score.byes++; S.overBalls.push('B');
    S.score.balls++; S.bowler.ballsBowled++;
    if (S.score.balls%6===0) archiveOver(false);
  } else if (type==='W') {
    S.score.wkts++; S.striker.dismissed=true;
    S.bowler.wkts++; S.bowler.ballsBowled++;
    S.overBalls.push('W'); S.score.balls++;
    if (S.score.balls%6===0) archiveOver(true);
    checkFinish(); renderUI(); pushScore(false); showWktModal(); return;
  } else {
    S.score.runs+=type; S.striker.runs+=type; S.striker.balls++;
    S.bowler.runsCon+=type; S.bowler.ballsBowled++;
    if (type===4) S.striker.fours++;
    if (type===6) S.striker.sixes++;
    if (type===1||type===3) swap();
    S.overBalls.push(type); S.score.balls++;
    if (S.score.balls%6===0) archiveOver(false);
  }
  checkFinish(); renderUI(); pushScore(false);
}
function swap() { var t=S.striker; S.striker=S.ns; S.ns=t; }
function archiveOver(withWkt) {
  var runs=0; S.overBalls.forEach(function(b){ if(typeof b==='number')runs+=b; else if(b==='WD'||b==='NB'||b==='B')runs+=1; });
  S.ovHist.push({ ov:Math.floor(S.score.balls/6), balls:S.overBalls.slice(), runs:runs, wkts:S.overBalls.filter(function(b){return b==='W';}).length });
  S.overBalls=[];
  if (!withWkt) swap();
  if (S.score.balls < S.maxBalls) showOvModal();
}
function doUndo() {
  if (!S.hist.length) { toast('Nothing to undo'); return; }
  Object.assign(S, S.hist.pop());
  document.getElementById('modal-wkt').classList.remove('on');
  document.getElementById('modal-ov').classList.remove('on');
  renderUI(); pushScore(false);
}
function checkFinish() {
  if (S.score.balls>=S.maxBalls||S.score.wkts>=10)
    document.getElementById('btn-finish').style.display='block';
}
function finishMatch() {
  pushScore(true);
  var db=JSON.parse(localStorage.getItem('CricketArchive')||'[]');
  db.push({
    matchCode: currentMatchCode,
    teams: S.battingTeam+' vs '+S.bowlingTeam,
    score: S.score.runs+'/'+S.score.wkts,
    overs: Math.floor(S.score.balls/6)+'.'+S.score.balls%6,
    crr:   S.score.balls===0?'0.00':(S.score.runs/(S.score.balls/6)).toFixed(2),
    toss:  S.tossWinner+' won toss',
    scorer:session.displayName,
    date:  new Date().toLocaleString(),
    batting:S.squadBat.filter(function(p){return p.balls>0;}).map(function(p){return p.name+' '+p.runs+'('+p.balls+')';}).join(', ')
  });
  localStorage.setItem('CricketArchive', JSON.stringify(db));
  toast('✅ Match saved!');
  setTimeout(function() { showPage('pg-setup'); }, 1600);
}

/* MODALS */
function showWktModal() {
  var sel=document.getElementById('m-new-bat');
  sel.innerHTML='<option value="" disabled selected>Select batsman</option>';
  S.squadBat.forEach(function(p,i){ if(!p.dismissed) sel.innerHTML+='<option value="'+i+'">'+p.name+'</option>'; });
  document.getElementById('modal-wkt').classList.add('on');
}
function confirmWkt() {
  var v=document.getElementById('m-new-bat').value;
  if (v==='') { toast('Pick a batsman'); return; }
  S.striker=S.squadBat[+v];
  document.getElementById('modal-wkt').classList.remove('on');
  if (S.score.balls%6===0&&S.score.balls<S.maxBalls) showOvModal();
  renderUI(); pushScore(false);
}
function showOvModal() {
  var sel=document.getElementById('m-new-bowl');
  sel.innerHTML='<option value="" disabled selected>Select bowler</option>';
  S.squadBowl.forEach(function(p,i){ sel.innerHTML+='<option value="'+i+'">'+p.name+'</option>'; });
  document.getElementById('modal-ov').classList.add('on');
}
function confirmOv() {
  var v=document.getElementById('m-new-bowl').value;
  if (v==='') { toast('Pick a bowler'); return; }
  S.bowler=S.squadBowl[+v];
  document.getElementById('modal-ov').classList.remove('on');
  renderUI(); pushScore(false);
}

/* RENDER */
function ballCls(b) {
  if (b===0||b==='0') return 'b0'; if(b===4)return 'b4'; if(b===6)return 'b6';
  if (b==='W') return 'bW'; if(b==='WD'||b==='NB'||b==='B') return 'bX'; return 'b1';
}
function renderUI() {
  var lB=S.score.balls, mB=S.maxBalls, ex=S.score.wd+S.score.nb+S.score.byes;
  document.getElementById('hdr-score').textContent        = S.score.runs+'-'+S.score.wkts;
  document.getElementById('hdr-overs').textContent        = Math.floor(lB/6)+'.'+lB%6+' / '+S.overs+' ov';
  document.getElementById('hdr-crr').textContent          = 'CRR '+(lB===0?'0.00':(S.score.runs/(lB/6)).toFixed(2));
  document.getElementById('match-extras').textContent     = ex;
  document.getElementById('match-wkts-left').textContent  = Math.max(0,10-S.score.wkts);
  document.getElementById('match-balls-left').textContent = Math.max(0,mB-lB);
  if (S.striker&&S.ns) {
    document.getElementById('live-b1').innerHTML=bRow(S.striker,true);
    document.getElementById('live-b2').innerHTML=bRow(S.ns,false);
  }
  var ovRuns=0; S.overBalls.forEach(function(b){if(typeof b==='number')ovRuns+=b;else if(b==='WD'||b==='NB'||b==='B')ovRuns+=1;});
  document.getElementById('this-ov-runs').textContent = ovRuns+' runs';
  document.getElementById('live-balls').innerHTML = S.overBalls.map(function(b){return '<div class="ball '+ballCls(b)+'">'+b+'</div>';}).join('');
  if (S.bowler) {
    document.getElementById('live-bwlr-name').textContent  = S.bowler.name;
    document.getElementById('live-bwlr-stats').textContent = Math.floor(S.bowler.ballsBowled/6)+'.'+S.bowler.ballsBowled%6+'-'+S.bowler.runsCon+' ('+S.bowler.wkts+'W)';
    document.getElementById('live-bwlr-eco').textContent   = 'Eco '+fmtEco(S.bowler.runsCon,S.bowler.ballsBowled);
  }
}
function bRow(p,onStrike) {
  return '<span class="pname'+(onStrike?' sk':'')+'">'+p.name+(onStrike?'*':'')+'</span>'+
    '<span class="pstat bold">'+p.runs+'</span><span class="pstat">'+p.balls+'</span>'+
    '<span class="pstat" style="color:#30d96e">'+p.fours+'</span>'+
    '<span class="pstat" style="color:#ff4f4f">'+p.sixes+'</span>'+
    '<span class="pstat" style="color:#ffb020">'+fmtSR(p.runs,p.balls)+'</span>';
}

/* TABS */
function showTab(name,el) {
  ['live','overs','bat','bowl'].forEach(function(id){document.getElementById('pane-'+id).style.display=id===name?'block':'none';});
  document.querySelectorAll('#pg-match .tab').forEach(function(t){t.classList.remove('on');});
  el.classList.add('on');
  if(name==='overs')renderOvers();
  if(name==='bat')  renderBat();
  if(name==='bowl') renderBowl();
}
function renderOvers() {
  var all=S.ovHist.slice();
  if(S.overBalls.length>0){var r=0;S.overBalls.forEach(function(b){if(typeof b==='number')r+=b;else if(b==='WD'||b==='NB'||b==='B')r+=1;});all.push({ov:all.length+1,balls:S.overBalls.slice(),runs:r,partial:true});}
  var maxR=Math.max.apply(null,all.map(function(o){return o.runs;}).concat([1]));
  document.getElementById('rr-bars').innerHTML=all.map(function(o){var h=Math.max(6,Math.round(o.runs/maxR*40));var col=o.runs>=10?'#ff4f4f':o.runs>=7?'#ffb020':'#30d96e';return '<div class="rr-bar" style="height:'+h+'px;background:'+col+';opacity:'+(o.partial?.65:.9)+'"></div>';}).join('');
  document.getElementById('rr-lbl').innerHTML=all.map(function(o){return '<div style="flex:1;text-align:center;font-size:10px;color:#6e8faa">'+o.ov+'</div>';}).join('');
  document.getElementById('overs-list').innerHTML=all.length?all.map(function(o){var w=o.balls.filter(function(b){return b==='W';}).length;return '<div class="over-row"><span class="ov-n">Ov '+o.ov+(o.partial?' *':'')+'</span><div class="ov-b">'+o.balls.map(function(b){return '<div class="ball '+ballCls(b)+'" style="width:26px;height:26px;font-size:11px">'+b+'</div>';}).join('')+'</div><div class="ov-s"><div style="font-weight:800">'+o.runs+' runs</div>'+(w?'<span class="pill pr">'+w+'W</span>':'')+'</div></div>';}).join(''):'<div style="color:#6e8faa;padding:14px;text-align:center">No overs yet</div>';
}
function renderBat() {
  var rows=S.squadBat.map(function(p){var a=p===S.striker||p===S.ns;if(p.balls===0&&!p.dismissed&&!a)return'';var badge=p.dismissed?'<span class="pill pr">Out</span>':a?'<span class="pill pg">Batting</span>':'';return '<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 1.2fr;align-items:center;padding:8px 4px;border-bottom:1px solid rgba(110,143,170,.1);font-size:13px"><span style="'+(p===S.striker?'color:#30d96e;font-weight:800':'')+'">'+p.name+(p===S.striker?'*':'')+' '+badge+'</span><span style="text-align:center;font-weight:800">'+p.runs+'</span><span style="text-align:center;color:#6e8faa">'+p.balls+'</span><span style="text-align:center;color:#30d96e">'+p.fours+'</span><span style="text-align:center;color:#ff4f4f">'+p.sixes+'</span><span style="text-align:right;color:#ffb020">'+fmtSR(p.runs,p.balls)+'</span></div>';}).filter(Boolean).join('');
  document.getElementById('bat-sc').innerHTML=rows||'<div style="color:#6e8faa;padding:10px">No data yet</div>';
  document.getElementById('extras-line').textContent='Extras: '+(S.score.wd+S.score.nb+S.score.byes)+'  (WD '+S.score.wd+', NB '+S.score.nb+', B '+S.score.byes+')';
}
function renderBowl() {
  var rows=S.squadBowl.map(function(p){if(p.ballsBowled===0)return'';var ov=Math.floor(p.ballsBowled/6)+'.'+p.ballsBowled%6;var e=parseFloat(fmtEco(p.runsCon,p.ballsBowled));var col=e<6?'#30d96e':e<9?'#ffb020':'#ff4f4f';return '<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1.3fr;align-items:center;padding:8px 4px;border-bottom:1px solid rgba(110,143,170,.1);font-size:13px"><span style="'+(p===S.bowler?'color:#30d96e;font-weight:800':'')+'">'+p.name+'</span><span style="text-align:center">'+ov+'</span><span style="text-align:center">'+p.runsCon+'</span><span style="text-align:center;font-weight:800;color:#ff4f4f">'+p.wkts+'</span><span style="text-align:right;font-weight:800;color:'+col+'">'+fmtEco(p.runsCon,p.ballsBowled)+'</span></div>';}).filter(Boolean).join('');
  document.getElementById('bowl-sc').innerHTML=rows||'<div style="color:#6e8faa;padding:10px">No data yet</div>';
}

/* ARCHIVE */
function goArchive() {
  showPage('pg-archive');
  var db=JSON.parse(localStorage.getItem('CricketArchive')||'[]').reverse();
  document.getElementById('arch-list').innerHTML=db.length?db.map(function(m){return '<div class="arch-row"><div style="display:flex;justify-content:space-between"><div><div style="font-weight:800;font-size:15px">'+m.teams+'</div><div style="font-family:\'Barlow Condensed\',sans-serif;font-size:30px;font-weight:900;color:#30d96e;margin:4px 0">'+m.score+' <span style="font-size:13px;color:#6e8faa">('+m.overs+' ov)</span></div>'+(m.matchCode?'<div style="font-size:11px;color:#5aaeff">Code: '+m.matchCode+'</div>':'')+'</div><div style="font-size:11px;color:#6e8faa;text-align:right">'+m.date+'</div></div>'+(m.toss?'<div style="font-size:12px;color:#6e8faa;margin-top:5px">'+m.toss+'</div>':'')+(m.scorer?'<div style="font-size:12px;color:#6e8faa">Scored by: '+m.scorer+'</div>':'')+(m.batting?'<div style="font-size:11px;color:#6e8faa;margin-top:3px;line-height:1.6">'+m.batting+'</div>':'')+'</div>';}).join(''):'<div style="color:#6e8faa;padding:20px;text-align:center">No matches saved yet</div>';
}

/* ═══════════════════════════════════════════════════════════════
   AUDIENCE — LIVE VIEWER
═══════════════════════════════════════════════════════════════ */
var audPollTimer = null;
var audMatchCode = '';

function startWatching() {
  var code  = document.getElementById('aud-code').value.trim().toUpperCase();
  var errEl = document.getElementById('aud-err');
  hideMsg(errEl);

  if (code.length < 4) { showMsg(errEl, 'Enter the 6-character match code from the umpire', 'err'); return; }

  var btn = document.getElementById('watch-btn-txt');
  btn.innerHTML = '<span class="spinner spinner-b"></span>Connecting…';
  document.getElementById('watch-btn').disabled = true;

  fetch(SCORE + '/live/' + code)
  .then(function(r) {
    if (r.status===404) throw new Error('Match not found. Check the code with the umpire.');
    if (!r.ok) throw new Error('Server error. Try again.');
    return r.json();
  })
  .then(function(data) {
    btn.textContent = '📺 Watch Live';
    document.getElementById('watch-btn').disabled = false;
    audMatchCode = code;
    document.getElementById('aud-match-code-display').textContent = code;
    showPage('pg-audience');
    audRender(data);
    if (!data.finished) audStartPolling();
  })
  .catch(function(e) {
    btn.textContent = '📺 Watch Live';
    document.getElementById('watch-btn').disabled = false;
    showMsg(errEl, e.message || '❌ Cannot reach server. Is Spring Boot running on port 8080?', 'err');
  });
}

function stopWatching() {
  audStopPolling();
  showPage('pg-audience-entry');
  document.getElementById('aud-code').value = '';
  audMatchCode = '';
}

function audStartPolling() {
  audStopPolling();
  audPollTimer = setInterval(function() {
    fetch(SCORE + '/live/' + audMatchCode)
    .then(function(r) { return r.json(); })
    .then(function(data) { audRender(data); if(data.finished) audStopPolling(); })
    .catch(function() {});
  }, 3000);
}
function audStopPolling() {
  if (audPollTimer) { clearInterval(audPollTimer); audPollTimer=null; }
}

function audRender(data) {
  document.getElementById('aud-upd-time').textContent = 'Updated '+new Date().toLocaleTimeString();

  var badge = document.getElementById('aud-status-badge');
  var doneBanner = document.getElementById('aud-done-banner');
  if (data.finished) {
    badge.className='pill pr'; badge.textContent='🏁 FINAL';
    doneBanner.style.display='block';
  } else {
    badge.className='pill pg'; badge.textContent='● LIVE';
    doneBanner.style.display='none';
  }

  var A; try { A=JSON.parse(data.state); } catch(e) { return; }
  if (!A||!A.score) return;

  var lB=A.score.balls||0;
  var mB=getMaxBallsFromSnapshot(A);
  var ovs=A.overs||ballsToOversLabel(mB);
  var ex=(A.score.wd||0)+(A.score.nb||0)+(A.score.byes||0);
  document.getElementById('aud-hdr-teams').textContent = (A.battingTeam||'—')+' innings';
  document.getElementById('aud-toss-info').textContent = A.tossWinner?A.tossWinner+' won the toss':'';
  document.getElementById('aud-score').textContent     = A.score.runs+'/'+A.score.wkts;
  document.getElementById('aud-overs').textContent     = Math.floor(lB/6)+'.'+lB%6+' / '+ovs+' ov';
  document.getElementById('aud-crr').textContent       = 'CRR '+(lB===0?'0.00':(A.score.runs/(lB/6)).toFixed(2));
  document.getElementById('aud-extras').textContent    = ex;
  document.getElementById('aud-wleft').textContent     = Math.max(0,10-A.score.wkts);
  document.getElementById('aud-bleft').textContent     = Math.max(0,mB-lB);

  audRenderLive(A);
  audRenderBat(A);
  audRenderBowl(A);
  audRenderOvers(A);
}

function audRenderLive(A) {
  var active=(A.batting||[]).filter(function(p){return p.isStriker||p.isNS;});
  document.getElementById('aud-live-b1').innerHTML = active[0] ? audBRow(active[0]) : '<span style="color:var(--muted);font-size:12px">Waiting…</span>';
  document.getElementById('aud-live-b2').innerHTML = active[1] ? audBRow(active[1]) : '';

  var ob=A.overBalls||[], ovRuns=0;
  ob.forEach(function(b){if(typeof b==='number')ovRuns+=b;else if(b==='WD'||b==='NB'||b==='B')ovRuns+=1;});
  document.getElementById('aud-ov-runs').textContent = ovRuns+' runs';
  document.getElementById('aud-over-balls').innerHTML = ob.length?ob.map(function(b){return '<div class="ball '+ballCls(b)+'">'+b+'</div>';}).join(''):'<span style="color:var(--muted);font-size:12px">No balls yet</span>';

  var bwlr=(A.bowling||[]).find(function(p){return p.isBowling;});
  document.getElementById('aud-bowler-name').textContent  = bwlr?bwlr.name:'—';
  document.getElementById('aud-bowler-stats').textContent = bwlr?bwlr.overs+'-'+bwlr.runs+' ('+bwlr.wkts+'W)':'—';
  document.getElementById('aud-bowler-eco').textContent   = bwlr?'Eco '+bwlr.eco:'Eco —';
}
function audBRow(p) {
  var tag = p.isStriker?'<span class="pill pg" style="font-size:10px;padding:1px 6px;margin-left:4px">On Strike</span>':'<span class="pill" style="background:rgba(90,174,255,.12);color:var(--blue);font-size:10px;padding:1px 6px;margin-left:4px">NS</span>';
  return '<span class="pname'+(p.isStriker?' sk':'')+'">'+p.name+(p.isStriker?'*':'')+tag+'</span>'+
    '<span class="pstat bold">'+p.runs+'</span><span class="pstat">'+p.balls+'</span>'+
    '<span class="pstat" style="color:#30d96e">'+p.fours+'</span>'+
    '<span class="pstat" style="color:#ff4f4f">'+p.sixes+'</span>'+
    '<span class="pstat" style="color:#ffb020">'+fmtSR(p.runs,p.balls)+'</span>';
}
function audRenderBat(A) {
  var rows=(A.batting||[]).map(function(p){
    if(p.balls===0&&!p.dismissed&&!p.isStriker&&!p.isNS)return'';
    var badge=p.dismissed?'<span class="pill pr">Out</span>':
              p.isStriker?'<span class="pill pg">Batting*</span>':
              p.isNS?'<span class="pill" style="background:rgba(90,174,255,.12);color:var(--blue)">NS</span>':'';
    return '<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 1.2fr;align-items:center;padding:8px 4px;border-bottom:1px solid rgba(110,143,170,.1);font-size:13px">'+
      '<span style="'+(p.isStriker?'color:#30d96e;font-weight:800':'')+'">'+p.name+' '+badge+'</span>'+
      '<span style="text-align:center;font-weight:800">'+p.runs+'</span>'+
      '<span style="text-align:center;color:#6e8faa">'+p.balls+'</span>'+
      '<span style="text-align:center;color:#30d96e">'+p.fours+'</span>'+
      '<span style="text-align:center;color:#ff4f4f">'+p.sixes+'</span>'+
      '<span style="text-align:right;color:#ffb020">'+fmtSR(p.runs,p.balls)+'</span></div>';
  }).filter(Boolean).join('');
  document.getElementById('aud-bat-sc').innerHTML=rows||'<div style="color:#6e8faa;padding:10px">No batting data yet</div>';
  var sc=A.score||{};
  document.getElementById('aud-extras-line').textContent='Extras: '+((sc.wd||0)+(sc.nb||0)+(sc.byes||0))+'  (WD '+(sc.wd||0)+', NB '+(sc.nb||0)+', B '+(sc.byes||0)+')';
}
function audRenderBowl(A) {
  var rows=(A.bowling||[]).map(function(p){
    if(!p.isBowling && (p.overs==='0.0'||p.overs==='0'))return'';
    var e=parseFloat(p.eco)||0,col=e<6?'#30d96e':e<9?'#ffb020':'#ff4f4f';
    return '<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1.3fr;align-items:center;padding:8px 4px;border-bottom:1px solid rgba(110,143,170,.1);font-size:13px">'+
      '<span style="'+(p.isBowling?'color:#30d96e;font-weight:800':'')+'">'+p.name+(p.isBowling?' ★':'')+'</span>'+
      '<span style="text-align:center">'+p.overs+'</span>'+
      '<span style="text-align:center">'+p.runs+'</span>'+
      '<span style="text-align:center;font-weight:800;color:#ff4f4f">'+p.wkts+'</span>'+
      '<span style="text-align:right;font-weight:800;color:'+col+'">'+p.eco+'</span></div>';
  }).filter(Boolean).join('');
  document.getElementById('aud-bowl-sc').innerHTML=rows||'<div style="color:#6e8faa;padding:10px">No bowling data yet</div>';
}
function audRenderOvers(A) {
  var all=(A.ovHist||[]).slice();
  if((A.overBalls||[]).length>0){var r=0;A.overBalls.forEach(function(b){if(typeof b==='number')r+=b;else if(b==='WD'||b==='NB'||b==='B')r+=1;});all.push({ov:all.length+1,balls:A.overBalls.slice(),runs:r,partial:true});}
  if(!all.length){document.getElementById('aud-rr-bars').innerHTML='';document.getElementById('aud-rr-lbl').innerHTML='';document.getElementById('aud-overs-list').innerHTML='<div style="color:#6e8faa;padding:14px;text-align:center">No overs yet</div>';return;}
  var maxR=Math.max.apply(null,all.map(function(o){return o.runs;}).concat([1]));
  document.getElementById('aud-rr-bars').innerHTML=all.map(function(o){var h=Math.max(6,Math.round(o.runs/maxR*40));var col=o.runs>=10?'#ff4f4f':o.runs>=7?'#ffb020':'#30d96e';return '<div class="rr-bar" style="height:'+h+'px;background:'+col+';opacity:'+(o.partial?.65:.9)+'"></div>';}).join('');
  document.getElementById('aud-rr-lbl').innerHTML=all.map(function(o){return '<div style="flex:1;text-align:center;font-size:10px;color:#6e8faa">'+o.ov+'</div>';}).join('');
  document.getElementById('aud-overs-list').innerHTML=all.map(function(o){var w=o.balls.filter(function(b){return b==='W';}).length;return '<div class="over-row"><span class="ov-n">Ov '+o.ov+(o.partial?' *':'')+'</span><div class="ov-b">'+o.balls.map(function(b){return '<div class="ball '+ballCls(b)+'" style="width:26px;height:26px;font-size:11px">'+b+'</div>';}).join('')+'</div><div class="ov-s"><div style="font-weight:800">'+o.runs+' runs</div>'+(w?'<span class="pill pr">'+w+'W</span>':'')+'</div></div>';}).join('');
}

/* AUDIENCE TABS */
function audShowTab(name,el) {
  ['aliv','abat','abowl','aovs'].forEach(function(id){document.getElementById('pane-'+id).style.display=id===name?'block':'none';});
  document.querySelectorAll('#pg-audience .tab').forEach(function(t){t.classList.remove('on');});
  el.classList.add('on');
}

/* ═══════════════════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════════════════ */
function toast(msg) {
  var t=document.createElement('div');
  t.textContent=msg;
  t.style.cssText='position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#0b1626;color:#e8f3ff;padding:10px 22px;border-radius:20px;border:1px solid rgba(110,143,170,.22);font-size:14px;font-weight:700;z-index:9999;white-space:nowrap;pointer-events:none;font-family:Inter,sans-serif';
  document.body.appendChild(t);
  setTimeout(function(){t.remove();},2200);
}