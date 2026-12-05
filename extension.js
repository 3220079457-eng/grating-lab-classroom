"use strict";

const extensionLab = (() => {
  const names = {orientation: "缝隙与条纹", imaging: "各级中的图像"};
  const duration = 15;
  const watched = draft.extensionWatched ??= {};
  const completed = key => watched[key] === duration;
  let selected = completed("orientation") && !completed("imaging") ? "imaging" : "orientation";
  let elapsed = watched[selected] || 0;
  let playing = false;
  let lastTick = 0;
  let frame = 0;
  const orderNumbers = [-2, -1, 0, 1, 2];
  const orderText = ["−2", "−1", "0", "+1", "+2"];
  const radians = degrees => degrees * Math.PI / 180;
  const wavelength = 0.532; // micrometres
  let localImage = "";
  let localSample = null;
  let sample = null;

  function svg(tag, attributes, parent, label) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (label !== undefined) element.textContent = label;
    parent.append(element);
    return element;
  }

  const axis = svg("line", {stroke: "#edcb84", "stroke-dasharray": "4 4"}, by("orientationOrders"));
  const slitImages = [], imageCopies = [];
  orderNumbers.forEach((order, i) => {
    const brightness = [0.42, 0.76, 1, 0.76, 0.42][i];
    const slit = svg("g", {}, by("orientationOrders"));
    svg("rect", {x: -2, y: -11, width: 4, height: 22, fill: "#96ffaf", opacity: brightness}, slit);
    svg("text", {x: 5, y: -5}, slit, orderText[i]);
    slitImages.push(slit);
    const copy = svg("g", {}, by("imageOrders"));
    const picture = svg("g", {"clip-path": "url(#formationAperture)"}, copy);
    svg("use", {href: "#extMotif", transform: "scale(-.50)", opacity: brightness}, picture);
    const marker = svg("circle", {r: 2.2, class: "traced-point"}, copy);
    svg("text", {y: 35, "text-anchor": "middle"}, copy, orderText[i]);
    imageCopies.push({copy, marker});
  });

  function setMotif() {
    const motif = by("extMotif");
    motif.replaceChildren();
    if (by("imagePreset").value === "local" && localImage) {
      sample = localSample;
      svg("image", {href: localImage, x: -27, y: -27, width: 54, height: 54}, motif);
      return;
    }
    const flag = by("imagePreset").value === "flag";
    sample = flag ? [-19, -21] : [20, -13];
    const path = flag
      ? "M-19 24V-24 M-18-21 Q-6-31 5-21 T24-21 V2 Q14 10 3 2 T-18 2"
      : "M-18 23V3 Q-18-13 -2-13 H19 M6-26 20-13 6 0";
    svg("path", {d: path, fill: "none", stroke: "#a6ffb9", "stroke-width": 6,
      "stroke-linejoin": "round", "stroke-linecap": "round"}, motif);
  }

  function renderOrientation() {
    const rotation = Number(by("grooveAngle").value);
    const incidence = Number(by("incidenceAngle").value);
    by("grooveValue").value = rotation + "°";
    by("incidenceValue").value = incidence.toFixed(1) + "°";
    by("grooveDisk").setAttribute("transform", "rotate(" + (-rotation) + ")");
    by("incidenceRay").setAttribute("transform", "rotate(" + (-incidence * 4) + " 110 149)");
    // In transverse direction-cosine coordinates the grating adds mλ/d along its periodic axis.
    const scale = 850, cx = 175 + scale * Math.sin(radians(incidence)), cy = 112;
    const dx = scale * wavelength / 12 * Math.cos(radians(rotation));
    const dy = -scale * wavelength / 12 * Math.sin(radians(rotation));
    for (const [attr, value] of Object.entries({x1: cx-2.45*dx, y1: cy-2.45*dy, x2: cx+2.45*dx, y2: cy+2.45*dy})) {
      axis.setAttribute(attr, value);
    }
    slitImages.forEach((group, i) => group.setAttribute("transform",
      "translate(" + (cx + orderNumbers[i]*dx) + " " + (cy + orderNumbers[i]*dy) + ")"));
    by("orientationCaption").textContent = playing
      ? (elapsed < 4 ? "先看零级与正、负一级。竖直入口狭缝的像都是短竖线，中心沿金色虚线排开。"
        : elapsed < 9 ? "保持正入射，只转光栅。比较金色虚线与光栅缝隙的夹角。"
        : "固定光栅，改变水平入射角。以十字线为参照，追踪零级和两侧亮纹。")
      : "金色虚线连接各级中心。拖动两个滑块，分别观察排列方向和零级位置。";
  }

  const rayLayer = by("formationRays"), pointLayer = by("formationPoints");
  const objectPoint = svg("circle", {cx: 30, r: 3.6, class: "traced-point"}, pointLayer);
  const newRay = () => svg("path", {stroke: "#9ce7ba", "stroke-width": 1.5}, rayLayer);
  const incidentRays = [-6, 6].map(offset => ({offset, path: newRay()}));
  const branches = orderNumbers.map((order, i) => {
    const focus = svg("g", {}, pointLayer);
    svg("circle", {r: 3, class: "traced-point"}, focus);
    svg("text", {x: 8, y: 4}, focus, orderText[i]);
    return {order, focus, paths: incidentRays.map(newRay)};
  });
  const phases = [
    ["物点发光", "从金点发出的两条示例光线，射向准直透镜的不同位置。"],
    ["透镜准直", "物点位于前焦面。通过准直透镜后，这两条光线平行，到达光栅。"],
    ["光栅分束", "同一束入射光在光栅处同时产生零级和正、负各级光束。观察每一级内的两条平行光线。"],
    ["透镜聚焦", "跟随同一级的两条光线。成像透镜使它们在后焦面会合，形成这个物点的一个像点。"],
    ["各级成像", "其他物点也同时贡献像点。下方逐步标出这些像点，五个级次各自组成一幅完整的像。"]
  ];

  function renderFormation(time, pointX, pointY, distance) {
    const phase = time < 2 ? 0 : time < 4 ? 1 : time < 7 ? 2 : time < 10 ? 3 : 4;
    const [label, description] = phases[phase];
    if (by("imagingPhase").textContent !== label) by("imagingPhase").textContent = label;
    by("formationCaption").textContent = sample ? description : "这幅图片没有亮点可追踪。请选择带有明亮细节的图片。";
    rayLayer.style.display = pointLayer.style.display = sample ? "" : "none";
    const ramp = (start, end) => Math.max(0, Math.min(1, (time-start)/(end-start)));
    const incoming = ramp(0, 2), collimated = ramp(2, 4);
    const split = ramp(4, 7), focused = ramp(7, 10);
    const reached = focused === 1 && sample !== null;
    // Lateral distances use 5 diagram units per mm, versus 11 in the face-on image.
    // Both focal lengths span 100 longitudinal diagram units. Each leg is one focal length.
    const displacement = pointX * 0.5 * 5 / 11;
    const objectY = 112 - displacement;
    objectPoint.setAttribute("cy", objectY);
    incidentRays.forEach(({offset, path}, apertureIndex) => {
      const lensY = 112 + offset;
      const gratingY = lensY + displacement;
      let incident = "M30 " + objectY + " L" + (30+100*incoming) + " " + (objectY+(lensY-objectY)*incoming);
      if (collimated > 0) incident += " L" + (130+100*collimated) + " " + (lensY+collimated*displacement);
      path.setAttribute("d", incident);
      for (const {order, paths, focus} of branches) {
        const shift = displacement - order*distance*5;
        const lens2Y = gratingY + shift;
        const focusY = 112 + shift;
        let ray = split > 0 ? "M230 " + gratingY + " L" + (230+100*split) + " " + (gratingY+split*shift) : "";
        if (focused > 0) ray += " L" + (330+100*focused) + " " + (lens2Y+focused*(focusY-lens2Y));
        paths[apertureIndex].setAttribute("d", ray);
        focus.setAttribute("transform", "translate(430 " + focusY + ")");
        focus.style.display = reached ? "" : "none";
      }
    });
    const inputDot = by("motifPoint");
    inputDot.style.display = sample ? "" : "none";
    inputDot.setAttribute("cx", pointX);
    inputDot.setAttribute("cy", pointY);
    const radius = by("formationRadius");
    radius.setAttribute("cx", -pointX/2);
    radius.setAttribute("cy", -pointY/2);
    radius.setAttribute("r", 48*ramp(10, 12));
    imageCopies.forEach(({copy, marker}, i) => {
      copy.setAttribute("transform", "translate(" + (175 + orderNumbers[i]*distance*11) + " 112)");
      marker.setAttribute("cx", -pointX/2);
      marker.setAttribute("cy", -pointY/2);
      marker.style.display = reached ? "" : "none";
    });
  }

  function renderImaging(time = duration) {
    const angle = Number(by("imageAngle").value), pitch = Number(by("imagePitch").value);
    by("imageAngleValue").value = angle + "°";
    by("imagePitchValue").value = pitch.toFixed(1) + " μm";
    by("extMotif").setAttribute("transform", "rotate(" + (-angle) + ")");
    const distance = 100 * wavelength / pitch; // focal length 100 mm, distance in mm
    const [x, y] = sample || [0, 0];
    const theta = radians(-angle);
    renderFormation(time, x*Math.cos(theta)-y*Math.sin(theta), x*Math.sin(theta)+y*Math.cos(theta), distance);
    by("imagingCaption").textContent = "各级实像相对物面转过 180°，相邻像中心距约 " + distance.toFixed(2) + " mm。";
  }

  function applyTour() {
    const ramp = (start, length) => Math.max(0, Math.min(1, (elapsed-start)/length));
    if (selected === "orientation") {
      by("grooveAngle").value = Math.round(65*ramp(4, 4));
      by("incidenceAngle").value = (4*ramp(9, 4)).toFixed(1);
      renderOrientation();
    } else {
      by("imageAngle").value = Math.round(35*ramp(12, 1.5));
      by("imagePitch").value = (12-3*ramp(13.5, 1.5)).toFixed(1);
      renderImaging(elapsed);
    }
  }

  const choices = {orientation: by("chooseOrientation"), imaging: by("chooseImaging")};
  function updateControls() {
    for (const key of Object.keys(names)) {
      choices[key].setAttribute("aria-pressed", String(key === selected));
      choices[key].textContent = names[key] + (completed(key) ? " ✓" : "");
      by(key + "Panel").hidden = by(key + "Notes").hidden = key !== selected;
    }
    by("extensionCount").textContent = "已看完 " + Object.keys(names).filter(completed).length + " / 2 段";
    by("extensionPlay").textContent = playing ? "暂停" : elapsed >= duration ? "重播演示" : elapsed > 0 ? "继续播放" : "播放演示";
    for (const input of by(selected + "Panel").querySelectorAll("input, select")) input.disabled = playing;
    by("extensionProgress").value = elapsed;
    by("extensionTime").textContent = Math.floor(elapsed) + " / " + duration + " 秒";
  }

  function remember() {
    const seconds = elapsed === duration ? duration : Math.floor(elapsed);
    if (seconds > (watched[selected] || 0)) {
      watched[selected] = seconds;
      save();
    }
  }

  function pause() {
    if (!playing) return;
    cancelAnimationFrame(frame);
    playing = false;
    remember();
    updateControls();
  }

  function tick(now) {
    if (!playing) return;
    if (document.hidden || by("extension").hidden) { pause(); return; }
    if (now-lastTick >= 90) {
      elapsed = Math.min(duration, elapsed + Math.min(now-lastTick, 250)/1000);
      lastTick = now;
      applyTour();
      if (elapsed >= duration) {
        pause();
        updatePrintGate();
        return;
      }
      remember();
      by("extensionProgress").value = elapsed;
      by("extensionTime").textContent = Math.floor(elapsed) + " / " + duration + " 秒";
    }
    frame = requestAnimationFrame(tick);
  }

  function select(key) {
    pause();
    selected = key;
    const controls = by("extensionPlayback");
    if (key === "imaging") by("imagingScene").before(controls);
    else by("imagingPanel").after(controls);
    elapsed = watched[key] || 0;
    if (elapsed) applyTour();
    updateControls();
  }
  for (const [key, button] of Object.entries(choices)) button.onclick = () => select(key);
  by("extensionPlay").onclick = () => {
    if (playing) { pause(); return; }
    if (elapsed >= duration) elapsed = 0;
    playing = true;
    const scene = by(selected + "Scene");
    const rect = scene.getBoundingClientRect();
    if (rect.bottom < 110 || rect.top > innerHeight - 60) scene.scrollIntoView({block: "center"});
    applyTour();
    updateControls();
    lastTick = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (playing && entry.target === by(selected + "Scene") && !entry.isIntersecting) pause();
    }
  });
  for (const key of Object.keys(names)) visibility.observe(by(key + "Scene"));
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("pagehide", pause);
  by("grooveAngle").oninput = by("incidenceAngle").oninput = renderOrientation;
  by("imageAngle").oninput = by("imagePitch").oninput = () => renderImaging();
  by("imagePreset").onchange = () => { setMotif(); renderImaging(); };
  by("extensionImage").onchange = async event => {
    const picker = event.target, file = picker.files[0];
    if (!file) return;
    try {
      if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 15e6) {
        throw Error("请选择 15 MB 以内的 JPG、PNG 或 WebP 图片。");
      }
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const ratio = Math.min(1, 128 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(ratio * bitmap.width));
      canvas.height = Math.max(1, Math.round(ratio * bitmap.height));
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      let peak = 0, peakIndex = 0;
      for (let i = 0; i < pixels.data.length; i += 4) {
        const light = .2126*pixels.data[i] + .7152*pixels.data[i+1] + .0722*pixels.data[i+2];
        const visibleLight = light*pixels.data[i+3];
        if (visibleLight > peak) { peak = visibleLight; peakIndex = i/4; }
        pixels.data[i] = .65*light;
        pixels.data[i+1] = light;
        pixels.data[i+2] = .73*light;
      }
      context.putImageData(pixels, 0, 0);
      if (picker.files[0] !== file) return;
      const scale = 54 / Math.max(canvas.width, canvas.height);
      localSample = peak > 0 ? [
        (peakIndex%canvas.width + .5 - canvas.width/2)*scale,
        (Math.floor(peakIndex/canvas.width) + .5 - canvas.height/2)*scale
      ] : null;
      localImage = canvas.toDataURL();
      by("localImageOption").hidden = false;
      by("imagePreset").value = "local";
      setMotif();
      renderImaging();
      by("extensionImageStatus").textContent = "已载入「" + file.name + "」。图片仅在当前页面显示。";
    } catch (error) {
      if (picker.files[0] === file) by("extensionImageStatus").textContent = error.name === "Error" ? error.message : "无法读取图片，请重新选择。";
    }
  };
  by("extensionDiscussion").value = draft.extensionDiscussion || "";
  by("extensionDiscussion").oninput = () => {
    draft.extensionDiscussion = by("extensionDiscussion").value;
    save();
  };
  setMotif();
  renderOrientation();
  renderImaging();
  select(selected);
  return {names, duration, completed, pause, select};
})();
