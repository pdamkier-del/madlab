// MADLAB-084: education-only synthetic mathematical benchmarks. Not food-specific models or safety calculators.
function positive(x){return Number.isFinite(x)&&x>0}

function nonnegative(x){return Number.isFinite(x)&&x>=0}

function decayMode(x,t,L,a,bc="fixed",n=1){
 if(!positive(L)||!positive(a)||!nonnegative(t)||!nonnegative(x)||x>L||!Number.isInteger(n)||n<1||!["fixed","insulated"].includes(bc))throw Error("domain");
 return (bc==="fixed"?Math.sin(n*Math.PI*x/L):Math.cos(n*Math.PI*x/L))*Math.exp(-a*(n*Math.PI/L)**2*t);
}

function erfc(z){
 if(!nonnegative(z))throw Error("domain");if(z===0)return 1;if(z>=10)return 0;
 const n=1024,h=(10-z)/n;let s=Math.exp(-z*z)+Math.exp(-100);
 for(let i=1;i<n;i++)s+=(i%2?4:2)*Math.exp(-((z+i*h)**2));
 return 2/Math.sqrt(Math.PI)*h*s/3;
}

function diffusionSurface(x,t,D){
 if(!nonnegative(x)||!nonnegative(t)||!positive(D))throw Error("domain");
 if(x===0)return 1;if(t===0)return 0;
 return erfc(x/(2*Math.sqrt(D*t)));
}

function arrheniusRatio(T,Tref,Ea){
 if(!positive(T)||!positive(Tref)||!nonnegative(Ea))throw Error("domain");
 const log=Ea/8.31446261815324*(1/Tref-1/T);
 const y=Math.exp(log);if(!positive(y))throw Error("numeric range");
 return y;
}

function logistic(t,r,p0){
 if(!nonnegative(t)||!nonnegative(r)||!nonnegative(p0)||p0>1)throw Error("domain");
 if(p0===0||p0===1||r===0||t===0)return p0;
 return 1/(1+(1/p0-1)*Math.exp(-r*t));
}

function explicitPDE(n,Fo,bc){
 if(!Number.isInteger(n)||n<4||n>256||!nonnegative(Fo)||Fo>1||!["fixed","insulated"].includes(bc))throw Error("domain");
 const dx=1/n,steps=Math.max(1,Math.ceil(Fo/(0.4*dx*dx))),mu=Fo/steps/(dx*dx);
 const x=Array.from({length:bc==="fixed"?n+1:n},(_,i)=>(i+(bc==="fixed"?0:0.5))*dx);
 let y=x.map(z=>bc==="fixed"?Math.sin(Math.PI*z):1+0.5*Math.cos(Math.PI*z));
 const initialMean=y.reduce((a,b)=>a+b,0)/y.length;
 for(let k=0;k<steps;k++){
  const prev=y;y=prev.map((v,i)=>bc==="fixed"&&(i===0||i===prev.length-1)?0:v+mu*((prev[i-1]??v)-2*v+(prev[i+1]??v)));
 }
 const exact=x.map(z=>bc==="fixed"?decayMode(z,Fo,1,1,bc):1+0.5*decayMode(z,Fo,1,1,bc));
 return {error:Math.max(...y.map((v,i)=>Math.abs(v-exact[i]))),mean:y.reduce((a,b)=>a+b,0)/y.length,initialMean,min:Math.min(...y),max:Math.max(...y),mu,steps};
}

function rk4Logistic(p,r,t,n){let y=p;const h=t/n,f=x=>r*x*(1-x);for(let i=0;i<n;i++){const a=f(y),b=f(y+h*a/2),c=f(y+h*b/2),d=f(y+h*c);y+=h*(a+2*b+2*c+d)/6;}return y}

function suite(){
 const passed=[],test=(s,v)=>{if(!v)throw Error(s);passed.push(s)},near=(a,b,tol=1e-10)=>Math.abs(a-b)<=tol,reject=f=>{try{f();return false}catch{return true}};
 test("Fick boundary",diffusionSurface(0,1,1)===1);
 test("Fick initial interior",diffusionSurface(1,0,1)===0);
 test("Fick erfc(1) benchmark",near(diffusionSurface(2,1,1),0.15729920705028513,1e-8));
 test("Fick erfc(0.5) benchmark",near(diffusionSurface(1,1,1),0.4795001221869535,1e-8));
 test("Fick similarity",near(diffusionSurface(2,4,1),diffusionSurface(1,1,1)));
 test("Fick monotonic depth",diffusionSurface(2,1,1)<diffusionSurface(1,1,1));
 test("Fick monotonic time",diffusionSurface(1,2,1)>diffusionSurface(1,1,1));
 test("Fick invalid D",reject(()=>diffusionSurface(1,1,0)));
 const fixed=[16,32,64].map(n=>explicitPDE(n,0.1,"fixed")),insulated=[16,32,64].map(n=>explicitPDE(n,0.1,"insulated"));
 test("Fourier boundary",near(decayMode(1,0.1,1,1),0));
 test("Fourier exact midpoint",near(decayMode(.5,Math.log(2)/Math.PI**2,1,1),.5));
 test("Fourier thickness scaling",near(decayMode(.5,.1,1,1),decayMode(1,.4,2,1)));
 test("Fourier diffusivity domain",reject(()=>decayMode(0,1,1,-1)));
 test("fixed PDE convergence",fixed[0].error/fixed[1].error>3.5&&fixed[1].error/fixed[2].error>3.5&&fixed[2].error<.001);
 test("insulated PDE convergence",insulated[0].error/insulated[1].error>3.5&&insulated[1].error/insulated[2].error>3.5&&insulated[2].error<.001);
 test("zero flux mass conserved",insulated.every(s=>near(s.mean,s.initialMean)));
 test("bounded PDE",fixed.every(s=>s.min>=0&&s.max<=1)&&insulated.every(s=>s.min>=.5&&s.max<=1.5));
 test("stable timestep",[...fixed,...insulated].every(s=>s.mu<=.4+1e-12));
 test("Arrhenius identity",arrheniusRatio(300,300,10000)===1);
 test("Arrhenius zero activation",arrheniusRatio(330,300,0)===1);
 test("Arrhenius independent doubling benchmark",near(arrheniusRatio(400,200,8.31446261815324*400*Math.log(2)),2));
 test("Arrhenius reciprocal",near(arrheniusRatio(310,290,10000)*arrheniusRatio(290,310,10000),1));
 test("Arrhenius invalid Kelvin",reject(()=>arrheniusRatio(0,300,100)));
 test("logistic initial",logistic(0,1,.1)===.1);
 test("logistic equilibrium",logistic(5,1,0)===0&&logistic(5,1,1)===1);
 test("logistic half",near(logistic(Math.log(9),1,.1),.5));
 test("logistic odds doubling",near(logistic(Math.log(2),1,.2),1/3));
 test("logistic RK4 comparison",near(logistic(4,1,.1),rk4Logistic(.1,1,4,400),1e-8));
 test("logistic bounded",logistic(1000,1,.01)<=1&&logistic(1,1,.01)>.01);
 test("logistic invalid",reject(()=>logistic(1,1,1.1)));
 return {passed:passed.length,tests:passed,fixed,insulated,logisticRK4Error:Math.abs(logistic(4,1,.1)-rk4Logistic(.1,1,4,400))};
}

export {decayMode,diffusionSurface,arrheniusRatio,logistic,explicitPDE};
console.log(JSON.stringify(suite(),null,2));
