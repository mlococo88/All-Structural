/* Two-finger zoom for the family trees. The box keeps its own one-finger scrolling, and the spot
   between the fingers stays under them. FamilyPinch(box, svg, changed) returns {width(px), fits()}. */
window.FamilyPinch=function(box,svg,changed){
 var start=null;
 function least(){return Math.min(box.clientWidth,svg.viewBox.baseVal.width)}
 function width(w){w=Math.max(least(),Math.min(w,svg.viewBox.baseVal.width*2));svg.style.maxWidth='none';svg.style.height='auto';svg.style.width=w+'px';return w}
 function fits(){return svg.getBoundingClientRect().width<=least()+2}
 /* zoom to width w, keeping the drawing's point (fx, fy, as fractions) at screen point (x, y) */
 function hold(w,fx,fy,x,y){width(w);var r=svg.getBoundingClientRect();box.scrollLeft+=r.left+fx*r.width-x;r=svg.getBoundingClientRect();window.scrollBy({top:r.top+fy*r.height-y,behavior:'instant'})}
 function mid(t){return [(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2,Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)]}
 box.style.touchAction='pan-x pan-y';
 box.addEventListener('touchstart',function(e){if(e.touches.length!==2){start=null;return}
  e.preventDefault();var m=mid(e.touches),r=svg.getBoundingClientRect();start={d:m[2]||1,w:r.width,fx:(m[0]-r.left)/r.width,fy:(m[1]-r.top)/r.height}},{passive:false});
 box.addEventListener('touchmove',function(e){if(!start||e.touches.length!==2)return;e.preventDefault();var m=mid(e.touches);hold(start.w*m[2]/start.d,start.fx,start.fy,m[0],m[1])},{passive:false});
 function end(e){if(start&&e.touches.length<2){start=null;changed(fits())}}
 box.addEventListener('touchend',end);box.addEventListener('touchcancel',end);
 /* the same gesture on a laptop trackpad, or Ctrl and the wheel */
 box.addEventListener('wheel',function(e){if(!e.ctrlKey)return;e.preventDefault();var r=svg.getBoundingClientRect();hold(r.width*Math.exp(-e.deltaY/200),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,e.clientX,e.clientY);changed(fits())},{passive:false});
 return {width:width,fits:fits}};
