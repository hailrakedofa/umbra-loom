/* The screen is painted at its destination resolution. A seeded landscape can be
 * rebuilt for a different lamp position without changing a single pine needle. */
window.Paper = (() => {
  'use strict';
  const { W, H, plates } = Loom, turn = Math.PI * 2;
  function random(seed) {
    return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  }
  function tint(c, alpha) {
    return c + Math.round(Math.min(1, Math.max(0, alpha)) * 255).toString(16).padStart(2, '0');
  }
  function line(c, points, color, width = 1, closed = false) {
    c.beginPath(); c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    if (closed) { c.closePath(); c.fillStyle = color; c.fill(); }
    else { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
  }
  const poly = (c, pts, color) => line(c, pts, color, 0, true);
  function oval(c, x, y, rx, ry, color, r = 0) {
    c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, turn); c.fill();
  }
  function star(c, x, y, r, color) {
    poly(c, [[x-r*.72,y], [x-r*.12,y-r*.12], [x,y-r], [x+r*.12,y-r*.12],
      [x+r*.72,y], [x+r*.12,y+r*.12], [x,y+r], [x-r*.12,y+r*.12]], color);
  }
  function ring(c, x, y, r, color, width = 1) {
    c.beginPath(); c.arc(x, y, r, 0, turn);
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function fade(c, y, h, colors) {
    const g = c.createLinearGradient(0, y, 0, y+h);
    colors.forEach((color, i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  }
  function sky(c, id, colors, [x, y]) {
    const [dusk, sun, light, horizon] = colors, rng = random(301 + id);
    c.fillStyle = fade(c, 0, 470, [dusk, sun, horizon, light]); c.fillRect(0,0,W,H);
    for (let i=0; i<(id === 5 ? 485 : 138); i++) {
      const a = W*rng(), b = 411*rng(), s = rng();
      if (s>.95) star(c,a,b,2+4*rng(),tint(light,.86));
      else oval(c,a,b,.28+s,.28+s,tint(light,.15+.72*rng()));
    }
    const r = [158,127,151,113,176,111][id];
    const halo = c.createRadialGradient(x, y, r*.6, x, y, r*2.34);
    halo.addColorStop(0, tint(light, .55)); halo.addColorStop(.57,tint(horizon,.15));
    halo.addColorStop(1, tint(sun,0));
    c.fillStyle=halo; c.fillRect(0,0,W,H);
    for (const [delta, alpha] of [[10,.66],[15,.38],[40,.28],[86,.18]])
      ring(c, x, y, r+delta, tint(light,alpha), .85);
    if (id === 5 || id === 4) {
      for (let i=0;i<48;i++) {
        const a = turn*i/48, len = r + (i%6 ? 23 : 35);
        line(c,[[x+(r+15)*Math.cos(a),y+(r+15)*Math.sin(a)], [x+len*Math.cos(a),y+len*Math.sin(a)]], tint(light,.56),1);
      }
    }
    const disk = fade(c, y-r, 2*r, ['#fff7d9',light,tint(light,.53)]);
    oval(c,x,y,r,r,disk); ring(c,x,y,r,tint('#fff8ce',.6),1.4);
    c.save(); c.beginPath(); c.arc(x,y,r,0,turn); c.clip();
    for (let i=0;i<56;i++) {
      const vy = y+r*(rng()*1.55-.44), vx = x+r*(rng()*2-1);
      line(c,[[vx,vy],[vx+r*rng(),vy]], tint(horizon,.13), rng()*2);
    }
    c.restore();
    // Tapered bands of cloud with a separate highlight under the crest.
    for (let i=0;i<24;i++) {
      const a = rng()*1020-90, b = 42+rng()*290;
      const k = .3+rng()*1.3;
      c.save(); c.translate(a,b); c.scale(k,k*.77);
      c.globalAlpha = .11+.16*rng();
      c.fillStyle = light;
      c.fill(new Path2D('M-116 4Q-32 1 -31 -4Q-13 -7 -5 -4Q0 -10 25 -10L68 -9Q85 -4 48 -3Q34 -2 35 0L113 4L56 6H-60Z'));
      line(c,[[-100,10], [51,10]],light,.9); c.restore();
    }
    for (let flock=0;flock<2;flock++) {
      const start = flock===0 ? 235 : 702;
      for (let i=0; i<5;i++) {
        const bx=start+29*i, by=108+flock*19+Math.sin(i+id)*14+15*rng(), s=.38+.65*rng();
        c.save(); c.translate(bx,by); c.rotate((rng()-.44)*.62); c.scale(s,s);
        c.fillStyle = tint(colors[6], .64);
        c.fill(new Path2D('M-12 -5Q-6 -6 0 0Q5 -6 14 -4Q6 -3 0 4Q-3 -1 -12 -5Z'));
        c.restore();
      }
    }
  }
  function pine(c, x, y, h, color, rng) {
    const w = h * (.13 + .065*rng());
    c.save(); c.translate(x,y); c.rotate((rng()-.5)*.16);
    c.fillStyle = color; c.fillRect(-w*.06,-h,w*.12,h+1);
    for (let i=0; i<7; i++) {
      const b = (i+1)/7, r = w*b, a = -h+h*b*.72;
      for (const s of [-1,1]) {
        const e = r*s*(.68+.5*rng());
        poly(c, [[0,a-h*.2],[e*.7,a],[e*.62,a],[e,a+h*.078],
          [e*.43,a+h*.04],[e*.53,a+h*.077],[0,a+h*.05]], color);
      }
    }
    c.restore();
  }
  function roof(c, y, width, color, trim) {
    const w=width/2;
    c.fillStyle=color;
    c.beginPath(); c.moveTo(0,y-w*.45);
    c.quadraticCurveTo(w*.76,y+5,w,y-5); c.lineTo(w*.82,y+4);
    c.lineTo(-w*.83,y+4); c.lineTo(-w,y-5); c.quadraticCurveTo(-w*.75,y+5,0,y-w*.45);
    c.fill(); line(c, [[-w*.8,y+3],[w*.8,y+3]], trim, 1.1);
  }
  function tower(c, x, y, k, id, color, light) {
    c.save(); c.translate(x,y); c.scale(k,k);
    c.fillStyle = color;
    if (id === 1) {
      poly(c,[[-16,2],[-9,-84],[9,-84],[16,2]],color);
      c.fillStyle=light; c.fillRect(-7,-94,14,12);
      for (const i of [-9,0,9]) { c.fillStyle=color; c.fillRect(i-1,-97,2,16); }
      poly(c,[[-13,-95],[0,-105],[13,-95]],color); c.fillRect(-14,-85,28,5);
      c.fillRect(-30,-19,21,18);
      for (const v of [-53,-35,-18]) { c.fillStyle=light; c.fillRect(-2,v,3,6); }
      poly(c,[[-7,-94],[-210,-120],[-210,-72],[-7,-86]],tint(light,.26));
    } else if (id === 5) {
      c.fillRect(-27,-39,54,41); oval(c,0,-39,27,27,color);
      line(c,[[-35,-37],[34,-37]],color,5);
      line(c,[[-4,-54],[-38,-90]],color,9);
      line(c,[[-31,-78],[-46,-92]],color,12);
      for (let i=-2; i<=2;i++) { c.fillStyle=light; c.fillRect(i*9-2,-28,4,10); }
      line(c,[[-9,-61],[-1,-37]],tint(light,.63),1.3);
    } else {
      for (let n=0;n<4;n++) {
        const w=44-n*7, h=-n*22;
        c.fillStyle=color; c.fillRect(-w*.5,h-22,w,23);
        for(let i=-1;i<=1;i++) { c.fillStyle=light; c.fillRect(i*w*.28-2,h-14,3.2,7); }
        roof(c,h-20, w*2.16,color,tint(light,.48));
      }
      c.fillStyle=color; c.fillRect(-1,-132,2,52);
      for(let i=0;i<4;i++) oval(c,0,-104-i*5,5-i,2,color);
    }
    c.restore();
  }
  function land(c,id,colors) {
    const rng = random(933+id);
    for (let layer=0;layer<3;layer++) {
      const color = colors[layer+4], phase = 2.2*rng();
      const height = x => {
        const a = x/W, edges = Math.pow(Math.abs(a-.5)*2,1.9);
        return 354 + layer*49 - edges*(109-layer*13)
          + Math.sin(phase+x*.013)*23 + Math.sin(x*.037+id+layer)*12 + Math.sin(x*.09+phase)*3;
      };
      const points = [];
      for(let x=-5;x<W+9;x+=4) points.push([x,height(x)+rng()*3]);
      poly(c,[...points,[W+5,H],[-5,H]], color);
      line(c,points,tint(colors[2],.25),1);
      if (layer===0) {
        for(let n=0;n<90;n++) {
          const x=W*rng();
          line(c,[[x,height(x)+6],[x-10,height(x)+16],[x-16,height(x)+18]],tint(colors[3],.21),rng()+.6);
        }
      }
      if(layer===1) {
        const x = [795,789,197,785,170,772][id];
        tower(c,x,height(x)+6,.75+id*.049,id,colors[5], colors[2]);
        for(let i=0;i<14;i++) {
          const xx = x + (rng()-.5)*262, y=height(xx)+6;
          const h=8+rng()*19, w=10+rng()*17;
          c.fillStyle=color; c.fillRect(xx-w/2,y-h,w,h);
          poly(c,[[xx-w*.73,y-h],[xx,y-h*1.44],[xx+w*.73,y-h]],color);
          for(let j=-1;j<2;j++) if(rng()>.2) {
            c.fillStyle=colors[2]; c.fillRect(xx+j*w*.28,y-h+3,2.1,3.8);
          }
        }
      }
      if (layer>0) for(let i=0;i<172;i++) {
        const x=W*rng(), edge=Math.abs(x/W-.5)*2;
        if(edge<.32 && rng()>.12) continue;
        pine(c,x,height(x)+5,8+(10+51*edge*edge)*rng(),color,rng);
      }
    }
  }
  function lake(c,id,colors,[lx]) {
    const ry=454, rng=random(42+id);
    // Fold a faint, compressed reflection of the shore into the lake.
    c.save(); c.fillStyle=fade(c,ry,H-ry,[colors[3],colors[5],colors[7]]);
    c.fillRect(0,ry,W,H-ry);
    c.beginPath(); c.rect(0,ry,W,H-ry); c.clip();
    c.translate(0,ry); c.scale(1,-.56); c.globalAlpha=.42;
    c.drawImage(c.canvas,0,0,c.canvas.width,c.canvas.height,0,-ry,W,H);
    c.restore();
    for(let i=0; i<505; i++) {
      const y=ry+rng()*154, x= W*rng(), w = rng()*(12+(y-ry)*.53);
      const lit = Math.abs(lx-x-w*.5)<25+(y-ry)*.67*rng();
      const alpha = lit ? .5+.49*rng() : .09+.3*rng();
      line(c, [[x,y],[x+w,y]], tint(lit ? colors[2] : rng()>.55 ? colors[6] : colors[3],alpha), .6+rng()*1.35);
    }
    for (let side=0;side<2;side++) {
      c.save(); if (side) { c.translate(W,0); c.scale(-1,1); }
      c.fillStyle=colors[7];
      c.fill(new Path2D(side ? 'M0 495L91 513L109 534L203 561L284 565L377 600H0Z'
        : 'M0 470L66 488L109 506L197 521L229 554L360 586L490 600H0Z'));
      for(let i=0; i<75;i++) {
        const x=247*rng(), y=485+x*.44+rng()*32, s=7+32*rng();
        oval(c,x,y,s,s*.23,colors[7],rng()*.3);
        if(i%3===0) line(c,[[x-s*.65,y-s*.14],[x+s*.21,y-s*.22]],tint(colors[3],.33),1);
      }
      for(let i=0;i<50;i++) {
        const a=rng()*180, h=10+(1-a/180)*119*rng(), b=503+a*.49;
        c.save(); c.translate(a,b); c.rotate(rng()*.94-.37);
        poly(c,[[-1,0],[0,-h],[2,0]],colors[7]);
        if(i%5===0) oval(c,0,-h,2.6,14,colors[7],.08);
        c.restore();
      }
      c.restore();
    }
  }
  function highland(c, id, colors) {
    const rng = random(315+id), night=id===5;
    // At altitude the lake becomes a layered bank of luminous cloud.
    for(let i=0;i<4;i++) {
      const y=430+i*49, top=night?colors[3+i]:colors[4+Math.min(i,3)];
      const g=fade(c,y-40,120,[tint(top,.85),colors[Math.min(7,i+5)]]);
      c.beginPath(); c.moveTo(-50,H);
      let x=-52;
      while(x<W+65) {
        const w=65+92*rng(), base=y+Math.cos(i+x*.01)*21;
        c.lineTo(x,base);
        c.bezierCurveTo(x+w*.08,base-14, x+w*.45,base-52*rng()-14, x+w*.64,base-8);
        c.quadraticCurveTo(x+w*.81,base-31*rng(),x+w,base+5); x+=w;
      }
      c.lineTo(W+20,H); c.closePath(); c.fillStyle=g; c.fill();
      c.lineWidth=1.1; c.strokeStyle=tint(colors[2],.27); c.stroke();
      for(let j=0;j<20;j++) {
        const a=rng()*W, b=y+12+rng()*35;
        line(c,[[a,b],[a+55*rng(),b]],tint(colors[2],.24),.7);
      }
    }
    if(night) {
      for (const [x,y] of [[138,515],[751,476],[820,547],[226,451],[342,530],[601,495],[515,544]]) {
        star(c,x,y,3+7*rng(),tint(colors[2],.63));
      }
    }
  }
  function meadow(c, colors) {
    const rng=random(159);
    for(let i=0;i<3;i++) {
      const points=[];
      for(let x=0;x<=W;x+=4) {
        const y=435+42*i + Math.sin(x*.009+i*.9)*9 - Math.pow((x-W*.5)/482,2)*(26+12*i);
        points.push([x,y]);
        const k=7+rng()*rng()*29;
        line(c,[[x,y+3],[x-4,y-k]],colors[5+i],1+rng());
        if(rng()>.78) {
          const a=x-4, b=y-k;
          oval(c,a,b,1+rng()*2,1+rng()*3,tint(colors[2],.65),.5);
        }
      }
      poly(c,[...points,[W,H],[0,H]],colors[5+i]);
    }
    for(let i=0;i<135;i++) {
      const x=W*rng(),y=530+rng()*60;
      line(c,[[x,y],[x+2,y-6],[x+10,y-13]],tint(colors[2],.26),1);
      if(i%8===0) star(c,x+10,y-13,4,tint(colors[2],.76));
    }
  }
  function branch(c,x,y,scale,ink,flower,id) {
    const rng=random(640+id);
    c.save(); c.translate(x,y); c.scale(scale,Math.abs(scale));
    c.fillStyle=ink; c.fill(new Path2D('M-6 -18Q32 4 104 13L173 6L229 16L185 14L142 21L96 27L61 23L81 60L120 92L72 70L49 40L33 32L-4 66Z'));
    for (let i=0;i<16;i++) {
      const x=i<8 ? rng()*193 : rng()*83, y=i<8 ? 18 : 38+x*.4;
      const a=x+17+rng()*50,b=y-15+rng()*52;
      line(c,[[x,y],[a,b]],ink,1.1+rng()*2);
      for(let j=0;j<5;j++) {
        const xx=a+rng()*25, yy=b+rng()*14-8;
        c.save(); c.translate(xx,yy); c.rotate(rng()*2-1);
        if ((id===0 || id===2 || id===4) && rng()>.56) {
          const r=2.2+rng()*3;
          for(let k=0;k<5;k++) {
            c.rotate(turn/5); oval(c,0,r,r*.65,r,tint(flower,.87));
          }
          oval(c,0,0,r*.57,r*.57,ink);
        } else {
          c.scale(.47+rng()*.64,.43+rng()*.65); c.fillStyle=ink;
          c.fill(new Path2D('M-7 -5Q-6 12 21 21Q14 -2 -7 -5Z'));
        }
        c.restore();
      }
    }
    c.restore();
  }
  // Re-light the sky without painting thousands of static tree paths on every drag.
  // The cache belongs to this specific output; switching palettes releases its old layer.
  const terrain = new WeakMap();
  function paint(c,id,light) {
    const colors=plates[id].colors, ink=colors[7], {width,height}=c.canvas;
    sky(c,id,colors,light);
    let found=terrain.get(c.canvas);
    if (!found || found.id!==id || found.image.width!==width || found.image.height!==height) {
      const image=document.createElement('canvas');
      image.width=width; image.height=height;
      const plane=image.getContext('2d');
      plane.scale(width/W,height/H);
      land(plane,id,colors);
      found={id,image};
      terrain.set(c.canvas,found);
    }
    c.drawImage(found.image,0,0,W,H);
    if (id===2) meadow(c,colors);
    else if (id===3 || id===5) highland(c,id,colors);
    else lake(c,id,colors,light);
    if (id!==5 && id!==1) branch(c,0,-6,.91,ink,colors[2],id);
    if (id===0 || id===4) branch(c,W,-9,-.63,ink,colors[3],id);
    if (id===1 || id===4) {
      for(const [x,y,k] of [[864,80,.84],[918,156,1.17],[55,100,.78]]) {
        c.save(); c.translate(x,y); c.scale(k,k);
        line(c,[[0,-211],[0,56]],ink,2);
        oval(c,0,0,15,22,colors[2]); ring(c,0,0,15,tint(ink,.34),1);
        c.fillStyle=ink; c.fillRect(-8,-23,16,5); c.fillRect(-8,18,16,6);
        for(let i=-3;i<=3;i++) line(c,[[-13,i*5],[13,i*5]],tint(colors[4],.8),1);
        c.restore();
      }
    }
    const shade=c.createRadialGradient(W*.5,H*.44,185,W*.5,H*.44,606);
    shade.addColorStop(0,tint(ink,0)); shade.addColorStop(1,tint(ink,.57));
    c.fillStyle=shade; c.fillRect(0,0,W,H);
  }
  const grit = document.createElement('canvas');
  grit.width=grit.height=272;
  const gt=grit.getContext('2d'), data=gt.createImageData(grit.width, grit.height), rng=random(59);
  for(let i=0;i<data.data.length;i+=4) {
    const tone = rng()>.5 ? 255 : 0;
    data.data.set([tone,tone,tone,7+rng()*23],i);
  }
  gt.putImageData(data,0,0);
  function texture(c) {
    c.save(); c.scale(.66,.66);
    c.fillStyle=c.createPattern(grit,'repeat');
    c.fillRect(0,0,W/.66,H/.66);
    c.restore();
  }
  function glints(c,id,t,light) {
    const rng=random(17+id);
    for(let i=0;i<56;i++) {
      const x = (rng()*W+Math.sin(t*.87+i)*11+W)%W;
      const y = 496-(rng()*448+t*(2+3*rng()))%460;
      const s = .48+.43*Math.sin(t*1.48+i);
      if (i%7===0) star(c,x,y,3+4*s,tint('#fffbd0',s));
      else oval(c,x,y,.5+1.35*rng(),.6+1.22*rng(),tint('#fffcd1',s*.83));
    }
    if (id===2 || id===3 || id===5) return;
    for(let i=0;i<26;i++) {
      const y=461+rng()*119, x=light[0]+rng()*(y-412)-(y-412)*.5;
      const s=.5+.5*Math.sin(t*2.3+i);
      line(c, [[x-12*s,y],[x+25*s,y]],tint('#ffebad',s*.8),1.2);
    }
  }
  return { paint, texture, glints, star, tint, line, ring, oval, poly, fade, random };
})();
