(() => {
  'use strict';
  const tau = 2 * Math.PI;
  const turnsPerCover = .75;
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
    return { dark,body,flash,light,bands:bands[palette] };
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

  // Orthographic projection of an extruded annulus. Columns u and v follow
  // the disc, n points along its normal. Yaw is around the world vertical.
  function renderer(canvas, source, mat) {
    const g = canvas.getContext('2d');
    if (!g) return null;
    const size = Math.max(2,Math.min(1254,Math.round(canvas.clientWidth*Math.max(2,devicePixelRatio))));
    canvas.width = canvas.height = size;
    g.imageSmoothingQuality = 'high';
    const tex = master(source,size);
    const face = coating(tex,mat);
    const R = size*.492;
    const cx = size/2, cy = size*.515;
    const silver = mat?.light || '#d1e2f7';
    const edge = g.createLinearGradient(0,0,0,size);
    const bands = [silver,mat?.body || '#718ab1','#fff',silver,mat?.dark || '#576684',mat?.flash || '#accef2','#fff',mat?.body||'#98bbdd',silver];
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
    const source = platter.querySelector('.disc');
    const canvas = platter.querySelector('canvas');
    const shadow = hero.querySelector('.orb-shadow');
    let draw = null, frame = 0, last = -1, height = 0, width = 0;
    // Ease mouse-wheel steps without changing native scrolling or the final pose.
    // Exponential damping follows the same curve at 60 Hz and 120 Hz.
    let pose = null, previousTime = 0;
    function paint(time) {
      frame=0;
      const staticView = still || reduce.matches;
      const target = staticView ? 0 : Math.min(1,Math.max(0,scrollY/height));
      if (pose === null || staticView || scrollY >= height || document.hidden) pose=target;
      const elapsed = previousTime ? Math.min(48,time-previousTime) : 16;
      pose += (target-pose) * -Math.expm1(-elapsed / 62);
      if (Math.abs(target-pose) < .00027) {
        pose=target;
        previousTime=0;
      } else {
        previousTime=time;
        schedule();
      }
      if (pose===last) return;
      last=pose;
      const angle=pose*tau*turnsPerCover;
      shadow.style.transform = 'scaleX(' + (.3 + .85*Math.abs(.808*Math.cos(angle)-.303*Math.sin(angle))) + ')';
      if (draw) {
        draw(angle);
        platter.classList.add('ready');
      } else {
        platter.style.setProperty('--yaw',-angle+'rad');
      }
    }
    function schedule() {
      if (!frame) frame=requestAnimationFrame(paint);
    }
    function prepare() {
      height=Math.max(1,hero.offsetHeight);
      if (source.complete && source.naturalWidth && (!draw || width!==canvas.clientWidth)) {
        width=canvas.clientWidth;
        try { draw=renderer(canvas,source,material(hero)); }
        catch { draw=null; platter.classList.remove('ready'); }
      }
      last=-1;
      schedule();
    }
    function listen() {
      pose=null;
      previousTime=0;
      window.removeEventListener('scroll',schedule);
      if (!still && !reduce.matches) window.addEventListener('scroll',schedule,{passive:true});
      prepare();
    }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(prepare);
      observer.observe(hero);
      observer.observe(platter);
    } else window.addEventListener('resize',prepare);
    source.addEventListener('load',prepare,{once:true});
    if (!still) {
      reduce.addEventListener('change',listen);
      window.addEventListener('pageshow',prepare);
    }
    listen();
  }
  document.querySelectorAll('.hero').forEach(mount);
})();
