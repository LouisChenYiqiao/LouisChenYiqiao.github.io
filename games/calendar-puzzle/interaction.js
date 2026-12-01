// Rendering dimensions never enter the stored puzzle state.
export function pointerToGrid(rect,clientX,clientY) {
  return {
    x:Math.floor(((clientX-rect.left)/rect.width*712-6)/100),
    y:Math.floor(((clientY-rect.top)/rect.height*812-6)/100),
    inside:clientX>=rect.left&&clientX<=rect.right&&clientY>=rect.top&&clientY<=rect.bottom,
    cellSize:rect.width/712*100
  };
}
export function anchoredPlacement(orientation,anchor,cellX,cellY) {
  return {orientation,x:cellX-anchor[0],y:cellY-anchor[1]};
}
export function dragScrollSpeed(clientY,height) {
  if(clientY<70) return -Math.min(18,(70-clientY)*.45);
  if(clientY>height-70) return Math.min(18,(clientY-height+70)*.45);
  return 0;
}
