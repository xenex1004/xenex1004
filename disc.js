(() => {
  'use strict';
  const tau = 2 * Math.PI;
  const turnsPerCover = .54;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = document.querySelectorAll('.hero').length > 1;

  // Fixed unit ring for the two faces and sidewalls.
  const steps = 192, half = steps / 2, hub = .129;
  const unit = Array.from({length:steps+1},(_,i)=>{
    const t=tau*i/steps;
    return [Math.cos(t),Math.sin(t)];
  });

  // Read the reflectance colours from the same swatches that style the page.
  function material(target) {
    const style = getComputedStyle(target);
    const palette = target.closest('[data-palette]')?.dataset.palette;
    const [dark,body,flash,glow,light] = ['shade','body','flare','glow','light'].map(
      key => style.getPropertyValue('--disc-' + key).trim()
    );
    if (!dark) return null;
    const bands = {
      volt: [body,dark,body,light,body,flash,light,body,dark,body,light,body,flash,body,dark,body],
      rose: [body,dark,flash,light,body,dark,flash,body,light,flash,dark,body,light,flash,dark,body],
      prism:[body,dark,glow,light,body,flash,light,glow,dark,body,flash,light,body,glow,dark,body]
    };
    return { palette,dark,body,flash,light,bands:bands[palette] };
  }

  // Rectify the tilted artwork once to make a round texture for both faces.
  // The clear hub on the original has a slightly different optical centre.
  function master(source, size) {
    const tex = document.createElement('canvas');
    tex.width = tex.height = size;
    const g = tex.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const R = size/2;
    g.translate(R,R);
    g.scale(R,R);
    g.fillStyle = '#c4cedd';
    g.fillRect(-1,-1,2,2);
    function place(cx,cy) {
      g.save();
      g.scale(1/.998,1/.804);
      g.rotate(.4695);
      g.drawImage(source,-2*cx,-2*cy,2,2);
      g.restore();
    }
    place(.5007,.5163);
    g.save();
    g.beginPath();
    g.arc(0,0,.39,0,tau);
    g.clip();
    place(.47865,.48985);
    g.restore();
    return tex;
  }

  // Both sides use one holographic film, including the same groove highlights.
  function coating(tex, mat) {
    if (!mat) return tex;
    const size = tex.width;
    const face = document.createElement('canvas');
    face.width = face.height = size;
    const g = face.getContext('2d');
    const R = size*.5;
    const shine = g.createConicGradient(-.54,R,R);
    const places = [0,.061,.125,.17,.198,.247,.278,.353,.431,.506,.58,.65,.718,.844,.907,1];
    mat.bands.forEach((color,i)=>shine.addColorStop(places[i],color));
    g.fillStyle = shine;
    g.fillRect(0,0,size,size);
    // Leave the clear inner spindle nearly neutral.
    const ring = g.createRadialGradient(R,R,0,R,R,R);
    ring.addColorStop(0,mat.light);
    ring.addColorStop(.259,'#ffffffc0');
    ring.addColorStop(.315,mat.body+'38');
    ring.addColorStop(.34,mat.dark+'00');
    ring.addColorStop(.94,mat.body+'00');
    ring.addColorStop(1,mat.light+'44');
    g.fillStyle = ring;
    g.fillRect(0,0,size,size);
    g.globalCompositeOperation = 'luminosity';
    g.globalAlpha = .52;
    g.drawImage(tex,0,0);
    g.globalCompositeOperation = 'hard-light';
    g.globalAlpha = .38;
    g.drawImage(face,0,0);
    if ('filter' in g) {
      // Pick up only the white specular streaks of the original metal.
      g.globalCompositeOperation = 'screen';
      g.globalAlpha = .58;
      g.filter = 'grayscale(1) brightness(.56) contrast(10)';
      g.drawImage(tex,0,0);
      g.filter = 'none';
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    return face;
  }

  // Optical stack in disc coordinates. The data field, lead-in ring, hub
  // and bevel are concentric, so a single map works on both sides.
  function pressedDisc(size) {
    const texture = document.createElement('canvas');
    texture.width = texture.height = size;
    const ctx = texture.getContext('2d');
    const r = size / 2;
    ctx.translate(r,r);
    ctx.scale(r,r);
    function stops(gradient,colors) {
      for (const [at,color] of colors) gradient.addColorStop(at,color);
      return gradient;
    }
    function conic(deg,colors) {
      return stops(ctx.createConicGradient(deg * Math.PI/180,0,0),colors);
    }
    function radial(colors) {
      return stops(ctx.createRadialGradient(0,0,0,0,0,1),colors);
    }
    function annulus(a,b,paint) {
      ctx.fillStyle = paint;
      ctx.beginPath();
      ctx.arc(0,0,b,0,tau);
      ctx.moveTo(a,0);
      ctx.arc(0,0,a,0,tau);
      ctx.fill('evenodd');
    }
    // Soft studio reflections with a few tighter spectral edges, not a rainbow wheel.
    const metal = conic(-28,[
      [0,'#e7f3ee'],[.042,'#9ab8b2'],[.085,'#657775'],[.107,'#948987'],
      [.147,'#e2b3ba'],[.18,'#ffe6df'],[.197,'#fffdf4'],[.203,'#fff9dd'],
      [.216,'#efdad1'],[.234,'#b5acb8'],[.26,'#b0ccd1'],[.304,'#e9f7f4'],
      [.36,'#d4d6ce'],[.397,'#c59195'],[.433,'#755f60'],[.462,'#506361'],
      [.48,'#8eb1ad'],[.50,'#eef9f3'],[.54,'#b8c9c5'],[.606,'#8f9695'],
      [.66,'#ccbdc1'],[.69,'#ffe8eb'],[.703,'#ffffff'],[.725,'#ffe8dc'],
      [.755,'#d09f9f'],[.8,'#685e63'],[.825,'#617775'],[.858,'#9ec3c0'],
      [.886,'#d1e2dd'],[.928,'#fff8ef'],[.973,'#cec8c2'],[1,'#e7f3ee']
    ]);
    const mirror = conic(-38,[
      [0,'#fffdfa'],[.07,'#847978'],[.12,'#514e51'],[.145,'#d0bdba'],
      [.18,'#fff6ed'],[.205,'#fff'],[.25,'#a7c4bc'],[.3,'#5a706e'],
      [.358,'#ebfffe'],[.393,'#fff'],[.403,'#6c5c64'],[.49,'#ada59f'],
      [.52,'#53494e'],[.6,'#fff'],[.68,'#aca8a7'],[.73,'#edc6cc'],
      [.76,'#605f61'],[.825,'#78a39e'],[.867,'#fff'],[.94,'#847379'],[1,'#fffdfa']
    ]);
    // The transparent injection-moulded outer lip and a silvered bevel.
    annulus(.12,1,mirror);
    annulus(.985,.998,'#fffaf455');
    annulus(.979,.985,'#fcfffddc');
    annulus(.974,.98,'#23160e7a');
    annulus(.36,.975,metal);
    annulus(.36,.975,radial([
      [0,'#eee4e26b'],[.38,'#fcfffc52'],[.43,'#fff9f224'],
      [.65,'#ffffff00'],[.83,'#f8e8db0c'],[.897,'#fff9ed25'],
      [.935,'#f8fff51d'],[.972,'#21253110'],[1,'#377c8d0e']
    ]));
    // Very fine differences in the density of the recorded bands.
    for (let k=0;k<147;k++) {
      const a=.377+k*.004;
      const opacity=.012+.022*(.5+.5*Math.cos(k*11.31));
      annulus(a,a+.0019,k%3===1?'rgba(24,37,47,'+opacity+')':'rgba(255,255,246,'+opacity+')');
    }
    annulus(.95,.955,'#fff7eb42');
    annulus(.955,.959,'#34232216');
    annulus(.96,.965,'#ffffff43');
    annulus(.371,.377,'#fffcf3cc');
    annulus(.365,.371,'#1f182849');
    annulus(.305,.363,mirror);
    annulus(.306,.36,'#fff6ef32');
    // Matrix marks cut into the inner metal, below the clear hub.
    for (let i=0;i<264;i++) {
      if ((i*11)%17<7 || i%88>53) continue;
      const a=i*tau/264;
      ctx.beginPath();
      ctx.arc(0,0,.333,a,a+.003*(i%4+1));
      ctx.lineWidth=.032;
      ctx.strokeStyle='#1613155c';
      ctx.stroke();
    }
    annulus(.125,.313,radial([
      [0,'#c7c3bc'],[.125,'#686e6e'],[.132,'#fffdf5'],[.14,'#c2bdbb'],
      [.157,'#eae1db'],[.219,'#eadfdb'],[.239,'#fcfbf2'],[.25,'#969593'],
      [.258,'#978a89'],[.267,'#fff7ed'],[.28,'#d6d6d0'],[.288,'#565956'],
      [.3,'#efece4'],[.312,'#f9f5e6']
    ]));
    annulus(.134,.307,conic(0,[
      [0,'#efe9dc18'],[.08,'#fff8ec6d'],[.19,'#344b503e'],[.22,'#f8fffee0'],
      [.29,'#fff4ef19'],[.37,'#eff8ed9c'],[.49,'#63565877'],[.5,'#fff7f78c'],
      [.59,'#fffeeb99'],[.715,'#8695978a'],[.75,'#fffdf9bc'],[.83,'#fffff778'],
      [.91,'#a4757e61'],[1,'#efe9dc18']
    ]));
    annulus(.298,.307,mirror);
    annulus(.252,.266,mirror);
    annulus(.254,.26,'#fffef0b0');
    annulus(.228,.231,'#fffffbd0');
    annulus(.148,.152,'#fafff6f0');
    annulus(.122,.142,mirror);
    annulus(.128,.134,'#ffffffab');
    return texture;
  }

  // A second reflection moves across the tracks at a different rate to
  // the base metal. Dispersion stays restricted to narrow fans of light.
  function spectrum(size) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');
    const r=size/2;
    const sheen=ctx.createConicGradient(.56,r,r);
    const rays=[
      [0,'#fefff800'],[.018,'#f6fff400'],[.055,'#bce8ef1d'],
      [.069,'#8ff9ffbe'],[.081,'#91bbeac9'],[.098,'#dac2faff'],
      [.112,'#ffa8cddb'],[.132,'#fffab5c9'],[.142,'#fffbe060'],
      [.15,'#ffffff00'],[.23,'#ffffff00'],[.273,'#fbedfa36'],
      [.289,'#ffdfe6b1'],[.294,'#fff1edeb'],[.304,'#ffefec70'],
      [.33,'#ffffff00'],[.46,'#fff0ec00'],[.5,'#fefff800']
    ];
    for (const offset of [0,.5]) {
      for (const [t,col] of rays) sheen.addColorStop(t+offset,col);
    }
    ctx.fillStyle=sheen;
    ctx.fillRect(0,0,size,size);
    ctx.globalCompositeOperation='destination-in';
    const falloff=ctx.createRadialGradient(r,r,0,r,r,r);
    for (const [t,col] of [[0,'#fff0'],[.365,'#fff0'],[.41,'#fff3'],[.83,'#ffff'],[.96,'#ffff'],[.975,'#fff0']]) falloff.addColorStop(t,col);
    ctx.fillStyle=falloff;
    ctx.fillRect(0,0,size,size);
    return canvas;
  }

  // Orthographic projection of an extruded annulus. Columns u and v follow
  // the disc, n points along its normal. Yaw is around the world vertical.
  function renderer(canvas, source, mat) {
    const g = canvas.getContext('2d');
    if (!g) return null;
    const size = Math.max(2,Math.min(1254,Math.round(canvas.clientWidth*Math.min(2.5,Math.max(1.7,devicePixelRatio)))));
    canvas.width = canvas.height = size;
    g.imageSmoothingQuality = 'low';
    const pearl = mat?.palette==='rose';
    const face = pearl ? pressedDisc(size) : coating(master(source,size),mat);
    const light = pearl ? spectrum(Math.min(840,size)) : null;
    const R = size*.49;
    const cx = size/2, cy = size*.508;
    const silver = mat?.light || '#d1e2f7';
    const edge = g.createLinearGradient(0,0,0,size);
    const bands = pearl ? ['#c1c1ba','#7b8885','#fffaf2','#ecaeb7','#fff8f2','#627570','#363238','#f4d8d9','#fff','#a3bcb6','#635558','#fff3ec','#d5c4bc'] : [silver,mat?.body || '#718ab1','#fff',silver,mat?.dark || '#576684',mat?.flash || '#accef2','#fff',mat?.body||'#98bbdd',silver];
    bands.forEach((color,i)=>edge.addColorStop(i/(bands.length-1),color));
    const grazing = 4 / Math.max(1,canvas.clientWidth);
    return function render(angle) {
      const c = Math.cos(angle), s = Math.sin(angle);
      const ux=.858065*c, uy=-.513541;
      const vx=.414942*c-.589224*s, vy=.693316;
      const nx=-.3026*c-.80799*s, ny=-.50559;
      const facing=ux*vy-uy*vx;
      const side=Math.sign(facing) || 1;
      const dx=nx*.0105*side, dy=ny*.0105*side;
      const width=Math.abs(facing);
      g.resetTransform();
      g.clearRect(0,0,size,size);
      // Sweep the two circular edges through the thickness. Projecting the
      // cylinder separately keeps a solid rim even when the face vanishes.
      const path = new Path2D();
      function ring(radius) {
        for (let i=0;i<=steps;i++) {
          const x=radius*unit[i][0], y=radius*unit[i][1];
          const px = cx + (ux*x+vx*y-dx)*R, py = cy + (uy*x+vy*y-dy)*R;
          if (i===0) path.moveTo(px,py); else path.lineTo(px,py);
        }
        path.closePath();
      }
      ring(1);
      ring(hub);
      g.fillStyle = edge;
      g.fill(path,'evenodd');
      // Sidewall spans the half circumference facing the viewer.
      const start = Math.atan2(vx*dy-vy*dx,ux*dy-uy*dx) + (side < 0 ? Math.PI : 0);
      const ct=Math.cos(start),st=Math.sin(start);
      function wall(radius,inside) {
        g.beginPath();
        const sign = inside ? radius : -radius;
        for (let k=0;k<2;k++) {
          const f = k ? 1 : -1;
          for (let i=0;i<=half;i++){
            const [u,v]=unit[k ? half-i : i];
            const x=sign*(ct*u-st*v), y=sign*(st*u+ct*v);
            g.lineTo(cx+(ux*x+vx*y+f*dx)*R,cy+(uy*x+vy*y+f*dy)*R);
          }
        }
        g.closePath();
        g.fill();
      }
      wall(1,false);
      wall(hub,true);
      if (width < .001) return;
      g.save();
      g.setTransform(ux*R,uy*R,vx*R,vy*R,cx+dx*R,cy+dy*R);
      g.beginPath();
      g.arc(0,0,1,0,tau);
      g.moveTo(hub,0);
      g.arc(0,0,hub,0,tau);
      g.clip('evenodd');
      const visibility = Math.min(1,width/grazing);
      if (pearl) {
        // The direction on the disc is the projection of a fixed studio light
        // onto the u,v axes. The reflected image depends on viewing angle.
        const reflection = Math.atan2(vx*.72-vy-.34*(.414942*s+.589224*c),ux*.72-uy-.34*.858065*s);
        const turn = .25 + reflection * .65;
        g.rotate(turn);
        g.globalAlpha=visibility;
        g.drawImage(face,-1,-1,2,2);
        g.rotate(.5*Math.sin(2*angle+.06)+.07);
        g.globalAlpha=visibility*(.51+.24*(1-width));
        g.drawImage(light,-1,-1,2,2);
        g.restore();
        return;
      }
      g.globalAlpha = visibility;
      g.drawImage(face,-1,-1,2,2);
      // A small moving band of reflected light, confined to the surface.
      if (Math.abs(s)>.001) {
        const glint = g.createLinearGradient(-c,-s,c,s);
        glint.addColorStop(0,'#ffffff00');
        glint.addColorStop(.39,'#ffffff00');
        glint.addColorStop(.475,silver);
        glint.addColorStop(.512,'#fff');
        glint.addColorStop(.61,'#ffffff00');
        glint.addColorStop(1,'#ffffff00');
        g.globalCompositeOperation='screen';
        g.globalAlpha = visibility*Math.abs(s)*.4;
        g.fillStyle=glint;
        g.fillRect(-1,-1,2,2);
      }
      g.restore();
    };
  }

  function mount(hero) {
    const platter = hero.querySelector('.platter');
    const source = platter.querySelector('img');
    const canvas = platter.querySelector('canvas');
    const shadow = hero.querySelector('.orb-shadow');
    const mat = material(hero);
    const pearl = mat?.palette === 'rose';
    let draw, frame = 0, height = 1, width = 0, lastAngle = NaN;
    let drive = 0, speed = 0, previous = 0;
    // The coasting part is stored in units of remaining travel. This keeps
    // exactly the same resting orientation even after repeated reversals.
    let coast = 0;
    const settle = pos => { drive = pos; speed = coast = previous = 0; };
    let entrance = !still && !reduce.matches && scrollY < 2;
    let start = null;
    const position = () => Math.min(1, Math.max(0, scrollY / height));
    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
    }
    function paint(time) {
      frame = 0;
      const fixed = still || reduce.matches;
      const target = fixed ? 0 : position();
      if (fixed || target >= 1) {
        entrance = false;
        settle(target);
      }

      // The wheel drives a damped rotor. Smooth discrete wheel steps before
      // transferring a fraction of their motion to the free-spinning surface.
      const dt = previous ? Math.min(80,Math.max(0,time-previous)) : 1000/60;
      const omega = 1/46;
      const error = drive - target;
      const impulse = speed + omega*error;
      const brake = Math.exp(-omega*dt);
      const next = target + (error + impulse*dt)*brake;
      speed = (speed - omega*impulse*dt)*brake;

      // Integrate exponential drag over a frame, including the changing input.
      // Very light gestures die away faster; flings have a longer, capped tail.
      const travel = next - drive;
      const drag = 275 + 245 * Math.min(1,Math.abs(coast)/.065);
      const k = dt/drag;
      const loss = -Math.expm1(-k);
      const carry = coast * (1-loss) + .40 * travel * (k ? loss/k : 1);
      coast = Math.max(-.13, Math.min(.13,carry));
      drive = next;
      if (Math.abs(drive-target) + Math.abs(coast) < .0003 && Math.abs(speed) < .000004) {
        settle(target);
      } else {
        previous = time;
        schedule();
      }
      const pose = drive - coast;
      let angle = pose*tau*turnsPerCover;
      if (entrance) {
        start ??= time;
        const t = Math.min(1,(time-start)/1120);
        angle -= .155 * (1-t)**3;
        if (t === 1) entrance = false;
        else schedule();
      }
      if (angle === lastAngle) return;
      lastAngle = angle;
      const face = Math.abs(.808*Math.cos(angle) - .303*Math.sin(angle));
      shadow.style.transform = 'scaleX(' + (.39 + .75*face) + ')';
      shadow.style.opacity = (.45 + .58*face).toFixed(3);
      if (draw) {
        draw(angle);
        platter.classList.add('ready');
      } else {
        platter.style.setProperty('--yaw',-angle+'rad');
      }
    }
    function prepare() {
      height = Math.max(1,hero.offsetHeight);
      const w = canvas.clientWidth;
      if (w && (!draw || width!==w) && (pearl || source.naturalWidth)) {
        width = w;
        try { draw = renderer(canvas,source,mat); } catch { draw = null; }
      }
      if (!draw) {
        platter.classList.remove('ready');
        if (!source.hasAttribute('src')) source.src = source.dataset.src;
      }
      lastAngle = NaN;
      schedule();
    }
    function reset() {
      prepare();
      settle(still || reduce.matches ? 0 : position());
      if (drive > 0 || reduce.matches) entrance = false;
    }
    function preference() {
      window.removeEventListener('scroll',schedule);
      if (!still && !reduce.matches) window.addEventListener('scroll',schedule,{passive:true});
      reset();
    }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(prepare);
      observer.observe(hero);
      observer.observe(platter);
    } else window.addEventListener('resize',prepare);
    source.addEventListener('load',prepare,{once:true});
    if (!still) {
      reduce.addEventListener('change',preference);
      window.addEventListener('pageshow',e=>{if(e.persisted)reset()});
      document.addEventListener('visibilitychange',()=>{
        if (document.hidden) {
          cancelAnimationFrame(frame);
          frame = 0;
          entrance = false;
        } else reset();
      });
    }
    preference();
  }
  document.querySelectorAll('.hero').forEach(mount);
})();
