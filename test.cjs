const assert=require('node:assert'),vm=require('node:vm')
let t=1
const noop=()=>{},el={style:{},getContext:()=>new Proxy({},{get:()=>noop}),classList:{add:noop,toggle:noop,remove:noop},setAttribute:noop,append:noop,replaceChildren:noop}
const scope={performance:{now:()=>t},document:{getElementById:()=>el,createElement:()=>({...el}),createTextNode:noop,addEventListener:noop},window:{addEventListener:noop,removeEventListener:noop},navigator:{},localStorage:{setItem:noop},setInterval:noop,clearInterval:noop}
const run=s=>vm.runInNewContext(s,scope)
run(require('fs').readFileSync('ride.js','utf8'))
for(const polarity of [-1,1])for(const hz of [20,60,200]){
 run('begin(false)')
 function send(a,n){for(let i=0;i<n;i++){t+=1000/hz;scope.event={rotationRate:{alpha:a,beta:0,gamma:0},accelerationIncludingGravity:{x:0,y:polarity*9.81,z:0}};run('motion(event)')}}
 send(0,Math.floor(.8*hz));assert.equal(run('phase'),'cal')
 send(0,Math.ceil(.4*hz));assert.equal(run('phase'),'live')
 send(-30,hz);send(50,hz);run('tick()')
 assert.equal(run('rate'),hz);assert.equal(run('Math.round(r.right)'),30);assert.equal(run('Math.round(r.left)'),20)
 t+=400;send(0,1);assert.equal(run('phase'),'lost');run('stop("test")')
 assert.equal(run("r.rows.at(-1).split(',').length"),15)
 console.log(polarity,hz,'Hz OK')
}
