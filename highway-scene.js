"use strict";

window.WeddingHighway = class WeddingHighway {
  static laneWidth = 3.8;
  static laneX(lane) { return (lane-1.5)*WeddingHighway.laneWidth; }
  static reach = 184;
  static bannerReach = 470;
  static truckScale = [1,1,.73];
  static horizon = .285;

  constructor(painter) {
    this.painter = painter;
    this.vehicles = new Map(WeddingModels.roadVehicles.map(vehicle=>[vehicle.id,vehicle]));
    this.signs = new Map();
    this.depthLayer = new WeddingVehicleDepth();
    this.campus = new WeddingCampus();
  }

  background() {
    const {painter:p} = this;
    const interval = p.h*.01;
    const horizon = Math.round(p.horizon/interval)*interval;
    if (this.sky?.width===Math.round(p.w) && this.sky?.height===Math.round(p.h) && this.skyHorizon===horizon) return this.sky;
    const sky = document.createElement("canvas");
    sky.width = Math.round(p.w);
    sky.height = Math.round(p.h);
    const g = sky.getContext("2d"), {width:w,height:h} = sky;
    const gradient = g.createLinearGradient(0,0,0,horizon*1.23);
    gradient.addColorStop(0,"#080e20");
    gradient.addColorStop(.42,"#182341");
    gradient.addColorStop(.76,"#3a3b5a");
    gradient.addColorStop(1,"#617187");
    g.fillStyle = gradient;
    g.fillRect(0,0,w,h);
    for (const [position,radius,color] of [[.16,.65,"#45838a69"],[.70,.47,"#d28e733d"]]) {
      const x = w*position, reach = Math.max(w*radius,h*.21);
      const light = g.createRadialGradient(x,horizon,0,x,horizon,reach);
      light.addColorStop(0,color);
      light.addColorStop(1,"#ffffff00");
      g.fillStyle = light;
      g.fillRect(0,0,w,horizon*1.3);
    }
    for (let i=0;i<82;i++) {
      const x = p.rnd(i+80)*w, y = p.rnd(i+190)*horizon*.97;
      g.fillStyle = `rgba(216,233,255,${(.17+p.rnd(i+310)*.52)*(1-y/horizon)})`;
      const size = i%12===0 ? 1.7 : .83;
      g.fillRect(x,y,size,size);
    }
    const moonX = w*.76, moonY = h*.142, moonRadius = Math.max(8,Math.min(w,h)*.024);
    const glow = g.createRadialGradient(moonX,moonY,moonRadius*.4,moonX,moonY,moonRadius*5);
    glow.addColorStop(0,"#d8e9ff80");
    glow.addColorStop(.33,"#a8c8f33a");
    glow.addColorStop(1,"#d8e9ff00");
    g.fillStyle = glow;
    g.fillRect(moonX-moonRadius*5,moonY-moonRadius*5,moonRadius*10,moonRadius*10);
    g.beginPath();
    g.arc(moonX,moonY,moonRadius,0,Math.PI*2);
    const moon = g.createLinearGradient(moonX-moonRadius,moonY-moonRadius,moonX+moonRadius,moonY+moonRadius);
    moon.addColorStop(0,"#fff3dc");
    moon.addColorStop(1,"#a9c2e0");
    g.fillStyle = moon;
    g.fill();
    g.save();
    g.clip();
    for (const [x,y,size] of [[-.40,.16,.28],[.27,-.23,.38],[.32,.42,.19]]) {
      g.beginPath();
      g.ellipse(moonX+x*moonRadius,moonY+y*moonRadius,moonRadius*size,moonRadius*size*.61,-.3,0,Math.PI*2);
      g.fillStyle = "#52719730";
      g.fill();
    }
    g.restore();

    for (const [x,y,width,depth] of [[-.12,.50,.66,.046],[.32,.77,.77,.054],[.54,.58,.64,.035],[-.09,.86,.54,.041]]) {
      const start = x*w, end = (x+width)*w, base = y*horizon, thickness = depth*horizon;
      const cloud = g.createLinearGradient(start,0,end,0);
      cloud.addColorStop(0,"#312b4c00");
      cloud.addColorStop(.53,"#24284482");
      cloud.addColorStop(1,"#9d859900");
      g.fillStyle = cloud;
      g.beginPath();
      g.moveTo(start,base+thickness);
      g.bezierCurveTo(start+w*.14,base-thickness,end-w*.19,base-thickness*1.5,end,base);
      g.bezierCurveTo(end-w*.15,base+thickness*.25,start+w*.14,base+thickness*2.1,start,base+thickness);
      g.fill();
    }

    const ridge = horizon+h*.023;
    g.fillStyle = "#34485d";
    g.beginPath();
    g.moveTo(0,h);
    for (let i=0;i<=30;i++) {
      const x = i/30;
      const height = .021+.014*Math.sin(x*11+.5)+.011*Math.sin(x*24)+.006*p.rnd(491+i);
      g.lineTo(x*w,ridge-h*height);
    }
    g.lineTo(w,h);
    g.fill();

    // Warm windows pick out two distant roadside settlements through gaps in the trees.
    g.fillStyle = "#25394d";
    for (let i=0;i<33;i++) {
      const x = w*((i<15 ? .17 : .62)+p.rnd(941+i)*.20);
      const width = Math.max(3,w*(.007+p.rnd(701+i)*.011));
      const height = h*(.013+p.rnd(541+i)*.022);
      const roof = horizon-h*.009-height;
      g.fillRect(x,roof,width,height+h*.045);
      if (i%2===0) {
        g.fillStyle = i%5===0 ? "#ffd5a68c" : "#dba5866e";
        g.fillRect(x+width*.29,roof+height*.34,Math.max(1,width*.18),Math.max(1,h*.0028));
        g.fillStyle = "#25394d";
      }
    }

    for (const [layer,color] of ["#2b4054","#20384b","#172d3a","#10232d"].entries()) {
      const step = 4+layer*4;
      g.fillStyle = color;
      g.fillRect(0,horizon+h*(.015+layer*.006),w,h);
      for (let x=-step,i=0;x<w+step;x+=step,i++) {
        const away = Math.min(1,Math.abs(x-w*.5)/(w*.40));
        const size = (5+p.rnd(i+layer*313)*h*(.044+layer*.026))*away;
        const base = horizon+h*(.027+layer*.009);
        const r = size*(.15+p.rnd(i+45)*.08), y = base-size;
        g.beginPath();
        g.moveTo(x,y);
        g.lineTo(x+r*.54,y+size*.39);
        g.lineTo(x+r*.29,y+size*.34);
        g.lineTo(x+r,y+size*.74);
        g.lineTo(x+r*.72,y+size*.70);
        g.lineTo(x+r*1.16,base);
        g.lineTo(x-r*1.11,base);
        g.lineTo(x-r*.64,y+size*.71);
        g.lineTo(x-r,y+size*.75);
        g.lineTo(x-r*.28,y+size*.37);
        g.lineTo(x-r*.50,y+size*.40);
        g.closePath();
        g.fill();
      }
    }
    this.sky = sky;
    this.skyHorizon = horizon;
    return sky;
  }

  road(state) {
    const p = this.painter, g = p.ctx;
    const far = WeddingHighway.reach, near = Math.min(-36,p.cameraDepth-12);
    const horizon = WeddingHighway.bannerReach+26;
    const shoulder = WeddingHighway.laneWidth*2;
    const entrance = state.finishMeters-state.distance;
    const entryStart = entrance+WeddingCampus.drivewayStart;
    const entryEnd = entrance+WeddingCampus.drivewayEnd;
    const openedEdge = [[near,Math.min(horizon,entryStart)],[Math.max(near,entryEnd),horizon]].filter(([start,end])=>start<end);
    const surface = g.createLinearGradient(0,p.horizon,0,p.h);
    surface.addColorStop(0,"#364457");
    surface.addColorStop(.28,"#243040");
    surface.addColorStop(1,"#151d29");
    p.plane(-26,26,near,horizon,-.018,"#101e2a");
    for (const side of [-1,1]) {
      p.plane(side*(shoulder+1.15),side*(shoulder+4.6),near,horizon,-.012,"#1b2b35");
      p.plane(side*(shoulder+4.6),side*(shoulder+5.0),near,horizon,-.010,"#14242d");
    }
    p.plane(-shoulder-1.2,shoulder+1.2,near,horizon,0,surface);
    for (const side of [-1,1]) {
      p.plane(side*shoulder,side*(shoulder+1.13),near,horizon,.004,"#293343");
      const sections = side<0 ? [[near,horizon]] : openedEdge;
      for (const [start,end] of sections) p.plane(side*(shoulder-.09),side*(shoulder+.055),start,end,.012,"#c3ccd6");
    }
    for (let z=Math.floor((state.distance+near)/12)*12-state.distance;z<far;z+=12) {
      g.globalAlpha = Math.min(1,Math.max(.05,(far-z)/100));
      for (const x of [-WeddingHighway.laneWidth,0,WeddingHighway.laneWidth]) {
        p.plane(x-.063,x+.063,z,z+5.6,.023,"#b4bdc9");
      }
    }
    g.globalAlpha = 1;

    const arrowX = WeddingHighway.laneX(3), arrowZ = entrance-11;
    if (arrowZ>=near && arrowZ<=far) {
      const arrow = [[-.17,-5],[.17,-5],[.17,-1.35],[1.05,-.2],[.77,.12],
        [1.94,.55],[1.71,-1.04],[1.36,-.61],[-.17,-1.06]];
      p.face(arrow.map(([x,z])=>[arrowX+x,.031,arrowZ+z]),"#dce7eb");
    }

    const aveo = WeddingModels.roadAveo;
    const beamStart = state.isTruck ? 2.2 : -aveo.lights[0][2]*aveo.scale[2];
    const beamX = Math.max(-shoulder,Math.min(shoulder,state.x+state.heading*39));
    const nearPoint = p.project(state.x,.03,beamStart-2);
    const farPoint = p.project(beamX,.03,83);
    const beam = g.createLinearGradient(nearPoint[0],nearPoint[1],farPoint[0],farPoint[1]);
    beam.addColorStop(0,"#fff0c652");
    beam.addColorStop(.45,"#e7eeff30");
    beam.addColorStop(1,"#d2e9ff00");
    g.save();
    g.globalCompositeOperation = "screen";
    if (state.x<shoulder) {
      p.face([[state.x-.9,.025,beamStart],[state.x+.9,.025,beamStart],
        [Math.min(shoulder,beamX+4.3),.025,83],[Math.max(-shoulder,beamX-4.3),.025,83]],beam);
    }
    g.restore();

    this.roadsideMarkers(state,shoulder,entryStart,entryEnd);
    for (const side of [-1,1]) {
      const rail = side*(shoulder+.91);
      const sections = side<0 ? [[near,horizon]] : openedEdge;
      for (const [start,end] of sections) {
        p.face([[rail,.54,start],[rail,.54,end],[rail,.62,end],[rail,.62,start]],"#304150");
        p.face([[rail,.62,start],[rail,.62,end],[rail,.81,end],[rail,.81,start]],"#586c7a");
        p.face([[rail,.81,start],[rail,.81,end],[rail+side*.15,.81,end],[rail+side*.15,.81,start]],"#8fa6b6");
      }
      for (let z=Math.floor((state.distance+near)/6)*6-state.distance;z<143;z+=6) {
        if (side>0 && z>=entryStart && z<=entryEnd) continue;
        const depth = p.depth(.5,z);
        if (depth<1) continue;
        p.edge([rail,.02,z],[rail,.57,z],"#344453",Math.max(.5,p.fx*.085/depth));
        const [x,y] = p.project(rail,.735,z);
        const r = Math.min(8,Math.max(.5,p.fx*.066/depth));
        p.ellipse(x,y,r,r*.56,side===1 ? "#ffd394" : "#ea9c89");
      }
    }
  }

  roadsideMarkers(state,shoulder,entryStart,entryEnd) {
    const p = this.painter;
    const spacing = 26;
    const first = Math.ceil((state.distance+p.cameraDepth-1)/spacing);
    for (let post=first;post*spacing<state.distance+143;post++) {
      const z = post*spacing-state.distance;
      const side = post%2 ? -1 : 1;
      if (side>0 && z>=entryStart-4 && z<=entryEnd+4) continue;
      const x = side*(shoulder+1.64);
      p.plane(x-.29,x+.29,z-.31,z+.31,-.004,"#293944");
      p.face([[x-.14,.03,z],[x+.14,.03,z],[x+.14,.94,z],[x-.14,.94,z]],"#35434e");
      p.face([[x-.14,.70,z-.015],[x+.14,.70,z-.015],[x+.14,.91,z-.015],[x-.14,.91,z-.015]],"#ffce87");
      p.face([[x+.14,.03,z],[x+.14,.03,z+.22],[x+.14,.94,z+.22],[x+.14,.94,z]],"#53616a");

      const verge = x+side*(1.9+p.rnd(post+29)*2.1);
      const height = .50+p.rnd(post+313)*.55;
      p.face([[verge-1.9,.015,z+3.0],[verge-1.1,height*.60,z+3.15],
        [verge-.70,height*.23,z+3.0],[verge-.11,height,z+3.3],[verge+.34,height*.42,z+3.12],
        [verge+.91,height*.73,z+3.17],[verge+1.5,.015,z+3.0]],"#263c3d");
    }
  }

  roadsideLandscape(state) {
    const p = this.painter;
    const {distance,finishMeters} = state;
    const near = p.cameraDepth-3;
    const reach = 171;
    const palettes = [
      ["#465466","#5d6c77","#364657"],
      ["#4d4d60","#656273","#3e3d50"],
      ["#3d515d","#596d75","#31444f"],
      ["#495057","#62656b","#3a444c"]
    ];
    for (const side of [-1,1]) {
      const lastBlockEnd = side>0 ? Math.min(reach,finishMeters-distance-105) : reach;
      for (const row of [1,0]) {
        const spacing = row ? 34 : 24;
        const offset = (row ? 12 : 4)+(side>0 ? 9 : 0);
        const first = Math.floor((distance+near-offset)/spacing);
        const last = Math.floor((distance+lastBlockEnd-offset)/spacing);
        for (let block=last;block>=first;block--) {
          const seed = block*5+side*819+row*137;
          const z = block*spacing+offset-distance;
          const length = spacing*(.67+p.rnd(seed+5)*.24);
          if (z+length>lastBlockEnd || z+length<near) continue;
          const inner = (row ? 32.5 : 17.4)+p.rnd(seed+9)*3.1;
          const width = (row ? 11 : 8)+p.rnd(seed+17)*4;
          const height = (row ? 9.5 : 5.2)+p.rnd(seed+23)*(row ? 8.0 : 6.3);
          const [screenX] = p.project(side*inner,0,z+length);
          if (side<0 ? screenX<0 : screenX>p.w) continue;
          this.roadsideBuilding(side,inner,z,width,length,height,seed,row,palettes[Math.floor(p.rnd(seed+39)*palettes.length)]);
        }
      }
    }
  }

  roadsideBuilding(side,inner,z,width,length,height,seed,row,colors) {
    const p = this.painter;
    const center = side*(inner+width*.5);
    const left = center-width*.5, right = center+width*.5;
    const roof = height+.26;
    p.box(center,z,width,length,0,height,colors);
    p.box(center,z-.12,width+.22,length+.24,height-.13,roof,[colors[1],colors[1],colors[0]]);
    if (row && p.rnd(seed+59)<.62) {
      p.box(center,z+length*.31,width*.59,length*.37,roof,roof+1.85,colors);
    }

    const depth = p.depth(height*.5,z+length*.5);
    if (depth>139) return;
    const wall = side*(inner-.016);
    const showFront = z>p.cameraDepth-6;
    const windowRow = row ? 2.95 : 2.55;
    const floorCount = Math.min(row ? 4 : 3,Math.floor((height-1.6)/windowRow));
    for (let floor=0;floor<=floorCount;floor++) {
      const bottom = 1.15+floor*windowRow;
      const top = bottom+.83;
      if (top>height-.72) break;
      const firstPane = z+length*.13;
      const lastPane = z+length*.89;
      p.face([[wall,bottom,firstPane],[wall,top,firstPane],[wall,top,lastPane],[wall,bottom,lastPane]],"#253044");
      if (showFront) p.front(left+width*.13,right-width*.13,bottom,top,z-.016,"#293246");
      for (let column=0;column<(depth<85 ? 4 : 2);column++) {
        if (p.rnd(seed+floor*53+column*31) < .36) continue;
        const glow = (floor+column+seed)%3===0 ? "#e4ad70" : "#af965f";
        const start = z+length*(.17+column*.19);
        const end = start+length*.091;
        p.face([[wall,bottom+.14,start],[wall,top-.12,start],[wall,top-.12,end],[wall,bottom+.14,end]],glow);
      }
      if (showFront && p.rnd(seed+floor*13+62)>.28) {
        const start = left+width*(floor%2 ? .52 : .25);
        p.front(start,start+width*.22,bottom+.12,top-.12,z-.018,"#bda274");
      }
    }
  }

  streetlights(state) {
    const p = this.painter, g = p.ctx;
    const near = Math.min(-13,p.cameraDepth-8);
    const spacing = 78;
    const entrance = state.finishMeters-state.distance;
    for (let post=Math.ceil((state.distance+near)/spacing);post*spacing<state.distance+155;post++) {
      const z = post*spacing-state.distance, side = post%2 ? -1 : 1;
      if (side>0 && z>=entrance+WeddingCampus.drivewayStart && z<=entrance+WeddingCampus.drivewayEnd) continue;
      const outer = side*9.45, lamp = side*6.45;
      const depth = p.depth(7.4,z);
      if (depth<2) continue;
      if (depth>10) {
        const [groundX] = p.project(side*5.65,0,z);
        const [,nearY] = p.project(side*5.65,0,z-6);
        const [,farY] = p.project(side*5.65,0,z+6);
        const spread = Math.min(140,p.fx*4.8/depth);
        g.globalAlpha = .44;
        g.drawImage(p.lampGlow,groundX-spread,(nearY+farY)*.5-(nearY-farY)*.6,
          spread*2,(nearY-farY)*1.2);
        g.globalAlpha = 1;
      }
      p.edge([outer,0,z],[outer,7.03,z],"#495c6d",Math.max(1,p.fx*.15/depth));
      p.edge([outer,7.03,z],[outer-side*.68,7.58,z],"#687e88",Math.max(1,p.fx*.105/depth));
      p.edge([outer-side*.68,7.58,z],[lamp,7.58,z],"#738995",Math.max(1,p.fx*.08/depth));
      p.edge([lamp-side*.38,7.58,z],[lamp+side*.43,7.58,z],"#566570",Math.max(1,p.fx*.19/depth));
      const [x,y] = p.project(lamp,7.51,z);
      const radius = Math.min(46,Math.max(5,p.fx*1.85/depth));
      g.globalAlpha = .76;
      g.drawImage(p.lampGlow,x-radius,y-radius,radius*2,radius*2);
      g.globalAlpha = 1;
      p.ellipse(x,y,Math.max(1,radius*.15),Math.max(.5,radius*.047),"#ffe1a3");
    }
  }

  roadsideLandmarks(state) {
    const p = this.painter;
    const spacing = 104;
    for (const side of [-1,1]) {
      const offset = side<0 ? 54 : 73;
      const first = Math.max(0,Math.floor((state.distance+p.cameraDepth-18-offset)/spacing));
      const last = Math.floor((state.distance+145-offset)/spacing);
      for (let block=last;block>=first;block--) {
        const meters = block*spacing+offset;
        if (side>0 && meters+13>state.finishMeters-118) continue;
        const z = meters-state.distance;
        const [inner,base] = p.project(side*15.3,.14,z+12);
        if (inner<-12 || inner>p.w+12 || base>p.h+36) continue;
        if ((block+(side>0 ? 1 : 0))%2===1) this.cityShelter(side,z);
        else this.cityCornerShop(side,z);
      }
    }
  }

  cityShelter(side,z) {
    const p = this.painter;
    const x = side*17.65, inner = x-side*1.6, outer = x+side*1.33;
    const metal = ["#48606c","#677b83","#334b58"];
    p.box(x,z-.8,4.1,10.3,0,.15,["#53616a","#3a4850","#30404c"]);
    p.face([[outer,.27,z],[outer,3.55,z],[outer,3.55,z+8.8],[outer,.27,z+8.8]],"#293e4d");
    p.face([[outer-side*.02,.86,z+.11],[outer-side*.02,3.15,z+.11],
      [outer-side*.02,3.15,z+8.69],[outer-side*.02,.86,z+8.69]],"#405e68");
    for (const at of [0,4.4,8.8]) p.box(outer,z+at,.14,.16,.18,3.57,metal);
    p.box(x+side*.74,z+1.1,.68,5.25,.56,.73,["#71594d","#9b795a","#4e4442"]);
    p.box(inner,z+6.6,.18,.80,.30,3.09,metal);
    p.face([[inner-side*.10,.97,z+6.65],[inner-side*.10,2.77,z+6.65],
      [inner-side*.10,2.77,z+7.35],[inner-side*.10,.97,z+7.35]],"#9bc7ba");
    for (const at of [0,8.8]) p.box(inner,z+at,.14,.16,.15,3.57,metal);
    p.box(x,z-.25,3.75,9.44,3.48,3.86,["#466475","#58727c","#2a4455"]);
    const lightX = inner-side*.30;
    p.face([[lightX,3.39,z+.38],[lightX,3.57,z+.38],
      [lightX,3.57,z+8.58],[lightX,3.39,z+8.58]],"#efc998");
    if (p.depth(3.43,z+4.4)>8) this.glow(lightX,3.43,z+4.4,1.8,"#ffce8456");
  }

  cityCornerShop(side,z) {
    const p = this.painter;
    const x = side*21.05, wall = x-side*3.1;
    const glass = wall-side*.025, awning = wall-side*1.50;
    p.box(x,z-.9,7.4,11.8,0,.18,["#56636b","#414e58","#364652"]);
    p.box(x,z,6.2,10.0,.18,4.35,["#626777","#6b7382","#4e5e6d"]);
    p.box(x,z-.25,6.7,10.5,4.13,4.67,["#405163","#6b7480","#3a4d5e"]);
    for (const at of [1.05,3.76,6.47]) {
      const next = z+at;
      p.face([[glass,.74,next],[glass,3.10,next],[glass,3.10,next+2.35],[glass,.74,next+2.35]],"#252f3c");
      p.face([[glass-side*.016,.96,next+.16],[glass-side*.016,2.88,next+.16],
        [glass-side*.016,2.88,next+2.19],[glass-side*.016,.96,next+2.19]],"#bc8f68");
      p.box(glass,next+1.13,.13,.09,.94,2.92,["#4d515b","#59606a","#45505a"]);
    }
    p.face([[wall,3.79,z+.70],[awning,3.30,z+.70],
      [awning,3.30,z+9.2],[wall,3.79,z+9.2]],"#456c75");
    p.face([[awning,3.29,z+.70],[awning,3.10,z+.70],
      [awning,3.10,z+9.2],[awning,3.29,z+9.2]],"#304d5e");
    for (const at of [2.4,7.5]) {
      const lamp = wall-side*.37;
      p.box(lamp,z+at,.23,.33,3.03,3.19,["#eed7a1","#f4db9e","#dfbd8d"]);
      if (p.depth(3.12,z+at)>8) this.glow(lamp,3.12,z+at,1.45,"#ffbd775a");
    }
  }

  photoBanner({image,side,meters},state) {
    const p = this.painter, g = p.ctx;
    const z = meters-state.distance;
    const x = side*14.25, y = 8.05, height = 6.05;
    const depth = p.depth(y+height/2,z);
    const visibility = p.distanceVisibility(z,380,WeddingHighway.bannerReach);
    if (depth<3 || !visibility) return;
    const photo = p.photos.get(image);
    if (!photo) return;
    const width = Math.max(6.0,Math.min(12.3,height*photo.width/photo.height));
    const screen = (dx,dy)=>p.project(x+dx,y+dy,z-side*dx*.28);
    const rectangle = (w,h)=>[screen(-w/2,h/2),screen(w/2,h/2),screen(w/2,-h/2),screen(-w/2,-h/2)];
    g.save();
    g.globalAlpha = visibility;
    const pad = width*.41+.62;
    p.face([[x-pad,.005,z-2.82],[x+pad,.005,z-2.92],[x+pad+.45,.005,z+.5],
      [x+pad-.12,.005,z+3.10],[x-pad-.46,.005,z+2.15]],"#293947");
    for (const offset of [-width*.31,width*.31]) {
      const foot = x+offset, support = z-side*offset*.28+.19;
      p.face([[foot-.44,.012,support-.39],[foot+.39,.012,support-.39],
        [foot+1.18,.012,support+1.06],[foot+.36,.012,support+1.06]],"#14222e");
      p.box(foot,support,.69,.74,-.018,.24,["#687887","#8c99a3","#526575"]);
      p.box(foot,support,.27,.36,.16,y-height/2+.51,["#617286","#8291a2","#4b6073"]);
    }
    p.poly(rectangle(width+.37,height+.36),"#3d5367");
    p.poly(rectangle(width+.19,height+.19),"#c4ac82");
    p.poly(rectangle(width,height),"#263341");
    const scale = Math.min(width/photo.width,height/photo.height);
    const picture = rectangle(photo.width*scale,photo.height*scale);
    p.sticker(picture,{image:photo,start:0,width:photo.width});
    if (p.watchPaintings) p.observePainting(image,picture);
    p.poly(picture,"#20325224");
    for (const offset of [-width*.32,width*.32]) {
      const fixtureY = height/2+.17;
      p.poly([screen(offset-.24,fixtureY+.12),screen(offset+.24,fixtureY+.12),
        screen(offset+.21,fixtureY-.17),screen(offset-.21,fixtureY-.17)],"#536479");
      const [px,py] = screen(offset,fixtureY);
      if (depth<150) {
        const radius = Math.min(37,p.fx*1.36/depth);
        g.drawImage(p.lampGlow,px-radius,py-radius*.62,radius*2,radius*1.75);
      }
      p.ellipse(px,py,Math.max(1,p.fx*.17/depth),Math.max(.7,p.fy*.061/depth),"#ffe6b3");
    }
    g.restore();
  }

  sign(name,z,campus) {
    const p = this.painter;
    const top = campus ? 8.27 : 7.94, bottom = campus ? 5.76 : 5.63;
    const half = campus ? 6.08 : 5.45;
    const background = campus ? "#1a574c" : "#254f7e";
    const dep = p.depth(top,z);
    if (dep<2.1) return;
    for (const support of [-8.48,8.48]) {
      p.edge([support,0,z+.10],[support,top-.34,z+.10],"#53697d",Math.max(1,p.fx*.17/dep));
    }
    p.edge([-8.48,top-.36,z+.10],[8.48,top-.36,z+.10],"#7b8b9b",Math.max(1,p.fx*.17/dep));
    if (!this.signs.has(name)) {
      const image = document.createElement("canvas");
      image.width = 720;
      image.height = 168;
      const g = image.getContext("2d");
      g.fillStyle = background;
      g.fillRect(0,0,720,168);
      g.strokeStyle = "#cedde5";
      g.lineWidth = 5;
      g.strokeRect(9,9,702,150);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#f1f7fc";
      g.font = "800 82px system-ui,sans-serif";
      g.fillText(name,campus ? 314 : 360,88,campus ? 530 : 650);
      if (campus) {
        g.beginPath();
        g.moveTo(596,77);
        g.lineTo(631,77);
        g.lineTo(631,60);
        g.lineTo(666,84);
        g.lineTo(631,108);
        g.lineTo(631,91);
        g.lineTo(596,91);
        g.closePath();
        g.fill();
      }
      this.signs.set(name,{image,start:0,width:720});
    }
    const corners = [[-half,top,z],[half,top,z],[half,bottom,z],[-half,bottom,z]].map(point=>p.project(...point));
    p.poly(corners,background);
    p.sticker(corners,this.signs.get(name));
  }

  glow(x,y,z,radius,color,core) {
    const p = this.painter, g = p.ctx;
    const [px,py] = p.project(x,y,z);
    const r = Math.min(48,p.fx*radius/p.depth(y,z));
    if (r<.4 || p.depth(y,z)<.8) return;
    const glow = g.createRadialGradient(px,py,0,px,py,r);
    glow.addColorStop(0,color);
    glow.addColorStop(1,"#0000");
    p.ellipse(px,py,r,r,glow);
    if (core) p.ellipse(px,py,Math.max(.7,r*.26),Math.max(.5,r*.14),core);
  }

  vehicle(state) {
    const {x,vehicle:id,heading,tilt,boost} = state;
    const p = this.painter, model = this.vehicles.get(id);
    const truck = Boolean(model.trailer);
    const scale = model.scale ?? WeddingHighway.truckScale;
    const [width,,stretch] = scale;
    const length = truck ? 9.17 : model.bounds.rear*stretch;
    const front = truck ? 1.93 : model.bounds.front*stretch;
    const yaw = Math.PI+heading;
    const rotate = WeddingModels.poseTransform(heading,1,0);
    const world = point => { const [a,b,c]=rotate(point); return [a+x,b,c]; };
    const radius = truck ? 1.38 : (model.bounds.halfWidth-.055)*width;
    p.face([[-radius,.041,-length],[radius,.041,-length],[radius,.041,front],[-radius,.041,front]].map(world),"#0b10187c");
    this.depthLayer.add(model.mesh,x,0,0,yaw,scale,tilt);
    if (model.trailer) this.depthLayer.add(model.trailer,x,0,0,yaw,scale,tilt);
    const tailLights = truck ? [-1,1].map(side=>world([side*1.04,.83,-length-.018]))
      : model.tailLights.map(WeddingModels.poseTransform(yaw,scale,tilt)).map(([a,b,c])=>[a+x,b,c]);
    for (const point of tailLights) this.glow(...point,.38,"#ff3e5476");
    for (const side of [-1,1]) {
      if (boost>.03) {
        const ax = side*.74*width, az = -length-.18;
        const jet = (1.15+p.rnd(side+this.distance)*.59)*boost;
        p.face([[ax-.124,.51,az],[ax+.124,.51,az],[ax,.41,az-jet*4.4]].map(world),"#139aff81");
        p.face([[ax-.070,.53,az],[ax+.070,.53,az],[ax,.48,az-jet*2.65]].map(world),"#abf3ff");
        this.glow(...world([ax,.51,az]),.84*boost,"#32bcffb4","#e5ffff");
      }
    }
  }

  traffic(car,distance) {
    const p = this.painter, x = WeddingHighway.laneX(car.lane), z = car.meters-distance;
    const {mesh,distant,width,front,rear,tail} = WeddingModels.roadTraffic[car.model];
    if (z>83) {
      this.depthLayer.add(distant,x,0,z,Math.PI);
      for (const side of [-1,1]) {
        const [px,py] = p.project(x+side*tail[0],tail[1],z-rear);
        p.ellipse(px,py,1,.65,"#df626c");
      }
      return;
    }
    p.plane(x-width,x+width,z-rear,z+front,.038,"#0b101890");
    this.depthLayer.add(mesh,x,0,z,Math.PI);
    for (const side of [-1,1]) this.glow(x+side*tail[0],tail[1],z-rear,.31,"#ff4e5879");
  }

  pursuer(chase) {
    const p = this.painter;
    const {x,z,lean} = chase;
    if (p.depth(1,z-4)<1.35 || z>48) return;
    const {mesh,speech} = WeddingModels.roadBridge[Math.round(lean*8)];
    const yaw = Math.PI-.083*lean+(chase.heading ?? 0);
    const rotate = WeddingModels.poseTransform(yaw,1,0);
    p.plane(x-1.42,x+1.42,z-3.92,z+3.06,.04,"#0b1018a0");
    this.depthLayer.add(mesh,x,0,z,yaw);
    for (const side of [-1,1]) {
      const [a,b,c] = rotate([side*1.08,.72,3.87]);
      const braking = Math.abs(chase.heading ?? 0)>.01;
      this.glow(x+a,b,z+c,braking ? .60 : .38,braking ? "#ff3e469d" : "#ff425174");
    }
    const [a,b,c] = rotate(speech);
    return p.project(x+a,b,z+c);
  }

  streaks(state) {
    const p = this.painter, g = p.ctx;
    g.globalAlpha = state.boost*.78;
    const cx = p.w*.5, cy = p.h*.43;
    const phase = state.elapsed*3.8;
    for (let i=0;i<42;i++) {
      const angle = p.rnd(i+952)*Math.PI*2;
      const r = (p.rnd(i+420)+phase)%1;
      const radius = .37 + r*.90;
      const dx = Math.cos(angle)*p.w*.63;
      const dy = Math.sin(angle)*p.h*.66;
      p.line([[cx+dx*radius,cy+dy*radius],[cx+dx*(radius+.17*r),cy+dy*(radius+.17*r)]],
        i%3 ? "#9cceff99" : "#c7f4ffcf",.65+r*1.85);
    }
    g.globalAlpha = 1;
  }

  citySidewalks(state) {
    const p = this.painter, g = p.ctx;
    const near = p.cameraDepth-8;
    const finish = state.finishMeters-state.distance;
    for (const side of [-1,1]) {
      const far = side>0 ? Math.min(196,finish-118) : 196;
      if (far<=near) continue;
      const curb = side*11.7, back = side*16.2;
      p.plane(curb,back,near,far,.018,"#31424c");
      p.plane(curb,curb+side*.18,near,far,.12,"#5d6b73");
      p.face([[curb,0,near],[curb,0,far],[curb,.12,far],[curb,.12,near]],"#42535e");
      for (let tile=Math.ceil((state.distance+near)/8)*8;tile<state.distance+Math.min(far,102);tile+=8) {
        const z = tile-state.distance;
        p.plane(curb+side*.21,back,z,z+.09,.025,"#253642");
      }
      const spacing = 42, offset = side>0 ? 11 : 29;
      const first = Math.ceil((state.distance+near-offset)/spacing)*spacing+offset;
      for (let at=first;at<state.distance+far;at+=spacing) {
        const z = at-state.distance, x = side*12.5;
        const depth = p.depth(4.5,z);
        if (depth<3) continue;
        const [px,py] = p.project(x,4.52,z);
        const glow = Math.min(36,Math.max(3,p.fx*1.6/depth));
        if (px<-glow || px>p.w+glow || py<-glow || py>p.h+glow) continue;
        const stroke = Math.max(.65,p.fx*.10/depth);
        p.edge([x,0,z],[x,4.76,z],"#52606a",stroke);
        p.edge([x-.20,4.72,z],[x+.20,4.72,z],"#7d7e79",stroke*1.4);
        g.drawImage(p.lampGlow,px-glow,py-glow,glow*2,glow*2);
        p.ellipse(px,py,Math.max(.7,glow*.105),Math.max(.6,glow*.12),"#ffdea4");
      }
    }
  }

  paintGround(state) {
    const p = this.painter, g = p.ctx;
    g.setTransform(p.dpr,0,0,p.dpr,0,0);
    g.globalAlpha = 1;
    g.drawImage(this.background(),0,0,p.w,p.h);
    this.road(state);
    this.citySidewalks(state);
    this.roadsideLandscape(state);
    this.roadsideLandmarks(state);
    const campusZ = state.finishMeters+WeddingCampus.setback-state.distance;
    if (campusZ>=330 || p.depth(0,campusZ)<=4) return null;
    this.campus.grounds(p,campusZ);
    return campusZ;
  }

  paintVehiclesAndCampus(campusZ,arrivalWalk) {
    const p = this.painter;
    if (campusZ!==null) {
      const {x,scale} = WeddingCampus;
      for (const side of [-1,1]) {
        this.glow(x+side*8.9*scale,2.52*scale,campusZ-14*scale,2.35*scale,"#ffbd7355");
        this.glow(x+side*4.0*scale,2.74*scale,campusZ-.91*scale,2.10*scale,"#ffc68c47");
      }
      // The facade details are nearly coplanar and sort by their inset in the Canvas fallback.
      this.depthLayer.add(this.campus.mesh,x,0,campusZ,0,scale,0,0);
      this.campus.entrance(this.depthLayer,campusZ,arrivalWalk?.door ?? 0);
    }
    this.depthLayer.paint(p);
    if (campusZ!==null) this.campus.sign(p,campusZ);
  }

  draw(state,arrivalWalk) {
    const p = this.painter;
    const aveo = state.vehicle==="aveo";
    const cameraLift = aveo ? .32 : 0;
    const chase = state.chase.visible ? state.chase : null;
    const beside = chase ? chase.lean**2*(3-2*chase.lean) : 0;
    const shock = state.impact>.52 ? Math.sin(state.elapsed*65)*(state.impact-.52)*.13 : 0;
    const behind = (state.isTruck ? 20.3 : 9.6)+.95*beside+state.boost*3.1+(state.captureView ?? 0)*2.1;
    const gap = chase ? chase.x-state.x : 0;
    const followX = state.x*.87+state.heading*.8+shock;
    const windowX = chase ? (state.isTruck ? (state.x+chase.x)*.5 : Math.min(state.x-2.4,chase.x-4.5)) : followX;
    p.cameraX = followX+(windowX-followX)*beside;
    p.cameraDepth = 6-behind;
    p.eye = (state.isTruck ? 7.30 : 4.67)+cameraLift+beside*.16+state.boost*.40;
    p.cx = p.w*.50;
    p.horizon = p.h*(WeddingHighway.horizon-(aveo ? .012 : 0));
    p.fy = p.h*.87/(1+state.boost*.20);
    const lens = Math.min(p.h*1.14,p.w*1.40)/(1+state.boost*.20);
    const wideLens = p.w*.85*(behind-2.65)/(Math.abs(gap)*1.18+4.35);
    p.fx = lens+(Math.min(lens,wideLens)-lens)*beside;
    if (chase && beside>0) {
      const [hero] = p.project(state.x,1.45,0);
      const [rival] = p.project(chase.x,2.50,chase.z);
      p.cx -= (hero*.53+rival*.47-p.w*.50)*beside;
    }
    if (state.arrival) {
      const progress = state.arrival.progress;
      const blend = progress*progress*(3-2*progress);
      const toward = (from,to)=>from+(to-from)*blend;
      p.cameraX = toward(p.cameraX,WeddingCampus.x+.8);
      p.cameraDepth = toward(p.cameraDepth,6-(state.isTruck ? 23 : 21));
      p.eye = toward(p.eye,(state.isTruck ? 8 : 6.7)+cameraLift);
      p.horizon = toward(p.horizon,p.h*.51);
      p.fx = toward(p.fx,Math.min(p.h*1.08,p.w*.80));
      p.fy = toward(p.fy,Math.min(p.h*.81,p.w*1.16));
    }
    if (arrivalWalk) {
      const {x,z,camera,driverView} = arrivalWalk;
      p.cameraX += (x+1.55-p.cameraX)*camera;
      p.cameraX -= 12*driverView;
      p.cameraDepth += (6+z-8.1-p.cameraDepth)*camera;
      p.cameraDepth += (6+z-7.1-p.cameraDepth)*driverView*.69;
      p.eye += (3.0-p.eye)*camera;
      p.eye += (4.3-p.eye)*driverView*.60;
      p.horizon += (p.h*.44-p.horizon)*camera;
      p.cameraDepth += 1.55*arrivalWalk.wash;
    }
    this.distance = state.distance;
    const campusZ = this.paintGround(state);
    this.streetlights(state);
    state.banners.forEach(banner=>this.photoBanner(banner,state));
    if (campusZ!==null && arrivalWalk?.door>0) this.campus.entranceSpill(p,campusZ,arrivalWalk.door);
    this.depthLayer.start();
    for (const car of state.traffic) {
      const z = car.meters-state.distance;
      if (z<160 && p.depth(0,z-WeddingModels.roadTraffic[car.model].rear)>1.25) this.traffic(car,state.distance);
    }
    this.vehicle(state);
    if (arrivalWalk?.visible) {
      const {x,y,z,yaw,stride} = arrivalWalk;
      const [sx,sy] = p.project(x,y,z);
      p.ellipse(sx,sy,p.fx*.43/p.depth(y,z),p.fy*.16/p.depth(y,z),"#1615288c");
      this.depthLayer.add(WeddingModels.walker(stride),x,y,z,yaw);
    }
    const speech = chase ? this.pursuer(chase) : undefined;
    this.paintVehiclesAndCampus(campusZ,arrivalWalk);
    // Every vehicle roof is below the boards. In any projected overlap, the board is closer.
    for (const {name,at,meters} of state.signs) {
      const z = meters-state.distance;
      if (z>=-12 && z<=177) this.sign(name,z,at===1);
    }
    if (state.boost>.02) this.streaks(state);
    if (campusZ!==null && arrivalWalk?.door>0) this.campus.entranceBloom(p,campusZ,arrivalWalk);
    return speech;
  }
};
