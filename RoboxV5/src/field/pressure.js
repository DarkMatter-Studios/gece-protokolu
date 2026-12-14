// Contact-to-pressure delay shared by the stereo mix and the follow camera.
export const pressureTime={skycut:.257,horizon:.205,quake:.31,rupture:.31};
export function pressure(kind,t){
 const age=t-pressureTime[kind];
 return age<0?0:Math.exp(-age*5.6);
}
