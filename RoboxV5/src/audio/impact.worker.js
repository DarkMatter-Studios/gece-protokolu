import {renderImpact,impactLengths} from './impact.js';
for(const name of Object.keys(impactLengths)){
 const channels=renderImpact(name);
 self.postMessage({name,channels},channels.map(c=>c.buffer));
}
self.close();
