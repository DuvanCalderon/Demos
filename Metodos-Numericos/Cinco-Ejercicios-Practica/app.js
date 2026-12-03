function createStudyEngine(key,total,legacy,stableIds=null){
 const indices=Array.from({length:total},(_,i)=>i),valid=i=>Number.isInteger(i)&&i>=0&&i<total;
 const count=v=>Number.isInteger(v)&&v>=0?v:0;
 const fresh=()=>({answer:'',hints:0,revealed:false,visible:false,checked:false,ok:false,state:'',message:''});
 function cleanAttempt(a){return {...fresh(),answer:typeof a?.answer==='string'?a.answer:'',hints:count(a?.hints),revealed:!!a?.revealed,visible:!!a?.visible,checked:!!a?.checked,ok:!!a?.ok,state:typeof a?.state==='string'?a.state:'',message:typeof a?.message==='string'?a.message:''}}
 const row=()=>({worked:false,correct:false,queued:false,errors:0,consults:0,attempts:0,hints:0,main:fresh(),review:fresh()});
 let st={rows:indices.map(row),mode:'main',mainIndex:0,reviewIndex:-1,round:[],roundNo:0};
 let stored=null;try{stored=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
 if(key==='cinco-py-study-v1'&&total===24&&stored&&Array.isArray(stored.rows)&&stored.rows.length===23){stored={...stored,rows:[...stored.rows,row()]};}
 if(stored&&Array.isArray(stored.rows)&&(stableIds?Array.isArray(stored.ids):stored.rows.length===total)){
  const previous=stored;
  if(stableIds){const oldIds=stored.ids,remap=i=>stableIds.indexOf(oldIds[i]);stored={...previous,rows:stableIds.map(id=>previous.rows[oldIds.indexOf(id)]),mainIndex:remap(previous.mainIndex),reviewIndex:remap(previous.reviewIndex),round:(Array.isArray(previous.round)?previous.round:[]).map(remap).filter(valid)}}
  st.rows=stored.rows.map(r=>({worked:!!r?.worked,correct:!!r?.correct,queued:!!r?.queued,errors:count(r?.errors),consults:count(r?.consults),attempts:count(r?.attempts),hints:count(r?.hints),main:cleanAttempt(r?.main),review:cleanAttempt(r?.review)}));
  st.mainIndex=valid(stored.mainIndex)?stored.mainIndex:0;st.round=[...new Set((Array.isArray(stored.round)?stored.round:[]).filter(valid))];st.reviewIndex=st.round.includes(stored.reviewIndex)?stored.reviewIndex:st.round[0]??-1;st.roundNo=count(stored.roundNo);st.mode=stored.mode==='review'?'review':'main';
 }else{
  for(const i of indices){const r=st.rows[i],prior=legacy.done.includes(i),err=legacy.review[i];r.worked=prior||!!err;r.correct=prior;r.queued=!!err;r.errors=count(err?.errors);r.consults=count(err?.consults)||(err?.solution?1:0);r.attempts=Math.max(prior?1:0,r.errors)}
  st.mainIndex=indices.find(i=>!st.rows[i].worked)??0;
 }
 const pending=()=>indices.filter(i=>st.rows[i].queued),unworked=()=>indices.filter(i=>!st.rows[i].worked),unlocked=()=>unworked().length===0;
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(stableIds?{...st,ids:stableIds}:st))}catch(e){}};
 const active=()=>st.mode==='review'?st.round:indices;
 const index=()=>st.mode==='review'?st.reviewIndex:st.mainIndex;
 const attempt=(i=index())=>st.rows[i][st.mode];
 const roundRemaining=()=>st.round.filter(i=>st.rows[i].queued&&!st.rows[i].review.checked&&!st.rows[i].review.revealed);
 function select(i){if(!active().includes(i))return false;if(st.mode==='review')st.reviewIndex=i;else st.mainIndex=i;save();return true}
 function newRound(){if(!unlocked()||!pending().length)return false;st.mode='review';st.round=pending();st.roundNo++;for(const i of st.round)st.rows[i].review=fresh();st.reviewIndex=st.round[0];save();return true}
 function startReview(){if(!unlocked()||!pending().length)return false;if(st.round.length&&roundRemaining().length&&st.round.some(i=>st.rows[i].queued)){st.mode='review';if(!st.round.includes(st.reviewIndex)||!st.rows[st.reviewIndex].queued)st.reviewIndex=roundRemaining()[0]??st.round.find(i=>st.rows[i].queued);save();return true}return newRound()}
 function main(){st.mode='main';save()}
 function check(ok){const i=index(),r=st.rows[i],a=attempt(i);r.attempts++;a.checked=true;a.ok=ok;if(st.mode==='main')r.worked=true;if(ok){if(!a.revealed){r.correct=true;if(st.mode==='review')r.queued=false}else r.queued=true}else{r.errors++;r.queued=true}save();return r}
 function consult(){const i=index(),r=st.rows[i],a=attempt(i);r.consults++;r.queued=true;a.revealed=true;a.visible=true;if(st.mode==='main')r.worked=true;save()}
 function hint(){const r=st.rows[index()],a=attempt();r.hints++;a.hints++;save();return a.hints}
 function retry(){st.rows[index()][st.mode]=fresh();save()}
 function reset(){st={rows:indices.map(row),mode:'main',mainIndex:0,reviewIndex:-1,round:[],roundNo:0};save()}
 if(st.mode==='review'&&(!unlocked()||!st.round.length))st.mode='main';
 save();
 return {get st(){return st},total,indices,pending,unworked,unlocked,save,active,index,attempt,roundRemaining,select,startReview,newRound,main,check,consult,hint,retry,reset,status:i=>st.rows[i].queued?'wrong':st.rows[i].correct?'correct':'pending'}
}
function studySidebar(p,e,title,show,reset){
 const q=id=>$(p+id),render=()=>{
  const pending=e.pending(),remaining=e.unworked(),isReview=e.st.mode==='review',cleared=e.indices.filter(i=>e.status(i)==='correct').length,worked=e.total-remaining.length,roundLeft=e.roundRemaining();
  q('Counters').textContent=worked+' / '+e.total+' primera vuelta\n'+cleared+' dominados · '+pending.length+' para repasar · '+remaining.length+' sin trabajar';
  q('Progress').value=worked;
  const grid=q('Grid');grid.replaceChildren();
  for(const i of e.active()){const b=document.createElement('button');b.type='button';b.textContent=String(i+1);b.dataset.status=e.status(i);b.setAttribute('aria-current',i===e.index()?'step':'false');b.setAttribute('aria-label','Ejercicio '+(i+1)+' · '+title(i)+' · '+(e.status(i)==='wrong'?'para repasar':e.status(i)==='correct'?'dominado':'pendiente'));b.title=title(i);b.onclick=()=>{if(e.select(i))show()};grid.append(b)}
  q('ReviewCount').textContent=String(pending.length);
  q('ReviewSummary').textContent=!e.unlocked()?'Bloqueado: faltan '+remaining.length+' ejercicios de la primera vuelta. Puedes consultar la lista, pero no iniciar el repaso.':!pending.length?'Sin ejercicios pendientes de repaso.':isReview?'Ronda '+e.st.roundNo+' · '+roundLeft.length+' sin intentar en esta ronda.':'Primera vuelta completa. Refuerza únicamente los ejercicios de la lista.';
  const list=q('ReviewItems');list.replaceChildren();
  for(const i of pending){const r=e.st.rows[i],item=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('small');item.className='study-review-entry';name.textContent=(i+1)+'. '+title(i);meta.textContent=r.errors+' '+(r.errors===1?'error':'errores')+' · '+r.consults+' '+(r.consults===1?'consulta':'consultas')+' de solución';item.append(name,meta);list.append(item)}
  q('StartReview').hidden=isReview;q('StartReview').disabled=!e.unlocked()||!pending.length;q('StartReview').textContent=e.unlocked()?'Repasar errores':'Repaso bloqueado';
  q('ExitReview').hidden=!isReview;q('NextRound').hidden=!isReview||!pending.length||roundLeft.length>0;q('NextRound').disabled=q('NextRound').hidden;
  q('Status').textContent=isReview?'Repaso · ronda '+e.st.roundNo+' · '+pending.length+' por reforzar':'Primera vuelta · '+worked+' / '+e.total+' trabajados';
  q('Finish').hidden=isReview?pending.length!==0&&roundLeft.length!==0:!e.unlocked();
  q('FinishTitle').textContent=isReview?(pending.length?'Ronda finalizada':'¡Repaso completado!'):(pending.length?'Primera vuelta completada':'¡Todos los ejercicios dominados!');
  q('FinishText').textContent=isReview?(pending.length?'Quedan '+pending.length+' retos. Inicia otra ronda para resolverlos sin consultar la solución.':'No quedan errores pendientes. Puedes volver a la práctica general.'):(pending.length?'Ya puedes iniciar el repaso de los '+pending.length+' ejercicios registrados.':'No quedan retos pendientes de repaso.');
  const r=e.st.rows[e.index()];q('AttemptInfo').textContent=r?'Intentos: '+r.attempts+' · Pistas: '+r.hints+' · Errores: '+r.errors+' · Consultas de solución: '+r.consults:'';
 };
 q('StartReview').onclick=()=>{if(e.startReview())show()};
 q('ExitReview').onclick=()=>{e.main();show()};
 q('NextRound').onclick=()=>{if(e.st.mode==='review'&&!e.roundRemaining().length&&e.newRound())show()};
 q('Reset').onclick=()=>{if(confirm('¿Reiniciar el progreso, las respuestas y el repaso de esta sección?')){e.reset();reset?.();show()}};
 return render;
}
function studyNext(e,direction,show){
 const list=e.active(),i=e.index(),pos=list.indexOf(i);
 if(direction<0){if(pos>0&&e.select(list[pos-1]))show();return}
 if(pos<list.length-1){if(e.select(list[pos+1]))show();return}
 const remaining=e.st.mode==='review'?e.roundRemaining():e.unworked();
 if(remaining.length&&remaining[0]!==i){if(e.select(remaining[0]))show()}
}
function studyNavButtons(e,prev,next){
 const list=e.active(),i=e.index(),pos=list.indexOf(i),remaining=e.st.mode==='review'?e.roundRemaining():e.unworked();
 prev.disabled=pos<=0;next.disabled=pos===list.length-1&&!remaining.some(j=>j!==i);
 next.textContent=pos===list.length-1&&remaining.some(j=>j!==i)?'Ir a pendiente →':'Siguiente →';
}



function pyTokenize(code){
 const lines=String(code).replace(/\r\n?/g,'\n').split('\n'),out=[];
 for(const raw of lines){
  if(!raw.trim()||/^\s*#/.test(raw))continue;
  const tokens=[];let i=0;
  while(i<raw.length){
   const rest=raw.slice(i);let m;
   if((m=/^\s+/.exec(rest))){i+=m[0].length;continue}
   if(rest[0]==='#')break;
   if((m=/^[fF]?(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/.exec(rest))){let v=m[0],p=/^[fF]/.test(v)?1:0;tokens.push((p?'f:':'str:')+v.slice(p+1,-1));i+=v.length;continue}
   if((m=/^(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?/.exec(rest))){const v=m[0].replace(/_/g,'');if(!Number.isFinite(Number(v))||/^0\d+$/.test(v)&&Number(v)!==0||/__|_$/.test(m[0])||/_[.eE]|[.eE]_/.test(m[0]))return null;tokens.push('n:'+String(Number(v)));i+=m[0].length;continue}
   if((m=/^[A-Za-z_]\w*/.exec(rest))){tokens.push('id:'+m[0]);i+=m[0].length;continue}
   if((m=/^(?:\*\*|\/\/|==|!=|<=|>=|:=|[+\-*/%@^=.,:()[\]{};<>])/.exec(rest))){tokens.push(m[0]);i+=m[0].length;continue}
   return null;
  }
  if(tokens.length){if(tokens[tokens.length-1]===';')tokens.pop();out.push([/^[ \t]/.test(raw)?1:0,tokens]);}
 }
 return out;
}
function pySame(a,b){return a!==null&&b!==null&&JSON.stringify(a)===JSON.stringify(b)}

/* Restricted mathematical expression evaluator; never eval user code. */
const PY_MATH_FUNCS=Object.freeze({sin:[1,Math.sin],cos:[1,Math.cos],tan:[1,Math.tan],exp:[1,Math.exp],arctan:[1,Math.atan],sqrt:[1,Math.sqrt],log:[1,Math.log],abs:[1,Math.abs],absolute:[1,Math.abs],square:[1,x=>x*x],power:[2,Math.pow],multiply:[2,(a,b)=>a*b],divide:[2,(a,b)=>a/b],add:[2,(a,b)=>a+b],subtract:[2,(a,b)=>a-b],negative:[1,x=>-x]});
function pyMathParse(tokens,variable='x'){
 if(!tokens.length||tokens.length>256)throw Error('Expresión fuera del alcance');
 let i=0;const peek=()=>tokens[i],take=()=>tokens[i++],expect=t=>{if(take()!==t)throw Error('Sintaxis')};
 function primary(){
  const t=take();if(!t)throw Error('Expresión incompleta');
  if(t.startsWith('n:'))return ['n',Number(t.slice(2))];
  if(t==='id:'+variable)return ['x'];
  if(t==='('){let node=add();expect(')');return node}
  if(t==='id:np'){expect('.');let name=take();if(!name?.startsWith('id:'))throw Error('Nombre');name=name.slice(3);
   if(name==='pi'||name==='e')return ['n',name==='pi'?Math.PI:Math.E];
   if(!Object.hasOwn(PY_MATH_FUNCS,name))throw Error('Función no admitida');
   expect('(');const args=[add()];while(peek()===','){take();if(peek()===')')break;args.push(add())}expect(')');
   if(args.length!==PY_MATH_FUNCS[name][0])throw Error('Argumentos');return ['call',name,...args];
  }
  throw Error('Nombre no admitido');
 }
 function power(){let a=primary();if(peek()==='**'){take();a=['**',a,unary()]}return a}
 function unary(){if(peek()==='+'||peek()==='-'){const op=take();return [op==='+'?'pos':'neg',unary()]}return power()}
 function mul(){let a=unary();while(peek()==='*'||peek()==='/'){let op=take();a=[op,a,unary()]}return a}
 function add(){let a=mul();while(peek()==='+'||peek()==='-'){let op=take();a=[op,a,mul()]}return a}
 const tree=add();if(i!==tokens.length)throw Error('Tokens sobrantes');return tree;
}
function pyMathValue(t,x){switch(t[0]){
 case 'n':return t[1];case 'x':return x;
 case 'pos':return +pyMathValue(t[1],x);case 'neg':return -pyMathValue(t[1],x);
 case '+':return pyMathValue(t[1],x)+pyMathValue(t[2],x);case '-':return pyMathValue(t[1],x)-pyMathValue(t[2],x);
 case '*':return pyMathValue(t[1],x)*pyMathValue(t[2],x);case '/':return pyMathValue(t[1],x)/pyMathValue(t[2],x);
 case '**':return Math.pow(pyMathValue(t[1],x),pyMathValue(t[2],x));case 'call':return PY_MATH_FUNCS[t[1]][1](...t.slice(2).map(a=>pyMathValue(a,x)));
 default:throw Error('Operación no admitida')
}}
function pyMathEquivalent(a,b,va='x',vb='x'){
 try{const aa=pyMathParse(a,va),bb=pyMathParse(b,vb);
  // A variety of deterministic inputs, including near zeros, and the class domains.
  const samples=[-6,-5,-4.2,-Math.PI,-2.391525,-2,-1.783028,-1.3,-1,-.5,-.01546694,-1e-7,0,1e-7,.015,.25,.5,1,1.5,2,2.5,2.749846763,3,Math.PI,3.141620664,4,5,6];
  for(let k=0;k<97;k++)samples.push(-6+12*((k*53%97)+.371)/97);
  return samples.every(x=>{const p=pyMathValue(aa,x),q=pyMathValue(bb,x);return Number.isFinite(p)&&Number.isFinite(q)&&Math.abs(p-q)<=2e-11*Math.max(1,Math.abs(q))});
 }catch(e){return false}
}
const PY_RESERVED=new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
function pyMathParameter(t){const n=t?.startsWith('id:')?t.slice(3):'';return n&&!PY_RESERVED.has(n)&&n!=='np'?n:null}
function pyMathBlocks(rows){
 const out=[];for(let i=0;i<rows.length;i++){
  const [ind,t]=rows[i];if(ind) return null;
  if(t[0]?.startsWith('id:')&&t[1]==='='&&t[2]==='id:lambda'){
   const name=pyMathParameter(t[0]),v=pyMathParameter(t[3]);if(!name||!v||t[4]!==':'||t.length<6)return null;
   out.push({kind:'function',name,v,expr:t.slice(5)});continue
  }
  if(t[0]==='id:def'){
   const name=pyMathParameter(t[1]),v=pyMathParameter(t[3]);if(!name||!v||t[2]!=='('||t[4]!==')'||t[5]!==':')return null;
   let expr;if(t.length>6){if(t[6]!=='id:return'||t.length<8)return null;expr=t.slice(7)}
   else{const next=rows[++i];if(!next||next[0]!==1||next[1][0]!=='id:return'||next[1].length<2)return null;expr=next[1].slice(1)}
   out.push({kind:'function',name,v,expr});continue
  }
  out.push({kind:'line',tokens:t});
 }return out
}
function pySemanticMatch(actual,reference,allowExpression){
 const a=pyMathBlocks(actual),b=pyMathBlocks(reference);
 if(!a||!b||a.length!==b.length)return false;
 return a.every((v,i)=>{const w=b[i];if(v.kind!==w.kind)return false;
  if(v.kind==='function')return v.name===w.name&&pyMathEquivalent(v.expr,w.expr,v.v,w.v);
  if(JSON.stringify(v.tokens)===JSON.stringify(w.tokens))return true;
  return allowExpression&&a.length===1&&pyMathEquivalent(v.tokens,w.tokens);
 });
}
function pyCanonical(rows){
 if(!rows||!rows.length)return null;
 try{
  const logical=[];let pending=null,stack=[];
  for(const [ind,tokens] of rows){
   if(!pending)pending=[ind,[]];
   for(const t of tokens){
    if(['(','[','{'].includes(t))stack.push(t);
    if([')',']','}'].includes(t)&&stack.pop()!==({')':'(',']':'[','}':'{'})[t])throw Error('Delimitador');
    pending[1].push(t);
   }
   if(!stack.length){logical.push(pending);pending=null}
  }
  if(pending)throw Error('Delimitador');
  const signatures={
   'bisect':['f','a','b','args','xtol','rtol','maxiter','full_output','disp'],
   'fixed_point':['func','x0','args','xtol','maxiter','method'],
   'newton':['func','x0','fprime','args','tol','maxiter','fprime2','x1','rtol','full_output','disp'],
   'fsolve':['func','x0','args','fprime','full_output','col_deriv','xtol','maxfev','band','epsfcn','factor','diag'],
   'solve':['a','b','lower','overwrite_a','overwrite_b','check_finite','assume_a','transposed'],
   'np.linalg.norm':['x','ord','axis','keepdims'],'np.linalg.det':['a'],'np.linalg.inv':['a'],'np.linalg.eigvals':['a'],
   'np.diag':['v','k'],'np.tril':['m','k'],'np.triu':['m','k'],'np.sum':['a','axis','dtype','out','keepdims','initial','where'],
   'np.all':['a','axis','out','keepdims','where'],'np.poly':['seq_of_zeros'],'np.array':['object','dtype'],
   'np.max':['a','axis','out','keepdims','initial','where']
  };
  const id=t=>typeof t==='string'&&t.startsWith('id:')?t.slice(3):null;
  const sortNodes=nodes=>nodes.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const dotted=n=>n[0]==='name'?n[1]:n[0]==='attr'?dotted(n[1])+'.'+n[2]:null;
  function parse(ts){
   let i=0;const peek=()=>ts[i],take=()=>ts[i++],need=t=>{if(take()!==t)throw Error('Sintaxis')};
   function atom(){
    const t=take();let n;
    if(t==='('||t==='['){
     const end=t==='('?')':']',items=[];let comma=false;
     if(peek()!==end){items.push(expr(0));while(peek()===','){comma=true;take();if(peek()===end)break;items.push(expr(0))}}
     need(end);n=t==='('&&items.length===1&&!comma?items[0]:[t==='('? 'tuple':'list',...items];
    }else if(id(t))n=['name',id(t)];
    else if(t?.startsWith('n:'))n=['num',t.slice(2)];
    else if(t?.startsWith('str:'))n=['str',t.slice(4)];
    else throw Error('Átomo');
    while(true){
     if(peek()==='.'){take();const name=id(take());if(!name)throw Error('Atributo');n=['attr',n,name]}
     else if(peek()==='['){take();const idx=expr(0);need(']');n=['index',n,idx]}
     else if(peek()==='('){
      take();let args=[],kw=[],named=false;const seen=new Set();
      while(peek()!==')'){
       if(id(peek())&&ts[i+1]==='='){const name=id(take());take();if(seen.has(name))throw Error('Duplicado');seen.add(name);named=true;kw.push([name,expr(0)])}
       else{if(named)throw Error('Posicional');args.push(expr(0))}
       if(peek()!==',')break;take();
      }
      need(')');let name=dotted(n),sig=Object.hasOwn(signatures,name)?signatures[name]:null;
      if(sig&&args.length<=sig.length&&kw.every(k=>sig.includes(k[0]))){
       const map=new Map(args.map((v,j)=>[sig[j],v]));for(const [k,v] of kw){if(map.has(k))throw Error('Duplicado');map.set(k,v)}
       args=[];kw=[...map.entries()];
      }
      kw.sort((a,b)=>a[0].localeCompare(b[0]));
      if(['abs','np.abs','np.absolute','np.fabs'].includes(name)&&args.length===1&&!kw.length){
       n=['name','abs'];if(args[0][0]==='-')args[0]=['absdiff',...sortNodes(args[0].slice(1))];
      }
      n=['call',n,args,kw];
     }else break;
    }
    return n;
   }
   const prec={'==':10,'!=':10,'>':10,'<':10,'>=':10,'<=':10,'+':20,'-':20,'*':30,'/':30,'//':30,'%':30,'@':30,'**':50};
   function expr(min){
    let a;if(peek()==='+'||peek()==='-'){const op=take();a=[op==='+'?'pos':'neg',expr(40)]}else a=atom();
    while(Object.hasOwn(prec,peek())&&prec[peek()]>=min){
     const op=take(),b=expr(prec[op]+(op==='**'?0:1));
     a=(op==='+'||op==='*')?[op,...sortNodes([a,b])]:[op,a,b];
    }
    return a;
   }
   const items=[expr(0)];let comma=false;while(peek()===','){comma=true;take();if(i===ts.length)break;items.push(expr(0))}
   if(i!==ts.length)throw Error('Tokens sobrantes');return comma?['tuple',...items]:items[0];
  }
  const out=[];
  for(const [ind,t] of logical){
   if(t[0]==='id:def'){
    if(ind||t.length!==6||!id(t[1])||t[2]!=='('||!id(t[3])||t[4]!==')'||t[5]!==':')throw Error('Def');
    out.push(['def',id(t[1]),id(t[3])]);continue;
   }
   if(t[0]==='id:return'){if(!ind)throw Error('Return');out.push(['return',parse(t.slice(1))]);continue}
   let depth=0,eq=-1;
   for(let j=0;j<t.length;j++){const k=t[j];if(['(','[','{'].includes(k))depth++;if([')',']','}'].includes(k))depth--;if(k==='='&&depth===0){if(eq!==-1)throw Error('Asignación');eq=j}}
   if(eq<0){out.push([ind,'expr',parse(t)]);continue}
   out.push([ind,'assign',parse(t.slice(0,eq)),parse(t.slice(eq+1))]);
  }
  return JSON.stringify(out);
 }catch(e){return null}
}
function pyValidate(input,q){
 if(typeof input!=='string'||input.length>16000)return false;
 const actual=pyTokenize(input);if(!actual||!actual.length)return false;
 const expected=[q.solution,...(q.alts||[])];
 const canonical=pyCanonical(actual);
 if(canonical!==null&&expected.some(v=>pyCanonical(pyTokenize(v))===canonical))return true;
 if(expected.some(v=>pySame(actual,pyTokenize(v))))return true;
 const allowExpression=['np.exp(-x)','np.arctan(x)','np.cos(5*x) - np.sin(3*x)','np.exp(-x**2)'].includes(q.solution);
 return expected.some(v=>{const ref=pyTokenize(v);return ref&&pySemanticMatch(actual,ref,allowExpression)});
}



const $=id=>document.getElementById(id);
function read(k,d){try{return localStorage.getItem(k)??d}catch(e){return d}}
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
let sound=read('cinco-sound','on')==='on',audio;
function playFeedback(kind){if(!sound)return;try{const C=window.AudioContext||window.webkitAudioContext;audio??=new C();audio.resume().then(()=>{for(const [i,f] of (kind==='correct'?[523,659,784]:[330,220]).entries()){const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.11;o.frequency.value=f;g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.17)}}).catch(()=>{})}catch(e){}}
function soundLabel(){$('sound').textContent=sound?'Sonido: activado':'Sonido: silenciado';$('sound').setAttribute('aria-pressed',String(sound))}
$('sound').onclick=()=>{sound=!sound;save('cinco-sound',sound?'on':'off');soundLabel()};soundLabel();
function values(t){const tokens=t.trim().replace(/−/g,'-').replace(/[\[\]()]/g,' ').split(/[\s,;]+/).filter(Boolean);return tokens.map(v=>/^(true|verdadero)$/i.test(v)?true:/^(false|falso)$/i.test(v)?false:/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)?Number(v):NaN)}
function gradeNumber(input,q){const a=values(input),b=q.expected;if(a.length!==b.length)return false;
 if(q.id==='5d'){if(!a.every(x=>typeof x==='number'&&Number.isFinite(x)))return false;const close=(x,y)=>Math.abs(x-y)<1e-5;if(!close(a[0],-3)||!close(a[1],-1))return false;let pairs=[];for(let i=2;i<10;i+=2){let x=a[i],y=a[i+1];if(Math.abs(x*x+y*y-5)>1e-5||Math.abs(x*y-2)>1e-5)return false;if(i===2&&!(x>0&&y>0)||i===4&&!(close(x,2)&&close(y,1))||i===6&&!(x<0&&y<0)||i===8&&!(close(x,1)&&close(y,2)))return false;pairs.push([Math.round(x),Math.round(y)].join(','))}return a[10]===new Set(pairs).size}
 return b.every((x,i)=>{let y=a[i];if(typeof x==='boolean')return y===x;if(typeof y!=='number'||!Number.isFinite(y))return false;if(q.id==='2d')return Math.abs(y-x)<=.15*x;if(Math.abs(x)>0&&Math.abs(x)<1e-7)return Math.abs(y-x)<=Math.max(2e-15,Math.abs(x)*.15);return Math.abs(y-x)<=Math.max(1e-8,Math.abs(x)*1e-6)})}
const fmt=v=>typeof v==='boolean'?String(v):Math.abs(v)>0&&Math.abs(v)<1e-6?v.toExponential(10):String(Number(v.toPrecision(12)));
const datasets={ex:EXERCISES,py:PYTHON_TASKS};
function plain(t){return t.replace(/\*\*/g,'').replace(/\\operatorname\{sen\}/g,'sen').replace(/\\mathbf\{([a-z])\}/g,'$1').replace(/\\qquad/g,'   ').replace(/\\,/g,' ').replace(/\\pi/g,'π').replace(/\\rho/g,'ρ').replace(/\\omega/g,'ω').replace(/\\kappa/g,'κ').replace(/\\infty/g,'∞').replace(/\\det/g,'det').replace(/\\|/g,'').replace(/\$/g,'').replace(/\\begin\{bmatrix\}/g,'\n[').replace(/\\end\{bmatrix\}/g,']').replace(/\\\\/g,'\n ').replace(/&/g,'  ')}

/* Local Python syntax highlighting: tokenise once, escape all user text. */
function pyIdeHighlight(source){
 const esc=v=>v.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const keywords=new Set('import from as def return lambda if elif else for while in is not and or pass break continue try except finally raise with yield assert del global nonlocal class async await'.split(' '));
 const names=new Set('np numpy scipy plt matplotlib linalg optimize'.split(' '));
 const builtins=new Set('True False None abs max min sum len range print float int bool list tuple dict'.split(' '));
 const re=/#[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|[+\-*/%@=<>!&|^~:]+/g;
 let result='',last=0,match,defNext=false;
 while((match=re.exec(source))!==null){const v=match[0];result+=esc(source.slice(last,match.index));let kind='';
  if(v[0]==='#')kind='comment';else if(v[0]==='"'||v[0]==="'")kind='string';else if(/^(?:\d|\.\d)/.test(v))kind='number';
  else if(keywords.has(v)){kind='keyword';defNext=v==='def'||v==='class'}
  else if(defNext){kind='function';defNext=false}
  else if(names.has(v))kind='module';else if(builtins.has(v))kind='builtin';else if(/^[A-Za-z_]/.test(v)&&/^\s*\(/.test(source.slice(re.lastIndex)))kind='function';
  else if(/^[+\-*/%@=<>!&|^~:]/.test(v))kind='operator';
  result+=kind?'<span class="ide-'+kind+'">'+esc(v)+'</span>':esc(v);last=re.lastIndex;
 }return result+esc(source.slice(last));
}
function pyIdeContext(i){
 const solutions=PYTHON_TASKS.map(q=>q.solution),np='import numpy as np',opt=n=>'from scipy.optimize import '+n,solve='from scipy.linalg import solve';
 const matrix4=EXERCISES.find(q=>q.id==='4a').setup.split('\n')[0],matrix5=EXERCISES.find(q=>q.id==='5a').setup;
 const f1=solutions[0],g1='g = lambda x: 2*np.sin(x)',f2='f = lambda x: np.sin(x)**2',parts=solutions[11],tj=solutions[13];
 const snippets=[
 [np],[np,opt('bisect'),f1],[np,opt('bisect'),f1,solutions[1]],[np,opt('fixed_point'),g1],
 [np],[np],[np,opt('newton'),f2,solutions[4]],[np,opt('newton'),f2,solutions[4],solutions[5]],
 [np,matrix4],[np,matrix4],[np,matrix4],[np,matrix4],[np,matrix4],
 [np,matrix4,parts],[np,matrix4,parts],[np,matrix4,parts,'w = 1.1'],
 [np,matrix4,parts,tj],[np,matrix4,parts,tj],[np,solve,matrix5],[np,solve,matrix5,solutions[18]],
 [np,solve,matrix5],[np],[np,opt('fsolve'),solutions[21]],
 [np,opt('newton'),f2,solutions[4]]
 ];return snippets[i]?.join('\n')||np;
}
function pyIdeSyncScroll(){
 const t=$('pyAnswer'),pre=$('pyCodePreview'),numbers=$('pyLineNumbers');if(!t||!pre||!numbers)return;
 pre.scrollTop=t.scrollTop;pre.scrollLeft=t.scrollLeft;numbers.scrollTop=t.scrollTop;
}
function pyIdeSync(){
 const t=$('pyAnswer'),pre=$('pyCodePreview'),numbers=$('pyLineNumbers');if(!t||!pre||!numbers)return;
 pre.innerHTML=pyIdeHighlight(t.value)+(t.value.endsWith('\n')||!t.value?' ':'');
 numbers.textContent=Array.from({length:t.value.split('\n').length},(_,i)=>i+1).join('\n');
 const shell=$('pyEditorShell');if(shell)shell.classList.add('ide-ready');
 // The editable textarea retains the caret and input; the highlighted layer supplies its visible text.
 t.style.color='transparent';t.style.webkitTextFillColor='transparent';t.style.backgroundColor='transparent';t.style.caretColor='#f1f5f9';
 pyIdeSyncScroll();
}
function pyIdeShow(i){
 const setup=$('pySetupCode');if(setup)setup.innerHTML=pyIdeHighlight(pyIdeContext(i));
 const t=$('pyAnswer');t.scrollTop=0;t.scrollLeft=0;pyIdeSync();
}

function build(p){const data=datasets[p],el=id=>$(p+id),num=p==='ex',e=createStudyEngine('cinco-'+p+'-study-v1',data.length,{done:[],review:{}});
 el('Progress').max=data.length;
 const show=()=>{const i=e.index(),q=data[i],a=e.attempt();el('Title').textContent=(num?q.id+') · ':'Reto '+(i+1)+' · ')+q.title;el('Context').textContent=plain(q.context);el('Task').textContent=plain(q.task);el('Setup').hidden=!num;el('SetupCode').textContent=num?q.setup:'';el('AnswerLabel').textContent=num?'Resultado (separa valores con espacio, coma o salto de línea; usa punto decimal)':'Tu código Python';el('Answer').value=a.answer;if(!num){el('Setup').hidden=false;pyIdeShow(i)}paint();refresh()};
 const paint=()=>{const i=e.index(),q=data[i],a=e.attempt();el('Feedback').dataset.state=a.state;el('Feedback').textContent=a.message;el('Solution').hidden=!a.visible;el('Reveal').textContent=a.visible?'Ocultar solución':'Ver solución';el('SolutionCode').textContent=(num?q.setup+'\n\n':'')+q.solution;if(!num&&a.visible)el('SolutionCode').innerHTML=pyIdeHighlight(q.solution);el('Expected').textContent=num?q.expected.map(fmt).join(', '):q.output;el('Output').hidden=!(a.checked&&a.ok);el('OutputValue').textContent=num?q.expected.map(fmt).join(', '):q.output;el('Explain').textContent=q.hint};
 const sidebar=studySidebar(p,e,i=>num?data[i].id+' '+data[i].title:data[i].title,show);
 const refresh=()=>{sidebar();studyNavButtons(e,el('Prev'),el('Next'))};
 function message(state,msg){const a=e.attempt();a.state=state;a.message=msg;e.save();paint();refresh()}
 el('Answer').oninput=()=>{const a=e.attempt();a.answer=el('Answer').value;a.ok=false;a.state='';a.message='';e.save();paint();if(!num)pyIdeSync()};
 el('Check').onclick=()=>{const a=e.attempt(),q=data[e.index()],v=el('Answer').value;a.answer=v;if(!v.trim()){message('hint','Escribe una respuesta antes de comprobar.');return}const ok=num?gradeNumber(v,q):pyValidate(v,q),r=e.check(ok);message(ok?'correct':'wrong',ok?'✓ Correcto. '+(r.queued?'Queda registrado para repaso.':''):'✗ '+(num?'Revisa tus resultados y su orden.':'El corrector no reconoce esta solución. Puede existir una variante válida no contemplada.')+' Añadido a repaso.');playFeedback(ok?'correct':'wrong')};
 el('Hint').onclick=()=>{e.hint();message('hint',data[e.index()].hint)};
 el('Reveal').onclick=()=>{const a=e.attempt();if(a.visible){a.visible=false;e.save()}else e.consult();paint();refresh()};
 el('Retry').onclick=()=>{e.retry();show()};
 el('Prev').onclick=()=>studyNext(e,-1,show);el('Next').onclick=()=>studyNext(e,1,show);
 let allowTabExit=false;
 el('Answer').onkeydown=ev=>{
  const t=el('Answer');
  if((ev.ctrlKey||ev.metaKey)&&ev.key==='Enter'){ev.preventDefault();el('Check').click();return}
  if(num)return;
  if(ev.key==='Escape'){allowTabExit=true;return}
  if(ev.key!=='Tab')return;
  if(allowTabExit||ev.shiftKey||ev.ctrlKey||ev.altKey||ev.metaKey){allowTabExit=false;return}
  ev.preventDefault();
  const start=t.selectionStart,end=t.selectionEnd;
  t.setRangeText('    ',start,end,'end');
  t.oninput();
 };
 el('Answer').onblur=()=>{allowTabExit=false};
 if(!num){el('Answer').style.tabSize='4';el('Answer').setAttribute('aria-describedby','pyKeyboardHelp');el('Answer').onscroll=pyIdeSyncScroll;el('Answer').addEventListener('compositionend',pyIdeSync);el('Answer').addEventListener('focus',pyIdeSync)}
 show();return e;
}
const engines={ex:build('ex'),py:build('py')};
const concepts=[
 ['Raíces y residual','f(x)=x−2sen(x). Un cero satisface f(r)=0. |f(r)| mide el residual, no directamente el error en x.','Modifica x',1,2,.001,1.5,v=>['f(x) = '+(v-2*Math.sin(v)).toPrecision(8),'|f(x)| = '+Math.abs(v-2*Math.sin(v)).toPrecision(8)]],
 ['Bisección','Una función continua con signos opuestos encierra al menos una raíz. Cada división reduce a la mitad el intervalo.','Divisiones',0,35,1,5,k=>{let a=1,b=2;for(let i=0;i<k;i++){let m=(a+b)/2;if(m-2*Math.sin(m)<0)a=m;else b=m}return ['Intervalo: ['+a.toPrecision(12)+', '+b.toPrecision(12)+']','Cota del punto medio: '+((b-a)/2).toExponential(3)]}],
 ['Punto fijo','g(x)=2sen(x). La iteración directa es xₖ₊₁=g(xₖ); |g′(r)|<1 favorece convergencia local. SciPy acelera por defecto.','Iteraciones directas',0,30,1,5,k=>{let x=1.5;for(let i=0;i<k;i++)x=2*Math.sin(x);return ['xₖ = '+x.toPrecision(12),'|g(xₖ)−xₖ| = '+Math.abs(2*Math.sin(x)-x).toExponential(3)]}],
 ['Newton y Halley','Para sen²(x), π es raíz doble. Newton usa f′; Halley añade f″. La multiplicidad reduce el orden habitual.','Iteraciones',0,20,1,5,k=>{let x=3.5,y=3.5;for(let i=0;i<k;i++){let f=Math.sin(x)**2,d=Math.sin(2*x);x-=f/d;let g=Math.sin(y)**2,h=Math.sin(2*y),j=2*Math.cos(2*y);y-=2*g*h/(2*h*h-g*j)}return ['Error Newton: '+Math.abs(x-Math.PI).toExponential(4),'Error Halley: '+Math.abs(y-Math.PI).toExponential(4)]}],
 ['Boya y volumen','La ecuación h³−3h²+2.4=0 representa el equilibrio. El volumen sumergido debe ser 60% del volumen de la esfera.','Profundidad h (m)',0,2,.001,1.134,v=>['Volumen: '+(Math.PI*v*v*(3-v)/3).toFixed(6)+' m³','Porcentaje: '+(100*v*v*(3-v)/4).toFixed(3)+'%']],
 ['SOR y radio espectral','Con A=D+L+U, Tω=(D+ωL)⁻¹[(1−ω)D−ωU]. El radio menor que 1 garantiza convergencia.','Índice de ω probado',0,3,1,1,k=>['ω = '+[.9,1,1.1,1.2][k],'ρ(Tω) = '+[.2401301177,.1401529776,.1626274468,.2521903801][k]]],
 ['Condicionamiento','κ∞(A)=||A||∞||A⁻¹||∞. Para el ejercicio 5, una perturbación de b₁ cambia la solución linealmente.','Cambio de b₁',-.5,.5,.01,.1,v=>['Δx ≈ ['+[.1540342298,.0366748166,-.00488997555].map(x=>(x*v).toFixed(7)).join(', ')+']','||Δx||∞ = '+Math.abs(v*.1540342298).toFixed(8)]],
 ['Sistemas no lineales','F(x,y)=(x²+y²−5,xy−2). Las cuatro soluciones matemáticas son (2,1), (1,2), (−2,−1), (−1,−2). fsolve puede repetir raíces.','Solución candidata',0,3,1,0,k=>['(x,y) = '+[[2,1],[1,2],[-2,-1],[-1,-2]][k].join(', '),'F(x,y) = [0,0]']]
];
for(let i=0;i<concepts.length;i++){const o=document.createElement('option');o.value=i;o.textContent=concepts[i][0];$('conceptSelect').append(o)}
function conceptRender(){const c=concepts[Number($('conceptSelect').value)||0],v=Number($('conceptRange').value);$('conceptTitle').textContent=c[0];$('conceptExplain').textContent=c[1];$('conceptLabel').textContent=c[2]+' · '+v;$('conceptOutput').textContent=c[7](v).join('\n')}
function conceptChange(){const c=concepts[Number($('conceptSelect').value)||0];Object.assign($('conceptRange'),{min:c[3],max:c[4],step:c[5],value:c[6]});conceptRender()}
$('conceptSelect').onchange=conceptChange;$('conceptRange').oninput=conceptRender;conceptChange();

// Add new conceptual exercises here, keeping each id unique and stable.
// Schema: {id,topic,title,question,context?,options?:string[],correct?:number,
//          accepted?:string[],hint,explanation}. Without options, accepted holds
//          short-answer variants; this is not a free-form semantic grader.
const CONCEPTUAL_QUESTIONS=[];
function cxMatchValues(a,q){let v=[];try{v=JSON.parse(a.answer||'[]')}catch(e){}return q.matches.map((_,i)=>Array.isArray(v)&&Number.isInteger(v[i])&&v[i]>=0&&v[i]<q.matches.length?v[i]:null)}
function cxGradeMatch(a,q){const v=cxMatchValues(a,q);return {complete:v.every(x=>x!==null)&&new Set(v).size===v.length,correct:v.every((x,i)=>x===i),count:v.filter((x,i)=>x===i).length}}
function cxMatchDisplay(container,m){
 container.replaceChildren();if(!m){container.textContent='Selecciona una pareja';return}
 if(m.math){const mathBox=document.createElement('span');mathBox.className='cx-formula';mathBox.innerHTML=m.math;container.append(mathBox)}
 else{const txt=document.createElement(m.code?'code':'span');txt.textContent=m.code||m.answer;container.append(txt)}
 if(m.note){const note=document.createElement('small');note.className='cx-formula-note';note.textContent=m.note;container.append(note)}
}
function cxNormalize(v){return String(v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').replace(/[.!?]+$/,'')}
function initConceptual(data){
 const empty=$('cxEmpty'),work=$('cxWorkspace');if(!empty||!work)return null;
 empty.hidden=data.length>0;work.hidden=!data.length;if(!data.length)return null;
 const keys=data.map(q=>q.id);
 if(keys.some(k=>typeof k!=='string'||!k)||new Set(keys).size!==keys.length)throw Error('Los ejercicios conceptuales requieren identificadores únicos.');
 const e=createStudyEngine('cinco-conceptual-study-v1',data.length,{done:[],review:{}},keys),el=id=>$('cx'+id);
 el('Progress').max=data.length;
 const refresh=()=>{sidebar();studyNavButtons(e,el('Prev'),el('Next'))};
 const paint=()=>{
  const q=data[e.index()],a=e.attempt(),options=Array.isArray(q.options);
  el('Feedback').dataset.state=a.state;el('Feedback').textContent=a.message;
  el('Solution').hidden=!a.visible;el('Reveal').textContent=a.visible?'Ocultar solución':'Ver solución';
  el('SolutionText').replaceChildren();
  if(q.steps){
   if(a.visible){for(const step of q.steps){const block=document.createElement('div'),label=document.createElement('p'),formula=document.createElement('div');block.className='cx-derivation-step';label.textContent=step.note;cxMatchDisplay(formula,{math:step.math});block.append(label,formula);el('SolutionText').append(block)}}
  }else if(q.matches){
   if(a.visible){for(const m of q.matches){const r=document.createElement('div'),label=document.createElement('strong'),value=document.createElement('span');r.className='cx-solution-pair';label.textContent=m.term;cxMatchDisplay(value,m);r.append(label,value);el('SolutionText').append(r)}const p=document.createElement('p');p.textContent=q.explanation;el('SolutionText').append(p)}
   const v=cxMatchValues(a,q);Array.from(el('Options').children).forEach((row,i)=>{const details=row.children[1],summary=details.children[0],bank=details.children[1];cxMatchDisplay(summary.children[0],v[i]===null?null:q.matches[v[i]]);summary.setAttribute('aria-label',q.matches[i].term+' · '+(v[i]===null?'Selecciona una pareja':q.matches[v[i]].answer));for(const opt of bank.children){const k=Number(opt.dataset.choice);opt.disabled=opt.dataset.choice!==''&&k!==v[i]&&v.includes(k);opt.setAttribute('aria-pressed',String(opt.dataset.choice===''?v[i]===null:k===v[i]))}row.dataset.status=(a.state==='correct'||a.state==='wrong')&&v[i]!==null?(v[i]===i?'correct':'wrong'):'';summary.setAttribute('aria-invalid',String(row.dataset.status==='wrong'))})
  }else el('SolutionText').textContent=(options?q.options[q.correct]:(q.accepted||[])[0]||'')+'\n\n'+q.explanation;
  el('SolutionText').style.whiteSpace='pre-wrap';
  if(options)Array.from(el('Options').children).forEach((b,i)=>{b.setAttribute('aria-pressed',String(a.answer===String(i)));b.dataset.status=a.visible&&i===q.correct?'correct':a.answer===String(i)&&(a.state==='correct'||a.state==='wrong')?a.state:''});
 };
 const message=(state,msg)=>{const a=e.attempt();a.state=state;a.message=msg;e.save();paint();refresh()};
 const show=()=>{
  const i=e.index(),q=data[i],a=e.attempt(),options=Array.isArray(q.options);
  el('Topic').textContent=q.topic;el('Title').textContent='Reto '+(i+1)+' · '+q.title;el('Question').textContent=q.question;if(q.questionMath){const formula=document.createElement('span');formula.className='cx-question-formula';cxMatchDisplay(formula,{math:q.questionMath});el('Question').append(formula)}el('Context').textContent=q.context||'';el('Context').hidden=!q.context;
  el('Options').replaceChildren();el('Options').hidden=!options&&!q.matches;el('Written').hidden=options||!!q.matches;
  if(q.matches){q.matches.forEach((m,j)=>{
   const row=document.createElement('div'),label=document.createElement('span'),details=document.createElement('details'),summary=document.createElement('summary'),value=document.createElement('span'),chevron=document.createElement('span'),bank=document.createElement('div');
   row.className='cx-match-row';label.className='cx-match-label';label.textContent=m.term;details.className='cx-match-picker';summary.className='cx-match-trigger';value.className='cx-match-value';chevron.className='cx-chevron';chevron.textContent='⌄';chevron.setAttribute('aria-hidden','true');summary.append(value,chevron);bank.className='cx-match-bank';
   const addOption=(k,entry)=>{const button=document.createElement('button');button.type='button';button.dataset.choice=k===null?'':String(k);if(entry)cxMatchDisplay(button,entry);else button.textContent='Quitar selección';button.onclick=()=>{const next=cxMatchValues(a,q);if(k!==null&&next.includes(k)&&next[j]!==k)return;next[j]=k;a.answer=JSON.stringify(next);a.ok=false;details.open=false;message('','');summary.focus()};bank.append(button)};
   addOption(null,null);for(const k of q.order)addOption(k,q.matches[k]);
   details.append(summary,bank);details.ontoggle=()=>{if(details.open)for(const other of el('Options').children){const picker=other.children[1];if(picker!==details)picker.open=false}};details.onkeydown=ev=>{if(ev.key==='Escape'&&details.open){ev.preventDefault();details.open=false;summary.focus()}};
   row.append(label,details);el('Options').append(row)
  })}
  else if(options)q.options.forEach((v,j)=>{const b=document.createElement('button');b.type='button';if(q.optionMath?.[j]){b.className='cx-derivative-option';cxMatchDisplay(b,{math:q.optionMath[j]});b.setAttribute('aria-label','Opción '+(j+1)+': '+v)}else b.textContent=v;b.onclick=()=>{a.answer=String(j);a.ok=false;message('','')};el('Options').append(b)});
  else el('Answer').value=a.answer;
  paint();refresh();
 };
 const sidebar=studySidebar('cx',e,i=>data[i].topic+' · '+data[i].title,show);
 el('Answer').oninput=()=>{const a=e.attempt();a.answer=el('Answer').value;a.ok=false;message('','')};
 el('Answer').onkeydown=ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key==='Enter'){ev.preventDefault();el('Check').click()}};
 el('Check').onclick=()=>{const a=e.attempt(),q=data[e.index()];const matching=q.matches?cxGradeMatch(a,q):null;if(matching?!matching.complete:!a.answer.trim()){message('hint',matching?'Completa las ocho parejas sin repetir opciones antes de comprobar.':'Escribe o selecciona una respuesta antes de comprobar.');return}const ok=matching?matching.correct:Array.isArray(q.options)?a.answer===String(q.correct):(q.accepted||[]).some(v=>cxNormalize(v)===cxNormalize(a.answer));const r=e.check(ok);message(ok?'correct':'wrong',ok?'✓ '+(matching?'8/8 parejas correctas. ':'Correcto. ')+q.explanation+(r.queued?' Se conserva para repaso.':''):matching?'✗ '+matching.count+'/8 parejas correctas. El ejercicio completo es incorrecto y queda guardado para repasar.':'✗ La respuesta no coincide. Ejercicio añadido al repaso.');playFeedback(ok?'correct':'wrong')};
 el('Hint').onclick=()=>{e.hint();message('hint',data[e.index()].hint)};
 el('Reveal').onclick=()=>{const a=e.attempt();if(a.visible){a.visible=false;e.save()}else e.consult();paint();refresh()};
 el('Retry').onclick=()=>{e.retry();show()};
 el('Prev').onclick=()=>studyNext(e,-1,show);el('Next').onclick=()=>studyNext(e,1,show);
 show();return e;
}
const conceptualEngine=initConceptual(CONCEPTUAL_QUESTIONS);

function tab(name){for(const b of document.querySelectorAll('[data-tab]')){const active=b.dataset.tab===name;b.setAttribute('aria-pressed',String(active));$(b.dataset.tab).hidden=!active}save('cinco-tab',name);if(name==='py')pyIdeSync()}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>tab(b.dataset.tab);
tab(['ex','py','concepts','conceptual','guide'].includes(read('cinco-tab','ex'))?read('cinco-tab','ex'):'ex');
