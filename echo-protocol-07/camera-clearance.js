import {PLAYER_HEIGHT} from './player.js';

// Keep the near plane out of low roofs while preserving full screen shake
// in the open. Movement, combat, camera rotation and finale stay unchanged.
export function clampCameraEye(camera,player,arena){
 const t=Math.tan(camera.fov*Math.PI/360);
 const pad=camera.near*Math.hypot(1,t,t*camera.aspect)+.005;
 const head=player.position.y+PLAYER_HEIGHT;
 for(const o of arena.obstacles){
  if(o.minY>=head-.001&&player.overlap(o))camera.position.y=Math.min(camera.position.y,o.minY-pad);
 }
}
