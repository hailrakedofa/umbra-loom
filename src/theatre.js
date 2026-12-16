/* Optical pass: lit screen, projected shadow, raised glass, then the brass guides. */
window.Theatre = (() => {
  'use strict';
  const { W, H, DEPTH, plates, angle, project, unproject, nearest, solved } = Loom;
  const { tint, line, oval, ring, star, fade } = Paper;
  const inks = [
    ['#172739', '#0d1926', '#f3bb67', '#fff1bc'],
    ['#a13e31', '#5d1f32', '#ffbf67', '#ffefae'],
    ['#a8632a', '#693529', '#ffe296', '#fff5cf'],
    ['#187072', '#113a4b', '#85caba', '#f6ecb2']
  ];
  const paths = new Map();
  const path = d => {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  };
  const corn = '#ffe6a2';
  const scratch = document.createElement('canvas').getContext('2d');
  const backgrounds = new WeakMap();
  function screen(c, id, light) {
    const { width, height } = c.canvas;
    const key=[id, ...light, width, height].join(':');
    let record = backgrounds.get(c.canvas);
    if (!record || record.key !== key) {
      const image = record?.image || document.createElement('canvas');
      image.width=width; image.height=height;
      const bg=image.getContext('2d');
      bg.scale(width/W,height/H);
      Paper.paint(bg,id,light); Paper.texture(bg);
      record={ image, key }; backgrounds.set(c.canvas,record);
    }
    c.drawImage(record.image,0,0,W,H);
  }

  function etch(c, piece, pale, bright) {
    c.save(); c.clip(path(piece.outline));
    if (piece.name === 'Koi') {
      for (let row=0;row<7;row++) for(let col=0;col<8;col++) {
        const x=-45+col*24+(row%2)*12, y=-55+row*17;
        c.beginPath(); c.arc(x,y,12,-1.14,1.16);
        c.lineWidth=1.05; c.strokeStyle=tint(pale,.54); c.stroke();
      }
    }
    if (piece.name==='Whale') {
      const rng=Paper.random(77);
      for (let i=0;i<46;i++) {
        const x=-130+rng()*289, y=-73+rng()*107;
        if (i%8) oval(c,x,y,1.1,1.1,pale);
        else star(c,x,y,4.4,bright);
      }
    }
    c.lineWidth=1.82; c.strokeStyle=tint(pale,.91); c.stroke(path(piece.engraving));
    c.fillStyle=bright; c.fill(path(piece.inlay));
    c.restore();
  }
  function ink(c,piece,tone,mode='print',selected=false) {
    const [top,bottom,pale,bright]=inks[tone],p=path(piece.outline);
    const h=piece.size[1], glass=mode==='glass';
    if (mode==='shade') { c.fillStyle='#0f1429'; c.fill(p); return; }
    c.lineJoin='round'; c.lineCap='round';
    if (mode==='target' || mode==='dock') {
      c.fillStyle=selected ? '#fff7ca4d' : '#261f4035';
      if (mode==='dock') c.fillStyle='#ffdf6f90';
      c.fill(p); c.lineWidth=4.7; c.strokeStyle='#34233880'; c.stroke(p);
      c.lineWidth=selected?2.8:2; c.setLineDash(selected ? [8,5] : [5,6]);
      c.strokeStyle=selected ? '#fffbd9' : '#fff0cdcf'; c.stroke(p); c.setLineDash([]);
      return;
    }
    if (glass) {
      if (selected) {
        c.lineWidth=10; c.strokeStyle='#f9f3bd4a'; c.stroke(p);
        c.lineWidth=5; c.strokeStyle='#fff7cd'; c.stroke(p);
      }
      c.fillStyle=fade(c,-h*.5,h,[tint(top,.86),tint(bottom,.93)]);
    } else {
      c.fillStyle=fade(c,-h*.5,h,[top,bottom]);
    }
    c.fill(p); c.lineWidth=glass ? 2.8 : 1.6;
    c.strokeStyle=glass ? bright : tint(pale,.92); c.stroke(p);
    if (glass) {
      c.save(); c.clip(p); c.lineWidth=8; c.strokeStyle=tint(pale,.29); c.stroke(p);
      c.rotate(.48); c.fillStyle='#fffde71b';
      c.fillRect(-18,-320,25,640); c.fillRect(13,-320,7,640); c.restore();
    }
    etch(c,piece,pale,bright);
  }
  function shape(c,piece,xy,turn,scale,mode,tone,selected=false,t=0) {
    c.save(); c.translate(...xy); c.rotate(angle(turn));
    c.scale(scale*(piece.mirror?-1:1),scale);
    if (t && piece.motion?.length) {
      const [kind,x,y,factor]=piece.motion;
      c.translate(x,y);
      const beat = Math.sin(t * 2.5 + x*.011 + y*.005);
      if (kind==='swish') c.rotate(beat * factor);
      if (kind==='breath') c.scale(1-(beat*.5+.5)*factor,1);
      if (kind==='pulse') c.scale(1+beat*factor,1+beat*factor);
      if (kind==='wing') c.scale(1,1-(Math.sin(t*3)*.5+.5)*factor);
      c.translate(-x,-y);
    }
    ink(c,piece,tone,mode,selected); c.restore();
  }
  function compose(c,id,head,pinned,t=0,mode='print') {
    const p=plates[id], put=(a,i)=> {
      if (i===-1 || !pinned || pinned[i]?.fixed) {
        const tone = i===-1 ? head : (a.tone===1 && [0,1,4].includes(id) ? (head===1?2:1) : head);
        shape(c,a,a.at,0,1,mode,tone,false,t);
      }
    };
    p.pieces.forEach((a,i)=>{ if (i!==1 && !(id===2 && i===3)) put(a,i); });
    put(p.anchor,-1);
    put(p.pieces[1],1);
    if (id===2) put(p.pieces[3],3);
    if(mode==='shade')return;
    const dark=inks[head][1], gold=inks[head][2];
    if (id===0) {
      const offset=t?Math.sin(t*3)*7:0;
      c.beginPath(); c.moveTo(270,264); c.bezierCurveTo(222,248+offset,194,287,244,304+offset);
      c.moveTo(270,268); c.bezierCurveTo(209,266-offset,217,326,265,324+offset);
      c.lineWidth=2.7; c.strokeStyle=dark; c.stroke();
      for(const [x,y,r] of [[205,222,11],[178,194,5],[213,164,8]]) {
        const yy=y+(t?Math.sin(t+x)*6:0);
        ring(c,x,yy,r,'#fdf6d9da',2.4); oval(c,x-r*.25,yy-r*.5,r*.2,r*.12,'#fffbce');
      }
      c.save(); c.translate(403,276); c.rotate(t ? Math.sin(t*2.3)*.12 : 0);
      const smallFin=path('M-25 -10Q30 -35 73 26Q12 35 -25 -10Z');
      c.fillStyle=inks[head][0]; c.fill(smallFin); c.lineWidth=1.65; c.strokeStyle=gold; c.stroke(smallFin);
      line(c,[[-14,-7],[11,-2],[59,21]],gold,1.2);
      line(c,[[4,4],[26,17],[47,21]],gold,1.2); c.restore();
    }
    if (id===1) {
      for (const [i,end] of [[1,[272,370]],[2,[667,368]]])
        if (!pinned || pinned[i].fixed) line(c,[[479,111],end],dark,2.3);
      if(!pinned || pinned[0].fixed) {
        line(c,[[291,370],[265,351]],dark,4);
        line(c,[[647,378],[716,348]],dark,4);
      }
    }
  }
  function hero(c,id,t=0,mode='print') {
    c.save();
    if(t) {
      c.translate(W/2 + Math.sin(t*.71)*(id===1?6:14), 260 + Math.sin(t*1.64)*6);
      if(id!==2) c.rotate(Math.sin(t*1.17)*.032);
      c.translate(-W/2,-260);
    }
    compose(c,id,0,null,t,mode); c.restore();
  }
  function actor(c,a,light,shadow,t) {
    const xy=shadow ? project(a.xy,light,a.depth) : a.xy;
    const scale=a.scale*(shadow ? 1/(1-a.depth) : 1);
    c.save(); c.translate(...xy); c.rotate(angle(a.turn)); c.scale(a.flip?-scale:scale,scale);
    c.translate(-W/2,-263);
    compose(c,a.id,a.ink,null,t,shadow?'shade':'print');
    c.restore();
  }
  function drawHint(c,p,i,t) {
    const plate=plates[p.id], piece=plate.pieces[i], a=p.pieces[i];
    const [x,y]=unproject(piece.at,plate.light);
    line(c,[a.xy,[x,y]],'#2a1d3188',4);
    c.setLineDash([6,9]); c.lineDashOffset=-t*19;
    line(c,[a.xy,[x,y]],'#ffefaf',3); c.setLineDash([]); c.lineDashOffset=0;
    c.save(); c.globalAlpha=.67;
    shape(c,piece,[x,y],0,1-DEPTH,'glass',piece.tone,true); c.restore();
    ring(c,x,y,14,'#fdf6bb',2);
    star(c,x,y,10,'#fff5ce');
  }
  function marker(c,x,y,color) {
    const size = 14;
    ring(c,x,y,size+1,'#0c202f9c',3); ring(c,x,y,size,color,1.8);
    for(let k=0;k<4;k++) {
      const r=k*Math.PI/2;
      line(c,[[x+19*Math.cos(r),y+19*Math.sin(r)], [x+26*Math.cos(r),y+26*Math.sin(r)]],color,2);
    }
  }
  function puzzle(c,p,selected,t,hint,dragging) {
    const { pieces }=plates[p.id];
    if(solved(p)) { hero(c,p.id,t); return; }
    const loose = p.pieces.map((_,i)=>i).filter(i=>!p.pieces[i].fixed);
    const order = [...loose.filter(i=>i!==selected), ...loose.filter(i=>i===selected)];
    for(const i of loose) {
      const piece=pieces[i], focus=selected===i, {ready} = nearest(p,i);
      shape(c,piece,piece.at,0,1,ready?'dock':'target',0,focus);
    }
    compose(c,p.id,0,p.pieces);
    for(const i of order) {
      const {cast,ready}=nearest(p,i), a=p.pieces[i];
      c.save(); c.globalAlpha=ready?.83:i===selected?.54:.38;
      shape(c,pieces[i],cast,a.turn,1,'shade',0);
      c.restore();
    }
    for (const i of order) {
      const piece=pieces[i], a=p.pieces[i];
      shape(c,piece,a.xy,a.turn,1-DEPTH,'glass',piece.tone,i===selected);
      if(i===selected && !dragging) {
        const r=Math.min(piece.size[0],piece.size[1])*.22;
        c.save(); c.translate(...a.xy); c.rotate(angle(a.turn));
        const u=-Math.max(22,r), v=-Math.max(22,r*.77);
        // Short engraving marks instead of a permanent drag handle in the artwork.
        if (t && !hint) {
          const alpha=Math.sin(t*3.5)*.45+.55;
          star(c,u,v,4+7*alpha,tint('#ffffd2',alpha));
        }
        c.restore();
      }
    }
    if(hint && selected>=0)drawHint(c,p,selected,t);
  }
  function studio(c,s,selected,clean,t) {
    c.save(); c.globalAlpha=.28;
    for (const a of s.actors) actor(c,a,s.light,true,t);
    c.restore();
    for (const a of s.actors) actor(c,a,s.light,false,t);
    if(clean) return;
    const a=s.actors[selected];
    if(a) {
      c.save(); c.translate(...a.xy); c.rotate(angle(a.turn)); c.scale(a.scale,a.scale);
      const w=[277,238,208,282,259,272][a.id],h=[170,200,222,188,197,221][a.id];
      for(const i of [-1,1])for(const j of [-1,1]) {
        const pts=[[i*(w-21),j*h],[i*w,j*h],[i*w,j*(h-21)]];
        line(c,pts,'#0d1c2e94',4/a.scale); line(c,pts,'#fff4cd',2/a.scale);
      }
      c.restore();
    }
    const [x,y]=s.light;
    oval(c,x,y,16,16,'#2b202a88');
    marker(c,x,y,selected===-1?'#ffffff':corn); oval(c,x,y,6,6,'#fff0ab');
    ring(c,x,y,22,'#322634a8',1);
  }
  function render(canvas,options) {
    const { p, s, selected=-1, hint=false, dragging=false, t=0, clean=false, flash }=options;
    const id = s ? s.sky : p.id, light=s ? s.light : plates[id].light;
    const c=canvas.getContext('2d');
    c.save(); c.scale(canvas.width/W,canvas.height/H);
    screen(c,id,light); Paper.glints(c,id,t,light);
    if (s) studio(c,s,selected,clean,t); else puzzle(c,p,selected,t,hint,dragging);
    if(flash && flash.age<1 && !clean) {
      const rng=Paper.random(flash.seed), d=1-(1-flash.age)**3;
      for(let j=0;j<(flash.last?86:26);j++) {
        const a=rng()*Math.PI*2, r=(flash.last?380:128)*(.17+rng())*d;
        star(c,flash.x+r*Math.cos(a),flash.y+r*Math.sin(a)+flash.age**2*40,
          (3+rng()*8)*(1-flash.age),tint('#fffbba',1-flash.age));
      }
    }
    c.restore();
  }
  function miniature(canvas, id, part=null, done=false) {
    const c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    if(part) {
      const s=Math.min((canvas.width-15)/part.size[0],(canvas.height-15)/part.size[1]);
      shape(c,part,[canvas.width/2,canvas.height/2],0,s,done?'print':'glass',done?0:part.tone);
    } else {
      c.save(); c.scale(canvas.width/W,canvas.height/H); screen(c,id,plates[id].light); hero(c,id); c.restore();
    }
  }
  function contains(piece,x,y,pad) {
    scratch.lineWidth=pad*2;
    return scratch.isPointInPath(path(piece.outline),x,y) || (pad>0 && scratch.isPointInStroke(path(piece.outline),x,y));
  }
  function local(xy,at,turn,scale,flip) {
    const a=angle(turn),dx=xy[0]-at[0],dy=xy[1]-at[1];
    return [(dx*Math.cos(a)+dy*Math.sin(a))/(flip?-scale:scale), (-dx*Math.sin(a)+dy*Math.cos(a))/scale];
  }
  function pickPiece(p,xy,selected,pad=12) {
    const plate=plates[p.id], priority=p.pieces.map((_,i)=>i).reverse().filter(i=>i!==selected);
    if(selected>=0)priority.unshift(selected);
    for(const margin of [0,pad])for(const i of priority) {
      const a=p.pieces[i], piece=plate.pieces[i];
      if(!a.fixed && contains(piece,...local(xy,a.xy,a.turn,1-DEPTH,piece.mirror),margin))return i;
    }
    return -1;
  }
  function onTarget(p,index,xy,pad=12) {
    if (index<0)return false;
    const piece=plates[p.id].pieces[index];
    return contains(piece,...local(xy,piece.at,0,1,piece.mirror),pad) ||
      Math.hypot(piece.at[0]-xy[0],piece.at[1]-xy[1])<24;
  }
  function pickActor(s,xy,pad=12) {
    if(Math.hypot(xy[0]-s.light[0],xy[1]-s.light[1])<Math.max(27,pad))return -1;
    for (const margin of [0,pad])for(let i=s.actors.length-1;i>=0;i--) {
      const a=s.actors[i],p=plates[a.id], [x,y]=local(xy,a.xy,a.turn,a.scale,a.flip);
      for(const piece of [p.anchor,...p.pieces]) {
        const dx=(x+W/2-piece.at[0])*(piece.mirror?-1:1),dy=y+263-piece.at[1];
        if(contains(piece,dx,dy,margin/a.scale))return i;
      }
    }
    return -2;
  }
  return { render, miniature, pickPiece, pickActor, onTarget, inks };
})();
