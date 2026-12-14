let serial=0;
const block=(k,arg=null,...body)=>({id:'t'+ ++serial,k,arg,body:body.length?body:undefined});
const cmd=str=>str.split(' ').map(k=>block(k,k==='x'||k==='y'?1:null));
export const programs=[
 cmd('go go go collect'),
 cmd('go go power go open go go go collect'),
 [block('for',3,block('if','object',block('push')),block('else',null,block('go'))),
  block('y',1),block('if','danger',block('wait')),block('go'),block('for',2,block('x',1)),block('collect')],
 [block('for',3,block('for',8,
   block('if','part',block('collect')),
   block('else if','relay',block('if','energy',block('go')),block('else',null,block('power'))),
   block('else if','lockedDoor',block('open')),
   block('else if','danger',block('wait')),
   block('else if','ahead',block('go')),
   block('else if','leftPath',block('left')),
   block('else',null,block('right'))))]
];
export const fixed=cmd('go push push y wait y x x collect');
