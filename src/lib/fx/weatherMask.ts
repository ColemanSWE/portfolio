import * as THREE from 'three';

// Same local sculpt as the Blender plate (X across, Y up, Z facing the visitor).
function sculpt() {
  const geo = new THREE.SphereGeometry(1, 180, 144);
  const pos = geo.attributes.position;
  const bell = (x: number, y: number, w: number, h: number) => Math.exp(-((x/w)**2 + (y/h)**2));
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.abs(x);
    const lip = y + .438 + .015*Math.cos(x*28);
    let face = .18*bell(x,y+.075,.094,.28)+.18*bell(x,y+.19,.102,.077);
    face += .057*bell(a-.102,y+.205,.05,.04)-.038*bell(a-.074,y+.23,.034,.02);
    face += .065*bell(a-.32,y-.16,.24,.055)-.09*bell(a-.32,y-.047,.208,.104);
    face += .041*bell(a-.32,y-.036,.175,.057)-.027*bell(a-.32,y-.014,.156,.013);
    face += .075*bell(a-.42,y+.175,.24,.15);
    face += .068*bell(x,lip-.026,.22,.034)+.079*bell(x,y+.49,.18,.04)-.03*bell(x,lip,.22,.012);
    face += .12*bell(x,y+.68,.3,.19)+.115*bell(x,y+.414,.37,.31);
    pos.setXYZ(i,x*1.32*(1+Math.min(y,0)*.26),y*1.73,z*1.27+face*Math.max(0,z)*1.45);
  }
  geo.computeVertexNormals();
  return geo;
}

export function weatherMask(scene: THREE.Scene, el: HTMLElement, plate: THREE.Texture, still: boolean) {
  const group = new THREE.Group();
  scene.add(group);
  const finish = (pink: boolean) => new THREE.ShaderMaterial({
    uniforms: { plate: { value: plate }, pink: { value: pink }, jaw: { value: 0 } },
    vertexShader: `
      uniform float jaw;
      varying vec3 n, local;
      void main() {
        local = position;
        vec3 p = position;
        float chin = (1.-smoothstep(-.81,-.73,p.y)) * smoothstep(.1,.8,p.z);
        p.y -= chin * jaw * .58;
        n = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D plate;
      uniform bool pink;
      varying vec3 n, local;
      void main() {
        vec3 normal = normalize(n);
        vec3 r = reflect(vec3(0.,0.,-1.),normal);
        vec2 uv = vec2(.5+atan(r.x,r.z)/6.283185,.5+asin(clamp(r.y,-1.,1.))/3.141593);
        vec3 c = texture2D(plate,uv).rgb;
        float rim = pow(1.-clamp(normal.z,0.,1.),2.);
        vec3 neon = vec3(.12,.7,1.)*pow(max(0.,dot(r,normalize(vec3(-.9,.05,.3)))),10.)
                  + vec3(1.,.1,.42)*pow(max(0.,dot(r,normalize(vec3(.8,.3,.4)))),7.);
        float spec = pow(max(0.,dot(normal,normalize(vec3(-.25,.44,.8)))),90.);
        if (pink) c = c*.4 + vec3(.86,.018,.23)*(.5+.4*normal.y);
        gl_FragColor = vec4(c*1.12 + neon + rim*vec3(.62,.85,1.) + spec,1.);
      }`,
  });
  const chrome = finish(false), pink = finish(true);
  const face = new THREE.Mesh(sculpt(), chrome);
  face.scale.setScalar(.102);
  face.position.set(0,.15,.29);
  const ball = new THREE.SphereGeometry(1,48,32);
  const pearls = [pink, chrome].map(material => new THREE.Mesh(ball,material));
  group.add(face,...pearls);
  let turn = 0, tilt = 0;
  return {
    render(time: number, pointer: THREE.Vector2, visible: boolean) {
      group.visible = visible;
      if (!visible) return;
      const bounds = el.getBoundingClientRect();
      const aspect = Math.min(2,bounds.width/bounds.height);
      group.scale.x = 1/aspect;
      const open = el.dataset.open === 'true';
      turn += ((still || open ? 0 : (pointer.x-.5)*.8) - turn)*.085;
      tilt += ((still || open ? 0 : (.5-pointer.y)*.45) - tilt)*.085;
      face.rotation.set(tilt,turn,open ? 0 : .04*Math.sin(time*.7));
      face.position.y = .15 + (open ? 0 : .007*Math.sin(time*1.2));
      chrome.uniforms.jaw.value += (Number(open) - chrome.uniforms.jaw.value)*(still ? 1 : .12);
      pearls.forEach((mesh,i) => {
        const button = el.querySelector<HTMLElement>('[data-pearl="'+i+'"]');
        mesh.visible = !!button;
        if (!button) return;
        const r = button.getBoundingClientRect();
        mesh.position.set(((r.left+r.width/2-bounds.left)/bounds.width-.5)*aspect,
          .5-(r.top+r.height/2-bounds.top)/bounds.height,.64);
        mesh.scale.setScalar(.48*r.width/bounds.height);
      });
    },
    dispose() {
      scene.remove(group);
      face.geometry.dispose(); ball.dispose(); chrome.dispose(); pink.dispose();
    },
  };
}
